import { Suspense } from "react";
import { DeviceForm } from "@/components/device-form";
import { requireSession } from "@/lib/auth";

async function NewDeviceContent() {
  await requireSession();
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-5">
      <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
        Tambah perangkat
      </h1>
      <DeviceForm />
    </div>
  );
}

export default function NewDevicePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat formulir...
        </div>
      }
    >
      <NewDeviceContent />
    </Suspense>
  );
}
