import { formatPlainIDR } from "@/components/ringkasan/format";
import { formatHeroIDR } from "./format";

export interface TotalCardProps {
  total: number;
  className?: string;
}

export function TotalCard({ total, className }: TotalCardProps) {
  return (
    <section
      aria-label="Total kekayaan bersih"
      className={`rounded-2xl bg-navy p-5 text-white shadow-[0_2px_0_rgba(31,42,92,0.16)] lg:p-6 ${className ?? ""}`}
    >
      <p className="text-xs font-medium text-on-navy">Total</p>
      <p
        className={`num mt-1.5 text-[32px] leading-none tracking-[-0.03em] lg:text-[40px] ${
          total < 0 ? "text-jebol-light" : "text-white"
        }`}
      >
        {formatHeroIDR(total)}
      </p>
      <p className="mt-2.5 text-xs text-on-navy">
        likuid + investasi − utang
      </p>
    </section>
  );
}

export interface CompositionSplitProps {
  utang: number;
  likuid: number;
  investasi: number;
  className?: string;
}

export function CompositionSplit({
  utang,
  likuid,
  investasi,
  className,
}: CompositionSplitProps) {
  const absUtang = Math.abs(utang);
  const absLikuid = Math.abs(likuid);
  const absInvestasi = Math.abs(investasi);
  const totalAbs = absUtang + absLikuid + absInvestasi;

  const positiveSegments = [
    { key: "likuid", label: "Likuid", value: absLikuid, color: "bg-hemat" },
    {
      key: "investasi",
      label: "Investasi",
      value: absInvestasi,
      color: "bg-violet",
    },
  ].filter((seg) => seg.value > 0);

  const legendItems = [
    {
      key: "utang",
      label: "Utang",
      value: utang,
      dotClass: "bg-jebol",
      valueClass: utang < 0 ? "text-jebol-ink" : "text-ink",
    },
    {
      key: "likuid",
      label: "Likuid",
      value: likuid,
      dotClass: "bg-hemat",
      valueClass: likuid < 0 ? "text-jebol-ink" : "text-ink",
    },
    {
      key: "investasi",
      label: "Investasi",
      value: investasi,
      dotClass: "bg-violet",
      valueClass: investasi < 0 ? "text-jebol-ink" : "text-ink",
    },
  ];

  return (
    <section
      aria-labelledby="komposisi-heading"
      className={className}
    >
      <h2
        id="komposisi-heading"
        className="mb-2 font-display text-[20px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:sr-only"
      >
        Komposisi
      </h2>

      {/* Horizontal split bar */}
      <div className="pt-4">
        {totalAbs === 0 ? (
          <div
            aria-label="Komposisi kosong"
            className="h-6 w-full rounded-lg bg-rule"
          />
        ) : (
          <div
            role="img"
            aria-label={`Komposisi kekayaan: Utang ${formatPlainIDR(utang)}, Likuid ${formatPlainIDR(likuid)}, Investasi ${formatPlainIDR(investasi)}`}
            className="flex h-6 w-full items-center gap-1"
          >
            {absUtang > 0 ? (
              <div
                style={{ flex: `${absUtang} 1 0%` }}
                className="h-6 min-w-[8px] rounded-md border-[1.5px] border-jebol bg-jebol/15"
              />
            ) : null}

            <div className="relative flex h-6 shrink-0 items-center">
              <span
                aria-hidden="true"
                className={`absolute -top-4 text-[10px] leading-none font-bold tabular-nums text-ink ${
                  absUtang > 0 ? "left-1/2 -translate-x-1/2" : "left-0"
                }`}
              >
                0
              </span>
              <span
                aria-hidden="true"
                className="h-7 w-[1.5px] rounded-full bg-ink/80"
              />
            </div>

            {positiveSegments.map((seg) => (
              <div
                key={seg.key}
                style={{ flex: `${seg.value} 1 0%` }}
                className={`h-6 min-w-[8px] rounded-md ${seg.color}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Legend underneath */}
      <dl className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {legendItems.map((item) => (
          <div key={item.key} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[11px] font-bold text-ink">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
              />
              <span className="truncate">{item.label}</span>
            </dt>
            <dd
              className={`num mt-0.5 truncate text-[13px] leading-snug sm:text-[14px] ${item.valueClass}`}
            >
              {formatPlainIDR(item.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
