"use client";
import Link from "next/link";
import { useState } from "react";
import { BookHeart, Lock, Users } from "lucide-react";
import { categoryById, challengeById, questionById } from "@/content";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "@/lib/hooks/use-data";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/format";

type Memory =
  | { kind: "answer"; id: string; date: string; title: string; text: string; mine: boolean; shared: boolean; label: string }
  | { kind: "journal"; id: string; date: string; title: string; text: string; mine: boolean; shared: boolean; label: string };

export default function MemoriesPage() {
  const { repo, user, partnerName, invalidate } = useApp();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const { data, loading, error } = useData(async () => {
    const [answers, items, journal] = await Promise.all([repo.listAnswers(), repo.listAllSessionItems(), repo.listJournal()]);
    const byItem = new Map(items.map((i) => [i.id, i]));
    const list: Memory[] = [
      ...answers.map((a) => {
        const it = byItem.get(a.sessionItemId);
        const q = it?.questionId ? questionById[it.questionId] : null;
        const c = it?.challengeId ? challengeById[it.challengeId] : null;
        return {
          kind: "answer" as const, id: a.id, date: a.createdAt, title: q?.question ?? c?.title ?? "Réponse", text: a.content,
          mine: a.authorId === user?.id, shared: a.visibility === "shared", label: q ? categoryById[q.categoryId].shortName : "Défi",
        };
      }),
      ...journal.map((j) => ({
        kind: "journal" as const, id: j.id, date: j.entryDate, title: j.title, text: j.content,
        mine: j.authorId === user?.id, shared: j.visibility === "shared", label: "Journal",
      })),
    ];
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, []);

  const toggleShare = async (m: Memory) => {
    setBusy(m.id);
    try {
      if (m.kind === "answer") await repo.setAnswerVisibility(m.id, m.shared ? "private" : "shared");
      else await repo.updateJournalEntry(m.id, { visibility: m.shared ? "private" : "shared" });
      invalidate();
      toast(m.shared ? "Gardé pour vous." : `Partagé avec ${partnerName}.`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Action impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Mode H · Nos souvenirs" title="Ce que vous avez partagé" subtitle={`Vos réponses écrites et vos pages de journal. Ce qui est privé reste visible pour vous seul ; ce qui est partagé, ${partnerName} le voit aussi.`} />
      {error && <ErrorState message={error} />}
      {loading ? <LoadingBlock /> : !data?.length ? (
        <EmptyState icon={<BookHeart className="h-5 w-5" />} title="Pas encore de souvenirs" text="Pendant une partie, écrivez une réponse ou enregistrez un souvenir : il apparaîtra ici." action={<Link href="/jouer" className={buttonClasses()}>Jouer maintenant</Link>} />
      ) : (
        <ol className="relative space-y-4 border-l border-line pl-6">
          {data.map((m) => (
            <li key={`${m.kind}-${m.id}`} className="relative">
              <span aria-hidden className="absolute -left-[29px] top-6 h-2.5 w-2.5 rounded-full bg-rose" />
              <Card className="p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{formatDate(m.date)}</span>
                  <Badge tone="rose">{m.label}</Badge>
                  <Badge>{m.mine ? "Vous" : partnerName}</Badge>
                </div>
                {m.kind === "journal" ? (
                  <Link href={`/journal/entree?id=${m.id}`} className="mt-3 block font-serif text-xl hover:text-primary">{m.title}</Link>
                ) : (
                  <p className="mt-3 font-serif text-lg italic text-wine">« {m.title} »</p>
                )}
                {m.text && <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-[15px] leading-relaxed">{m.text}</p>}
                {m.mine && (
                  <button disabled={busy === m.id} onClick={() => toggleShare(m)} className="mt-4 inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline disabled:opacity-50">
                    {m.shared ? <><Users className="h-4 w-4" />Partagé · garder pour moi</> : <><Lock className="h-4 w-4" />Privé · partager avec {partnerName}</>}
                  </button>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
