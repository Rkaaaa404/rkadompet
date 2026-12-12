import { isValidCalendarDate } from "@/lib/dates";
import { parseAmount } from "@/lib/money";

export interface ParseAccount {
  id: number;
  name: string;
  aliases: string | readonly string[];
  active: boolean;
}

export interface ParseCategory {
  id: number;
  name: string;
  kind: "expense" | "income";
  aliases: string | readonly string[];
  archived: boolean;
}

export interface ParseContext {
  accounts: readonly ParseAccount[];
  categories: readonly ParseCategory[];
  today: string;
}

export type TelegramCommand = "start" | "help" | "saldo" | "bulan" | "undo";

export type ParsedEntry =
  | {
      kind: "expense" | "income" | "refund";
      amount: number;
      accountId: number;
      categoryId: number;
      occurredOn: string;
      note: string;
    }
  | {
      kind: "transfer";
      amount: number;
      accountId: number;
      toAccountId: number;
      fee: number;
      occurredOn: string;
      note: string;
    }
  | {
      kind: "command";
      command: TelegramCommand;
    }
  | {
      kind: "error";
      message: string;
    };

const COMMAND_RE = /^\/(start|help|saldo|bulan|undo)(?:@[a-z0-9_]+)?$/i;
const DD_MM_RE = /^(\d{2})\/(\d{2})$/;

export function normalizeAliases(
  raw: string | readonly string[],
): string[] {
  let items: readonly unknown[];
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      items = Array.isArray(parsed) ? parsed : [];
    } catch {
      items = [];
    }
  } else {
    items = raw;
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().toLowerCase();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }
  return result;
}

function compact(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function subtractOneDay(dateStr: string): string {
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));
  const d = new Date(Date.UTC(year, month - 1, day - 1));
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function parseDateToken(
  token: string,
  today: string,
): { matched: false } | { matched: true; date: string } | { matched: true; error: string } {
  const lower = token.toLowerCase();
  if (lower === "kemarin") {
    return { matched: true, date: subtractOneDay(today) };
  }

  const match = DD_MM_RE.exec(token);
  if (!match) {
    return { matched: false };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return {
      matched: true,
      error: `Tanggal "${token}" tidak valid. Gunakan format dd/mm atau "kemarin".`,
    };
  }

  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7));
  const todayDay = Number(today.slice(8, 10));

  const year =
    month > todayMonth || (month === todayMonth && day > todayDay)
      ? todayYear - 1
      : todayYear;

  const candidate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (!isValidCalendarDate(candidate)) {
    return {
      matched: true,
      error: `Tanggal "${token}" tidak valid.`,
    };
  }

  return { matched: true, date: candidate };
}

interface IndexedAccount {
  account: ParseAccount;
  aliases: string[];
  keys: Set<string>;
}

interface IndexedCategory {
  category: ParseCategory;
  aliases: string[];
  keys: Set<string>;
}

function indexActiveAccounts(
  accounts: readonly ParseAccount[],
): IndexedAccount[] {
  return accounts
    .filter((a) => a.active)
    .map((account) => {
      const aliases = normalizeAliases(account.aliases);
      const keys = new Set<string>();
      const nameCompact = compact(account.name);
      if (nameCompact) keys.add(nameCompact);
      for (const alias of aliases) {
        keys.add(alias);
        const aliasCompact = compact(alias);
        if (aliasCompact) keys.add(aliasCompact);
      }
      return { account, aliases, keys };
    });
}

function indexCategories(
  categories: readonly ParseCategory[],
  kind: "expense" | "income",
): IndexedCategory[] {
  return categories
    .filter((c) => !c.archived && c.kind === kind)
    .map((category) => {
      const aliases = normalizeAliases(category.aliases);
      const keys = new Set<string>();
      const nameLower = category.name.trim().toLowerCase();
      const nameCompact = compact(category.name);
      if (nameLower) keys.add(nameLower);
      if (nameCompact) keys.add(nameCompact);
      for (const alias of aliases) {
        keys.add(alias);
        const aliasCompact = compact(alias);
        if (aliasCompact) keys.add(aliasCompact);
      }
      return { category, aliases, keys };
    });
}

