"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formString } from "@/lib/form-helpers";
import { todayJakarta } from "@/lib/money";
import {
  createDevice,
  deleteDevice,
  markSeen,
  updateDevice,
  type DeviceStatusValue,
} from "@/lib/services/devices";
import { ServiceError } from "@/lib/services/errors";

export interface DeviceActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

function toUserError(err: unknown): string {
  if (err instanceof ServiceError) {
    return err.message;
  }
  return "Terjadi kesalahan saat menyimpan perangkat. Coba lagi.";
}

function extractDeviceInput(formData: FormData) {
  return {
    name: formString(formData, "name"),
    deviceType: formString(formData, "deviceType"),
    brandModel: formString(formData, "brandModel"),
    serial: formString(formData, "serial"),
    purchaseDate: formString(formData, "purchaseDate") || null,
    purchasePrice: formString(formData, "purchasePrice"),
    estimatedValue: formString(formData, "estimatedValue"),
    location: formString(formData, "location"),
    status: formString(formData, "status") as DeviceStatusValue,
    lentTo: formString(formData, "lentTo"),
    notes: formString(formData, "notes"),
  };
}

export async function createDeviceAction(
  _prevState: DeviceActionResult,
  formData: FormData,
): Promise<DeviceActionResult> {
  await requireSession();

  try {
    createDevice(db, {
      ...extractDeviceInput(formData),
      lastSeenAt: todayJakarta(),
    });
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath("/net-worth");
  redirect("/devices");
}

export async function updateDeviceAction(
  deviceId: number,
  _prevState: DeviceActionResult,
  formData: FormData,
): Promise<DeviceActionResult> {
  await requireSession();

  try {
    updateDevice(db, deviceId, extractDeviceInput(formData));
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath(`/devices/${deviceId}`);
  revalidatePath("/net-worth");
  return { ok: true, message: "Perubahan perangkat tersimpan" };
}

export async function markSeenAction(
  deviceId: number,
): Promise<DeviceActionResult> {
  await requireSession();

  try {
    markSeen(db, deviceId, todayJakarta());
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath(`/devices/${deviceId}`);
  return { ok: true };
}

export async function deleteDeviceAction(
  deviceId: number,
): Promise<DeviceActionResult> {
  await requireSession();

  try {
    deleteDevice(db, deviceId);
  } catch (err) {
    return { ok: false, error: toUserError(err) };
  }

  revalidatePath("/");
  revalidatePath("/devices");
  revalidatePath(`/devices/${deviceId}`);
  revalidatePath("/net-worth");
  redirect("/devices");
}
