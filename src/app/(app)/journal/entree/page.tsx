"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, Pencil, Star, Trash2, Users } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "@/lib/hooks/use-data";
import { Button, buttonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { JournalFormView } from "@/components/journal/journal-form";
import { formatDate } from "@/lib/format";

function Entry() {
  const id = useSearchParams().get("id") ?? "";
  const { repo, user, partnerName, invalidate } = useApp();
  const router = useRouter();
  const toast = useToast();
  const { data: entry, loading, error } = useData(() => repo.getJournalEntry(id), [id]);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    let url: string | null = null;
    if (entry?.photoPath) void repo.getPhotoUrl(entry.photoPath).then((u) => { url = u; setPhoto(u); });
    else setPhoto(null);
    return () => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); };
  }, [entry?.photoPath, repo]);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorState message={error} />;
  if (!entry) return <EmptyState title="Entrée introuvable" text="Elle a peut-être été supprimée, ou elle est privée." action={<Link href="/journal" className={buttonClasses()}>Retour au journal</Link>} />;

  const mine = entry.authorId === user?.id;
  if (editing) return (<div><button onClick={() => setEditing(false)} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Annuler</button><h1 className="mb-8 text-4xl">Modifier l&apos;entrée</h1><JournalFormView entry={entry} /></div>);

  const remove = async () => {
    try {
      await repo.deleteJournalEntry(entry.id);
      invalidate();
      toast("Entrée supprimée.");
      router.push("/journal");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Suppression impossible.", "error");
    }
  };

  return (
    <article className="mx-auto max-w-2xl">
      <Link href="/journal" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Journal</Link>
      <p className="text-sm text-muted">{formatDate(entry.entryDate)}</p>
      <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{entry.title}</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {entry.category && <Badge tone="rose">{entry.category}</Badge>}
        <Badge>{entry.visibility === "shared" ? <><Users className="h-3 w-3" />Partagée avec {mine ? partnerName : "vous"}</> : <><Lock className="h-3 w-3" />Privée</>}</Badge>
        {entry.isFavorite && <Badge tone="gold"><Star className="h-3 w-3" fill="currentColor" />Favori</Badge>}
        {!mine && <Badge>Écrite par {partnerName}</Badge>}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="" className="mt-8 w-full rounded-[18px] border border-line object-cover" />}
      <div className="mt-8 whitespace-pre-wrap text-[17px] leading-[1.75] text-ink">{entry.content || <span className="text-muted">Aucun texte.</span>}</div>
      {mine && (
        <div className="mt-12 flex gap-2 border-t border-line pt-6">
          <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Modifier</Button>
          <Button variant="ghost" className="text-danger" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" />Supprimer</Button>
        </div>
      )}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Supprimer cette entrée ?" description="Elle sera supprimée définitivement, avec sa photo.">
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Annuler</Button>
          <Button variant="danger" onClick={remove}>Supprimer</Button>
        </div>
      </Dialog>
    </article>
  );
}

export default function EntryPage() {
  return <Suspense><Entry /></Suspense>;
}
