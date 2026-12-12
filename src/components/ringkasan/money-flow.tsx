import {
  flowLayout,
  type FlowBand,
  type FlowCategoryInput,
  type FlowGroupKey,
} from "@/lib/flow-layout";
import {
  lastDayOfMonth,
  type FixedBill,
  type FlowBreakdown,
  type PeriodComparison,
} from "@/lib/ledger";
import { formatIDR, formatRb, monthOf } from "@/lib/money";
import { dayNumberOf, formatPlainIDR, shortMonthNameId } from "./format";

export interface MoneyFlowProps {
  month: string;
  today: string;
  flow: FlowBreakdown;
  harianRows: readonly FlowCategoryInput[];
  fixedBills: readonly FixedBill[];
  daysLeft: number;
  currentDaily: number | null;
  prevShortMonth: string;
  comparison: readonly PeriodComparison[];
  transfersTotal: number;
}

interface GroupVisual {
  label: string;
  fill: string;
  linkOpacity: number;
  dotClass: string;
  blockClass: string;
  labelClass: string;
  href: string;
}

const GROUP_VISUAL: Record<FlowGroupKey, GroupVisual> = {
  tetap: {
    label: "Tetap",
    fill: "var(--color-slate)",
    linkOpacity: 0.35,
    dotClass: "bg-slate",
    blockClass: "bg-slate",
    labelClass: "text-slate",
    href: "#tagihan",
  },
  harian: {
    label: "Harian",
    fill: "var(--color-violet)",
    linkOpacity: 0.35,
    dotClass: "bg-violet",
    blockClass: "bg-violet",
    labelClass: "text-violet",
    href: "#harian",
  },
  nabung: {
    label: "Nabung",
    fill: "var(--color-hemat)",
    linkOpacity: 0.35,
    dotClass: "bg-hemat",
    blockClass: "bg-hemat",
    labelClass: "text-hemat-ink",
    href: "#alur",
  },
  jatahSisa: {
    label: "Jatah sisa",
    fill: "var(--color-sun)",
    linkOpacity: 0.45,
    dotClass: "bg-sun",
    blockClass: "bg-sun",
    labelClass: "text-sun-ink",
    href: "#alur",
  },
  lebih: {
    label: "Lebih",
    fill: "var(--color-jebol)",
    linkOpacity: 0.35,
    dotClass: "bg-jebol",
    blockClass: "bg-jebol",
    labelClass: "text-jebol-ink",
    href: "#harian",
  },
};

function truncateLabel(text: string, maxChars = 14): string {
  return text.length > maxChars ? `${text.slice(0, maxChars)}…` : text;
}

