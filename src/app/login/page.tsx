import { Suspense } from "react";
import { Coin } from "@/components/brand/coin";
import { Wordmark } from "@/components/brand/wordmark";
import { sanitizeNextPath } from "@/lib/redirect";
import { LoginForm } from "./login-form";

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

async function LoginFormSection({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = sanitizeNextPath(rawNext);
  return <LoginForm nextPath={nextPath} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-dvh flex-1 items-center justify-center bg-paper px-5 py-8">
      <div className="w-full max-w-[380px] rounded-2xl border border-rule bg-card p-6">
        <div className="flex flex-col items-center text-center">
          <Coin size={48} edge="ink" mark="check" />
          <h1 className="mt-3">
            <Wordmark tone="paper" className="text-[28px]" />
          </h1>
          <p className="mt-1.5 text-sm text-mute">
            Masuk untuk mengakses keuangan pribadimu.
          </p>
        </div>

        <Suspense fallback={<LoginForm nextPath="/" />}>
          <LoginFormSection searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
