import { Stamp, type StampKind, type StampTone } from "@/components/stamp";
import type { AllowancePlan, SavingsMissionStatus } from "@/lib/ledger";
import { formatRb } from "@/lib/money";

export interface MissionsProps {
  plan: AllowancePlan;
  savingsStatus: SavingsMissionStatus;
  reviewStreak: number;
  tone: StampTone;
  compact?: boolean;
}

function ProgressDots({
  total,
  filled,
  tone,
  compact,
}: {
  total: number;
  filled: number;
  tone: StampTone;
  compact?: boolean;
}) {
  const clamped = Math.max(0, Math.min(total, filled));
  const emptyClass = tone === "navy" ? "bg-on-navy/30" : "bg-faint/45";
  const sizeClass = compact ? "h-2 w-2" : "h-2.5 w-2.5";

  return (
    <div
      aria-hidden="true"
      className={`mt-1.5 flex items-center ${compact ? "gap-1" : "gap-1.5"}`}
    >
      {Array.from({ length: total }, (_, idx) => (
        <span
          key={idx}
          className={`${sizeClass} rounded-full ${
            idx < clamped ? "bg-sun" : emptyClass
          }`}
        />
      ))}
    </div>
  );
}

export function Missions({
  plan,
  savingsStatus,
  reviewStreak,
  tone,
  compact = false,
}: MissionsProps) {
  const savingsBadge: { kind: StampKind; word: string; line: string } =
    savingsStatus === "aman"
      ? {
          kind: "hemat",
          word: "AMAN",
          line:
            plan.currentDaily !== null
              ? `aman kalau jatah ${formatRb(plan.currentDaily)}/hari dijaga`
              : "aman sampai akhir bulan",
        }
      : savingsStatus === "jaga"
        ? {
            kind: "pas",
            word: "JAGA",
            line:
              plan.currentDaily !== null
                ? `jatah tinggal ${formatRb(plan.currentDaily)}/hari, rem dulu ya`
                : "rem dulu ya, tabungan hampir kepakai",
          }
        : {
            kind: "jebol",
            word: "JEBOL",
            line: "uang bulan ini sudah lewat, tabungan kepakai",
          };

  const streakCapped = Math.min(plan.hematStreak, 7);
  const streakLine =
    plan.hematStreak >= 7
      ? "Mantap, 7 hari beruntun"
      : `${plan.hematStreak} dari 7 · lanjut hari ini`;

  const reviewLine =
    reviewStreak === 0 ? "Mulai minggu ini" : `${reviewStreak} minggu beruntun`;

  const isNavy = tone === "navy";
  const titleClass = isNavy
    ? "text-[13px] leading-snug font-bold text-white"
    : "text-[15px] leading-snug font-bold text-ink";
  const subClass = isNavy
    ? "mt-0.5 text-[11px] leading-snug text-on-navy"
    : "mt-0.5 text-xs leading-snug text-mute";

  const rows = [
    {
      id: "savings",
      kind: savingsBadge.kind,
      word: savingsBadge.word,
      label: `Status tabungan: ${savingsBadge.word}`,
      title: `Sisihkan ${formatRb(plan.savingsFloor)} bulan ini`,
      line: savingsBadge.line,
      dots: null as { total: number; filled: number } | null,
    },
    {
      id: "streak",
      kind: "hemat" as StampKind,
      word: `${streakCapped}/7`,
      label: `${streakCapped} dari 7 hari hemat beruntun`,
      title: "7 hari HEMAT beruntun",
      line: streakLine,
      dots: { total: 7, filled: streakCapped },
    },
    {
      id: "review",
      kind: "hemat" as StampKind,
      word: "RAJIN",
      label: `Cek transaksi mingguan: ${reviewLine}`,
      title: "Cek transaksi tiap minggu",
      line: reviewLine,
      dots: { total: 8, filled: Math.min(reviewStreak, 8) },
    },
  ];

  const listClass = isNavy
    ? compact
      ? "flex flex-col gap-3.5"
      : "flex flex-col gap-4"
    : "divide-y divide-rule rounded-2xl border border-rule bg-card px-4";

  const itemClass = isNavy
    ? "flex items-start gap-3"
    : compact
      ? "flex items-center gap-3 py-3"
      : "flex items-center gap-3.5 py-3.5";

  return (
    <ul className={listClass}>
      {rows.map((row) => (
        <li key={row.id} className={itemClass}>
          <Stamp
            kind={row.kind}
            size={44}
            word={row.word}
            tone={tone}
            label={row.label}
          />
          <div className="min-w-0 flex-1">
            <p className={titleClass}>{row.title}</p>
            <p className={subClass}>{row.line}</p>
            {row.dots ? (
              <ProgressDots
                total={row.dots.total}
                filled={row.dots.filled}
                tone={tone}
                compact={compact}
              />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
