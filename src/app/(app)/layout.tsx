import { Suspense } from "react";
import { BottomNav, Sidebar } from "@/components/app-nav";
import { SidebarGame } from "@/components/sidebar-game";
import { requireSession } from "@/lib/auth";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireSession();

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-paper text-ink lg:pl-[248px]">
      <Sidebar
        sidebarExtra={
          <Suspense fallback={null}>
            <SidebarGame />
          </Suspense>
        }
      />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pt-4 pb-28 lg:mx-0 lg:max-w-none lg:p-8">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
