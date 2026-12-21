"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Trash2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/segmented";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { journalSchema, type JournalForm as Values } from "@/lib/validation/schemas";
import type { JournalEntry } from "@/lib/data";
import { prepareImage } from "@/lib/image";

export const JOURNAL_CATEGORIES = ["Conversation", "Soirée", "Rendez-vous", "Défi", "Partie", "Projet", "Foi", "Gratitude", "Autre"];

export function JournalFormView({ entry }: { entry?: JournalEntry }) {
  const { repo, partnerName, invalidate } = useApp();
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [favorite, setFavorite] = useState(entry?.isFavorite ?? false);

  const form = useForm<Values>({
    resolver: zodResolver(journalSchema),
    defaultValues: {
      title: entry?.title ?? "",
      entryDate: entry?.entryDate ?? new Date().toISOString().slice(0, 10),
      category: entry?.category ?? "Conversation",
      content: entry?.content ?? "",
      visibility: entry?.visibility ?? "private",
    },
  });
  const shared = form.watch("visibility") === "shared";

  useEffect(() => {
    let url: string | null = null;
    if (file) url = URL.createObjectURL(file);
    else if (entry?.photoPath && !removePhoto) void repo.getPhotoUrl(entry.photoPath).then((u) => { url = u; setPreview(u); });
    setPreview(url);
    return () => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); };
  }, [file, entry?.photoPath, removePhoto, repo]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    try {
      setFile(await prepareImage(f));
      setRemovePhoto(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo invalide.");
    }
  };

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const input = { ...v, category: v.category || null, isFavorite: favorite };
      let id = entry?.id;
      if (entry) await repo.updateJournalEntry(entry.id, input);
      else id = (await repo.createJournalEntry(input)).id;
      if (file) await repo.uploadJournalPhoto(id!, file);
      else if (removePhoto && entry?.photoPath) await repo.removeJournalPhoto(entry.id);
      invalidate();
      toast(entry ? "Entrée mise à jour." : "Entrée ajoutée à votre journal.");
      router.push(`/journal/entree?id=${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    }
  });

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-5" noValidate>
      {error && <ErrorState message={error} />}
      <Field label="Titre" htmlFor="j-title" error={form.formState.errors.title?.message}>
        <Input id="j-title" placeholder="Notre première soirée ENTRE NOUS" {...form.register("title")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="j-date" error={form.formState.errors.entryDate?.message}>
          <Input id="j-date" type="date" {...form.register("entryDate")} />
        </Field>
        <Field label="Catégorie" htmlFor="j-cat">
          <Select id="j-cat" {...form.register("category")}>
            {JOURNAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Texte" htmlFor="j-content" error={form.formState.errors.content?.message}>
        <Textarea id="j-content" className="min-h-56" placeholder="Ce que nous avons partagé, ce que nous voulons retenir…" {...form.register("content")} />
      </Field>

      <div>
        <p className="mb-1.5 text-sm font-medium">Photo (facultatif)</p>
        {preview ? (
          <div className="relative inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Photo jointe" className="max-h-64 rounded-xl border border-line object-cover" />
            <button type="button" onClick={() => { setFile(null); setRemovePhoto(true); }} aria-label="Retirer la photo" className="absolute right-2 top-2 rounded-full bg-surface/90 p-2 text-danger shadow"><Trash2 className="h-4 w-4" /></button>
          </div>
        ) : (
          <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}><ImagePlus className="h-4 w-4" />Ajouter une photo</Button>
        )}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => pick(e.target.files?.[0])} />
        <p className="mt-1.5 text-xs text-muted">La photo est redimensionnée et ses données de localisation sont retirées.</p>
      </div>

      <div className="space-y-3 rounded-[18px] border border-line bg-surface p-4">
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="j-shared" className="text-sm">
            Partager avec {partnerName}
            <span className="block text-xs text-muted">{shared ? `${partnerName} pourra lire cette entrée.` : "Privée : vous seul pouvez la lire."}</span>
          </label>
          <Switch id="j-shared" checked={shared} onChange={(v) => form.setValue("visibility", v ? "shared" : "private")} label={`Partager avec ${partnerName}`} />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
          <label htmlFor="j-fav" className="text-sm">Marquer comme favori</label>
          <Switch id="j-fav" checked={favorite} onChange={setFavorite} label="Favori" />
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" loading={form.formState.isSubmitting}>{entry ? "Enregistrer" : "Ajouter au journal"}</Button>
        <Button variant="ghost" onClick={() => router.back()}>Annuler</Button>
      </div>
    </form>
  );
}