function bezierRibbon(
  x0: number,
  y0Top: number,
  y0Bot: number,
  x1: number,
  y1Top: number,
  y1Bot: number,
): string {
  const mx = (x0 + x1) / 2;
  return [
    `M ${x0.toFixed(2)} ${y0Top.toFixed(2)}`,
    `C ${mx.toFixed(2)} ${y0Top.toFixed(2)}, ${mx.toFixed(2)} ${y1Top.toFixed(2)}, ${x1.toFixed(2)} ${y1Top.toFixed(2)}`,
    `L ${x1.toFixed(2)} ${y1Bot.toFixed(2)}`,
    `C ${mx.toFixed(2)} ${y1Bot.toFixed(2)}, ${mx.toFixed(2)} ${y0Bot.toFixed(2)}, ${x0.toFixed(2)} ${y0Bot.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function isSpike(item: PeriodComparison): boolean {
  return (
    (item.previous > 0 && item.delta * 5 > item.previous) ||
    (item.previous === 0 && item.current > 0)
  );
}

interface ColCNode {
  id: string;
  groupKey: FlowGroupKey;
  barY: number;
  barH: number;
  cy: number;
  sourceTop: number;
  sourceBot: number;
  name: string;
  amount: number;
  statusText?: string;
  statusColor?: string;
  statusBold?: boolean;
  deltaDir?: "up" | "down";
}

export function MoneyFlow({
  month,
  today,
  flow,
  harianRows,
  fixedBills,
  daysLeft,
  currentDaily,
  prevShortMonth,
  comparison,
  transfersTotal,
}: MoneyFlowProps) {
  const currentMonth = monthOf(today);
  const isPastMonth = month < currentMonth;
  const shortMonth = shortMonthNameId(month);
  const cutoffDay =
    month === currentMonth
      ? dayNumberOf(today)
      : dayNumberOf(lastDayOfMonth(month));
  const periodLabel = `1–${cutoffDay} ${shortMonth}`;

  const laptopLayout = flowLayout(flow, harianRows, {
    height: 216,
    minBand: 14,
  });

  if (laptopLayout.bands.length === 0) {
    return (
      <section
        id="alur"
        aria-labelledby="money-flow-heading"
        className="scroll-mt-4"
      >
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="money-flow-heading"
            className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
          >
            Ke mana uangmu
          </h2>
          <p className="text-xs font-medium tabular-nums text-mute">
            {periodLabel}
          </p>
        </div>
        <p className="rounded-xl border border-rule bg-card px-4 py-4 text-sm text-mute">
          Belum ada uang yang keluar bulan ini.
        </p>
      </section>
    );
  }

  // Fixed bills aggregates
  const paidCount = fixedBills.filter((b) => b.status === "paid").length;
  let unpaidFixed = 0;
  for (const bill of fixedBills) {
    if (bill.status !== "paid") {
      unpaidFixed += bill.expected;
    }
  }

  // Comparison lookup by category name
  const comparisonByName = new Map<string, PeriodComparison>();
  for (const item of comparison) {
    if (!comparisonByName.has(item.name)) {
      comparisonByName.set(item.name, item);
    }
  }

  // --- Laptop Sankey geometry ---
  const SVG_WIDTH = 620;
  const COL_A_X = 100;
  const COL_B_X = 204;
  const COL_C_X = 308;
  const BAR_W = 10;
  const RIGHT_NAME_X = 328;
  const RIGHT_AMT_X = 524;
  const RIGHT_STATUS_X = 532;
  const TOP_PAD = 14;
  const BOTTOM_PAD = 14;
  const GROUP_GAP = 14;
  const CAT_GAP = 5;
  const CAT_MIN_SLOT = 18;
  const NODE_MIN_SLOT = 20;

  const bands = laptopLayout.bands;
  const aTotalH = bands.reduce((sum, b) => sum + b.h, 0);
  const bTotalH = aTotalH + Math.max(0, bands.length - 1) * GROUP_GAP;

  // Build Column B positions relative to 0
  const bPosByKey = new Map<FlowGroupKey, { y: number; h: number }>();
  bands.forEach((band, idx) => {
    bPosByKey.set(band.key, { y: band.y + idx * GROUP_GAP, h: band.h });
  });

  // Build Column C nodes relative to 0
  const rawCNodes: ColCNode[] = [];
  let cCursor = 0;

  bands.forEach((band, idx) => {
    if (idx > 0) {
      cCursor += GROUP_GAP;
    }
    const bPos = bPosByKey.get(band.key)!;

    if (band.key === "harian" && laptopLayout.harianCategories.length > 0) {
      laptopLayout.harianCategories.forEach((cat, catIdx) => {
        if (catIdx > 0) {
          cCursor += CAT_GAP;
        }
        const barH = Math.max(4, cat.h);
        const slotH = Math.max(barH, CAT_MIN_SLOT);
        const barY = cCursor + (slotH - barH) / 2;
        const cy = cCursor + slotH / 2;

        const cmp = comparisonByName.get(cat.name);
        let statusText: string | undefined;
        let statusColor = "var(--color-mute)";
        let statusBold = false;
        let deltaDir: "up" | "down" | undefined;

        if (cmp !== undefined) {
          if (
            cmp.delta === 0 ||
            formatRb(cmp.current) === formatRb(cmp.previous)
          ) {
            statusText = `sama vs ${prevShortMonth}`;
          } else {
            deltaDir = cmp.delta > 0 ? "up" : "down";
            statusText = `${formatRb(Math.abs(cmp.delta))} vs ${prevShortMonth}`;
            if (isSpike(cmp)) {
              statusColor = "var(--color-jebol-ink)";
              statusBold = true;
            }
          }
        }

        const relTop = cat.y - band.y;
        rawCNodes.push({
          id: `harian-${catIdx}-${cat.name}`,
          groupKey: "harian",
          barY,
          barH,
          cy,
          sourceTop: bPos.y + relTop,
          sourceBot: bPos.y + relTop + cat.h,
          name: truncateLabel(cat.name, 14),
          amount: cat.value,
          statusText,
          statusColor,
          statusBold,
          deltaDir,
        });

        cCursor += slotH;
      });
      return;
    }

    const barH = band.h;
    const slotH = Math.max(barH, NODE_MIN_SLOT);
    const barY = cCursor + (slotH - barH) / 2;
    const cy = cCursor + slotH / 2;

    let name = GROUP_VISUAL[band.key].label;
    let statusText: string | undefined;
    let statusColor = "var(--color-mute)";
    let statusBold = false;

    if (band.key === "tetap") {
      name = "Langganan & pulsa";
      if (unpaidFixed > 0) {
        statusText = `${formatRb(unpaidFixed)} belum`;
        statusColor = "var(--color-pas-ink)";
        statusBold = true;
      }
    } else if (band.key === "nabung") {
      name = "Disisihkan";
    } else if (band.key === "jatahSisa") {
      name = isPastMonth ? "Sisa bulan ini" : `Jatah ${daysLeft} hari lagi`;
      if (!isPastMonth && currentDaily !== null) {
        statusText = `≈${formatRb(currentDaily)}/hari`;
        statusColor = "var(--color-sun-ink)";
        statusBold = true;
      }
    } else if (band.key === "lebih") {
      name = "Lebih";
    }

    rawCNodes.push({
      id: `node-${band.key}`,
      groupKey: band.key,
      barY,
      barH,
      cy,
      sourceTop: bPos.y,
      sourceBot: bPos.y + bPos.h,
      name,
      amount: band.value,
      statusText,
      statusColor,
      statusBold,
    });

    cCursor += slotH;
  });

  const cTotalH = cCursor;
  const contentH = Math.max(aTotalH, bTotalH, cTotalH);
  const svgHeight = Math.max(280, Math.ceil(contentH + TOP_PAD + BOTTOM_PAD));

  const aOffset = TOP_PAD + (contentH - aTotalH) / 2;
  const bOffset = TOP_PAD + (contentH - bTotalH) / 2;
  const cOffset = TOP_PAD + (contentH - cTotalH) / 2;

  const sankeyAriaLabel = [
    `Alur uang bulan ini dari ${formatIDR(flow.base)}:`,
    `Tetap ${formatIDR(flow.tetap)},`,
    `Harian ${formatIDR(flow.harian)},`,
    `Nabung ${formatIDR(flow.nabung)},`,
    `Jatah sisa ${formatIDR(flow.jatahSisa)}`,
    flow.lebih > 0 ? `, Lebih ${formatIDR(flow.lebih)}` : "",
  ].join(" ");

  // --- Phone two-tier geometry ---
  const phoneBlocks: FlowBand[] = flowLayout(flow, [], {
    height: 100,
    minBand: 14,
  }).bands;
  const phoneTopSlices: FlowBand[] = flowLayout(flow, [], {
    height: 100,
    minBand: 0,
  }).bands;

  const PHONE_SVG_W = 360;
  const PHONE_SVG_H = 40;
  const PHONE_GAP_PX = 4;
  const phoneAvailW =
    PHONE_SVG_W - Math.max(0, phoneBlocks.length - 1) * PHONE_GAP_PX;

  const harianPct =
    flow.base > 0 ? Math.round((flow.harian * 100) / flow.base) : 0;

  const laptopLegendItems: Array<{
    key: FlowGroupKey;
    label: string;
    value: number;
  }> = [
    { key: "tetap", label: "Tetap", value: flow.tetap },
    { key: "harian", label: "Harian", value: flow.harian },
    { key: "nabung", label: "Nabung", value: flow.nabung },
    { key: "jatahSisa", label: "Jatah sisa", value: flow.jatahSisa },
  ];
  if (flow.lebih > 0) {
    laptopLegendItems.push({ key: "lebih", label: "Lebih", value: flow.lebih });
  }

  return (
    <section
      id="alur"
      aria-labelledby="money-flow-heading"
      className="scroll-mt-4"
    >
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="money-flow-heading"
          className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink"
        >
          Ke mana uangmu
        </h2>
        <p className="text-xs font-medium tabular-nums text-mute">
          {periodLabel}
          <span className="hidden lg:inline"> · tebal pita = besar uang</span>
        </p>
      </div>

      {/* Top legend row (laptop) */}
      <div className="mb-3 hidden flex-wrap items-center gap-x-4 gap-y-1 text-xs lg:flex">
        {laptopLegendItems.map((item) => {
          const visual = GROUP_VISUAL[item.key];
          return (
            <span
              key={item.key}
              className="inline-flex items-center gap-1.5 tabular-nums"
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${visual.dotClass}`}
              />
              <span
                className={
                  item.key === "lebih"
                    ? "font-bold text-jebol-ink"
                    : item.key === "jatahSisa"
                      ? "font-bold text-sun-ink"
                      : "font-bold text-ink"
                }
              >
                {item.label}
              </span>
              <span
                className={
                  item.key === "lebih" ? "text-jebol-ink" : "text-mute"
                }
              >
                {formatRb(item.value)}
              </span>
            </span>
          );
        })}
      </div>

      {/* Laptop full Sankey */}
      <div className="hidden lg:block">
        <svg
          role="img"
          aria-label={sankeyAriaLabel}
          viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
          width="100%"
          className="block h-auto w-full"
        >
          {/* Links A -> B */}
          {bands.map((band) => {
            const bPos = bPosByKey.get(band.key)!;
            const visual = GROUP_VISUAL[band.key];
            return (
              <path
                key={`ab-${band.key}`}
                d={bezierRibbon(
                  COL_A_X + BAR_W,
                  aOffset + band.y,
                  aOffset + band.y + band.h,
                  COL_B_X,
                  bOffset + bPos.y,
                  bOffset + bPos.y + bPos.h,
                )}
                fill={visual.fill}
                fillOpacity={visual.linkOpacity}
              />
            );
          })}

          {/* Links B -> C */}
          {rawCNodes.map((node) => {
            const visual = GROUP_VISUAL[node.groupKey];
            return (
              <path
                key={`bc-${node.id}`}
                d={bezierRibbon(
                  COL_B_X + BAR_W,
                  bOffset + node.sourceTop,
                  bOffset + node.sourceBot,
                  COL_C_X,
                  cOffset + node.barY,
                  cOffset + node.barY + node.barH,
                )}
                fill={visual.fill}
                fillOpacity={visual.linkOpacity}
              />
            );
          })}

          {/* Column A bar & left label */}
          <rect
            x={COL_A_X}
            y={aOffset}
            width={BAR_W}
            height={aTotalH}
            rx={4}
            fill="var(--color-flow-source)"
          />
          <text
            x={COL_A_X - 8}
            y={aOffset + aTotalH / 2 - 7}
            textAnchor="end"
            dominantBaseline="central"
            fill="var(--color-ink)"
            fontSize={12}
            fontWeight={700}
          >
            Uang bulan ini
          </text>
          <text
            x={COL_A_X - 8}
            y={aOffset + aTotalH / 2 + 9}
            textAnchor="end"
            dominantBaseline="central"
            fill="var(--color-mute)"
            fontSize={12}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {formatIDR(flow.base)}
          </text>

          {/* Column B bars */}
          {bands.map((band) => {
            const bPos = bPosByKey.get(band.key)!;
            const visual = GROUP_VISUAL[band.key];
            return (
              <rect
                key={`b-${band.key}`}
                x={COL_B_X}
                y={bOffset + bPos.y}
                width={BAR_W}
                height={bPos.h}
                rx={Math.min(4, bPos.h / 2)}
                fill={visual.fill}
              />
            );
          })}

          {/* Column C bars & labels */}
          {rawCNodes.map((node) => {
            const visual = GROUP_VISUAL[node.groupKey];
            const barY = cOffset + node.barY;
            const cy = cOffset + node.cy;
            const isLebih = node.groupKey === "lebih";

            return (
              <g key={`c-${node.id}`}>
                <rect
                  x={COL_C_X}
                  y={barY}
                  width={BAR_W}
                  height={node.barH}
                  rx={Math.min(4, node.barH / 2)}
                  fill={visual.fill}
                />
                <text
                  x={RIGHT_NAME_X}
                  y={cy}
                  textAnchor="start"
                  dominantBaseline="central"
                  fill={isLebih ? "var(--color-jebol-ink)" : "var(--color-ink)"}
                  fontSize={12}
                  fontWeight={700}
                >
                  {node.name}
                </text>
                <text
                  x={RIGHT_AMT_X}
                  y={cy}
                  textAnchor="end"
                  dominantBaseline="central"
                  fill={
                    isLebih ? "var(--color-jebol-ink)" : "var(--color-mute)"
                  }
                  fontSize={12}
                  fontWeight={isLebih ? 700 : 500}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatIDR(node.amount)}
                </text>
                {node.statusText ? (
                  <g>
                    {node.deltaDir === "up" ? (
                      <path
                        d={`M ${RIGHT_STATUS_X + 3.5} ${(cy - 3).toFixed(2)} L ${RIGHT_STATUS_X + 7} ${(cy + 3).toFixed(2)} L ${RIGHT_STATUS_X} ${(cy + 3).toFixed(2)} Z`}
                        fill={node.statusColor}
                      />
                    ) : node.deltaDir === "down" ? (
                      <path
                        d={`M ${RIGHT_STATUS_X + 3.5} ${(cy + 3).toFixed(2)} L ${RIGHT_STATUS_X} ${(cy - 3).toFixed(2)} L ${RIGHT_STATUS_X + 7} ${(cy - 3).toFixed(2)} Z`}
                        fill={node.statusColor}
                      />
                    ) : null}
                    <text
                      x={
                        node.deltaDir ? RIGHT_STATUS_X + 10 : RIGHT_STATUS_X
                      }
                      y={cy}
                      textAnchor="start"
                      dominantBaseline="central"
                      fill={node.statusColor}
                      fontSize={11.5}
                      fontWeight={node.statusBold ? 700 : 500}
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {node.statusText}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
        </svg>

        {flow.lebih > 0 ? (
          <p className="mt-2 text-xs font-semibold text-jebol-ink">
            Pengeluaranmu sudah melewati uang bulan ini.
          </p>
        ) : null}

        <p className="mt-2 text-xs text-mute">
          {transfersTotal > 0
            ? `Transfer antar akunmu (${formatRb(transfersTotal)}) tidak dihitung. Kos, listrik & air ditanggung ortu.`
            : "Kos, listrik & air ditanggung ortu."}
        </p>
      </div>

      {/* Phone two-tier view */}
      <div className="lg:hidden">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <p className="text-xs font-bold tabular-nums text-ink">
            Uang bulan ini · {formatIDR(flow.base)}
          </p>
          <p className="text-[11px] text-mute">
            kos, listrik &amp; air ditanggung ortu
          </p>
        </div>

        {/* Full-width source bar */}
        <div
          aria-hidden="true"
          className="h-2.5 w-full rounded-full bg-flow-source"
        />

        {/* Soft tinted trapezoids */}
        <svg
          role="img"
          aria-label={sankeyAriaLabel}
          viewBox={`0 0 ${PHONE_SVG_W} ${PHONE_SVG_H}`}
          preserveAspectRatio="none"
          className="block h-9 w-full"
        >
          {phoneBlocks.map((block, idx) => {
            const topSlice = phoneTopSlices[idx];
            const visual = GROUP_VISUAL[block.key];
            const topLeft = (topSlice.y / 100) * PHONE_SVG_W;
            const topRight = ((topSlice.y + topSlice.h) / 100) * PHONE_SVG_W;
            const botLeft =
              (block.y / 100) * phoneAvailW + idx * PHONE_GAP_PX;
            const botRight = botLeft + (block.h / 100) * phoneAvailW;
            return (
              <polygon
                key={`trap-${block.key}`}
                points={`${topLeft.toFixed(2)},0 ${topRight.toFixed(2)},0 ${botRight.toFixed(2)},${PHONE_SVG_H} ${botLeft.toFixed(2)},${PHONE_SVG_H}`}
                fill={visual.fill}
                fillOpacity={visual.linkOpacity}
              />
            );
          })}
        </svg>

        {/* Rounded tappable blocks */}
        <div className="flex w-full gap-1">
          {phoneBlocks.map((block) => {
            const visual = GROUP_VISUAL[block.key];
            return (
              <a
                key={`block-${block.key}`}
                href={visual.href}
                aria-label={`${visual.label} ${formatIDR(block.value)}`}
                style={{ flex: `${block.h} 1 0%` }}
                className={`block h-11 rounded-xl transition-opacity hover:opacity-90 ${visual.blockClass}`}
              />
            );
          })}
        </div>

        {/* 4-column legend under blocks */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold text-slate">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-slate"
              />
              <span className="truncate">Tetap</span>
            </p>
            <p className="num mt-0.5 truncate text-[13px] text-ink">
              {formatPlainIDR(flow.tetap)}
            </p>
            <p className="truncate text-[11px] text-mute">
              {paidCount}/{fixedBills.length} lunas
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold text-violet">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-violet"
              />
              <span className="truncate">Harian</span>
            </p>
            <p className="num mt-0.5 truncate text-[13px] text-ink">
              {formatPlainIDR(flow.harian)}
            </p>
            <p className="truncate text-[11px] text-mute">
              {harianPct}% dari masuk
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold text-hemat-ink">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-hemat"
              />
              <span className="truncate">Nabung</span>
            </p>
            <p className="num mt-0.5 truncate text-[13px] text-ink">
              {formatPlainIDR(flow.nabung)}
            </p>
            <p className="truncate text-[11px] text-mute">
              minimal {formatRb(flow.nabung)}
            </p>
          </div>

          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[11px] font-bold text-sun-ink">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-sun"
              />
              <span className="truncate">Jatah sisa</span>
            </p>
            <p className="num mt-0.5 truncate text-[13px] text-ink">
              {formatPlainIDR(flow.jatahSisa)}
            </p>
            <p className="truncate text-[11px] text-mute">
              {!isPastMonth && currentDaily !== null
                ? `${formatRb(currentDaily)}/hari`
                : "sisa bulan ini"}
            </p>
          </div>
        </div>

        {flow.lebih > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 rounded-xl border border-jebol/30 bg-jebol/10 px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-jebol-ink">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-jebol"
              />
              <span>Lebih {formatRb(flow.lebih)}</span>
            </span>
            <span className="text-xs font-medium text-jebol-ink">
              Pengeluaranmu sudah melewati uang bulan ini.
            </span>
          </div>
        ) : null}

        <p className="mt-2.5 text-xs leading-relaxed text-mute">
          Ketuk blok untuk lompat ke rinciannya. Transfer antar akun tidak
          dihitung.
        </p>
      </div>
    </section>
  );
}
