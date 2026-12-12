import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const DEFAULT_CATEGORIES = [
  // expense / needs
  { name: "Makan", kind: "expense", group: "needs", aliases: ["makan", "food", "jajan"] },
  { name: "Transport", kind: "expense", group: "needs", aliases: ["transport", "ojol", "gojek", "grab", "bensin"] },
  { name: "Kos", kind: "expense", group: "needs", aliases: ["kos", "sewa"] },
  { name: "Pulsa & Internet", kind: "expense", group: "needs", aliases: ["pulsa", "kuota", "internet", "wifi"] },
  { name: "Kuliah", kind: "expense", group: "needs", aliases: ["kuliah", "buku", "print"] },
  { name: "Kesehatan", kind: "expense", group: "needs", aliases: ["obat", "sehat"] },
  { name: "Biaya Admin", kind: "expense", group: "needs", aliases: ["admin", "fee", "biaya"] },
  // expense / wants
  { name: "Belanja", kind: "expense", group: "wants", aliases: ["belanja", "shopee", "tokped"] },
  { name: "Hiburan", kind: "expense", group: "wants", aliases: ["hiburan", "nonton", "game"] },
  { name: "Langganan", kind: "expense", group: "wants", aliases: ["langganan", "spotify", "netflix"] },
  { name: "Lainnya", kind: "expense", group: "wants", aliases: ["lain", "lainnya"] },
  // income
  { name: "Uang Saku", kind: "income", group: null, aliases: ["uangsaku", "saku", "allowance", "kiriman"] },
  { name: "Beasiswa", kind: "income", group: null, aliases: ["beasiswa"] },
  { name: "Freelance", kind: "income", group: null, aliases: ["freelance", "project"] },
  { name: "Pemasukan Lain", kind: "income", group: null, aliases: ["pemasukan"] },
];

const dbPath = process.env.DATABASE_PATH ?? "./data/dompet.db";

if (dbPath !== ":memory:") {
  const dir = path.dirname(path.resolve(dbPath));
  fs.mkdirSync(dir, { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

try {
  const stmt = sqlite.prepare(
    `INSERT OR IGNORE INTO categories (name, kind, "group", aliases) VALUES (?, ?, ?, ?)`,
  );

  const insertAll = sqlite.transaction((rows) => {
    let inserted = 0;
    for (const row of rows) {
      const info = stmt.run(
        row.name,
        row.kind,
        row.group,
        JSON.stringify(row.aliases),
      );
      inserted += info.changes;
    }
    return inserted;
  });

  const inserted = insertAll(DEFAULT_CATEGORIES);
  console.log(
    `Seeded ${dbPath}: ${inserted} new categories inserted (${DEFAULT_CATEGORIES.length} total defaults).`,
  );
} finally {
  sqlite.close();
}
