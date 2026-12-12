"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand/wordmark";


const SIDEBAR_ITEMS = [
  {
    href: "/",
    label: "Ringkasan",
    match: (p: string) => p === "/",
  },
  {
    href: "/transactions",
    label: "Transaksi",
    match: (p: string) => p === "/transactions" || p.startsWith("/transactions/"),
  },
  {
    href: "/accounts",
    label: "Akun",
    match: (p: string) => p === "/accounts" || p.startsWith("/accounts/"),
  },
  {
    href: "/insights",
    label: "Wawasan",
    match: (p: string) => p === "/insights" || p.startsWith("/insights/"),
  },
  {
    href: "/net-worth",
    label: "Kekayaan bersih",
    match: (p: string) => p === "/net-worth" || p.startsWith("/net-worth/"),
  },
  {
    href: "/devices",
    label: "Perangkat",
    match: (p: string) => p === "/devices" || p.startsWith("/devices/"),
  },
  {
    href: "/categories",
    label: "Kategori",
    match: (p: string) => p === "/categories" || p.startsWith("/categories/"),
  },
  {
    href: "/more",
    label: "Lainnya",
    match: (p: string) => p === "/more" || p.startsWith("/more/"),
  },
] as const;

const TABS = [
  {
    href: "/",
    label: "Ringkasan",
    match: (p: string) => p === "/",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </svg>
    ),
  },
  {
    href: "/transactions",
    label: "Transaksi",
    match: (p: string) => p === "/transactions" || p.startsWith("/transactions/"),
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M8 6h13" />
        <path d="M8 12h13" />
        <path d="M8 18h13" />
        <path d="M3 6h.01" />
        <path d="M3 12h.01" />
        <path d="M3 18h.01" />
      </svg>
    ),
  },
  {
    href: "/accounts",
    label: "Akun",
    match: (p: string) => p === "/accounts" || p.startsWith("/accounts/"),
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </svg>
    ),
  },
  {
    href: "/insights",
    label: "Wawasan",
    match: (p: string) => p === "/insights" || p.startsWith("/insights/"),
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M3 3v18h18" />
        <path d="M18 17V9" />
        <path d="M13 17V5" />
        <path d="M8 17v-3" />
      </svg>
    ),
  },
  {
    href: "/more",
    label: "Lainnya",
    match: (p: string) =>
      p === "/more" ||
      p.startsWith("/more/") ||
      p === "/categories" ||
      p.startsWith("/categories/") ||
      p === "/net-worth" ||
      p.startsWith("/net-worth/") ||
      p === "/devices" ||
      p.startsWith("/devices/"),
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
        <circle cx="5" cy="12" r="1" />
      </svg>
    ),
  },
] as const;

export function Sidebar({ sidebarExtra }: { sidebarExtra?: ReactNode }) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Navigasi samping"
      className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-navy lg:flex"
    >
      <div className="px-6 pt-6 pb-4">
        <Link
          href="/"
          aria-label="rkadompet, kembali ke Ringkasan"
          className="inline-block rounded-lg focus-visible:outline-sun"
        >
          <Wordmark tone="navy" className="text-[30px]" />
        </Link>
      </div>

      <div className="px-3 pb-3">
        <Link
          href="/transactions/new"
          className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-violet px-3 py-2 text-sm font-bold text-on-violet transition-colors hover:bg-violet/90 focus-visible:outline-sun"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          <span>Catat transaksi</span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-6">
        <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-xl px-3 py-[9px] text-sm transition-colors focus-visible:outline-sun ${
                  active
                    ? "bg-sun font-bold text-on-sun"
                    : "font-medium text-[#C9CEE8] hover:bg-navy-2 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {sidebarExtra ? <div className="mt-5">{sidebarExtra}</div> : null}
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const showFab = pathname === "/" || pathname === "/transactions";

  return (
    <>
      {showFab ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-30 mx-auto flex max-w-lg justify-end px-4 lg:hidden">
          <Link
            href="/transactions/new"
            aria-label="Catat transaksi baru"
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-violet text-on-violet shadow-[0_6px_18px_rgba(31,42,92,0.28)] transition hover:bg-violet/90 active:scale-95"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          </Link>
        </div>
      ) : null}

      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-rule bg-card lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1.5 py-1">
          {TABS.map((tab) => {
            const active = tab.match(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className="group flex min-h-14 items-center justify-center px-0.5 py-1"
              >
                <span
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2.5 py-1.5 text-[11px] leading-tight transition-colors ${
                    active
                      ? "bg-violet-tint font-semibold text-violet"
                      : "font-medium text-mute group-hover:text-ink"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
