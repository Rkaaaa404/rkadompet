import { Suspense } from "react";
import { AccountForm } from "@/components/account-form";
import { requireSession } from "@/lib/auth";
import { todayJakarta } from "@/lib/money";

async function NewAccountContent() {
  await requireSession();
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-5">
      <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
        Tambah akun
      </h1>
      <AccountForm defaultDate={todayJakarta()} />
    </div>
  );
}

export default function NewAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat formulir...
        </div>
      }
    >
      <NewAccountContent />
    </Suspense>
  );
}
