"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { categories, questions } from "@/content";
import { useOverview } from "@/lib/hooks/use-overview";
import { Card, Progress } from "@/components/ui/card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { ErrorState, PageHeader } from "@/components/ui/states";

export default function CategoriesPage() {
  const { data, error } = useOverview();
  return (
    <div>
      <PageHeader eyebrow="Catégories" title="Six chemins pour se découvrir" subtitle="120 questions, 20 par univers. Ouvrez une catégorie pour voir ses questions et jouer." />
      {error && <ErrorState message={error} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c, i) => {
          const qs = questions.filter((q) => q.categoryId === c.id);
          const done = data ? qs.filter((q) => data.discovered.has(q.id)).length : 0;
          return (
            <Link key={c.id} href={`/categories/${c.id}`} className="group">
              <Card className="flex h-full flex-col p-6 transition-colors group-hover:border-rose">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blush text-primary"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
                  <span className="font-serif text-3xl text-line">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h2 className="mt-5 text-2xl">{c.name}</h2>
                <p className="mt-1.5 text-sm text-muted">{c.theme}</p>
                <div className="mt-auto pt-6">
                  <div className="mb-2 flex justify-between text-xs text-muted"><span>{done} / {qs.length} découvertes</span><ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-0.5" /></div>
                  <Progress value={done} max={qs.length} label={`Progression ${c.name}`} />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
