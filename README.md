# dompet-in

Personal finance and device-inventory web app for a single user, built with Next.js 16 and SQLite (integer Rupiah amounts, Asia/Jakarta calendar dates).

## Features

- Multi-account ledger (cash, bank, e-wallet, savings, liabilities, investments) with integer IDR math
- Investment accounts with periodic market-value snapshots by asset class (US stocks, Indonesian stocks, crypto, gold, other) and unrealized gain/loss tracking
- Transactions: income, expense, transfer between own accounts (with optional fee), refund, and balance adjustment
- Categories grouped into needs, wants, and income, with aliases for quick entry
- Monthly insights and net worth tracking
- Device inventory with purchase and value tracking
- CSV export (`/api/export`)
- Telegram bot for quick transaction logging and commands (`/saldo`, `/bulan`, `/undo`, `/help`)
- Encrypted nightly SQLite backups with optional Telegram document delivery

## Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and fill in `AUTH_PASSWORD_HASH` and `SESSION_SECRET`:

   ```bash
   cp .env.example .env.local
   npm run auth:hash
   ```

3. Apply database migrations and seed default categories:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Run checks and tests:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```

## Investment Accounts

- Create an investment account (for example, Pluang) with kind **Investasi**; set its opening balance to the total capital already deposited before the opening date.
- Record top-ups and withdrawals as regular **transfers** between a liquid account and the investment account (e.g. `tf 1jt bri pluang` in Telegram or the Transfer tab in the web app). Transfers never count as income or expense, so your savings rate is unaffected.
- Periodically update market value from the account detail page via **Update nilai**, entering values per asset class (Saham US, Saham Indonesia, Kripto, Emas, Lainnya). Unrealized gains and losses are tracked separately from income and liquid net worth.

## Telegram Setup

1. Create a bot with `@BotFather` and copy the token to `TELEGRAM_BOT_TOKEN`.
2. Get your numeric Telegram user ID from `@userinfobot` and set `TELEGRAM_ALLOWED_USER_ID`.
3. Generate a random 32+ character secret (using only `A-Z`, `a-z`, `0-9`, `_`, `-`) for `TELEGRAM_WEBHOOK_SECRET`.
4. Set `PUBLIC_URL` to your HTTPS base URL (for example `https://dompet.example.com`).
5. Register the webhook and bot commands (with those environment variables loaded):

   ```bash
   npm run telegram:webhook
   ```

## Deployment

The app deploys natively to an Ubuntu VM with systemd and Caddy (no Docker). All deployment files live in `deploy/`.

1. Point a DNS `A` record directly to the VM IP (not proxied through Cloudflare).
2. Add the site block from `deploy/Caddyfile.snippet` to `/etc/caddy/Caddyfile`, replace `dompet.example.com` with your real domain, and reload Caddy.
3. On the VM, create `/etc/dompet-in.env` from `deploy/dompet-in.env.example` and fill in all values:

   ```bash
   sudo cp deploy/dompet-in.env.example /etc/dompet-in.env
   sudo chown root:dompet /etc/dompet-in.env
   sudo chmod 0640 /etc/dompet-in.env
   ```

   (If deploying for the first time, running the deploy script once will create the `dompet` user and `/opt/dompet-in`, then stop and prompt you to create `/etc/dompet-in.env` before re-running.)

4. From the Windows dev machine, package and deploy tracked files:

   ```powershell
   .\deploy\deploy.ps1 -HostName <vm-ip> -User ubuntu -KeyPath <path-to-ssh-key>
   ```

   `deploy/remote-install.sh` builds in `/opt/dompet-in.new`, swaps it into `/opt/dompet-in`, runs `npm run db:migrate` and `npm run db:seed`, installs the systemd units, and checks `http://127.0.0.1:8795/api/health`.

5. **Rollback**: the previous release is kept in `/opt/dompet-in.prev`. If a health check fails, the installer rolls back automatically. To roll back manually:

   ```bash
   sudo mv /opt/dompet-in /opt/dompet-in.bad
   sudo mv /opt/dompet-in.prev /opt/dompet-in
   sudo systemctl restart dompet-in
   ```

## Backups and Restore

- `dompet-in-backup.timer` runs `scripts/backup.mjs` daily at 03:00 Asia/Jakarta (`20:00 UTC`).
- Backups use SQLite's online backup API, gzip compression, and AES-256-GCM encryption (scrypt key derivation from `BACKUP_PASSPHRASE`).
- Encrypted files are saved to `BACKUP_DIR` (`/var/lib/dompet-in/backups`), pruned to the newest `BACKUP_KEEP` (default 14) files, and optionally sent to your Telegram account as a document.
- To restore a backup and verify its integrity:

  ```bash
  BACKUP_PASSPHRASE="<your-passphrase>" node scripts/restore-backup.mjs path/to/dompet-YYYYMMDD-HHmm.db.gz.enc ./restored.db
  ```

  The script decrypts, decompresses, runs `PRAGMA integrity_check`, and prints row counts for `accounts`, `categories`, and `transactions`.

## Security Notes

- Single-user app with scrypt password hashing and signed HTTP-only session cookies.
- The Next.js proxy is only the first layer; every page and server action calls `requireSession()`. Only `/login`, `/api/health`, and `/api/telegram` are public.
- The Telegram webhook verifies `X-Telegram-Bot-Api-Secret-Token` and restricts access to `TELEGRAM_ALLOWED_USER_ID`.
- Login rate limiting reads client IPs from `Cf-Connecting-Ip` then `X-Forwarded-For`. Because DNS is not proxied through Cloudflare, `deploy/Caddyfile.snippet` strips any client-supplied `Cf-Connecting-Ip` header and sets `X-Forwarded-For` to `{remote_host}`.
- Systemd units run as unprivileged user `dompet` with `ProtectSystem=strict`, `NoNewPrivileges=true`, `PrivateTmp=true`, and write access restricted to `/var/lib/dompet-in`.