export function formatAccountAliasList(
  accounts: readonly ParseAccount[],
): string {
  const active = accounts.filter((a) => a.active);
  if (active.length === 0) {
    return "(belum ada akun aktif)";
  }
  return active
    .map((a) => {
      const aliases = normalizeAliases(a.aliases);
      const shown = aliases.length > 0 ? aliases.join(", ") : compact(a.name);
      return `${a.name} (${shown})`;
    })
    .join(", ");
}

export function formatCategoryAliasList(
  categories: readonly ParseCategory[],
  kind: "expense" | "income",
): string {
  const active = categories.filter((c) => !c.archived && c.kind === kind);
  if (active.length === 0) {
    return "(belum ada kategori aktif)";
  }
  return active
    .map((c) => {
      const aliases = normalizeAliases(c.aliases);
      const shown =
        aliases.length > 0 ? aliases.join(", ") : c.name.trim().toLowerCase();
      return `${c.name} (${shown})`;
    })
    .join(", ");
}

function matchAccountsByToken(
  token: string,
  indexed: readonly IndexedAccount[],
): ParseAccount[] {
  const key = token.toLowerCase();
  return indexed.filter((item) => item.keys.has(key)).map((item) => item.account);
}

function matchCategoriesBySingleToken(
  token: string,
  indexed: readonly IndexedCategory[],
): ParseCategory[] {
  const key = token.toLowerCase();
  return indexed
    .filter((item) => item.keys.has(key))
    .map((item) => item.category);
}

function matchCategoriesByPair(
  first: string,
  second: string,
  indexed: readonly IndexedCategory[],
): ParseCategory[] {
  const spaced = `${first.toLowerCase()} ${second.toLowerCase()}`;
  const joined = `${first.toLowerCase()}${second.toLowerCase()}`;
  return indexed
    .filter((item) => item.keys.has(spaced) || item.keys.has(joined))
    .map((item) => item.category);
}

