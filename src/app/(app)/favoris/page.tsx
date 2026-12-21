"use client";
import { useState } from "react";
import { Play, Star } from "lucide-react";
import { categories, challengeById, challengeCategoryLabels, questionById } from "@/content";
import { useOverview } from "@/lib/hooks/use-overview";
import { useStartSession } from "@/lib/hooks/use-start-session";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/states";
import { Segmented } from "@/components/ui/segmented";
import { FavoriteButton } from "@/components/game/favorite-button";

export default function FavoritesPage() {
  const { data, loading, error } = useOverview();
  const { start, starting } = useStartSession();
  const [tab, setTab] = useState<"questions" | "defis">("questions");
  const favQ = (data?.favorites ?? []).filter((f) => f.itemType === "question" && questionById[f.itemId]);
  const favC = (data?.favorites ?? []).filter((f) => f.itemType === "challenge" && challengeById[f.itemId]);

  return (
    <div>
      <PageHeader
        eyebrow="Nos favoris"
        title="Les questions qui vous ont touchés"
        subtitle="Gardez ici ce que vous voulez revivre. Rejouez une question, ou toutes d'un coup."
        action={favQ.length > 0 && tab === "questions" ? (
          <Button loading={starting} onClick={() => start({ mode: "classique", items: favQ.map((f) => ({ itemType: "question" as const, id: f.itemId })) })}>
            <Play className="h-4 w-4" />Rejouer nos favoris
          </Button>
        ) : undefined}
      />
      <Segmented className="mb-8" label="Type" value={tab} onChange={setTab} options={[{ value: "questions", label: `Questions (${favQ.length})` }, { value: "defis", label: `Défis (${favC.length})` }]} />
      {error && <ErrorState message={error} />}
      {loading ? <LoadingBlock /> : tab === "questions" ? (
        !favQ.length ? (
          <EmptyState icon={<Star className="h-5 w-5" />} title="Aucune question favorite" text="Touchez l'étoile sur une question, pendant une partie ou dans une catégorie, pour la retrouver ici." />
        ) : (
          <div className="space-y-10">
            {categories.map((c) => {
              const list = favQ.filter((f) => questionById[f.itemId].categoryId === c.id);
              if (!list.length) return null;
              return (
                <section key={c.id}>
                  <SectionTitle title={c.name} />
                  <ul className="space-y-2.5">
                    {list.map((f) => (
                      <li key={f.id}>
                        <Card className="flex items-center gap-3 p-4">
                          <p className="flex-1 text-[16px]">{questionById[f.itemId].question}</p>
                          <FavoriteButton itemType="question" itemId={f.itemId} active />
                          <button disabled={starting} onClick={() => start({ mode: "classique", items: [{ itemType: "question", id: f.itemId }] })} aria-label="Rejouer cette question" className="rounded-full p-2 text-primary hover:bg-surface-2 disabled:opacity-50"><Play className="h-[18px] w-[18px]" /></button>
                        </Card>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )
      ) : !favC.length ? (
        <EmptyState icon={<Star className="h-5 w-5" />} title="Aucun défi favori" text="Touchez l'étoile d'un défi pour le garder ici." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {favC.map((f) => {
            const c = challengeById[f.itemId];
            return (
              <li key={f.id}>
                <Card className="flex items-start gap-3 p-4">
                  <div className="flex-1">
                    <p className="text-xs text-muted">{challengeCategoryLabels[c.category]} · {c.durationMinutes} min</p>
                    <p className="mt-1 font-serif text-lg">{c.title}</p>
                    <p className="mt-1 text-sm text-muted">{c.description}</p>
                  </div>
                  <FavoriteButton itemType="challenge" itemId={c.id} active />
                  <button disabled={starting} onClick={() => start({ mode: "defis", items: [{ itemType: "challenge", id: c.id }] })} aria-label="Faire ce défi" className="rounded-full p-2 text-primary hover:bg-surface-2 disabled:opacity-50"><Play className="h-[18px] w-[18px]" /></button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
