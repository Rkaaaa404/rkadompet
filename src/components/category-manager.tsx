"use client";

import { useActionState, useState, useTransition } from "react";
import {
  createCategoryAction,
  toggleArchiveCategoryAction,
  updateCategoryAction,
  type CategoryActionState,
} from "@/app/(app)/categories/actions";

export interface CategoryRow {
  id: number;
  name: string;
  kind: "expense" | "income";
  group: "needs" | "wants" | null;
  aliases: string;
  monthlyBudget: number | null;
  isFixed: boolean;
  dueDay: number | null;
  archived: boolean;
}

const LABEL_CLASS = "text-[13px] font-medium text-mute";

const INPUT_CLASS =
  "min-h-11 w-full rounded-xl border border-rule bg-card px-3 text-[15px] text-ink placeholder:text-faint outline-none focus:outline-2 focus:outline-violet focus:outline-offset-1";

const initialState: CategoryActionState = { ok: true };

function CategoryFormPanel({
  editing,
  onCancel,
}: {
  editing: CategoryRow | null;
  onCancel?: () => void;
}) {
  const [kind, setKind] = useState<"expense" | "income">(
    editing?.kind ?? "expense",
  );
  const [isFixed, setIsFixed] = useState<boolean>(editing?.isFixed ?? false);

  const boundAction = editing
    ? updateCategoryAction.bind(null, editing.id)
    : createCategoryAction;

  const [state, formAction, isPending] = useActionState(
    boundAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="flex flex-col gap-4 rounded-2xl border border-rule bg-card p-5"
    >
      <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
        {editing ? `Edit kategori: ${editing.name}` : "Tambah kategori baru"}
      </h2>

      {/* Keep monthlyBudget as a hidden field so the server action preserves existing DB values without showing it in the UI */}
      <input
        type="hidden"
        name="monthlyBudget"
        value={
          kind === "expense" && editing?.monthlyBudget != null
            ? String(editing.monthlyBudget)
            : ""
        }
      />

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`cat-name-${editing?.id ?? "new"}`}
          className={LABEL_CLASS}
        >
          Nama kategori
        </label>
        <input
          id={`cat-name-${editing?.id ?? "new"}`}
          name="name"
          type="text"
          required
          defaultValue={editing?.name ?? ""}
          placeholder="Contoh: Kopi, Buku, Bonus"
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`cat-kind-${editing?.id ?? "new"}`}
            className={LABEL_CLASS}
          >
            Jenis
          </label>
          <select
            id={`cat-kind-${editing?.id ?? "new"}`}
            name="kind"
            value={kind}
            onChange={(e) => {
              const nextKind = e.target.value as "expense" | "income";
              setKind(nextKind);
              if (nextKind !== "expense") {
                setIsFixed(false);
              }
            }}
            className={INPUT_CLASS}
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
        </div>

        {kind === "expense" ? (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`cat-group-${editing?.id ?? "new"}`}
              className={LABEL_CLASS}
            >
              Kelompok
            </label>
            <select
              id={`cat-group-${editing?.id ?? "new"}`}
              name="group"
              defaultValue={editing?.group ?? "needs"}
              className={INPUT_CLASS}
            >
              <option value="needs">Kebutuhan</option>
              <option value="wants">Keinginan</option>
            </select>
          </div>
        ) : (
          <input type="hidden" name="group" value="" />
        )}
      </div>

      {kind === "expense" ? (
        <div className="flex flex-col gap-2.5">
          <label
            htmlFor={`cat-fixed-${editing?.id ?? "new"}`}
            className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-ink"
          >
            <input
              id={`cat-fixed-${editing?.id ?? "new"}`}
              name="isFixed"
              type="checkbox"
              value="1"
              checked={isFixed}
              onChange={(e) => setIsFixed(e.target.checked)}
              className="h-4 w-4 rounded border-rule accent-violet"
            />
            <span>Tagihan tetap (dibayar tiap bulan)</span>
          </label>

          {isFixed ? (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={`cat-due-day-${editing?.id ?? "new"}`}
                className={LABEL_CLASS}
              >
                Jatuh tempo tanggal
              </label>
              <input
                id={`cat-due-day-${editing?.id ?? "new"}`}
                name="dueDay"
                type="number"
                min={1}
                max={31}
                step={1}
                inputMode="numeric"
                defaultValue={
                  editing?.dueDay != null ? String(editing.dueDay) : ""
                }
                placeholder="1–31 (opsional)"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`cat-aliases-${editing?.id ?? "new"}`}
          className={LABEL_CLASS}
        >
          Alias (pisahkan dengan koma)
        </label>
        <input
          id={`cat-aliases-${editing?.id ?? "new"}`}
          name="aliases"
          type="text"
          defaultValue={editing?.aliases ?? ""}
          placeholder="Contoh: kopi, cafe, ngopi"
          className={INPUT_CLASS}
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

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={isPending}
          className="min-h-11 w-full cursor-pointer rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 disabled:cursor-wait disabled:opacity-60 sm:order-2 sm:flex-[2]"
        >
          {isPending
            ? "Menyimpan..."
            : editing
              ? "Simpan kategori"
              : "Tambah kategori"}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 w-full cursor-pointer rounded-xl border border-rule bg-card px-4 text-sm font-semibold text-ink transition-colors hover:border-faint sm:order-1 sm:flex-1"
          >
            Tutup
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const editing = categories.find((c) => c.id === editingId) ?? null;

  const expenseActive = categories.filter(
    (c) => !c.archived && c.kind === "expense",
  );
  const incomeActive = categories.filter(
    (c) => !c.archived && c.kind === "income",
  );
  const archived = categories.filter((c) => c.archived);

  function handleArchiveToggle(cat: CategoryRow) {
    setArchiveError(null);
    startTransition(async () => {
      const res = await toggleArchiveCategoryAction(cat.id, !cat.archived);
      if (!res.ok && res.error) {
        setArchiveError(res.error);
      }
    });
  }

  function renderSection(title: string, items: CategoryRow[]) {
    if (items.length === 0) return null;
    return (
      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[20px] leading-tight font-extrabold tracking-[-0.01em] text-ink">
            {title}
          </h2>
          <span className="text-xs font-medium text-mute">
            {items.length} kategori
          </span>
        </div>

        <div className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-card">
          {items.map((cat) => {
            const isEditing = editingId === cat.id;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`truncate text-[15px] font-bold ${
                        cat.archived ? "text-mute" : "text-ink"
                      }`}
                    >
                      {cat.name}
                    </p>
                    {cat.isFixed ? (
                      <span className="inline-flex items-center rounded-full bg-sun-tint px-2.5 py-0.5 text-[11px] font-semibold text-sun-ink">
                        {cat.dueDay !== null
                          ? `Tagihan tetap · tgl ${cat.dueDay}`
                          : "Tagihan tetap"}
                      </span>
                    ) : null}
                    {cat.archived ? (
                      <span className="inline-flex items-center rounded-full border border-rule bg-paper px-2.5 py-0.5 text-[11px] font-semibold text-mute">
                        arsip
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-mute">
                    {cat.kind === "expense"
                      ? cat.group === "needs"
                        ? "Kebutuhan"
                        : "Keinginan"
                      : "Pemasukan"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : cat.id)}
                    className={`min-h-10 cursor-pointer rounded-xl px-3 text-xs font-semibold transition-colors ${
                      isEditing
                        ? "bg-ink text-paper"
                        : "border border-rule bg-card text-ink hover:border-faint"
                    }`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleArchiveToggle(cat)}
                    className="min-h-10 cursor-pointer rounded-xl border border-rule bg-card px-3 text-xs font-semibold text-mute transition-colors hover:border-faint hover:text-ink disabled:opacity-60"
                  >
                    {cat.archived ? "Aktifkan" : "Arsip"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
      <div className="lg:sticky lg:top-8 lg:order-2">
        <CategoryFormPanel
          key={editing ? `edit-${editing.id}` : "create"}
          editing={editing}
          onCancel={editing ? () => setEditingId(null) : undefined}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-6 lg:order-1">
        {archiveError ? (
          <p
            role="alert"
            className="rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-[13px] font-medium text-jebol-ink"
          >
            {archiveError}
          </p>
        ) : null}

        {renderSection("Pengeluaran", expenseActive)}
        {renderSection("Pemasukan", incomeActive)}
        {renderSection("Diarsipkan", archived)}
      </div>
    </div>
  );
}
