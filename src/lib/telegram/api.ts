export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface TelegramApiResult<T = unknown> {
  ok: boolean;
  status: number;
  description?: string;
  result?: T;
}

export interface TelegramApi {
  sendMessage(
    chatId: number,
    text: string,
    replyMarkup?: InlineKeyboardMarkup,
  ): Promise<TelegramApiResult<{ message_id: number }>>;
  editMessageText(
    chatId: number,
    messageId: number,
    text: string,
    replyMarkup?: InlineKeyboardMarkup,
  ): Promise<TelegramApiResult>;
  answerCallbackQuery(
    callbackQueryId: string,
    text?: string,
  ): Promise<TelegramApiResult>;
}

export interface CreateTelegramApiOptions {
  token?: string;
  fetch?: typeof globalThis.fetch;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function createTelegramApi(
  opts: CreateTelegramApiOptions = {},
): TelegramApi {
  const fetchFn = opts.fetch ?? globalThis.fetch;

  async function callMethod<T = unknown>(
    method: string,
    payload: Record<string, unknown>,
  ): Promise<TelegramApiResult<T>> {
    const token = (opts.token ?? process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
    if (!token) {
      throw new Error("TELEGRAM_BOT_TOKEN is not configured");
    }

    let res: Response;
    try {
      res = await fetchFn(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error(`Telegram API ${method} network error`);
    }

    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
      result?: T;
    };

    return {
      ok: res.ok && body.ok === true,
      status: res.status,
      description: body.description,
      result: body.result,
    };
  }

  return {
    sendMessage(chatId, text, replyMarkup) {
      return callMethod<{ message_id: number }>("sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
    },

    editMessageText(chatId, messageId, text, replyMarkup) {
      return callMethod("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
    },

    answerCallbackQuery(callbackQueryId, text) {
      return callMethod("answerCallbackQuery", {
        callback_query_id: callbackQueryId,
        ...(text !== undefined ? { text } : {}),
      });
    },
  };
}
