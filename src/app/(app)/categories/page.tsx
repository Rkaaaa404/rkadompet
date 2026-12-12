import { Suspense } from "react";
import { CategoryManager } from "@/components/category-manager";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { formatAliases } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";

async function CategoriesContent() {
  await requireSession();

  const rows = listCategories(db).map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind,
    group: c.group,
    aliases: formatAliases(c.aliases),
    monthlyBudget: c.monthlyBudget,
    isFixed: c.isFixed,
    dueDay: c.dueDay,
    archived: c.archived,
  }));

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <header>
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">
          Kategori
        </h1>
      </header>
      <CategoryManager categories={rows} />
    </div>
  );
}

export default function CategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-mute">
          Memuat kategori...
        </div>
      }
    >
      <CategoriesContent />
    </Suspense>
  );
}
