import type { LeaksResult } from "@/lib/insights";
import { formatPlainIDR } from "@/components/ringkasan/format";
import { formatRb } from "@/lib/money";
import { Panel } from "./panel";

const MAX_DOTS = 12;

export interface RecehanProps {
  leaks: LeaksResult;
}

export function Recehan({ leaks }: RecehanProps) {
  const { items, feesTotal } = leaks;

  return (
    <Panel id="recehan-heading" title="Recehan yang numpuk">
      <p className="-mt-1 mb-2 text-xs leading-snug text-mute">
        transaksi ≤ 50rb yang terulang 4× atau lebih bulan ini
      </p>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-rule px-4 py-6 text-center text-sm leading-relaxed text-mute">
          Tidak ada recehan yang numpuk bulan ini.
        </p>
      ) : (
        <ul>
          {items.map((item) => (
            <li
              key={item.categoryId}
              className={`flex items-start justify-between gap-3 border-b border-rule py-3 ${
                feesTotal > 0 ? "" : "last:border-b-0"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">
                  {item.name}
                </p>
                <div
                  className="mt-1.5 flex flex-wrap gap-1"
                  aria-hidden="true"
                >
                  {Array.from(
                    { length: Math.min(item.count, MAX_DOTS) },
                    (_, i) => (
                      <span
                        key={i}
                        className="h-2 w-2 rounded-full bg-pas"
                      />
                    ),
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="num text-[17px] leading-tight text-ink">
                  {formatPlainIDR(item.total)}
                </p>
                <p className="mt-0.5 text-[11px] text-mute">
                  {item.count}× · rata-rata{" "}
                  {formatRb(Math.floor(item.total / item.count))}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {feesTotal > 0 ? (
        <div className="flex items-start justify-between gap-3 pt-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Biaya admin</p>
            <p className="mt-0.5 text-[11px] text-mute">
              biaya transfer antar bank
            </p>
          </div>
          <p className="num shrink-0 text-[17px] leading-tight text-mute">
            {formatPlainIDR(feesTotal)}
          </p>
        </div>
      ) : null}
    </Panel>
  );
}
