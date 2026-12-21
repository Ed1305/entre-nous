"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingBlock } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { collectExport, exportPdf, type ExportData } from "@/lib/export";
import { challengeById, questionById } from "@/content";
import { formatDate } from "@/lib/format";

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-1.5 text-sm hover:bg-surface-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
      <span>{children}</span>
    </label>
  );
}

export function ExportPdfDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { repo, couple, user } = useApp();
  const toast = useToast();
  const [data, setData] = useState<ExportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState({ progress: true, favorites: true, challenges: true, projects: true });
  const [journalIds, setJournalIds] = useState<string[]>([]);
  const [answerIds, setAnswerIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !couple) return;
    setData(null);
    collectExport(repo, couple).then(setData).catch((e) => setError(e instanceof Error ? e.message : "Chargement impossible."));
  }, [open, repo, couple]);

  const toggle = (list: string[], set: (v: string[]) => void, id: string, on: boolean) => set(on ? [...list, id] : list.filter((x) => x !== id));
  const items = new Map(data?.items.map((i) => [i.id, i]));

  const run = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await exportPdf(data, { ...sel, journalIds, answerIds });
      toast("PDF créé.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Exporter en PDF" description="Choisissez ce qui figurera dans le document. Rien n'est envoyé : le fichier est créé sur cet appareil.">
      {error && <ErrorState message={error} />}
      {!data ? <LoadingBlock rows={2} /> : (
        <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Sections</p>
            <Check checked={sel.progress} onChange={(v) => setSel({ ...sel, progress: v })}>Rapport de progression</Check>
            <Check checked={sel.favorites} onChange={(v) => setSel({ ...sel, favorites: v })}>Questions favorites</Check>
            <Check checked={sel.challenges} onChange={(v) => setSel({ ...sel, challenges: v })}>Défis réalisés</Check>
            <Check checked={sel.projects} onChange={(v) => setSel({ ...sel, projects: v })}>Projets partagés</Check>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Entrées du journal</p>
            {!data.journal.length && <p className="px-2 text-sm text-muted">Aucune entrée.</p>}
            {data.journal.map((j) => (
              <Check key={j.id} checked={journalIds.includes(j.id)} onChange={(v) => toggle(journalIds, setJournalIds, j.id, v)}>
                {j.title} <span className="text-muted">· {formatDate(j.entryDate)}{j.authorId !== user?.id ? " · partagée" : ""}</span>
              </Check>
            ))}
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Réponses écrites</p>
            {!data.answers.length && <p className="px-2 text-sm text-muted">Aucune réponse écrite.</p>}
            {data.answers.map((a) => {
              const it = items.get(a.sessionItemId);
              const label = it?.questionId ? questionById[it.questionId]?.question : it?.challengeId ? challengeById[it.challengeId]?.title : "Réponse";
              return (
                <Check key={a.id} checked={answerIds.includes(a.id)} onChange={(v) => toggle(answerIds, setAnswerIds, a.id, v)}>
                  {label} <span className="text-muted">· {a.authorId === user?.id ? (a.visibility === "private" ? "privée" : "partagée") : "partagée par votre partenaire"}</span>
                </Check>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Annuler</Button>
        <Button onClick={run} loading={busy} disabled={!data}>Créer le PDF</Button>
      </div>
    </Dialog>
  );
}
