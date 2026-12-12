"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  createDeviceAction,
  deleteDeviceAction,
  updateDeviceAction,
  type DeviceActionResult,
} from "@/app/(app)/devices/actions";
import type { DeviceStatusValue } from "@/lib/services/devices";

export interface InitialDeviceValues {
  id: number;
  name: string;
  deviceType: string;
  brandModel: string;
  serial: string;
  purchaseDate: string | null;
  purchasePrice: number | null;
  estimatedValue: number | null;
  location: string;
  status: DeviceStatusValue;
  lentTo: string;
  notes: string;
}

interface DeviceFormProps {
  initial?: InitialDeviceValues;
}

const TYPE_SUGGESTIONS = [
  "laptop",
  "HP",
  "tablet",
  "earbuds",
  "smartwatch",
  "charger",
  "lainnya",
] as const;

const STATUS_OPTIONS: { value: DeviceStatusValue; label: string }[] = [
  { value: "in_use", label: "Dipakai" },
  { value: "stored", label: "Disimpan" },
  { value: "lent", label: "Dipinjamkan" },
  { value: "lost", label: "Hilang" },
  { value: "sold", label: "Terjual" },
];

const LABEL_CLASS = "text-[13px] font-medium text-mute";

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-rule bg-card px-3 text-[15px] text-ink placeholder:text-faint outline-none focus:outline-2 focus:outline-violet focus:outline-offset-1";

const initialState: DeviceActionResult = { ok: true };

export function DeviceForm({ initial }: DeviceFormProps) {
  const [deviceType, setDeviceType] = useState(initial?.deviceType ?? "");
  const [status, setStatus] = useState<DeviceStatusValue>(
    initial?.status ?? "in_use",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const boundAction = initial
    ? updateDeviceAction.bind(null, initial.id)
    : createDeviceAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialState,
  );

  function handleDelete() {
    if (!initial) return;
    setDeleteError(null);
    startDelete(async () => {
      const res = await deleteDeviceAction(initial.id);
      if (res && !res.ok && res.error) {
        setDeleteError(res.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        action={formAction}
        className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="name" className={LABEL_CLASS}>
            Nama perangkat
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            defaultValue={initial?.name ?? ""}
            placeholder="Contoh: MacBook Air, HP Utama, TWS"
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="deviceType" className={LABEL_CLASS}>
            Jenis
          </label>
          <input
            id="deviceType"
            name="deviceType"
            type="text"
            required
            list="device-type-suggestions"
            value={deviceType}
            onChange={(e) => setDeviceType(e.target.value)}
            placeholder="Contoh: laptop, HP, tablet, earbuds"
            className={INPUT_CLASS}
          />
          <datalist id="device-type-suggestions">
            {TYPE_SUGGESTIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {TYPE_SUGGESTIONS.map((item) => {
              const active =
                deviceType.toLowerCase() === item.toLowerCase();
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setDeviceType(item)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "border border-ink bg-ink text-paper"
                      : "border border-rule bg-card text-ink hover:border-faint"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="brandModel" className={LABEL_CLASS}>
            Merek &amp; model
          </label>
          <input
            id="brandModel"
            name="brandModel"
            type="text"
            defaultValue={initial?.brandModel ?? ""}
            placeholder="Contoh: Lenovo ThinkPad T14, Samsung A55"
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="serial" className={LABEL_CLASS}>
            Serial / IMEI
          </label>
          <input
            id="serial"
            name="serial"
            type="text"
            defaultValue={initial?.serial ?? ""}
            placeholder="Opsional, berguna jika hilang"
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="purchaseDate" className={LABEL_CLASS}>
              Tanggal beli
            </label>
            <input
              id="purchaseDate"
              name="purchaseDate"
              type="date"
              defaultValue={initial?.purchaseDate ?? ""}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="purchasePrice" className={LABEL_CLASS}>
              Harga beli (Rp)
            </label>
            <input
              id="purchasePrice"
              name="purchasePrice"
              type="text"
              inputMode="decimal"
              defaultValue={
                initial?.purchasePrice !== null &&
                initial?.purchasePrice !== undefined
                  ? String(initial.purchasePrice)
                  : ""
              }
              placeholder="Contoh: 12jt atau 1.500.000"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="estimatedValue" className={LABEL_CLASS}>
            Perkiraan nilai sekarang (Rp)
          </label>
          <input
            id="estimatedValue"
            name="estimatedValue"
            type="text"
            inputMode="decimal"
            defaultValue={
              initial?.estimatedValue !== null &&
              initial?.estimatedValue !== undefined
                ? String(initial.estimatedValue)
                : ""
            }
            placeholder="Opsional, contoh: 8jt atau 500k"
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="location" className={LABEL_CLASS}>
            Lokasi
          </label>
          <input
            id="location"
            name="location"
            type="text"
            defaultValue={initial?.location ?? ""}
            placeholder="Contoh: Meja kos, laci lemari, tas kuliah"
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className={LABEL_CLASS}>
            Status
          </label>
          <select
            id="status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as DeviceStatusValue)}
            className={INPUT_CLASS}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {status === "lent" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="lentTo" className={LABEL_CLASS}>
              Dipinjam oleh
            </label>
            <input
              id="lentTo"
              name="lentTo"
              type="text"
              defaultValue={initial?.lentTo ?? ""}
              placeholder="Nama peminjam"
              className={INPUT_CLASS}
            />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="notes" className={LABEL_CLASS}>
            Catatan
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={initial?.notes ?? ""}
            placeholder="Aksesori, kondisi, garansi, dll."
            className={`${INPUT_CLASS} py-2.5`}
          />
        </div>

        {!state.ok && state.error ? (
          <p
            role="alert"
            className="rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-[13px] font-medium text-jebol-ink"
          >
            {state.error}
          </p>
        ) : null}

        {state.ok && state.message ? (
          <p className="rounded-xl border border-hemat/25 bg-hemat-tint/60 px-3.5 py-2.5 text-[13px] font-medium text-hemat-ink">
            {state.message}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <button
            type="submit"
            disabled={isPending}
            className="min-h-11 w-full cursor-pointer rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 disabled:cursor-wait disabled:opacity-60 sm:order-2 sm:flex-[2]"
          >
            {isPending
              ? "Menyimpan..."
              : initial
                ? "Simpan perubahan"
                : "Tambah perangkat"}
          </button>
          <Link
            href="/devices"
            className="flex min-h-11 w-full items-center justify-center rounded-xl border border-rule bg-card px-4 text-sm font-semibold text-ink transition-colors hover:border-faint sm:order-1 sm:flex-1"
          >
            Kembali
          </Link>
        </div>
      </form>

      {initial ? (
        <div className="rounded-2xl border border-rule bg-card p-5">
          {deleteError ? (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-[13px] font-medium text-jebol-ink"
            >
              {deleteError}
            </p>
          ) : null}
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-11 w-full cursor-pointer rounded-xl border border-jebol bg-card text-sm font-semibold text-jebol-ink transition-colors hover:bg-jebol/10"
            >
              Hapus perangkat
            </button>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-ink">
                Yakin ingin menghapus perangkat ini secara permanen?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  disabled={isDeleting}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl border border-rule bg-card text-sm font-semibold text-ink transition-colors hover:border-faint disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="min-h-11 flex-1 cursor-pointer rounded-xl bg-jebol text-sm font-semibold text-card transition-colors hover:bg-jebol/90 disabled:cursor-wait disabled:opacity-60"
                >
                  {isDeleting ? "Menghapus..." : "Hapus permanen"}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
