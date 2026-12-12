import Link from "next/link";
import { Panel } from "./panel";
import { MINUS, linkHref } from "./format";
import { pctChange, type SamePeriodGroups } from "@/lib/insights";
import type { PeriodComparison } from "@/lib/ledger";
import { formatRb } from "@/lib/money";

interface ChangeRow {
  key: string;
  name: string;
  current: number;
  previous: number;
}

type Tone = "hemat" | "pas" | "jebol";

const TONE_BAR: Record<Tone, string> = {
  hemat: "bg-hemat",
  pas: "bg-pas",
  jebol: "bg-jebol",
};

const TONE_TEXT: Record<Tone, string> = {
  hemat: "text-hemat-ink",
  pas: "text-pas-ink",
  jebol: "text-jebol-ink",
};

function ArrowIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3"
      aria-hidden="true"
    >
      {direction === "left" ? (
        <path d="M10 6H2.5M5.5 3L2.5 6l3 3" />
      ) : (
        <path d="M2 6h7.5M6.5 3l3 3-3 3" />
      )}
    </svg>
  );
}

function ChangeLine({ row, maxAbs }: { row: ChangeRow; maxAbs: number }) {
  const delta = row.current - row.previous;
  const same = formatRb(row.current) === formatRb(row.previous);
  const isNew = row.previous === 0 && row.current > 0;
  const pct = pctChange(row.current, row.previous);

  let tone: Tone = "hemat";
  if (delta > 0) {
    tone = isNew || (pct !== null && pct > 20) ? "jebol" : "pas";
  }

  const widthPct = maxAbs > 0 ? Math.round((Math.abs(delta) * 46) / maxAbs) : 0;

  let figure: string | null = null;
  if (!same) {
    const sign = delta > 0 ? "+" : MINUS;
    const amount = `${sign}${formatRb(Math.abs(delta))}`;
    if (isNew) {
      figure = `${amount} (baru)`;
    } else if (pct !== null) {
      figure = `${amount} (${delta > 0 ? "+" : pct < 0 ? MINUS : ""}${Math.abs(pct)}%)`;
    } else {
      figure = amount;
    }
  }

  return (
    <li className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-3 border-b border-rule py-2.5 last:border-b-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">{row.name}</p>
        <p className="text-[11px] text-mute">{formatRb(row.current)}</p>
      </div>

      <div className="relative h-5" aria-hidden="true">
        <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-ink" />
        {same ? (
          <span className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-faint" />
        ) : delta < 0 ? (
          <span
            className={`absolute top-1/2 right-1/2 mr-[3px] h-3 -translate-y-1/2 rounded-l-[4px] ${TONE_BAR.hemat}`}
            style={{ width: `${Math.max(widthPct, 2)}%` }}
          />
        ) : (
          <span
            className={`absolute top-1/2 left-1/2 ml-[3px] h-3 -translate-y-1/2 rounded-r-[4px] ${TONE_BAR[tone]}`}
            style={{ width: `${Math.max(widthPct, 2)}%` }}
          />
        )}
      </div>

      <p
        className={`num min-w-[6.5rem] text-right text-[13px] leading-tight ${
          same ? "font-semibold text-mute" : TONE_TEXT[tone]
        }`}
      >
        {same ? "sama" : figure}
      </p>
    </li>
  );
}

export interface PalingBerubahProps {
  month: string;
  lihat: "kategori" | "kelompok";
  comparison: readonly PeriodComparison[];
  groups: SamePeriodGroups;
  /** e.g. "1–12 Nov" */
  periodLabel: string;
}

export function PalingBerubah({
  month,
  lihat,
  comparison,
  groups,
  periodLabel,
}: PalingBerubahProps) {
  let rows: ChangeRow[];
  if (lihat === "kelompok") {
    rows = [
      { key: "needs", name: "Kebutuhan", ...groups.needs },
      { key: "wants", name: "Keinginan", ...groups.wants },
    ];
  } else {
    rows = comparison.map((c) => ({
      key: `c${c.categoryId}`,
      name: c.name,
      current: c.current,
      previous: c.previous,
    }));
    if (groups.fixed.current !== 0 || groups.fixed.previous !== 0) {
      rows.push({ key: "fixed", name: "Tagihan tetap", ...groups.fixed });
    }
    rows.sort(
      (a, b) =>
        Math.abs(b.current - b.previous) - Math.abs(a.current - a.previous) ||
        b.current - a.current,
    );
    rows = rows.slice(0, 6);
  }

  let maxAbs = 0;
  for (const row of rows) {
    maxAbs = Math.max(maxAbs, Math.abs(row.current - row.previous));
  }

  const segment = (target: "kategori" | "kelompok", label: string) => {
    const active = lihat === target;
    return (
      <Link
        href={linkHref(month, target)}
        aria-current={active ? "true" : undefined}
        scroll={false}
        className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-bold transition-colors ${
          active ? "bg-ink text-paper" : "text-mute hover:text-ink"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <Panel
      id="berubah-heading"
      title="Paling berubah"
      aside={
        <nav
          aria-label="Tampilan perbandingan"
          className="inline-flex items-center rounded-full border border-rule bg-card p-0.5"
        >
          {segment("kategori", "Kategori")}
          {segment("kelompok", "Kebutuhan \u00b7 Keinginan")}
        </nav>
      }
    >
      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-rule px-4 py-6 text-center text-sm leading-relaxed text-mute">
          Belum ada belanja untuk dibandingkan dengan bulan lalu.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-3 pb-1 text-[11px] font-medium text-mute">
            <span />
            <span className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-hemat-ink">
                <ArrowIcon direction="left" />
                turun
              </span>
              <span className="inline-flex items-center gap-1 text-jebol-ink">
                naik
                <ArrowIcon direction="right" />
              </span>
            </span>
            <span className="min-w-[6.5rem] text-right">vs {periodLabel}</span>
          </div>
          <ul>
            {rows.map((row) => (
              <ChangeLine key={row.key} row={row} maxAbs={maxAbs} />
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
