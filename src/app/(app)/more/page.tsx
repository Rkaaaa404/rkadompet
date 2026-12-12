import Link from "next/link";
import { Suspense } from "react";
import { AllowanceSettingsForm } from "@/components/allowance-settings-form";
import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { listCategories } from "@/lib/services/categories";
import { getSettings } from "@/lib/services/settings";

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.5 5L12.5 10L7.5 15" />
    </svg>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 3.5v9" />
      <path d="M6.5 9.5L10 13l3.5-3.5" />
      <path d="M4 15.5h12" />
    </svg>
  );
}

const NAV_LINKS = [
  {
    href: "/accounts",
    title: "Akun",
    description: "Kelola rekening bank, e-wallet, tunai, dan investasi",
  },
  {
    href: "/devices",
    title: "Perangkat",
    description: "Inventaris gadget dan lokasi penyimpanan",
  },
  {
    href: "/categories",
    title: "Kategori",
    description: "Kelola kategori, alias, dan tagihan tetap",
  },
  {
    href: "/net-worth",
    title: "Kekayaan bersih",
    description: "Ringkasan aset likuid dan investasi",
  },
  {
    href: "/insights",
    title: "Wawasan",
    description: "Tren pengeluaran dan kebocoran kecil",
  },
] as const;

async function MoreContent() {
  await requireSession();

  const settings = getSettings(db);
  const incomeCategories = listCategories(db)
    .filter((c) => c.kind === "income" && !c.archived)
    .map((c) => ({ id: c.id, name: c.name }));
  const telegramConfigured = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <header>
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
          Lainnya
        </h1>
      </header>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5">
          <AllowanceSettingsForm
            settings={settings}
            incomeCategories={incomeCategories}
          />

          <section className="rounded-2xl border border-rule bg-card p-5">
            <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
              Tampilan
            </h2>
            <div className="mt-4">
              <ThemeSwitcher />
            </div>
          </section>

          <section className="rounded-2xl border border-rule bg-card p-5">
            <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
              Sesi
            </h2>
            <p className="mt-1 text-xs text-mute">
              Keluar dari akun di perangkat ini.
            </p>
            <div className="mt-4">
              <LogoutButton className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-rule bg-card px-4 text-sm font-semibold text-jebol-ink transition-colors hover:border-jebol hover:bg-jebol/10" />
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className="overflow-hidden rounded-2xl border border-rule bg-card">
            <div className="border-b border-rule px-5 py-4">
              <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
                Halaman lain
              </h2>
            </div>

            <div className="divide-y divide-rule">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-paper/60"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-bold text-ink">
                      {item.title}
                    </p>
                    <p className="text-xs text-mute">{item.description}</p>
                  </div>
                  <ChevronRightIcon className="h-4 w-4 shrink-0 text-mute" />
                </Link>
              ))}

              <a
                href="/api/export"
                download
                className="flex min-h-[56px] items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-paper/60"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-ink">Ekspor CSV</p>
                  <p className="text-xs text-mute">
                    Unduh semua transaksi dalam format CSV
                  </p>
                </div>
                <DownloadIcon className="h-4 w-4 shrink-0 text-mute" />
              </a>
            </div>
          </section>

          <section className="rounded-2xl border border-rule bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
                  Bot Telegram
                </h2>
                <p className="mt-1 text-xs text-mute">
                  Catat transaksi cepat langsung dari Telegram
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  telegramConfigured
                    ? "bg-hemat-tint text-hemat-ink"
                    : "border border-rule bg-paper text-mute"
                }`}
              >
                {telegramConfigured
                  ? "Terkonfigurasi: Ya"
                  : "Terkonfigurasi: Tidak"}
              </span>
            </div>

            <ul className="mt-4 space-y-2 text-xs text-mute">
              <li>
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  35k makan gopay
                </code>{" "}
                — pengeluaran
              </li>
              <li>
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  +2jt uang saku bca
                </code>{" "}
                — pemasukan
              </li>
              <li>
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  tf 200k bca gopay fee 1k
                </code>{" "}
                — transfer (+ biaya)
              </li>
              <li>
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  refund 20k makan gopay
                </code>{" "}
                — refund
              </li>
              <li>
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  /saldo
                </code>
                ,{" "}
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  /bulan
                </code>
                ,{" "}
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  /undo
                </code>
                ,{" "}
                <code className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-ink">
                  /help
                </code>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function MorePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat menu...
        </div>
      }
    >
      <MoreContent />
    </Suspense>
  );
}
