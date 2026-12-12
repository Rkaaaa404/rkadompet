import type { FlowBreakdown } from "@/lib/ledger";

export type FlowGroupKey =
  | "tetap"
  | "harian"
  | "nabung"
  | "jatahSisa"
  | "lebih";

export interface FlowCategoryInput {
  name: string;
  amount: number;
}

export interface FlowLayoutBox {
  height: number;
  minBand: number;
}

export interface FlowBand {
  key: FlowGroupKey;
  value: number;
  share: number;
  y: number;
  h: number;
}

export interface FlowCategoryBand {
  name: string;
  value: number;
  share: number;
  y: number;
  h: number;
}

export interface FlowLayoutResult {
  totalOutflow: number;
  bands: FlowBand[];
  harianCategories: FlowCategoryBand[];
}

interface SizedItem {
  value: number;
}

function allocateBands<T extends SizedItem>(
  items: readonly T[],
  height: number,
  minBand: number,
  yOffset = 0,
): Array<T & { y: number; h: number }> {
  if (items.length === 0 || height <= 0) {
    return [];
  }

  let total = 0;
  for (const item of items) {
    total += item.value;
  }
  if (total <= 0) {
    return [];
  }

  const effectiveMin = Math.max(0, Math.min(minBand, height / items.length));
  const heights = items.map((item) => (item.value / total) * height);

  let deficit = 0;
  for (let i = 0; i < heights.length; i += 1) {
    if (heights[i] < effectiveMin) {
      deficit += effectiveMin - heights[i];
      heights[i] = effectiveMin;
    }
  }

  while (deficit > 1e-9) {
    let maxIdx = -1;
    let maxSlack = 0;
    for (let i = 0; i < heights.length; i += 1) {
      const slack = heights[i] - effectiveMin;
      if (slack > maxSlack) {
        maxSlack = slack;
        maxIdx = i;
      }
    }
    if (maxIdx === -1 || maxSlack <= 1e-9) {
      break;
    }
    const take = Math.min(deficit, maxSlack);
    heights[maxIdx] -= take;
    deficit -= take;
  }

  const result: Array<T & { y: number; h: number }> = [];
  let cursor = yOffset;
  const endY = yOffset + height;
  for (let i = 0; i < items.length; i += 1) {
    const h = i === items.length - 1 ? Math.max(0, endY - cursor) : heights[i];
    result.push({
      ...items[i],
      y: cursor,
      h,
    });
    cursor += h;
  }

  return result;
}

export function flowLayout(
  flow: FlowBreakdown,
  harianCategories: readonly FlowCategoryInput[],
  box: FlowLayoutBox,
): FlowLayoutResult {
  const tetap = Math.max(0, flow.tetap);
  const harian = Math.max(0, flow.harian);
  const nabung = Math.max(0, flow.nabung);
  const jatahSisa = Math.max(0, flow.jatahSisa);
  const lebih = Math.max(0, flow.lebih);

  const totalOutflow = tetap + harian + nabung + jatahSisa;

  const rawGroups: Array<{ key: FlowGroupKey; value: number }> = [
    { key: "tetap", value: tetap },
    { key: "harian", value: harian },
    { key: "nabung", value: nabung },
    { key: "jatahSisa", value: jatahSisa },
  ];
  if (lebih > 0) {
    rawGroups.push({ key: "lebih", value: lebih });
  }

  const activeGroups = rawGroups
    .filter((g) => g.value > 0)
    .map((g) => ({
      ...g,
      share: totalOutflow > 0 ? g.value / totalOutflow : 0,
    }));

  if (activeGroups.length === 0 || box.height <= 0) {
    return {
      totalOutflow,
      bands: [],
      harianCategories: [],
    };
  }

  const bands = allocateBands(activeGroups, box.height, box.minBand, 0);

  const harianBand = bands.find((b) => b.key === "harian");
  if (!harianBand) {
    return {
      totalOutflow,
      bands,
      harianCategories: [],
    };
  }

  const positiveCategories = harianCategories
    .filter((c) => c.amount > 0)
    .map((c) => ({ name: c.name, value: c.amount }))
    .sort((a, b) => b.value - a.value);

  let categorySum = 0;
  for (const cat of positiveCategories) {
    categorySum += cat.value;
  }

  const remainder = harian - categorySum;
  if (remainder > 0) {
    positiveCategories.push({ name: "Lainnya", value: remainder });
  }

  let harianTotal = 0;
  for (const cat of positiveCategories) {
    harianTotal += cat.value;
  }

  const weightedCategories = positiveCategories.map((cat) => ({
    ...cat,
    share: harianTotal > 0 ? cat.value / harianTotal : 0,
  }));

  const harianCatBands = allocateBands(
    weightedCategories,
    harianBand.h,
    box.minBand,
    harianBand.y,
  );

  return {
    totalOutflow,
    bands,
    harianCategories: harianCatBands,
  };
}
