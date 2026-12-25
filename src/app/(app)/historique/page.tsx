"use client";
import Link from "next/link";
import { History, PlayCircle } from "lucide-react";
import { categories, categoryById, questionById } from "@/content";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "@/lib/hooks/use-data";
import { MODE_LABELS } from "@/lib/game/engine";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/states";
import { formatDate, formatDuration, formatTime } from "@/lib/format";
import { scoreGuesses } from "@/lib/game/guessing";

const STATUS = { active: "En cours", paused: "En pause", completed: "Terminée", abandoned: "Abandonnée" } as const;

export default function HistoryPage() {
  const { repo, couple } = useApp();
  const { data, loading, error } = useData(async () => {
    const [sessions, items] = await Promise.all([repo.listSessions(), repo.listAllSessionItems()]);
    return { sessions, items };
  }, []);

  return (
    <div>
      <PageHeader eyebrow="Historique" title="Vos parties" subtitle="Chaque partie reste ici. Reprenez celles que vous n'avez pas terminées." />
      {error && <ErrorState message={error} />}
      {loading ? <LoadingBlock /> : !data?.sessions.length ? (
        <EmptyState icon={<History className="h-5 w-5" />} title="Aucune partie pour l'instant" text="Votre première conversation apparaîtra ici." action={<Link href="/jouer" className={buttonClasses()}>Lancer une partie</Link>} />
      ) : (
        <ul className="space-y-3">
          {data.sessions.map((s) => {
            const items = data.items.filter((i) => i.sessionId === s.id);
            const answered = items.filter((i) => i.itemType === "question" && i.answeredAt).length;
            const totalQ = items.filter((i) => i.itemType === "question").length;
            const challengesDone = items.filter((i) => i.itemType === "challenge" && i.answeredAt).length;
            const cats = [...new Set(items.filter((i) => i.questionId && (i.answeredAt || i.discovered)).map((i) => questionById[i.questionId!]?.categoryId))].filter(Boolean);
            const end = s.completedAt ?? s.updatedAt;
            const unfinished = s.status === "active" || s.status === "paused";
            const score = s.settings.guessing ? scoreGuesses(items) : null;
            return (
              <li key={s.id}>
                <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-xl">{MODE_LABELS[s.mode]}</h2>
                      <Badge tone={s.status === "completed" ? "success" : unfinished ? "rose" : "neutral"}>{STATUS[s.status]}</Badge>
                      {s.deviceMode === "two_devices" && <Badge>Deux téléphones</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted">{formatDate(s.startedAt)} à {formatTime(s.startedAt)} · {formatDuration(new Date(end).getTime() - new Date(s.startedAt).getTime())}</p>
                    <p className="mt-2 text-sm">
                      {answered} / {totalQ} questions{challengesDone ? ` · ${challengesDone} défi${challengesDone > 1 ? "s" : ""} réalisé${challengesDone > 1 ? "s" : ""}` : ""}
                    </p>
                    {score && score.rounds > 0 && (
                      <p className="mt-1 text-sm text-muted">
                        Devinettes : {couple!.partnerOneName} {score.bySlot[1].points}/{score.bySlot[1].max} · {couple!.partnerTwoName} {score.bySlot[2].points}/{score.bySlot[2].max}
                      </p>
                    )}
                    {cats.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {categories.filter((c) => cats.includes(c.id)).map((c) => <Badge key={c.id} tone="rose">{categoryById[c.id].shortName}</Badge>)}
                      </div>
                    )}
                  </div>
                  {unfinished && (
                    <Link href={`/jouer/partie?id=${s.id}`} className={buttonClasses("soft", "sm", "self-start sm:self-center")}><PlayCircle className="h-4 w-4" />Reprendre</Link>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
