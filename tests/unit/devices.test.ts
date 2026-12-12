import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import { runMigrations } from "../../scripts/lib/run-migrations.mjs";
import {
  createDevice,
  deleteDevice,
  getDeviceById,
  listDevices,
  markSeen,
  updateDevice,
} from "@/lib/services/devices";

describe("devices service", () => {
  let sqlite: Database.Database;
  let db: AppDatabase;

  beforeEach(() => {
    sqlite = new Database(":memory:");
    sqlite.pragma("foreign_keys = ON");
    runMigrations(sqlite, path.resolve(process.cwd(), "drizzle"));
    db = drizzle(sqlite, { schema });
  });

  afterEach(() => {
    sqlite.close();
  });

  it("clears lentTo when changing status from lent to in_use", () => {
    const created = createDevice(db, {
      name: "Powerbank Anker",
      deviceType: "charger",
      status: "lent",
      lentTo: "Budi",
      estimatedValue: "300k",
      purchasePrice: "",
    });

    expect(created.status).toBe("lent");
    expect(created.lentTo).toBe("Budi");
    expect(created.estimatedValue).toBe(300_000);
    expect(created.purchasePrice).toBeNull();

    const updated = updateDevice(db, created.id, {
      name: created.name,
      deviceType: created.deviceType,
      status: "in_use",
      lentTo: "Budi",
      estimatedValue: created.estimatedValue,
    });

    expect(updated.status).toBe("in_use");
    expect(updated.lentTo).toBe("");
  });

  it("sets lastSeenAt via markSeen", () => {
    const created = createDevice(db, {
      name: "ThinkPad T14",
      deviceType: "laptop",
      status: "in_use",
    });

    expect(created.lastSeenAt).toBeNull();

    const seen = markSeen(db, created.id, "2026-03-15");
    expect(seen.lastSeenAt).toBe("2026-03-15");

    const fetched = getDeviceById(db, created.id);
    expect(fetched?.lastSeenAt).toBe("2026-03-15");
  });

  it("sorts listDevices with lost first, then stale, then by name, and deletes cleanly", () => {
    const today = "2026-03-31";
    const freshB = createDevice(db, {
      name: "Zebra Mouse",
      deviceType: "lainnya",
      status: "in_use",
      lastSeenAt: "2026-03-20",
    });
    const freshA = createDevice(db, {
      name: "Alpha Earbuds",
      deviceType: "earbuds",
      status: "in_use",
      lastSeenAt: "2026-03-25",
    });
    const staleOne = createDevice(db, {
      name: "Charger Cadangan",
      deviceType: "charger",
      status: "stored",
      lastSeenAt: "2026-02-01",
    });
    const lostOne = createDevice(db, {
      name: "Flashdisk",
      deviceType: "lainnya",
      status: "lost",
      lastSeenAt: "2026-03-29",
    });

    const listed = listDevices(db, today);
    expect(listed.map((d) => d.id)).toEqual([
      lostOne.id,
      staleOne.id,
      freshA.id,
      freshB.id,
    ]);

    deleteDevice(db, lostOne.id);
    expect(getDeviceById(db, lostOne.id)).toBeUndefined();
  });
});
