"use client";

import { useActionState } from "react";
import { loginAction, type LoginActionState } from "./actions";

const initialState: LoginActionState = { error: null };

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <input type="hidden" name="next" value={nextPath} />

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="password"
          className="text-[13px] font-medium text-mute"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={isPending}
          placeholder="Masukkan password"
          className="min-h-11 w-full rounded-xl border border-rule bg-card px-3 text-[15px] text-ink placeholder:text-faint outline-none focus:outline-2 focus:outline-violet focus:outline-offset-1 disabled:opacity-60"
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-jebol/25 bg-jebol/10 px-3.5 py-2.5 text-[13px] font-medium text-jebol-ink"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="min-h-11 w-full cursor-pointer rounded-xl bg-violet px-4 text-sm font-semibold text-on-violet transition-colors hover:bg-violet/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Memproses..." : "Masuk"}
      </button>
    </form>
  );
}
