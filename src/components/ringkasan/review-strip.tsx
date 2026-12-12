import type { TransactionListItem } from "@/lib/services/transactions";
import { ReviewAllButton } from "./review-all-button";

export interface ReviewStripProps {
  count: number;
  items: readonly TransactionListItem[];
  variant: "phone" | "laptop";
}

function summarizeItems(
  items: readonly TransactionListItem[],
  totalCount: number,
): string {
  const names = items
    .slice(0, 3)
    .map((item) => item.note.trim() || item.categoryName || "Transaksi");
  if (names.length === 0) {
    return "dari Telegram, belum kamu cap";
  }
  const rest = totalCount - names.length;
  const joined = names.join(", ");
  return rest > 0 ? `${joined}, +${rest} · belum dicap` : `${joined} · belum dicap`;
}

export function ReviewStrip({ count, items, variant }: ReviewStripProps) {
  if (count <= 0) {
    return null;
  }

  const isLaptop = variant === "laptop";

  return (
    <div
      className={`items-center justify-between gap-4 rounded-2xl bg-violet px-4 py-3.5 text-on-violet ${
        isLaptop ? "flex min-w-[360px] max-w-[520px]" : "flex lg:hidden"
      }`}
    >
      <div className="min-w-0">
        <p className="font-display text-[15px] leading-snug font-extrabold text-on-violet">
          {count} transaksi baru
        </p>
        <p className="mt-0.5 truncate text-xs text-violet-tint">
          {isLaptop
            ? summarizeItems(items, count)
            : "dari Telegram, belum kamu cap"}
        </p>
      </div>
      <div className="shrink-0">
        <ReviewAllButton />
      </div>
    </div>
  );
}
