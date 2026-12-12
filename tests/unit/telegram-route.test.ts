import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/telegram/route";

describe("POST /api/telegram", () => {
  const originalEnv = {
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
    TELEGRAM_ALLOWED_USER_ID: process.env.TELEGRAM_ALLOWED_USER_ID,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  };

  beforeEach(() => {
    process.env.TELEGRAM_WEBHOOK_SECRET = "expected_secret_token_123456";
    process.env.TELEGRAM_ALLOWED_USER_ID = "42";
    process.env.TELEGRAM_BOT_TOKEN = "dummy-token";
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it("returns 401 with empty body when secret header is missing", async () => {
    const req = new Request("http://localhost/api/telegram", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ update_id: 1 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("");
  });

  it("returns 401 with empty body when secret header does not match", async () => {
    const req = new Request("http://localhost/api/telegram", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-telegram-bot-api-secret-token": "wrong_secret_token_123456",
      },
      body: JSON.stringify({ update_id: 1 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("");
  });

  it("returns 401 when TELEGRAM_WEBHOOK_SECRET env var is missing", async () => {
    delete process.env.TELEGRAM_WEBHOOK_SECRET;

    const req = new Request("http://localhost/api/telegram", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-telegram-bot-api-secret-token": "anything",
      },
      body: JSON.stringify({ update_id: 1 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("");
  });

  it("returns 200 and ignores bad JSON when secret matches", async () => {
    const req = new Request("http://localhost/api/telegram", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-telegram-bot-api-secret-token": "expected_secret_token_123456",
      },
      body: "{not valid json",
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
  });

  it("returns 200 and ignores updates when TELEGRAM_ALLOWED_USER_ID is not a positive integer", async () => {
    process.env.TELEGRAM_ALLOWED_USER_ID = "not-a-number";

    const req = new Request("http://localhost/api/telegram", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-telegram-bot-api-secret-token": "expected_secret_token_123456",
      },
      body: JSON.stringify({
        update_id: 1,
        message: {
          message_id: 1,
          from: { id: 42 },
          chat: { id: 42, type: "private" },
          text: "/saldo",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
  });
});
