import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

/**
 * Safely runs Drizzle SQLite migrations on databases that may already contain data.
 *
 * SQLite ignores `PRAGMA foreign_keys = OFF` inside a transaction (which Drizzle's
 * migrator wraps every migration in). When a migration rebuilds a parent table
 * (such as `accounts`), having `foreign_keys = ON` could fail or cascade.
 * We therefore disable foreign keys before migrating, verify referential integrity
 * via `PRAGMA foreign_key_check` afterward, and re-enable foreign keys.
 */
export function runMigrations(sqlite, migrationsFolder) {
  sqlite.pragma("foreign_keys = OFF");
  try {
    const db = drizzle(sqlite);
    migrate(db, { migrationsFolder });

    const violations = sqlite.pragma("foreign_key_check");
    if (Array.isArray(violations) && violations.length > 0) {
      throw new Error(
        `Migration failed foreign_key_check with ${violations.length} violation(s)`,
      );
    }
  } finally {
    sqlite.pragma("foreign_keys = ON");
  }
}
