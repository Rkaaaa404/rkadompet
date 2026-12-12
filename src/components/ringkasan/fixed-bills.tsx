import Link from "next/link";
import { Stamp } from "@/components/stamp";
import type { FixedBill } from "@/lib/ledger";
import { formatRb } from "@/lib/money";
import { dayNumberOf, formatPlainIDR, shortMonthNameId } from "./format";

export interface FixedBillsProps {
  month: string;
  bills: readonly FixedBill[];
  fixedTotal: number;
}

function billStatusMeta(
  bill: FixedBill,
  shortMonth: string,
): { text: string; className: string } {
  if (bill.status === "paid") {
    const paidDay = bill.paidOn ? dayNumberOf(bill.paidOn) : null;
    return {
      text: paidDay !== null ? `lunas tgl ${paidDay}` : "lunas",
      className: "text-xs text-mute",
    };
  }
  if (bill.status === "overdue") {
    return {
      text:
        bill.dueDay !== null
          ? `telat, jatuh tempo ${bill.dueDay}`
          : "telat dibayar",
      className: "text-xs font-bold text-jebol-ink",
    };
  }
  return {
    text:
      bill.dueDay !== null
        ? `jatuh tempo ${bill.dueDay} ${shortMonth}`
        : "belum dibayar",
    className: "text-xs font-bold text-pas-ink",
  };
}

function formatBillAmount(bill: FixedBill): string {
  const val = bill.status === "paid" ? bill.paid : bill.expected;
  if (val <= 0) {
    return "–";
  }
  return bill.estimated ? `≈${formatPlainIDR(val)}` : formatPlainIDR(val);
}

export function FixedBills({ month, bills, fixedTotal }: FixedBillsProps) {
  const shortMonth = shortMonthNameId(month);
  const paidCount = bills.filter((b) => b.status === "paid").length;

  return (
    <section
      id="tagihan"
      aria-labelledby="fixed-bills-heading"
      className="scroll-mt-4"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="fixed-bills-heading"
          className="inline-flex items-center gap-2 font-display text-[17px] leading-tight font-extrabold tracking-[-0.01em] text-slate"
        >
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate"
          />
          <span>Tagihan tetap</span>
        </h2>

        {bills.length > 0 ? (
          <p className="text-xs font-medium tabular-nums text-mute">
            {paidCount}/{bills.length} lunas · {formatRb(fixedTotal)}
          </p>
        ) : null}
      </div>

      {bills.length === 0 ? (
        <p className="rounded-xl border border-rule bg-card px-4 py-3.5 text-sm text-mute">
          Belum ada tagihan tetap. Tandai kategori langganan sebagai tagihan
          tetap di{" "}
          <Link
            href="/categories"
            className="font-semibold text-violet underline-offset-2 hover:underline"
          >
            Kategori
          </Link>
          .
        </p>
      ) : (
        <>
          {/* Phone rows */}
          <ul className="divide-y divide-rule border-t border-b border-rule lg:hidden">
            {bills.map((bill) => {
              const status = billStatusMeta(bill, shortMonth);
              const amountStr = formatBillAmount(bill);
              const isPaid = bill.status === "paid";

              return (
                <li
                  key={bill.categoryId}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-ink">
                      {bill.name}
                    </p>
                    <p className={`mt-0.5 ${status.className}`}>{status.text}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`num text-[15px] ${
                        isPaid ? "text-ink" : "text-mute"
                      }`}
                    >
                      {amountStr}
                    </span>
                    <Stamp
                      kind={isPaid ? "check" : "pending"}
                      size={32}
                      label={
                        isPaid
                          ? `${bill.name} lunas`
                          : `${bill.name} belum dibayar`
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Laptop tickets in a row */}
          <ul className="hidden gap-3 lg:grid lg:grid-cols-2 xl:grid-cols-4">
            {bills.map((bill) => {
              const status = billStatusMeta(bill, shortMonth);
              const amountStr = formatBillAmount(bill);
              const isPaid = bill.status === "paid";

              return (
                <li
                  key={bill.categoryId}
                  className={`flex flex-col justify-between gap-2 rounded-xl p-3.5 ${
                    isPaid
                      ? "border border-rule bg-card"
                      : "border border-dashed border-pas bg-sun-tint/40"
                  }`}
                >
                  <p className="truncate text-[13px] font-bold text-ink">
                    {bill.name}
                  </p>
                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={`num text-[15px] leading-tight ${
                          isPaid ? "text-ink" : "text-mute"
                        }`}
                      >
                        {amountStr}
                      </p>
                      <p className={`mt-0.5 leading-snug ${status.className}`}>
                        {status.text}
                      </p>
                    </div>
                    <Stamp
                      kind={isPaid ? "check" : "pending"}
                      size={30}
                      label={
                        isPaid
                          ? `${bill.name} lunas`
                          : `${bill.name} belum dibayar`
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