export function parseEntry(text: string, ctx: ParseContext): ParsedEntry {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      kind: "error",
      message:
        'Format tidak dikenali. Contoh: "35k makan gopay", "+2jt uang saku bca", "tf 200k bca gopay fee 1k", atau /help.',
    };
  }

  const rawTokens = trimmed.split(/\s+/);

  // Check slash commands first
  const cmdMatch = COMMAND_RE.exec(rawTokens[0]);
  if (cmdMatch) {
    return {
      kind: "command",
      command: cmdMatch[1].toLowerCase() as TelegramCommand,
    };
  }

  if (rawTokens[0].startsWith("/")) {
    return {
      kind: "error",
      message:
        "Perintah tidak dikenal. Perintah tersedia: /saldo, /bulan, /undo, /help.",
    };
  }

  // Extract optional date token ("kemarin" or "dd/mm")
  let occurredOn = ctx.today;
  let foundDate = false;
  const tokens: string[] = [];

  for (const token of rawTokens) {
    const dateResult = parseDateToken(token, ctx.today);
    if (!dateResult.matched) {
      tokens.push(token);
      continue;
    }
    if ("error" in dateResult) {
      return { kind: "error", message: dateResult.error };
    }
    if (foundDate) {
      return {
        kind: "error",
        message: "Terlalu banyak tanggal dalam satu pesan. Cantumkan maksimal satu tanggal.",
      };
    }
    occurredOn = dateResult.date;
    foundDate = true;
  }

  if (tokens.length === 0) {
    return {
      kind: "error",
      message: 'Nominal dan detail transaksi belum diisi. Contoh: "kemarin 20k makan gopay".',
    };
  }

  const activeAccounts = indexActiveAccounts(ctx.accounts);
  const firstLower = tokens[0].toLowerCase();

  // Transfer: "tf <amount> <from> <to> [fee|admin <amount>] [note...]"
  if (firstLower === "tf" || firstLower === "transfer") {
    if (tokens.length < 2) {
      return {
        kind: "error",
        message: `Nominal transfer belum diisi. Contoh: "tf 200k bca gopay fee 1k".\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }

    const amount = parseAmount(tokens[1]);
    if (amount === null) {
      return {
        kind: "error",
        message: `Nominal transfer "${tokens[1]}" tidak valid. Contoh: 200k, 1.5jt, atau 50000.`,
      };
    }

    if (tokens.length < 4) {
      return {
        kind: "error",
        message: `Transfer butuh akun asal dan akun tujuan. Contoh: "tf 200k bca gopay".\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }

    const fromToken = tokens[2];
    const toToken = tokens[3];

    const fromMatches = matchAccountsByToken(fromToken, activeAccounts);
    if (fromMatches.length === 0) {
      return {
        kind: "error",
        message: `Akun asal "${fromToken}" tidak dikenal.\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }
    if (fromMatches.length > 1) {
      return {
        kind: "error",
        message: `Alias akun "${fromToken}" ambigu (cocok dengan: ${fromMatches.map((a) => a.name).join(", ")}).\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }

    const toMatches = matchAccountsByToken(toToken, activeAccounts);
    if (toMatches.length === 0) {
      return {
        kind: "error",
        message: `Akun tujuan "${toToken}" tidak dikenal.\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }
    if (toMatches.length > 1) {
      return {
        kind: "error",
        message: `Alias akun "${toToken}" ambigu (cocok dengan: ${toMatches.map((a) => a.name).join(", ")}).\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }

    const fromAccount = fromMatches[0];
    const toAccount = toMatches[0];

    if (fromAccount.id === toAccount.id) {
      return {
        kind: "error",
        message: `Akun asal dan akun tujuan transfer tidak boleh sama (${fromAccount.name}).`,
      };
    }

    let fee = 0;
    let hasFee = false;
    const noteTokens: string[] = [];
    const rest = tokens.slice(4);

    for (let i = 0; i < rest.length; i++) {
      const lower = rest[i].toLowerCase();
      if (lower === "fee" || lower === "admin") {
        if (hasFee) {
          return {
            kind: "error",
            message: "Biaya transfer hanya boleh disebutkan satu kali.",
          };
        }
        const nextToken = rest[i + 1];
        if (!nextToken) {
          return {
            kind: "error",
            message: `Nominal biaya setelah "${rest[i]}" belum diisi. Contoh: "fee 1k".`,
          };
        }
        const parsedFee = parseAmount(nextToken);
        if (parsedFee === null) {
          return {
            kind: "error",
            message: `Nominal biaya "${nextToken}" tidak valid. Contoh: "fee 1k" atau "admin 2500".`,
          };
        }
        fee = parsedFee;
        hasFee = true;
        i += 1;
        continue;
      }
      noteTokens.push(rest[i]);
    }

    return {
      kind: "transfer",
      amount,
      accountId: fromAccount.id,
      toAccountId: toAccount.id,
      fee,
      occurredOn,
      note: noteTokens.join(" "),
    };
  }

  // Determine non-transfer kind and amount
  let kind: "expense" | "income" | "refund";
  let amountToken: string;
  let restStartIdx: number;

  if (tokens[0].startsWith("+")) {
    kind = "income";
    amountToken = tokens[0].slice(1);
    restStartIdx = 1;
  } else if (firstLower === "refund" || firstLower === "balik") {
    kind = "refund";
    if (tokens.length < 2) {
      return {
        kind: "error",
        message: 'Nominal refund belum diisi. Contoh: "refund 20k makan gopay".',
      };
    }
    amountToken = tokens[1];
    restStartIdx = 2;
  } else {
    kind = "expense";
    amountToken = tokens[0];
    restStartIdx = 1;
  }

  const amount = parseAmount(amountToken);
  if (amount === null) {
    return {
      kind: "error",
      message: `Nominal "${tokens[restStartIdx - 1]}" tidak valid. Contoh: "35k makan gopay", "+2jt uang saku bca", atau /help.`,
    };
  }

  const rest = tokens.slice(restStartIdx);

  // Match account (exactly one token matching exactly one active account)
  const accountTokenMatches: { index: number; token: string; matches: ParseAccount[] }[] = [];
  for (let i = 0; i < rest.length; i++) {
    const matches = matchAccountsByToken(rest[i], activeAccounts);
    if (matches.length > 0) {
      accountTokenMatches.push({ index: i, token: rest[i], matches });
    }
  }

  for (const m of accountTokenMatches) {
    if (m.matches.length > 1) {
      return {
        kind: "error",
        message: `Alias akun "${m.token}" ambigu (cocok dengan: ${m.matches.map((a) => a.name).join(", ")}).\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
      };
    }
  }

  if (accountTokenMatches.length === 0) {
    return {
      kind: "error",
      message: `Akun tidak ditemukan.\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
    };
  }

  if (accountTokenMatches.length > 1) {
    const matchedNames = accountTokenMatches.map((m) => m.matches[0].name).join(", ");
    return {
      kind: "error",
      message: `Ditemukan lebih dari satu akun (${matchedNames}). Cantumkan satu akun saja.\nAkun tersedia: ${formatAccountAliasList(ctx.accounts)}.`,
    };
  }

  const accountIdx = accountTokenMatches[0].index;
  const account = accountTokenMatches[0].matches[0];

  // Match category of the right kind (skipping the matched account token)
  const expectedCategoryKind: "expense" | "income" =
    kind === "income" ? "income" : "expense";
  const categoryKindLabel =
    expectedCategoryKind === "income" ? "pemasukan" : "pengeluaran";
  const indexedCategories = indexCategories(
    ctx.categories,
    expectedCategoryKind,
  );

  const categoryMatches: {
    start: number;
    length: number;
    label: string;
    matches: ParseCategory[];
  }[] = [];

  for (let i = 0; i < rest.length; i++) {
    if (i === accountIdx) {
      continue;
    }

    // Try two-token match first (e.g. "uang saku" / "uangsaku")
    if (i + 1 < rest.length && i + 1 !== accountIdx) {
      const pairMatches = matchCategoriesByPair(
        rest[i],
        rest[i + 1],
        indexedCategories,
      );
      if (pairMatches.length > 0) {
        categoryMatches.push({
          start: i,
          length: 2,
          label: `${rest[i]} ${rest[i + 1]}`,
          matches: pairMatches,
        });
        i += 1;
        continue;
      }
    }

    const singleMatches = matchCategoriesBySingleToken(
      rest[i],
      indexedCategories,
    );
    if (singleMatches.length > 0) {
      categoryMatches.push({
        start: i,
        length: 1,
        label: rest[i],
        matches: singleMatches,
      });
    }
  }

  for (const m of categoryMatches) {
    if (m.matches.length > 1) {
      return {
        kind: "error",
        message: `Alias kategori "${m.label}" ambigu (cocok dengan: ${m.matches.map((c) => c.name).join(", ")}).\nKategori ${categoryKindLabel} tersedia: ${formatCategoryAliasList(ctx.categories, expectedCategoryKind)}.`,
      };
    }
  }

  if (categoryMatches.length === 0) {
    return {
      kind: "error",
      message: `Kategori ${categoryKindLabel} tidak ditemukan.\nKategori ${categoryKindLabel} tersedia: ${formatCategoryAliasList(ctx.categories, expectedCategoryKind)}.`,
    };
  }

  if (categoryMatches.length > 1) {
    const matchedNames = categoryMatches.map((m) => m.matches[0].name).join(", ");
    return {
      kind: "error",
      message: `Ditemukan lebih dari satu kategori (${matchedNames}). Cantumkan satu kategori saja.\nKategori ${categoryKindLabel} tersedia: ${formatCategoryAliasList(ctx.categories, expectedCategoryKind)}.`,
    };
  }

  const catMatch = categoryMatches[0];
  const category = catMatch.matches[0];

  // Remaining tokens form the note in original order and casing
  const consumed = new Set<number>([accountIdx]);
  for (let k = catMatch.start; k < catMatch.start + catMatch.length; k++) {
    consumed.add(k);
  }
  const note = rest.filter((_, idx) => !consumed.has(idx)).join(" ");

  return {
    kind,
    amount,
    accountId: account.id,
    categoryId: category.id,
    occurredOn,
    note,
  };
}
