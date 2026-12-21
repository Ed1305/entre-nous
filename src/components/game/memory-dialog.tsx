"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { journalSchema } from "@/lib/validation/schemas";

export function MemoryDialog({
  open, onClose, defaults,
}: { open: boolean; onClose: () => void; defaults: { title: string; category: string; content: string } }) {
  const { repo, invalidate, partnerName } = useApp();
  const toast = useToast();
  const [title, setTitle] = useState(defaults.title);
  const [content, setContent] = useState(defaults.content);
  const [shared, setShared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(defaults.title.length > 140 ? defaults.title.slice(0, 137) + "…" : defaults.title);
      setContent(defaults.content);
      setShared(false);
      setError(null);
    }
  }, [open, defaults.title, defaults.content]);

  const save = async () => {
    const input = {
      title, content, category: defaults.category, entryDate: new Date().toISOString().slice(0, 10),
      visibility: shared ? ("shared" as const) : ("private" as const),
    };
    const r = journalSchema.safeParse(input);
    if (!r.success) return setError(r.error.issues[0].message);
    setSaving(true);
    try {
      await repo.createJournalEntry({ ...r.data, category: r.data.category ?? null });
      invalidate();
      toast("Souvenir enregistré dans votre journal.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Enregistrer un souvenir" description="Il sera ajouté à votre journal.">
      <div className="space-y-4">
        <Field label="Titre" htmlFor="mem-title" error={error ?? undefined}>
          <Input id="mem-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Ce que vous voulez garder" htmlFor="mem-content">
          <Textarea id="mem-content" value={content} onChange={(e) => setContent(e.target.value)} />
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-surface-2 px-4 py-3">
          <label htmlFor="mem-shared" className="text-sm">
            Partager avec {partnerName}
            <span className="block text-xs text-muted">Sinon, vous seul pourrez le lire.</span>
          </label>
          <Switch id="mem-shared" checked={shared} onChange={setShared} label={`Partager avec ${partnerName}`} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button onClick={save} loading={saving}>Enregistrer</Button>
        </div>
      </div>
    </Dialog>
  );
}
