"use client";

import { useActionState } from "react";
import {
  updateSettingsAction,
  type SettingsActionState,
} from "@/app/(app)/more/actions";
import type { AllowanceSettings } from "@/lib/ledger";

export interface IncomeCategoryOption {
  id: number;
  name: string;
}

const LABEL_CLASS = "text-[13px] font-medium text-mute";

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-rule bg-card px-3 text-[15px] text-ink placeholder:text-faint outline-none focus:outline-2 focus:outline-violet focus:outline-offset-1";

const initialState: SettingsActionState = { ok: true };

export function AllowanceSettingsForm({
  settings,
  incomeCategories,
}: {
  settings: AllowanceSettings;
  incomeCategories: IncomeCategoryOption[];
}) {
  const [state, formAction, isPending] = useActionState(
    updateSettingsAction,
    initialState,
  );

  return (
    <section className="rounded-2xl border border-rule bg-card p-5">
      <div className="mb-4">
        <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
          Uang bulanan
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-mute">
          Jatah harian = uang bulanan + pemasukan lain − tagihan tetap − yang
          disisihkan, dibagi jumlah hari.
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="settings-monthly-allowance" className={LABEL_CLASS}>
            Uang bulanan
          </label>
          <input
            id="settings-monthly-allowance"
            name="monthlyAllowance"
            type="text"
            inputMode="decimal"
            required
            defaultValue={String(settings.monthlyAllowance)}
            placeholder="Contoh: 3jt atau 3.000.000"
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="settings-allowance-category" className={LABEL_CLASS}>
            Kategori kiriman
          </label>
          <select
            id="settings-allowance-category"
            name="allowanceCategoryId"
            defaultValue={
              settings.allowanceCategoryId != null
                ? String(settings.allowanceCategoryId)
                : ""
            }
            className={INPUT_CLASS}
          >
            <option value="">Tidak ada</option>
            {incomeCategories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="settings-savings-floor" className={LABEL_CLASS}>
            Minimal disisihkan per bulan
          </label>
          <input
            id="settings-savings-floor"
            name="savingsFloor"
            type="text"
            inputMode="decimal"
            defaultValue={String(settings.savingsFloor)}
            placeholder="Contoh: 1jt atau 1.000.000"
            className={`${INPUT_CLASS} tabular-nums`}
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

        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 w-full cursor-pointer rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 disabled:cursor-wait disabled:opacity-60"
        >
          {isPending ? "Menyimpan..." : "Simpan pengaturan"}
        </button>
      </form>
    </section>
  );
}
