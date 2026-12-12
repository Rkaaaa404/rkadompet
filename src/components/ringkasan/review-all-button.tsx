"use client";

import { useActionState } from "react";
import {
  reviewAllAction,
  type ReviewActionState,
} from "@/app/(app)/transactions/actions";

async function runReviewAll(
  _prevState: ReviewActionState,
  _formData: FormData,
): Promise<ReviewActionState> {
  void _prevState;
  void _formData;
  return reviewAllAction();
}

export function ReviewAllButton() {
  const [state, formAction, isPending] = useActionState<
    ReviewActionState,
    FormData
  >(runReviewAll, { ok: true });

  return (
    <div className="flex flex-col items-end gap-1">
      <form action={formAction}>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-card px-4 py-2 text-[13px] font-bold text-violet transition-colors hover:bg-violet-tint disabled:cursor-wait disabled:opacity-80"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="8" />
            <path d="M6.8 10.2L9 12.4L13.5 7.8" />
          </svg>
          <span>{isPending ? "Mengecap…" : "Cap semua"}</span>
        </button>
      </form>
      {!state.ok && state.error ? (
        <p role="alert" className="text-right text-[11px] font-medium text-sun">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
