export interface CsvTransactionRow {
  tanggal: string;
  jenis: string;
  jumlah: number;
  akun: string;
  ke_akun: string;
  kategori: string;
  catatan: string;
  parent_id: number | null;
}

const FORMULA_PREFIX_RE = /^[=+\-@]/;

export function escapeCsvField(
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined) {
    return "";
  }

  let str = String(value);

  if (typeof value === "string" && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export const CSV_HEADERS = [
  "tanggal",
  "jenis",
  "jumlah",
  "akun",
  "ke_akun",
  "kategori",
  "catatan",
  "parent_id",
] as const;

export function buildTransactionsCsv(
  rows: readonly CsvTransactionRow[],
): string {
  const lines: string[] = [CSV_HEADERS.join(",")];

  for (const row of rows) {
    lines.push(
      [
        escapeCsvField(row.tanggal),
        escapeCsvField(row.jenis),
        escapeCsvField(row.jumlah),
        escapeCsvField(row.akun),
        escapeCsvField(row.ke_akun),
        escapeCsvField(row.kategori),
        escapeCsvField(row.catatan),
        escapeCsvField(row.parent_id),
      ].join(","),
    );
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
