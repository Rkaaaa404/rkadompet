import { ReviewAllButton } from "@/components/ringkasan/review-all-button";
import type { ReviewDotState } from "@/lib/transaction-filters";

export interface TransaksiReviewStripProps {
  count: number;
  dots: readonly ReviewDotState[];
}

export function TransaksiReviewStrip({
  count,
  dots,
}: TransaksiReviewStripProps) {
  if (count <= 0) {
    return null;
  }

  return (
    <section
      aria-label="Transaksi belum dicap"
      className="flex items-center justify-between gap-3 rounded-2xl bg-violet px-4 py-3.5 text-on-violet"
    >
      <div className="min-w-0">
        <p className="font-display text-[15px] leading-snug font-extrabold text-on-violet">
          {count} lagi belum kamu cap
        </p>
        {dots.length > 0 ? (
          <div
            aria-hidden="true"
            className="mt-2 flex items-center gap-1.5"
          >
            {dots.map((dot, idx) =>
              dot === "stamped" ? (
                <span
                  key={idx}
                  className="h-2.5 w-2.5 rounded-full bg-sun"
                />
              ) : (
                <span
                  key={idx}
                  className="h-2.5 w-2.5 rounded-full border-[1.5px] border-on-violet/80"
                />
              ),
            )}
          </div>
        ) : null}
      </div>
      <div className="shrink-0">
        <ReviewAllButton />
      </div>
    </section>
  );
}
