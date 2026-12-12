import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";
import { createAccount } from "@/lib/services/accounts";
import { saveSnapshot } from "@/lib/services/investments";
import { createTransaction } from "@/lib/services/transactions";
import {
  createTelegramApi,
  escapeHtml,
  type InlineKeyboardMarkup,
  type TelegramApi,
} from "@/lib/telegram/api";
import { handleUpdate, type TelegramUpdate } from "@/lib/telegram/handler";

interface RecordedSend {
  chatId: number;
  text: string;
  replyMarkup?: InlineKeyboardMarkup;
}

interface RecordedEdit {
  chatId: number;
  messageId: number;
  text: string;
  replyMarkup?: InlineKeyboardMarkup;
}

interface RecordedAnswer {
  callbackQueryId: string;
  text?: string;
}

function createFakeApi() {
  const sent: RecordedSend[] = [];
  const edited: RecordedEdit[] = [];
  const answered: RecordedAnswer[] = [];
  let nextMessageId = 100;

  const api: TelegramApi = {
    async sendMessage(chatId, text, replyMarkup) {
      sent.push({ chatId, text, replyMarkup });
      return { ok: true, status: 200, result: { message_id: nextMessageId++ } };
    },
    async editMessageText(chatId, messageId, text, replyMarkup) {
      edited.push({ chatId, messageId, text, replyMarkup });
      return { ok: true, status: 200 };
    },
    async answerCallbackQuery(callbackQueryId, text) {
      answered.push({ callbackQueryId, text });
      return { ok: true, status: 200 };
    },
  };

  return { api, sent, edited, answered };
}

function seedDefaultCategories(db: AppDatabase) {
  const defaults: (typeof schema.categories.$inferInsert)[] = [
    {
      name: "Makan",
      kind: "expense",
      group: "needs",
      aliases: JSON.stringify(["makan", "food", "jajan"]),
    },
    {
      name: "Transport",
      kind: "expense",
      group: "needs",
      aliases: JSON.stringify(["transport", "ojol"]),
    },
    {
      name: "Biaya Admin",
      kind: "expense",
      group: "needs",
      aliases: JSON.stringify(["admin", "fee", "biaya"]),
    },
    {
      name: "Uang Saku",
      kind: "income",
      group: null,
      aliases: JSON.stringify(["uangsaku", "saku"]),
    },
  ];
  for (const row of defaults) {
    db.insert(schema.categories).values(row).run();
  }
}

const OWNER_ID = 42;
const CHAT_ID = 42;

function msgUpdate(
  updateId: number,
  text: string,
  opts: { userId?: number; chatId?: number; chatType?: string } = {},
): TelegramUpdate {
  return {
    update_id: updateId,
    message: {
      message_id: updateId,
      from: { id: opts.userId ?? OWNER_ID },
      chat: { id: opts.chatId ?? CHAT_ID, type: opts.chatType ?? "private" },
      text,
    },
  };
}

function cbUpdate(
  updateId: number,
  data: string,
  opts: {
    userId?: number;
    chatId?: number;
    chatType?: string;
    messageId?: number;
  } = {},
): TelegramUpdate {
  return {
    update_id: updateId,
    callback_query: {
      id: `cb-${updateId}`,
      from: { id: opts.userId ?? OWNER_ID },
      data,
      message: {
        message_id: opts.messageId ?? 100,
        chat: { id: opts.chatId ?? CHAT_ID, type: opts.chatType ?? "private" },
      },
    },
  };
}

