"use client";
import { useMemo, useState } from "react";
import { Check, Clock, Shuffle } from "lucide-react";
import { challenges, challengeCategoryLabels, type ChallengeCategory } from "@/content";
import { useApp } from "@/components/providers/app-provider";
import { useOverview } from "@/lib/hooks/use-overview";
import { useStartSession } from "@/lib/hooks/use-start-session";
import { Button } from "@/components/ui/button";
import { Badge, Card, Progress } from "@/components/ui/card";
import { ErrorState, LoadingBlock, PageHeader } from "@/components/ui/states";
import { Segmented } from "@/components/ui/segmented";
import { FavoriteButton } from "@/components/game/favorite-button";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

type Filter = "tous" | "a-faire" | "realises";

export default function ChallengesPage() {
  const { repo, invalidate } = useApp();
  const toast = useToast();
  const { data, loading, error } = useOverview();
  const { start, starting } = useStartSession();
  const [filter, setFilter] = useState<Filter>("tous");
  const [cat, setCat] = useState<ChallengeCategory | "all">("all");
  const [pending, setPending] = useState<string | null>(null);

  const list = useMemo(
    () =>
      challenges.filter((c) => {
        const done = data?.completedIds.has(c.id);
        if (filter === "a-faire" && done) return false;
        if (filter === "realises" && !done) return false;
        return cat === "all" || c.category === cat;
      }),
    [data, filter, cat],
  );

  const toggle = async (id: string, done: boolean) => {
    setPending(id);
    try {
      if (done) await repo.uncompleteChallenge(id);
      else await repo.completeChallenge(id);
      invalidate();
      toast(done ? "Défi marqué comme à faire." : "Bravo ! Défi réalisé.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Action impossible.", "error");
    } finally {
      setPending(null);
    }
  };

  const doneCount = data?.completedIds.size ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Défis"
        title="30 défis à vivre ensemble"
        subtitle="De petites activités pour créer des souvenirs. Faites-les à votre rythme, dans l'ordre que vous voulez."
        action={<Button loading={starting} onClick={() => start({ mode: "defis" })}><Shuffle className="h-4 w-4" />Défis au hasard</Button>}
      />
      <Card className="mb-6 p-5">
        <div className="mb-2 flex justify-between text-sm"><span>Défis réalisés</span><span className="font-serif text-lg">{doneCount} / 30</span></div>
        <Progress value={doneCount} max={30} label="Défis réalisés" />
      </Card>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented label="Filtrer" value={filter} onChange={setFilter} options={[{ value: "tous", label: "Tous" }, { value: "a-faire", label: "À faire" }, { value: "realises", label: "Réalisés" }]} />
        <label className="flex items-center gap-2 text-sm text-muted">
          Thème
          <select value={cat} onChange={(e) => setCat(e.target.value as ChallengeCategory | "all")} className="h-9 rounded-full border border-line bg-surface px-3 text-ink">
            <option value="all">Tous</option>
            {Object.entries(challengeCategoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingBlock rows={4} /> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((c) => {
            const done = Boolean(data?.completedIds.has(c.id));
            const when = data?.completions.find((x) => x.challengeId === c.id)?.completedAt;
            return (
              <li key={c.id}>
                <Card className={cn("flex h-full flex-col p-5", done && "bg-surface-2")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="rose">{challengeCategoryLabels[c.category]}</Badge>
                      <Badge><Clock className="h-3 w-3" />{c.durationMinutes} min</Badge>
                    </div>
                    <FavoriteButton itemType="challenge" itemId={c.id} active={Boolean(data?.favoriteKeys.has(`challenge:${c.id}`))} className="-mr-2 -mt-2" />
                  </div>
                  <h2 className="mt-4 text-xl">{c.title}</h2>
                  <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-muted">{c.description}</p>
                  <div className="mt-5 flex items-center justify-between">
                    <span className="text-xs text-muted">{done && when ? `Réalisé le ${formatDate(when)}` : "À faire"}</span>
                    <Button size="sm" variant={done ? "secondary" : "soft"} loading={pending === c.id} onClick={() => toggle(c.id, done)}>
                      {done ? "Annuler" : <><Check className="h-4 w-4" />Marquer comme réalisé</>}
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
          {!list.length && <li className="text-sm text-muted md:col-span-2">Aucun défi ne correspond à ce filtre.</li>}
        </ul>
      )}
    </div>
  );
}
