import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "./lib/run-migrations.mjs";

const dbPath = process.env.DATABASE_PATH ?? "./data/dompet.db";

if (dbPath !== ":memory:") {
  const dir = path.dirname(path.resolve(dbPath));
  fs.mkdirSync(dir, { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

const migrationsFolder = path.resolve(process.cwd(), "drizzle");

try {
  runMigrations(sqlite, migrationsFolder);
  console.log(`Migrations applied to ${dbPath}`);
} finally {
  sqlite.close();
}