describe("telegram handleUpdate", () => {
  let sqlite: Database.Database;
  let db: AppDatabase;
  let bcaId: number;
  let gopayId: number;
  let makanId: number;

  beforeEach(() => {
    sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    runMigrations(sqlite, path.resolve(process.cwd(), "drizzle"));
    db = drizzle(sqlite, { schema });
    seedDefaultCategories(db);

    const bca = createAccount(db, {
      name: "BCA",
      kind: "bank",
      openingBalance: 1_000_000,
      openingDate: "2026-01-01",
      aliases: "bca",
    });
    const gopay = createAccount(db, {
      name: "GoPay",
      kind: "ewallet",
      openingBalance: 100_000,
      openingDate: "2026-01-01",
      aliases: "gopay, gp",
    });
    bcaId = bca.id;
    gopayId = gopay.id;
    makanId = db
      .select()
      .from(schema.categories)
      .all()
      .find((c) => c.name === "Makan")!.id;
  });

  afterEach(() => {
    sqlite.close();
  });

  it("ignores messages and callbacks from wrong user or group chat", async () => {
    const fake = createFakeApi();
    const now = new Date("2026-12-10T05:00:00Z");

    await handleUpdate(msgUpdate(1, "35k makan gopay", { userId: 999 }), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    await handleUpdate(
      msgUpdate(2, "35k makan gopay", { chatType: "group", chatId: -1001 }),
      {
        db,
        api: fake.api,
        allowedUserId: OWNER_ID,
        now,
      },
    );

    await handleUpdate(cbUpdate(3, "undo:1", { userId: 999 }), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    await handleUpdate(cbUpdate(4, "undo:1", { chatType: "supergroup" }), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    expect(db.select().from(schema.transactions).all()).toHaveLength(0);
    expect(fake.sent).toHaveLength(0);
    expect(fake.edited).toHaveLength(0);
    expect(fake.answered).toHaveLength(0);
  });

  it("creates 1 telegram expense row and replies with Rp 35.000 and undo button", async () => {
    const fake = createFakeApi();
    const now = new Date("2026-12-10T05:00:00Z");

    await handleUpdate(msgUpdate(10, "35k makan gopay"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    const rows = db.select().from(schema.transactions).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe("telegram");
    expect(rows[0].telegramUpdateId).toBe(10);
    expect(rows[0].amount).toBe(35_000);
    expect(rows[0].accountId).toBe(gopayId);
    expect(rows[0].categoryId).toBe(makanId);

    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0].text).toContain("Rp 35.000");
    expect(fake.sent[0].text).toContain("Makan");
    expect(fake.sent[0].text).toContain("GoPay");
    expect(fake.sent[0].text).toContain("Rp 65.000");
    expect(fake.sent[0].replyMarkup?.inline_keyboard[0][0]).toEqual({
      text: "Batalkan",
      callback_data: `undo:${rows[0].id}`,
    });
  });

  it("deduplicates retried deliveries with the same update_id (1 row, 1 reply)", async () => {
    const fake = createFakeApi();
    const now = new Date("2026-12-10T05:00:00Z");

    const update = msgUpdate(20, "35k makan gopay");
    await handleUpdate(update, { db, api: fake.api, allowedUserId: OWNER_ID, now });
    await handleUpdate(update, { db, api: fake.api, allowedUserId: OWNER_ID, now });

    expect(db.select().from(schema.transactions).all()).toHaveLength(1);
    expect(fake.sent).toHaveLength(1);
  });

  it("creates 2 rows for transfer with fee and deletes both on undo callback", async () => {
    const fake = createFakeApi();
    const now = new Date();

    await handleUpdate(msgUpdate(30, "tf 200k bca gopay fee 1k"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    const rowsAfterCreate = db.select().from(schema.transactions).all();
    expect(rowsAfterCreate).toHaveLength(2);
    const parent = rowsAfterCreate.find((r) => r.parentId === null)!;
    expect(parent.type).toBe("transfer");
    expect(parent.accountId).toBe(bcaId);
    expect(parent.toAccountId).toBe(gopayId);
    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0].text).toContain("BCA → GoPay");
    expect(fake.sent[0].text).toContain("biaya Rp 1.000");

    await handleUpdate(cbUpdate(31, `undo:${parent.id}`, { messageId: 100 }), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    expect(db.select().from(schema.transactions).all()).toHaveLength(0);
    expect(fake.edited).toHaveLength(1);
    expect(fake.edited[0].text).toContain("↩️ Dibatalkan:");
    expect(fake.edited[0].replyMarkup).toBeUndefined();
    expect(fake.answered).toHaveLength(1);
    expect(fake.answered[0].callbackQueryId).toBe("cb-31");
  });

  it("refuses to undo a web-sourced transaction", async () => {
    const fake = createFakeApi();
    const now = new Date();

    const webTxn = createTransaction(db, {
      type: "expense",
      occurredOn: "2026-12-10",
      amount: 50_000,
      accountId: gopayId,
      categoryId: makanId,
      note: "From web",
      source: "web",
    });

    await handleUpdate(cbUpdate(40, `undo:${webTxn.id}`), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    expect(db.select().from(schema.transactions).all()).toHaveLength(1);
    expect(fake.edited).toHaveLength(0);
    expect(fake.answered).toHaveLength(1);
    expect(fake.answered[0].text).toBe("Tidak bisa dibatalkan");
  });

  it("refuses to undo a telegram transaction older than 24 hours (25h)", async () => {
    const fake = createFakeApi();
    const createdNow = new Date("2026-12-10T05:00:00Z");

    await handleUpdate(msgUpdate(50, "35k makan gopay"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now: createdNow,
    });

    const row = db.select().from(schema.transactions).all()[0];
    // Set created_at explicitly to 2026-12-10 05:00:00 UTC
    db.update(schema.transactions)
      .set({ createdAt: "2026-12-10 05:00:00" })
      .where(eq(schema.transactions.id, row.id))
      .run();

    const after25h = new Date("2026-12-11T06:00:00Z");

    await handleUpdate(cbUpdate(51, `undo:${row.id}`), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now: after25h,
    });

    expect(db.select().from(schema.transactions).all()).toHaveLength(1);
    expect(fake.edited).toHaveLength(0);
    expect(fake.answered).toHaveLength(1);
    expect(fake.answered[0].text).toBe("Tidak bisa dibatalkan");
  });

  it("handles /bulan, /saldo, /undo, and /help commands", async () => {
    const fake = createFakeApi();
    const now = new Date("2026-12-10T05:00:00Z");

    await handleUpdate(msgUpdate(60, "+2jt uang saku bca"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    await handleUpdate(msgUpdate(61, "35k makan gopay"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });

    await handleUpdate(msgUpdate(62, "/bulan"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    const bulanReply = fake.sent[fake.sent.length - 1].text;
    expect(bulanReply).toContain("Pemasukan");
    expect(bulanReply).toContain("Pengeluaran");
    expect(bulanReply).toContain("Sisa");
    expect(bulanReply).toContain("Tingkat tabungan");
    expect(bulanReply).toContain("Makan");

    await handleUpdate(msgUpdate(63, "/saldo"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    const saldoReply = fake.sent[fake.sent.length - 1].text;
    expect(saldoReply).toContain("BCA");
    expect(saldoReply).toContain("GoPay");
    expect(saldoReply).toContain("Rp 3.065.000");

    await handleUpdate(msgUpdate(64, "/help"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    const helpReply = fake.sent[fake.sent.length - 1].text;
    expect(helpReply).toContain("35k makan gopay");
    expect(helpReply).toContain("bca");

    // /undo removes the most recent telegram transaction (35k makan gopay)
    await handleUpdate(msgUpdate(65, "/undo"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now: new Date(),
    });
    expect(db.select().from(schema.transactions).all()).toHaveLength(1);
    expect(fake.sent[fake.sent.length - 1].text).toContain("↩️ Dibatalkan:");
  });

  it("api client escapes HTML and uses injectable fetch without leaking token on failure", async () => {
    expect(escapeHtml('A < B & "C" > D')).toBe(
      "A &lt; B &amp; &quot;C&quot; &gt; D",
    );

    const calls: { url: string; body: Record<string, unknown> }[] = [];
    const api = createTelegramApi({
      token: "secret-token-value",
      fetch: async (input, init) => {
        calls.push({
          url: String(input),
          body: JSON.parse(String(init?.body ?? "{}")) as Record<
            string,
            unknown
          >,
        });
        return new Response(
          JSON.stringify({ ok: true, result: { message_id: 7 } }),
          { status: 200 },
        );
      },
    });

    const res = await api.sendMessage(123, "<b>Hi</b>");
    expect(res.ok).toBe(true);
    expect(res.result?.message_id).toBe(7);
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({
      chat_id: 123,
      text: "<b>Hi</b>",
      parse_mode: "HTML",
    });

    const failingApi = createTelegramApi({
      token: "super-secret-token",
      fetch: async () => {
        throw new Error("boom https://api.telegram.org/botsuper-secret-token");
      },
    });

    await expect(failingApi.sendMessage(123, "hi")).rejects.toThrow(
      "Telegram API sendMessage network error",
    );
  });

  it("rejects non-transfer transactions against investment accounts via ServiceError and shows Investasi section in /saldo", async () => {
    const fake = createFakeApi();
    const now = new Date("2026-12-10T05:00:00Z");

    const pluang = createAccount(db, {
      name: "Pluang",
      kind: "investment",
      openingBalance: 0,
      openingDate: "2026-01-01",
      aliases: "pluang",
    });

    // Expense against investment account is rejected with Indonesian ServiceError
    await handleUpdate(msgUpdate(70, "35k makan pluang"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    expect(db.select().from(schema.transactions).all()).toHaveLength(0);
    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0].text).toContain(
      "Akun investasi hanya bisa menerima transfer",
    );

    // Transfer from BCA to Pluang succeeds
    await handleUpdate(msgUpdate(71, "tf 500k bca pluang"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    expect(db.select().from(schema.transactions).all()).toHaveLength(1);

    // Save a market valuation snapshot (gain +50k)
    saveSnapshot(
      db,
      pluang.id,
      "2026-12-10",
      { saham_us: 350_000, emas: 200_000 },
      "2026-12-10",
    );

    // /saldo excludes investment from liquid and shows Investasi + Total (likuid + investasi)
    await handleUpdate(msgUpdate(72, "/saldo"), {
      db,
      api: fake.api,
      allowedUserId: OWNER_ID,
      now,
    });
    const saldoReply = fake.sent[fake.sent.length - 1].text;
    // BCA = 500.000, GoPay = 100.000 -> liquid = 600.000 (NOT 1.100.000)
    expect(saldoReply).toContain(
      "<b>Kekayaan bersih (likuid):</b> Rp 600.000",
    );
    expect(saldoReply).toContain("<b>Investasi</b>");
    expect(saldoReply).toContain("Pluang: <b>Rp 550.000</b> (+Rp 50.000)");
    expect(saldoReply).toContain(
      "<b>Total (likuid + investasi):</b> Rp 1.150.000",
    );
  });
});
