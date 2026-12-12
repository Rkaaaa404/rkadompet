import Link from "next/link";
import { Suspense } from "react";
import { Coin } from "@/components/brand/coin";
import { MarkSeenButton } from "@/components/mark-seen-button";
import {
  DEVICE_STATUS_CHIP,
  daysSinceDate,
  formatShortDateId,
} from "@/components/perangkat/status";
import { Stamp } from "@/components/stamp";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { isDeviceStale } from "@/lib/insights";
import { formatIDR, todayJakarta } from "@/lib/money";
import { listDevices } from "@/lib/services/devices";

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10 4v12" />
      <path d="M4 10h12" />
    </svg>
  );
}

async function DevicesContent() {
  await requireSession();

  const today = todayJakarta();
  const allDevices = listDevices(db, today);

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-baseline gap-2.5">
            <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
              Perangkat
            </h1>
            <span className="text-sm font-medium text-mute">
              {allDevices.length} perangkat
            </span>
          </div>
          <p className="mt-1 text-sm text-mute">
            Inventaris barangmu. Nilainya cuma perkiraan dan tidak dihitung ke
            kekayaan bersih.
          </p>
        </div>

        <Link
          href="/devices/new"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 lg:w-auto lg:shrink-0"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Tambah perangkat</span>
        </Link>
      </header>

      {allDevices.length === 0 ? (
        <div className="rounded-2xl border border-rule bg-card p-8 text-center">
          <Coin size={52} edge="ink" mark="check" className="mx-auto" />
          <p className="mt-4 text-sm text-mute">
            Belum ada perangkat tercatat. Simpan daftar laptop, HP, charger,
            atau gadget lain beserta lokasinya di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {allDevices.map((device) => {
            const chip =
              DEVICE_STATUS_CHIP[device.status] ?? DEVICE_STATUS_CHIP.in_use;
            const stale = isDeviceStale(device, today, 30);
            const daysSince = daysSinceDate(device.lastSeenAt, today);
            const checkedSegment = device.lastSeenAt
              ? `dicek ${formatShortDateId(device.lastSeenAt)}`
              : "belum pernah dicek";

            return (
              <div
                key={device.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-rule bg-card p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/devices/${device.id}`}
                    className="min-w-0 flex-1 transition-opacity hover:opacity-80"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-[15px] font-bold text-ink">
                        {device.name}
                      </p>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${chip.className}`}
                      >
                        {chip.label}
                      </span>
                    </div>

                    <p className="mt-1 truncate text-xs text-mute">
                      {device.deviceType}
                      {device.brandModel ? ` · ${device.brandModel}` : ""} ·{" "}
                      {checkedSegment}
                    </p>
                  </Link>

                  <div className="flex shrink-0 items-center gap-3">
                    {device.estimatedValue !== null ? (
                      <span className="num text-right text-[15px] text-ink">
                        {formatIDR(device.estimatedValue)}
                      </span>
                    ) : null}

                    {!stale ? (
                      <Stamp
                        kind="check"
                        size={32}
                        label={`${device.name} sudah dicek`}
                      />
                    ) : null}
                  </div>
                </div>

                {stale ||
                device.location ||
                (device.status === "lent" && device.lentTo) ? (
                  <div className="flex flex-wrap items-end justify-between gap-3 border-t border-rule pt-3">
                    <div className="flex min-w-0 flex-col gap-0.5 text-xs text-mute">
                      {device.location ? (
                        <p className="truncate">Lokasi: {device.location}</p>
                      ) : null}
                      {device.status === "lent" && device.lentTo ? (
                        <p className="truncate font-semibold text-sun-ink">
                          Dipinjam oleh: {device.lentTo}
                        </p>
                      ) : null}
                      {stale ? (
                        <p className="font-bold text-pas-ink">
                          {daysSince !== null
                            ? `belum dicek ${daysSince} hari`
                            : "cek sekarang"}
                        </p>
                      ) : null}
                    </div>

                    {stale ? <MarkSeenButton deviceId={device.id} /> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function DevicesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat daftar perangkat...
        </div>
      }
    >
      <DevicesContent />
    </Suspense>
  );
}
