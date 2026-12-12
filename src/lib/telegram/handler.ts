import { and, desc, eq, isNull } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { transactions, type Account, type Category } from "@/db/schema";
import { formatMonthId } from "@/lib/dates";
import {
  balances,
  investedCost,
  investmentValue,
  monthSummary,
  netWorth,
} from "@/lib/ledger";
import { formatIDR, formatSignedIDR, monthOf, todayJakarta } from "@/lib/money";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";
import { isUniqueConstraintError, ServiceError } from "@/lib/services/errors";
import { loadLedger } from "@/lib/services/ledger-data";
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
} from "@/lib/services/transactions";
import { escapeHtml, type TelegramApi } from "./api";
import {
  formatAccountAliasList,
  formatCategoryAliasList,
  parseEntry,
} from "./parse";

export interface TelegramUser {
  id: number;
}

export interface TelegramChat {
  id: number;
  type: string;
}

export interface TelegramMessage {
  message_id: number;
  chat: TelegramChat;
  from?: TelegramUser;
  text?: string;
}

export interface TelegramCallbackQuery {
  id: string;
  from?: TelegramUser;
  data?: string;
  message?: TelegramMessage;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface TelegramHandlerDeps {
  db: AppDatabase;
  api: TelegramApi;
  allowedUserId: number;
  now?: Date | (() => Date);
}

const SHORT_MONTH_NAMES_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const UNDO_CALLBACK_RE = /^undo:(\d+)$/;

function resolveNow(now?: Date | (() => Date)): Date {
  if (typeof now === "function") {
    return now();
  }
  return now ?? new Date();
}

function parseSqliteTimestamp(ts: string): Date | null {
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(ts)
    ? `${ts.replace(" ", "T")}Z`
    : ts;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isWithin24Hours(createdAt: string, now: Date): boolean {
  const createdDate = parseSqliteTimestamp(createdAt);
  if (!createdDate) {
    return false;
  }
  return now.getTime() - createdDate.getTime() < TWENTY_FOUR_HOURS_MS;
}

function formatShortDateId(dateStr: string, todayStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const year = dateStr.slice(0, 4);
  const monthIdx = Number(dateStr.slice(5, 7)) - 1;
  const day = Number(dateStr.slice(8, 10));
  const monthName = SHORT_MONTH_NAMES_ID[monthIdx] ?? dateStr.slice(5, 7);
  if (year !== todayStr.slice(0, 4)) {
    return `${day} ${monthName} ${year}`;
  }
  return `${day} ${monthName}`;
}

function typeLabel(
  type: "expense" | "income" | "refund" | "transfer" | "adjustment",
): string {
  switch (type) {
    case "expense":
      return "Pengeluaran";
    case "income":
      return "Pemasukan";
    case "refund":
      return "Refund";
    case "transfer":
      return "Transfer";
    case "adjustment":
      return "Penyesuaian";
  }
}

function formatTxnSummaryHtml(
  txn: {
    type: "expense" | "income" | "refund" | "transfer" | "adjustment";
    amount: number;
    accountId: number;
    toAccountId: number | null;
    categoryId: number | null;
    occurredOn: string;
    fee: number;
  },
  accountMap: ReadonlyMap<number, Account>,
  categoryMap: ReadonlyMap<number, Category>,
  todayStr: string,
): string {
  const label = typeLabel(txn.type);
  const amountStr = escapeHtml(formatIDR(txn.amount));
  const dateStr = escapeHtml(formatShortDateId(txn.occurredOn, todayStr));
  const accountName = escapeHtml(
    accountMap.get(txn.accountId)?.name ?? `#${txn.accountId}`,
  );

  if (txn.type === "transfer") {
    const toName = escapeHtml(
      txn.toAccountId !== null
        ? (accountMap.get(txn.toAccountId)?.name ?? `#${txn.toAccountId}`)
        : "?",
    );
    const feePart =
      txn.fee > 0 ? ` (biaya ${escapeHtml(formatIDR(txn.fee))})` : "";
    return `${label} ${amountStr} · ${accountName} → ${toName}${feePart} · ${dateStr}`;
  }

  const categoryName = escapeHtml(
    txn.categoryId !== null
      ? (categoryMap.get(txn.categoryId)?.name ?? `#${txn.categoryId}`)
      : "-",
  );

  return `${label} ${amountStr} · ${categoryName} · ${accountName} · ${dateStr}`;
}

function buildHelpMessage(
  allAccounts: readonly Account[],
  allCategories: readonly Category[],
): string {
  return [
    "<b>rkadompet Bot</b>",
    "",
    "<b>Contoh catat cepat:</b>",
    "• <code>35k makan gopay</code> — pengeluaran",
    "• <code>+2jt uang saku bca</code> — pemasukan",
    "• <code>tf 200k bca gopay fee 1k</code> — transfer (+ biaya)",
    "• <code>refund 20k makan gopay</code> — refund",
    "• <code>kemarin 20k makan gopay kopi</code> — tanggal &amp; catatan",
    "• <code>05/12 20k makan gopay</code> — tanggal dd/mm",
    "",
    "<b>Perintah:</b>",
    "/saldo — saldo akun aktif, investasi &amp; kekayaan bersih",
    "/bulan — ringkasan bulan ini",
    "/undo — batalkan transaksi Telegram terakhir (&lt; 24 jam)",
    "/help — tampilkan panduan ini",
    "",
    `<b>Alias akun:</b> ${escapeHtml(formatAccountAliasList(allAccounts))}`,
    `<b>Kategori pengeluaran:</b> ${escapeHtml(formatCategoryAliasList(allCategories, "expense"))}`,
    `<b>Kategori pemasukan:</b> ${escapeHtml(formatCategoryAliasList(allCategories, "income"))}`,
  ].join("\n");
}

function buildSaldoMessage(db: AppDatabase, allAccounts: readonly Account[]): string {
  const activeAccounts = allAccounts.filter((a) => a.active);
  if (activeAccounts.length === 0) {
    return "Belum ada akun aktif.";
  }

  const ledger = loadLedger(db);
  const accountBalances = balances(ledger.accounts, ledger.txns);
  const ledgerAccountMap = new Map(ledger.accounts.map((a) => [a.id, a]));
  const nw = netWorth(ledger.accounts, ledger.txns, ledger.valuations);

  const liquidAccounts = activeAccounts.filter((a) => a.kind !== "investment");
  const investmentAccounts = activeAccounts.filter(
    (a) => a.kind === "investment",
  );

  const lines = ["<b>Saldo Akun</b>", ""];
  if (liquidAccounts.length === 0) {
    lines.push("Belum ada akun likuid aktif.");
  } else {
    for (const acc of liquidAccounts) {
      const bal = accountBalances.get(acc.id) ?? 0;
      lines.push(
        `• ${escapeHtml(acc.name)}: <b>${escapeHtml(formatIDR(bal))}</b>`,
      );
    }
  }
  lines.push(
    "",
    `<b>Kekayaan bersih (likuid):</b> ${escapeHtml(formatIDR(nw.liquid))}`,
  );

  if (investmentAccounts.length > 0 || nw.investments !== 0) {
    lines.push("", "<b>Investasi</b>");
    for (const acc of investmentAccounts) {
      const ledgerAcc = ledgerAccountMap.get(acc.id);
      const val = ledgerAcc
        ? investmentValue(ledgerAcc, ledger.txns, ledger.valuations)
        : 0;
      const cost = ledgerAcc ? investedCost(ledgerAcc, ledger.txns) : 0;
      const gain = val - cost;
      lines.push(
        `• ${escapeHtml(acc.name)}: <b>${escapeHtml(formatIDR(val))}</b> (${escapeHtml(formatSignedIDR(gain))})`,
      );
    }
    lines.push(
      "",
      `<b>Total (likuid + investasi):</b> ${escapeHtml(formatIDR(nw.liquid + nw.investments))}`,
    );
  }

  return lines.join("\n");
}

function buildBulanMessage(db: AppDatabase, todayStr: string): string {
  const month = monthOf(todayStr);
  const ledger = loadLedger(db);
  const summary = monthSummary(
    month,
    ledger.accounts,
    ledger.categories,
    ledger.txns,
  );

  const savingsPct =
    summary.savingsRate !== null
      ? `${Math.round(summary.savingsRate * 100)}%`
      : "–";

  const lines = [
    `<b>Ringkasan ${escapeHtml(formatMonthId(month))}</b>`,
    "",
    `Pemasukan: <b>${escapeHtml(formatIDR(summary.income))}</b>`,
    `Pengeluaran: <b>${escapeHtml(formatIDR(summary.netExpenses))}</b>`,
    `Sisa: <b>${escapeHtml(formatIDR(summary.net))}</b>`,
    `Tingkat tabungan: <b>${escapeHtml(savingsPct)}</b>`,
  ];

  const topCategories = summary.byCategory
    .filter((item) => item.spent > 0)
    .slice(0, 5);
  if (topCategories.length > 0) {
    lines.push("", "<b>Top 5 Kategori Pengeluaran</b>");
    for (const item of topCategories) {
      lines.push(
        `• ${escapeHtml(item.name)}: ${escapeHtml(formatIDR(item.spent))}`,
      );
    }
  } else {
    lines.push("", "Belum ada pengeluaran bulan ini.");
  }

  return lines.join("\n");
}

async function handleUndoCallback(
  cb: TelegramCallbackQuery,
  deps: TelegramHandlerDeps,
  now: Date,
): Promise<void> {
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;
  if (typeof chatId !== "number" || typeof messageId !== "number") {
    return;
  }

  const match = cb.data ? UNDO_CALLBACK_RE.exec(cb.data) : null;
  if (!match) {
    await deps.api.answerCallbackQuery(cb.id, "Tidak bisa dibatalkan");
    return;
  }

  const txnId = Number(match[1]);
  const existing = getTransactionById(deps.db, txnId);

  if (
    !existing ||
    existing.parentId !== null ||
    existing.source !== "telegram" ||
    !isWithin24Hours(existing.createdAt, now)
  ) {
    await deps.api.answerCallbackQuery(cb.id, "Tidak bisa dibatalkan");
    return;
  }

  const accountMap = new Map(listAccounts(deps.db).map((a) => [a.id, a]));
  const categoryMap = new Map(listCategories(deps.db).map((c) => [c.id, c]));
  const todayStr = todayJakarta(now);
  const summaryHtml = formatTxnSummaryHtml(
    existing,
    accountMap,
    categoryMap,
    todayStr,
  );

  deleteTransaction(deps.db, existing.id);

  await deps.api.editMessageText(
    chatId,
    messageId,
    `↩️ Dibatalkan: ${summaryHtml}`,
  );
  await deps.api.answerCallbackQuery(cb.id, "Transaksi dibatalkan");
}

async function handleUndoCommand(
  chatId: number,
  deps: TelegramHandlerDeps,
  now: Date,
): Promise<void> {
  const latest = deps.db
    .select()
    .from(transactions)
    .where(
      and(eq(transactions.source, "telegram"), isNull(transactions.parentId)),
    )
    .orderBy(desc(transactions.createdAt), desc(transactions.id))
    .limit(1)
    .get();

  if (!latest || !isWithin24Hours(latest.createdAt, now)) {
    await deps.api.sendMessage(
      chatId,
      "Tidak ada transaksi Telegram dalam 24 jam terakhir yang bisa dibatalkan.",
    );
    return;
  }

  const withFee = getTransactionById(deps.db, latest.id);
  if (!withFee) {
    await deps.api.sendMessage(
      chatId,
      "Tidak ada transaksi Telegram dalam 24 jam terakhir yang bisa dibatalkan.",
    );
    return;
  }

  const accountMap = new Map(listAccounts(deps.db).map((a) => [a.id, a]));
  const categoryMap = new Map(listCategories(deps.db).map((c) => [c.id, c]));
  const todayStr = todayJakarta(now);
  const summaryHtml = formatTxnSummaryHtml(
    withFee,
    accountMap,
    categoryMap,
    todayStr,
  );

  deleteTransaction(deps.db, withFee.id);

  await deps.api.sendMessage(chatId, `↩️ Dibatalkan: ${summaryHtml}`);
}

export async function handleUpdate(
  update: TelegramUpdate,
  deps: TelegramHandlerDeps,
): Promise<void> {
  if (
    !Number.isSafeInteger(deps.allowedUserId) ||
    deps.allowedUserId <= 0 ||
    !Number.isSafeInteger(update.update_id)
  ) {
    return;
  }

  const now = resolveNow(deps.now);

  // Handle callback queries (only private chat + allowedUserId)
  if (update.callback_query) {
    const cb = update.callback_query;
    if (
      cb.from?.id !== deps.allowedUserId ||
      cb.message?.chat?.type !== "private" ||
      typeof cb.message?.chat?.id !== "number"
    ) {
      return;
    }
    await handleUndoCallback(cb, deps, now);
    return;
  }

  // Handle messages (only private chat + allowedUserId)
  const msg = update.message;
  if (!msg) {
    return;
  }
  if (
    msg.from?.id !== deps.allowedUserId ||
    msg.chat?.type !== "private" ||
    typeof msg.chat?.id !== "number"
  ) {
    return;
  }

  const text = msg.text?.trim();
  if (!text) {
    return;
  }

  const chatId = msg.chat.id;
  const todayStr = todayJakarta(now);
  const allAccounts = listAccounts(deps.db);
  const allCategories = listCategories(deps.db);

  const parsed = parseEntry(text, {
    accounts: allAccounts,
    categories: allCategories,
    today: todayStr,
  });

  if (parsed.kind === "error") {
    await deps.api.sendMessage(chatId, escapeHtml(parsed.message));
    return;
  }

  if (parsed.kind === "command") {
    switch (parsed.command) {
      case "start":
      case "help":
        await deps.api.sendMessage(
          chatId,
          buildHelpMessage(allAccounts, allCategories),
        );
        return;
      case "saldo":
        await deps.api.sendMessage(chatId, buildSaldoMessage(deps.db, allAccounts));
        return;
      case "bulan":
        await deps.api.sendMessage(chatId, buildBulanMessage(deps.db, todayStr));
        return;
      case "undo":
        await handleUndoCommand(chatId, deps, now);
        return;
    }
  }

  // Create transaction
  let created;
  try {
    if (parsed.kind === "transfer") {
      created = createTransaction(
        deps.db,
        {
          type: "transfer",
          occurredOn: parsed.occurredOn,
          amount: parsed.amount,
          accountId: parsed.accountId,
          toAccountId: parsed.toAccountId,
          categoryId: null,
          note: parsed.note,
          source: "telegram",
          telegramUpdateId: update.update_id,
        },
        { fee: parsed.fee },
      );
    } else {
      created = createTransaction(deps.db, {
        type: parsed.kind,
        occurredOn: parsed.occurredOn,
        amount: parsed.amount,
        accountId: parsed.accountId,
        toAccountId: null,
        categoryId: parsed.categoryId,
        note: parsed.note,
        source: "telegram",
        telegramUpdateId: update.update_id,
      });
    }
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      // Duplicate Telegram update delivery: silently ignore
      return;
    }
    if (err instanceof ServiceError) {
      await deps.api.sendMessage(chatId, `⚠️ ${escapeHtml(err.message)}`);
      return;
    }
    throw err;
  }

  const accountMap = new Map(allAccounts.map((a) => [a.id, a]));
  const categoryMap = new Map(allCategories.map((c) => [c.id, c]));
  const fee = parsed.kind === "transfer" ? parsed.fee : 0;

  const summaryHtml = formatTxnSummaryHtml(
    { ...created, fee },
    accountMap,
    categoryMap,
    todayStr,
  );

  const ledger = loadLedger(deps.db);
  const currentBalances = balances(ledger.accounts, ledger.txns);
  const ledgerAccountMap = new Map(ledger.accounts.map((a) => [a.id, a]));
  const displayBalance = (accId: number): number => {
    const ledgerAcc = ledgerAccountMap.get(accId);
    if (ledgerAcc?.kind === "investment") {
      return investmentValue(ledgerAcc, ledger.txns, ledger.valuations);
    }
    return currentBalances.get(accId) ?? 0;
  };

  const lines = [`✅ ${summaryHtml}`];
  if (parsed.note) {
    lines.push(`Catatan: ${escapeHtml(parsed.note)}`);
  }

  if (parsed.kind === "transfer") {
    const fromName = escapeHtml(
      accountMap.get(parsed.accountId)?.name ?? `#${parsed.accountId}`,
    );
    const toName = escapeHtml(
      accountMap.get(parsed.toAccountId)?.name ?? `#${parsed.toAccountId}`,
    );
    const fromBal = displayBalance(parsed.accountId);
    const toBal = displayBalance(parsed.toAccountId);
    lines.push(
      `Saldo ${fromName}: <b>${escapeHtml(formatIDR(fromBal))}</b> · ${toName}: <b>${escapeHtml(formatIDR(toBal))}</b>`,
    );
  } else {
    const accName = escapeHtml(
      accountMap.get(parsed.accountId)?.name ?? `#${parsed.accountId}`,
    );
    const accBal = displayBalance(parsed.accountId);
    lines.push(`Saldo ${accName}: <b>${escapeHtml(formatIDR(accBal))}</b>`);
  }

  await deps.api.sendMessage(chatId, lines.join("\n"), {
    inline_keyboard: [[{ text: "Batalkan", callback_data: `undo:${created.id}` }]],
  });
}
