import { describe, expect, it } from "vitest";
import { buildTransactionsCsv, escapeCsvField } from "@/lib/csv";

describe("escapeCsvField", () => {
  it("quotes fields containing commas, double quotes, or newlines", () => {
    expect(escapeCsvField("nasi, padang")).toBe('"nasi, padang"');
    expect(escapeCsvField('kopi "susu"')).toBe('"kopi ""susu"""');
    expect(escapeCsvField("baris 1\nbaris 2")).toBe('"baris 1\nbaris 2"');
    expect(escapeCsvField("baris 1\r\nbaris 2")).toBe('"baris 1\r\nbaris 2"');
  });

  it("prefixes = + - @ with a single quote to prevent CSV formula injection", () => {
    expect(escapeCsvField("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(escapeCsvField("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(escapeCsvField("-1+1")).toBe("'-1+1");
    expect(escapeCsvField("@SUM(1+1)")).toBe("'@SUM(1+1)");
    expect(escapeCsvField("=1,2")).toBe('"\'=1,2"');
  });
});

describe("buildTransactionsCsv", () => {
  it("includes UTF-8 BOM, header row, and properly escaped rows", () => {
    const csv = buildTransactionsCsv([
      {
        tanggal: "2026-12-10",
        jenis: "expense",
        jumlah: 35000,
        akun: "BCA",
        ke_akun: "",
        kategori: "Makan",
        catatan: 'Nasi, "ayam"\npedas',
        parent_id: null,
      },
      {
        tanggal: "2026-12-10",
        jenis: "expense",
        jumlah: 1000,
        akun: "BCA",
        ke_akun: "",
        kategori: "Biaya Admin",
        catatan: "=HYPERLINK()",
        parent_id: 42,
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines[0]).toBe(
      "tanggal,jenis,jumlah,akun,ke_akun,kategori,catatan,parent_id",
    );
    expect(lines[1]).toBe(
      '2026-12-10,expense,35000,BCA,,Makan,"Nasi, ""ayam""\npedas",',
    );
    expect(lines[2]).toBe(
      "2026-12-10,expense,1000,BCA,,Biaya Admin,'=HYPERLINK(),42",
    );
  });
});
