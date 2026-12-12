import { shortMonthNameId, monthNameId } from "@/components/ringkasan/format";
import { Stamp } from "@/components/stamp";
import type { RaporMonth } from "@/lib/insights";
import { formatRb } from "@/lib/money";
import { Panel } from "./panel";

const PLOT_H = 190;

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
      <span className={`h-2.5 w-2.5 rounded-[3px] ${className}`} />
      {label}
    </span>
  );
}

function ProjectedBadge({ value, label }: { value: string; label: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      width={40}
      height={40}
      viewBox="0 0 40 40"
      className="shrink-0"
    >
      <circle
        cx={20}
        cy={20}
        r={18.5}
        fill="none"
        stroke="var(--color-violet)"
        strokeWidth={1.6}
        strokeDasharray="3 3"
      />
      <text
        x={20}
        y={20}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--color-violet)"
        fontFamily="var(--font-stamp)"
        fontWeight={700}
        fontSize={12}
      >
        {value}
      </text>
    </svg>
  );
}

function Segment({
  height,
  className,
}: {
  height: number;
  className: string;
}) {
  if (height <= 0) {
    return null;
  }
  return (
    <div
      className={`w-full shrink-0 rounded-[5px] ${className}`}
      style={{ height }}
    />
  );
}

interface BarSegments {
  fixed: number;
  harian: number;
  tersisih: number;
  jebol: number;
}

function segmentsOf(m: RaporMonth): BarSegments {
  if (m.tersisih >= 0) {
    return {
      fixed: Math.max(0, m.fixed),
      harian: Math.max(0, m.harian),
      tersisih: m.tersisih,
      jebol: 0,
    };
  }
  const over = -m.tersisih;
  const harian = Math.max(0, m.harian);
  const harianBelow = Math.max(0, harian - over);
  return {
    fixed: Math.max(0, m.fixed),
    harian: harianBelow,
    tersisih: 0,
    jebol: harian - harianBelow,
  };
}

export interface RaporProps {
  rapor: readonly RaporMonth[];
  savingsFloor: number;
}

export function Rapor({ rapor, savingsFloor }: RaporProps) {
  const legend = (
    <div className="flex items-center gap-3.5">
      <LegendDot className="bg-slate" label="Tetap" />
      <LegendDot className="bg-violet" label="Harian" />
      <LegendDot className="bg-hemat" label="Tersisih" />
    </div>
  );

  if (rapor.length < 2) {
    return (
      <Panel id="rapor-heading" title="Rapor 6 bulan">
        <p className="rounded-xl border border-dashed border-rule px-4 py-6 text-center text-sm leading-relaxed text-mute">
          Rapornya muncul setelah 2 bulan pencatatan.
        </p>
      </Panel>
    );
  }

  const projectedMonth = rapor.find((m) => m.projected);
  let scale = 1;
  for (const m of rapor) {
    scale = Math.max(scale, m.base, m.fixed + m.harian);
  }
  const px = (value: number) =>
    value > 0 ? Math.max(2, Math.round((value * PLOT_H) / scale)) : 0;

  const capText =
    savingsFloor > 0
      ? `Cap = bulan itu berhasil menyisihkan \u2265 ${formatRb(savingsFloor)}.`
      : "Cap = bulan itu tidak minus.";

  return (
    <Panel id="rapor-heading" title="Rapor 6 bulan" aside={legend}>
      <p className="mb-4 text-[13px] leading-snug text-mute">
        {capText}
        {projectedMonth ? ` ${monthNameId(projectedMonth.month)} masih proyeksi.` : ""}
      </p>

      <ol className="flex items-start gap-1.5 lg:gap-3">
        {rapor.map((m) => {
          const seg = segmentsOf(m);
          const short = shortMonthNameId(m.month);
          const over = m.tersisih < 0 ? -m.tersisih : 0;
          const p = m.projected;
          return (
            <li
              key={m.month}
              className="flex min-w-0 flex-1 flex-col items-center"
            >
              <div className="flex h-11 items-center justify-center">
                {p ? (
                  <ProjectedBadge
                    value={formatRb(m.tersisih)}
                    label={`${short} proyeksi tersisih ${formatRb(m.tersisih)}`}
                  />
                ) : (
                  <Stamp
                    kind={m.stamp}
                    size={40}
                    value={formatRb(m.tersisih)}
                    label={`${short} cap ${m.stamp}, tersisih ${formatRb(m.tersisih)}`}
                  />
                )}
              </div>

              <div
                className="flex w-full flex-col items-center justify-end border-b-2 border-ink"
                style={{ height: PLOT_H + 20 }}
              >
                {over > 0 ? (
                  <span className="mb-1 text-[11px] leading-none font-bold whitespace-nowrap text-jebol-ink">
                    lebih {formatRb(over)}
                  </span>
                ) : null}
                <div className="flex w-full max-w-[50px] flex-col-reverse gap-0.5">
                  <Segment
                    height={px(seg.fixed)}
                    className={
                      p
                        ? "border-2 border-dashed border-slate bg-slate-tint"
                        : "bg-slate"
                    }
                  />
                  <Segment
                    height={px(seg.harian)}
                    className={
                      p
                        ? "border-2 border-dashed border-violet bg-violet-tint"
                        : "bg-violet"
                    }
                  />
                  <Segment
                    height={px(seg.tersisih)}
                    className={
                      p
                        ? "border-2 border-dashed border-hemat bg-hemat-tint"
                        : "bg-hemat"
                    }
                  />
                  <Segment
                    height={px(seg.jebol)}
                    className={
                      p
                        ? "border-2 border-dashed border-jebol bg-jebol/15"
                        : "bg-jebol"
                    }
                  />
                </div>
              </div>

              <p
                className={`mt-2 font-display text-[13px] leading-tight font-extrabold ${
                  p ? "text-violet" : "text-ink"
                }`}
              >
                {short}
              </p>
              <p className="mt-0.5 text-center text-[11px] leading-tight text-mute">
                {p ? "proyeksi" : `masuk ${formatRb(m.base)}`}
              </p>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
