import { parseAmount } from "./money";

export function formString(formData: FormData, key: string): string {
  const val = formData.get(key);
  return typeof val === "string" ? val : "";
}

export function parseNonNegativeRupiah(raw: string): number | null {
  const stripped = raw.trim().replace(/^rp\s*/i, "").trim();
  if (stripped === "" || stripped === "0") {
    return 0;
  }
  return parseAmount(raw);
}

export function parseOptionalPositiveRupiah(raw: string): {
  ok: true;
  value: number | null;
} | {
  ok: false;
} {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: true, value: null };
  }
  const stripped = trimmed.replace(/^rp\s*/i, "").trim();
  if (stripped === "0") {
    return { ok: true, value: 0 };
  }
  const parsed = parseAmount(trimmed);
  if (parsed === null) {
    return { ok: false };
  }
  return { ok: true, value: parsed };
}

export function parseSignedRupiah(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const isNeg = trimmed.startsWith("-");
  const unsigned = isNeg ? trimmed.slice(1).trim() : trimmed;
  const stripped = unsigned.replace(/^rp\s*/i, "").trim();
  if (stripped === "0") {
    return 0;
  }
  const parsed = parseAmount(unsigned);
  if (parsed === null) {
    return null;
  }
  return isNeg ? -parsed : parsed;
}
