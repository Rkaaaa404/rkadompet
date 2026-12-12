import { logoutAction } from "@/app/login/actions";

export function LogoutButton({ className }: { className?: string }) {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className={
          className ??
          "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-rule bg-card px-4 text-sm font-semibold text-jebol-ink transition-colors hover:border-jebol hover:bg-jebol/10"
        }
      >
        Keluar
      </button>
    </form>
  );
}
