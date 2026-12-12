import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db";
import { devices, type Device } from "@/db/schema";
import { isValidCalendarDate } from "@/lib/dates";
import { isDeviceStale } from "@/lib/insights";
import { parseAmount, todayJakarta } from "@/lib/money";
import { ServiceError } from "./errors";

export const DEVICE_STATUSES = [
  "in_use",
  "stored",
  "lent",
  "lost",
  "sold",
] as const;

export type DeviceStatusValue = (typeof DEVICE_STATUSES)[number];

function parseOptionalMoneyField(
  val: string | number | null | undefined,
  label: string,
): number | null {
  if (val === null || val === undefined) {
    return null;
  }
  if (typeof val === "number") {
    if (!Number.isInteger(val) || val < 0) {
      throw new ServiceError(`${label} harus bilangan bulat positif atau 0`);
    }
    return val;
  }
  const trimmed = val.trim();
  if (trimmed === "") {
    return null;
  }
  const stripped = trimmed.replace(/^rp\s*/i, "").trim();
  if (stripped === "0") {
    return 0;
  }
  const parsed = parseAmount(trimmed);
  if (parsed === null) {
    throw new ServiceError(
      `Format ${label.toLowerCase()} tidak valid (contoh: 500k, 1.5jt, atau 500.000)`,
    );
  }
  return parsed;
}

function parseOptionalDateField(
  val: string | null | undefined,
  label: string,
): string | null {
  if (val === null || val === undefined) {
    return null;
  }
  const trimmed = val.trim();
  if (trimmed === "") {
    return null;
  }
  if (!isValidCalendarDate(trimmed)) {
    throw new ServiceError(`${label} tidak valid`);
  }
  return trimmed;
}

const deviceInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama perangkat wajib diisi")
    .max(80, "Nama perangkat terlalu panjang"),
  deviceType: z
    .string()
    .trim()
    .min(1, "Jenis perangkat wajib diisi")
    .max(40, "Jenis perangkat terlalu panjang"),
  brandModel: z.string().trim().max(80, "Merek & model terlalu panjang").default(""),
  serial: z.string().trim().max(80, "Serial/IMEI terlalu panjang").default(""),
  purchaseDate: z.string().nullable().optional(),
  purchasePrice: z.union([z.number(), z.string()]).nullable().optional(),
  estimatedValue: z.union([z.number(), z.string()]).nullable().optional(),
  location: z.string().trim().max(100, "Lokasi terlalu panjang").default(""),
  status: z
    .enum(DEVICE_STATUSES, {
      message: "Status perangkat tidak valid",
    })
    .default("in_use"),
  lentTo: z.string().trim().max(80, "Nama peminjam terlalu panjang").default(""),
  lastSeenAt: z.string().nullable().optional(),
  notes: z.string().trim().max(500, "Catatan terlalu panjang").default(""),
});

export type DeviceFormInput = z.input<typeof deviceInputSchema>;

function normalizeDeviceInput(input: DeviceFormInput) {
  const parsed = deviceInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ServiceError(
      parsed.error.issues[0]?.message ?? "Data perangkat tidak valid",
    );
  }

  const data = parsed.data;
  const purchaseDate = parseOptionalDateField(data.purchaseDate, "Tanggal beli");
  const purchasePrice = parseOptionalMoneyField(data.purchasePrice, "Harga beli");
  const estimatedValue = parseOptionalMoneyField(
    data.estimatedValue,
    "Perkiraan nilai",
  );
  const lastSeenAt =
    data.lastSeenAt === undefined
      ? undefined
      : parseOptionalDateField(data.lastSeenAt, "Tanggal dicek");

  const lentTo = data.status === "lent" ? data.lentTo : "";

  return {
    name: data.name,
    deviceType: data.deviceType,
    brandModel: data.brandModel,
    serial: data.serial,
    purchaseDate,
    purchasePrice,
    estimatedValue,
    location: data.location,
    status: data.status,
    lentTo,
    lastSeenAt,
    notes: data.notes,
  };
}

export function listDevices(
  db: AppDatabase,
  today: string = todayJakarta(),
): Device[] {
  const rows = db.select().from(devices).all();
  return rows.sort((a, b) => {
    const aLost = a.status === "lost" ? 0 : 1;
    const bLost = b.status === "lost" ? 0 : 1;
    if (aLost !== bLost) return aLost - bLost;

    const aStale = isDeviceStale(a, today, 30) ? 0 : 1;
    const bStale = isDeviceStale(b, today, 30) ? 0 : 1;
    if (aStale !== bStale) return aStale - bStale;

    return a.name.localeCompare(b.name, "id", { sensitivity: "base" });
  });
}

export function getDeviceById(
  db: AppDatabase,
  id: number,
): Device | undefined {
  return db.select().from(devices).where(eq(devices.id, id)).get();
}

export function createDevice(
  db: AppDatabase,
  input: DeviceFormInput,
): Device {
  const normalized = normalizeDeviceInput(input);

  const [created] = db
    .insert(devices)
    .values({
      name: normalized.name,
      deviceType: normalized.deviceType,
      brandModel: normalized.brandModel,
      serial: normalized.serial,
      purchaseDate: normalized.purchaseDate,
      purchasePrice: normalized.purchasePrice,
      estimatedValue: normalized.estimatedValue,
      location: normalized.location,
      status: normalized.status,
      lentTo: normalized.lentTo,
      lastSeenAt: normalized.lastSeenAt ?? null,
      notes: normalized.notes,
    })
    .returning()
    .all();

  return created;
}

export function updateDevice(
  db: AppDatabase,
  id: number,
  input: DeviceFormInput,
): Device {
  const existing = getDeviceById(db, id);
  if (!existing) {
    throw new ServiceError("Perangkat tidak ditemukan");
  }

  const normalized = normalizeDeviceInput(input);

  const [updated] = db
    .update(devices)
    .set({
      name: normalized.name,
      deviceType: normalized.deviceType,
      brandModel: normalized.brandModel,
      serial: normalized.serial,
      purchaseDate: normalized.purchaseDate,
      purchasePrice: normalized.purchasePrice,
      estimatedValue: normalized.estimatedValue,
      location: normalized.location,
      status: normalized.status,
      lentTo: normalized.lentTo,
      lastSeenAt:
        normalized.lastSeenAt === undefined
          ? existing.lastSeenAt
          : normalized.lastSeenAt,
      notes: normalized.notes,
    })
    .where(eq(devices.id, id))
    .returning()
    .all();

  return updated;
}

export function markSeen(
  db: AppDatabase,
  id: number,
  today: string = todayJakarta(),
): Device {
  if (!isValidCalendarDate(today)) {
    throw new ServiceError("Tanggal tidak valid");
  }

  const existing = getDeviceById(db, id);
  if (!existing) {
    throw new ServiceError("Perangkat tidak ditemukan");
  }

  const [updated] = db
    .update(devices)
    .set({ lastSeenAt: today })
    .where(eq(devices.id, id))
    .returning()
    .all();

  return updated;
}

export function deleteDevice(db: AppDatabase, id: number): void {
  const existing = getDeviceById(db, id);
  if (!existing) {
    throw new ServiceError("Perangkat tidak ditemukan");
  }

  db.delete(devices).where(eq(devices.id, id)).run();
}
