import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeviceForm } from "@/components/device-form";
import { MarkSeenButton } from "@/components/mark-seen-button";
import {
  DEVICE_STATUS_CHIP,
  daysSinceDate,
} from "@/components/perangkat/status";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formatDateId } from "@/lib/dates";
import { isDeviceStale } from "@/lib/insights";
import { formatIDR, todayJakarta } from "@/lib/money";
import { getDeviceById } from "@/lib/services/devices";

interface DeviceDetailPageProps {
  params: Promise<{ id: string }>;
}

async function DeviceDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSession();

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const device = getDeviceById(db, id);
  if (!device) {
    notFound();
  }

  const today = todayJakarta();
  const stale = isDeviceStale(device, today, 30);
  const daysSince = daysSinceDate(device.lastSeenAt, today);
  const chip =
    DEVICE_STATUS_CHIP[device.status] ?? DEVICE_STATUS_CHIP.in_use;

  return (
    <div className="flex w-full max-w-[560px] flex-col gap-5">
      <section className="rounded-2xl border border-rule bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-[24px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[28px]">
            {device.name}
          </h1>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.className}`}
          >
            {chip.label}
          </span>
        </div>

        <p className="mt-1 text-xs text-mute">
          {device.deviceType}
          {device.brandModel ? ` · ${device.brandModel}` : ""}
        </p>

        <p
          className={`num mt-3 text-[32px] leading-tight ${
            device.estimatedValue !== null ? "text-ink" : "text-mute"
          }`}
        >
          {device.estimatedValue !== null
            ? formatIDR(device.estimatedValue)
            : "–"}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">
              {device.lastSeenAt
                ? `Terakhir dicek ${formatDateId(device.lastSeenAt)}`
                : "Belum pernah dicek"}
            </p>
            {stale ? (
              <p className="mt-0.5 text-xs font-bold text-pas-ink">
                {daysSince !== null
                  ? `belum dicek ${daysSince} hari`
                  : "belum pernah dicek"}
              </p>
            ) : null}
          </div>
          <MarkSeenButton deviceId={device.id} />
        </div>
      </section>

      <DeviceForm
        initial={{
          id: device.id,
          name: device.name,
          deviceType: device.deviceType,
          brandModel: device.brandModel,
          serial: device.serial,
          purchaseDate: device.purchaseDate,
          purchasePrice: device.purchasePrice,
          estimatedValue: device.estimatedValue,
          location: device.location,
          status: device.status,
          lentTo: device.lentTo,
          notes: device.notes,
        }}
      />
    </div>
  );
}

export default function DeviceDetailPage({ params }: DeviceDetailPageProps) {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat detail perangkat...
        </div>
      }
    >
      <DeviceDetailContent params={params} />
    </Suspense>
  );
}
