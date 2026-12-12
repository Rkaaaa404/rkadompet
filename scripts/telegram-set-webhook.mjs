const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
const publicUrl = process.env.PUBLIC_URL?.trim();

if (!token) {
  console.error("Missing TELEGRAM_BOT_TOKEN");
  process.exit(1);
}
if (!secret) {
  console.error("Missing TELEGRAM_WEBHOOK_SECRET");
  process.exit(1);
}
if (!publicUrl) {
  console.error("Missing PUBLIC_URL");
  process.exit(1);
}

const webhookUrl = `${publicUrl.replace(/\/+$/, "")}/api/telegram`;

async function callTelegram(method, payload) {
  let res;
  try {
    res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    console.error(`${method}: network error`);
    process.exit(1);
  }

  const body = await res.json().catch(() => ({}));
  const ok = Boolean(res.ok && body.ok === true);
  const desc = typeof body.description === "string" ? body.description : "";
  console.log(desc ? `${method}: ok=${ok} (${desc})` : `${method}: ok=${ok}`);
  return ok;
}

const webhookOk = await callTelegram("setWebhook", {
  url: webhookUrl,
  secret_token: secret,
  allowed_updates: ["message", "callback_query"],
  drop_pending_updates: true,
});

const commandsOk = await callTelegram("setMyCommands", {
  commands: [
    { command: "saldo", description: "Lihat saldo akun dan kekayaan likuid" },
    { command: "bulan", description: "Ringkasan keuangan bulan ini" },
    { command: "undo", description: "Batalkan transaksi Telegram terakhir" },
    { command: "help", description: "Panduan dan daftar alias" },
  ],
});

if (!webhookOk || !commandsOk) {
  process.exit(1);
}
