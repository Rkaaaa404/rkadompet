import { Missions } from "@/components/ringkasan/missions";
import {
  monthNameId,
  shortMonthNameId,
} from "@/components/ringkasan/format";
import { Stamp } from "@/components/stamp";
import { db } from "@/db";
import { reviewWeekStreak } from "@/lib/insights";
import { allowancePlan, hematRecord, savingsMission } from "@/lib/ledger";
import { monthOf, todayJakarta } from "@/lib/money";
import { loadLedger } from "@/lib/services/ledger-data";
import { getSettings } from "@/lib/services/settings";
import { reviewDatesJakarta } from "@/lib/services/transactions";

export function SidebarGame() {
  const today = todayJakarta();
  const currentMonth = monthOf(today);
  const settings = getSettings(db);
  const ledger = loadLedger(db);

  const plan = allowancePlan(
    currentMonth,
    today,
    settings,
    ledger.categories,
    ledger.txns,
  );
  const record = hematRecord(
    currentMonth,
    today,
    settings,
    ledger.categories,
    ledger.txns,
  );
  const savingsStatus = savingsMission(plan);
  const reviewStreak = reviewWeekStreak(reviewDatesJakarta(db), today);

  let firstTxnDate: string | null = null;
  for (const txn of ledger.txns) {
    if (firstTxnDate === null || txn.occurredOn < firstTxnDate) {
      firstTxnDate = txn.occurredOn;
    }
  }

  const counts = { hemat: 0, pas: 0, jebol: 0 };
  if (firstTxnDate !== null) {
    for (const day of plan.days) {
      if (
        day.stamp !== null &&
        day.date < today &&
        day.date >= firstTxnDate
      ) {
        counts[day.stamp] += 1;
      }
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <section
        aria-labelledby="sidebar-stamps-heading"
        className="rounded-2xl bg-navy-2 p-4"
      >
        <h2
          id="sidebar-stamps-heading"
          className="font-display text-[13px] leading-tight font-extrabold text-sun"
        >
          Cap {monthNameId(currentMonth)}
        </h2>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="flex flex-col items-center">
            <Stamp
              kind="hemat"
              size={44}
              value={String(counts.hemat)}
              tone="navy"
              label={`${counts.hemat} hari hemat`}
            />
            <span className="mt-1.5 text-[10px] font-bold tracking-[0.06em] text-on-navy">
              HEMAT
            </span>
          </div>

          <div className="flex flex-col items-center">
            <Stamp
              kind="pas"
              size={44}
              value={String(counts.pas)}
              tone="navy"
              label={`${counts.pas} hari pas`}
            />
            <span className="mt-1.5 text-[10px] font-bold tracking-[0.06em] text-on-navy">
              PAS
            </span>
          </div>

          <div className="flex flex-col items-center">
            <Stamp
              kind="jebol"
              size={44}
              value={String(counts.jebol)}
              tone="navy"
              label={`${counts.jebol} hari jebol`}
            />
            <span className="mt-1.5 text-[10px] font-bold tracking-[0.06em] text-on-navy">
              JEBOL
            </span>
          </div>
        </div>

        {record !== null ? (
          <p className="mt-3 text-[11px] leading-snug text-on-navy">
            Rekor kamu: {record.hemat}× HEMAT ({shortMonthNameId(record.month)})
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="sidebar-missions-heading"
        className="rounded-2xl bg-navy-2 p-4"
      >
        <h2
          id="sidebar-missions-heading"
          className="font-display text-[13px] leading-tight font-extrabold text-sun"
        >
          Misi bulan ini
        </h2>

        <div className="mt-3">
          <Missions
            plan={plan}
            savingsStatus={savingsStatus}
            reviewStreak={reviewStreak}
            tone="navy"
            compact
          />
        </div>
      </section>
    </div>
  );
}
