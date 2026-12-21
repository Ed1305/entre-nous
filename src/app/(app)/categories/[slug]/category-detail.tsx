"use client";
import Link from "next/link";
import { ArrowLeft, Check, Play } from "lucide-react";
import { categoryById, questions, type CategoryId } from "@/content";
import { useOverview } from "@/lib/hooks/use-overview";
import { useStartSession } from "@/lib/hooks/use-start-session";
import { Button } from "@/components/ui/button";
import { Badge, Card, Progress } from "@/components/ui/card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import { FavoriteButton } from "@/components/game/favorite-button";

const LEVELS = { 1: "Léger", 2: "Intime", 3: "Profond" } as const;

export function CategoryDetail({ slug }: { slug: string }) {
  const cat = categoryById[slug as CategoryId];
  const { data, loading, error } = useOverview();
  const { start, starting } = useStartSession();
  const qs = questions.filter((q) => q.categoryId === slug);
  const done = data ? qs.filter((q) => data.discovered.has(q.id)).length : 0;

  return (
    <div>
      <Link href="/categories" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Catégories</Link>
      <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blush text-primary"><CategoryIcon name={cat.icon} className="h-6 w-6" /></span>
          <div>
            <h1 className="text-4xl sm:text-5xl">{cat.name}</h1>
            <p className="mt-2 text-[15px] text-muted">{cat.description}</p>
          </div>
        </div>
        <Button size="lg" loading={starting} onClick={() => start({ mode: "classique", categoryIds: [cat.id] })}><Play className="h-4 w-4" />Jouer cette catégorie</Button>
      </header>
      <Progress value={done} max={qs.length} label={`Progression ${cat.name}`} className="mb-2" />
      <p className="mb-8 text-sm text-muted">{done} questions découvertes sur {qs.length}</p>
      {error && <ErrorState message={error} />}
      {loading ? (
        <LoadingBlock rows={5} />
      ) : (
        <ol className="space-y-2.5">
          {qs.map((q, i) => {
            const discovered = data?.discovered.has(q.id);
            return (
              <li key={q.id}>
                <Card className="flex items-start gap-4 p-4 sm:p-5">
                  <span className="w-7 shrink-0 pt-0.5 font-serif text-lg text-muted">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] leading-snug text-ink">{q.question}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge>{LEVELS[q.difficulty]}</Badge>
                      {discovered && <Badge tone="success"><Check className="h-3 w-3" />Découverte</Badge>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <FavoriteButton itemType="question" itemId={q.id} active={Boolean(data?.favoriteKeys.has(`question:${q.id}`))} />
                    <button
                      onClick={() => start({ mode: "classique", items: [{ itemType: "question", id: q.id }] })}
                      disabled={starting}
                      aria-label={`Jouer : ${q.question}`}
                      className="rounded-full p-2 text-primary hover:bg-surface-2 disabled:opacity-50"
                    >
                      <Play className="h-[18px] w-[18px]" />
                    </button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
