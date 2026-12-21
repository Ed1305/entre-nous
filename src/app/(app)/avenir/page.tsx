"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarDays, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { futureModules, questionById } from "@/content";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "@/lib/hooks/use-data";
import { useStartSession } from "@/lib/hooks/use-start-session";
import { Button } from "@/components/ui/button";
import { Badge, Card, SectionTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { projectSchema, type ProjectForm } from "@/lib/validation/schemas";
import type { ProjectStatus, SharedProject } from "@/lib/data";
import { formatDate } from "@/lib/format";

const STATUS: Record<ProjectStatus, string> = { idee: "Idée", planifie: "Planifié", en_cours: "En cours", termine: "Terminé" };

export default function FuturePage() {
  const { repo, couple, invalidate } = useApp();
  const toast = useToast();
  const { start, starting } = useStartSession();
  const projects = useData(() => repo.listProjects(), []);
  const [editing, setEditing] = useState<SharedProject | "new" | null>(null);
  const [presetModule, setPresetModule] = useState<string | undefined>();

  const who = { one: couple!.partnerOneName, two: couple!.partnerTwoName, both: "Tous les deux" };

  const remove = async (p: SharedProject) => {
    if (!confirm(`Supprimer « ${p.title} » ?`)) return;
    try {
      await repo.deleteProject(p.id);
      invalidate();
      toast("Projet supprimé.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Suppression impossible.", "error");
    }
  };

  return (
    <div className="space-y-14">
      <PageHeader eyebrow="Notre avenir" title={<>Construisons <em className="text-wine">notre demain</em></>} subtitle="Dix conversations pour préparer votre vie commune, et un tableau pour vos projets. Ici, il n'y a ni score ni bonne réponse." />

      <section>
        <SectionTitle eyebrow="Conversations" title="Dix thèmes à explorer" />
        <div className="grid gap-4 md:grid-cols-2">
          {futureModules.map((m) => (
            <Card key={m.id} className="flex flex-col p-5">
              <h3 className="text-xl">{m.title}</h3>
              <p className="mt-1 text-sm text-muted">{m.description}</p>
              <ul className="mt-4 flex-1 space-y-1.5 border-l-2 border-blush pl-3 text-[14px] text-ink/85">
                {m.questionIds.map((id) => <li key={id}>{questionById[id].question}</li>)}
              </ul>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button size="sm" variant="soft" disabled={starting} onClick={() => start({ mode: "fiances", items: m.questionIds.map((id) => ({ itemType: "question" as const, id })) })}>
                  <MessageCircle className="h-4 w-4" />En parler
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setPresetModule(m.id); setEditing("new"); }}>
                  <Plus className="h-4 w-4" />Ajouter un projet
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="Planification" title="Notre tableau de projets" action={<Button size="sm" onClick={() => { setPresetModule(undefined); setEditing("new"); }}><Plus className="h-4 w-4" />Nouveau projet</Button>} />
        {projects.error && <ErrorState message={projects.error} />}
        {projects.loading ? <LoadingBlock /> : !projects.data?.length ? (
          <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Aucun projet pour l'instant" text="Un voyage, un appartement, une épargne, un mariage : notez ce que vous voulez bâtir ensemble." action={<Button onClick={() => setEditing("new")}>Ajouter un premier projet</Button>} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {(Object.keys(STATUS) as ProjectStatus[]).map((s) => {
              const col = projects.data!.filter((p) => p.status === s);
              return (
                <div key={s} className="rounded-[18px] bg-surface-2 p-3">
                  <p className="mb-3 flex items-center justify-between px-1 text-sm font-medium">{STATUS[s]}<span className="text-muted">{col.length}</span></p>
                  <ul className="space-y-2.5">
                    {col.map((p) => (
                      <li key={p.id}>
                        <Card className="p-4">
                          <p className="font-medium leading-snug">{p.title}</p>
                          {p.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{p.description}</p>}
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <Badge>{who[p.assignedPartner]}</Badge>
                            {p.targetDate && <Badge tone="gold"><CalendarDays className="h-3 w-3" />{formatDate(p.targetDate)}</Badge>}
                          </div>
                          {p.notes && <p className="mt-3 border-t border-line pt-2 text-xs text-muted">{p.notes}</p>}
                          <div className="mt-3 flex justify-end gap-1">
                            <button onClick={() => setEditing(p)} aria-label={`Modifier ${p.title}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-ink"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => remove(p)} aria-label={`Supprimer ${p.title}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ProjectDialog
        project={editing === "new" ? null : editing}
        open={editing !== null}
        presetModule={presetModule}
        onClose={() => setEditing(null)}
        names={who}
      />
    </div>
  );
}

function ProjectDialog({
  open, project, presetModule, onClose, names,
}: { open: boolean; project: SharedProject | null; presetModule?: string; onClose: () => void; names: Record<"one" | "two" | "both", string> }) {
  const { repo, invalidate } = useApp();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    values: {
      title: project?.title ?? "",
      description: project?.description ?? "",
      targetDate: project?.targetDate ?? "",
      assignedPartner: project?.assignedPartner ?? "both",
      status: project?.status ?? "idee",
      notes: project?.notes ?? "",
      module: project?.module ?? presetModule ?? "",
    },
  });

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const input = {
      title: v.title, description: v.description || null, targetDate: v.targetDate || null,
      assignedPartner: v.assignedPartner, status: v.status, notes: v.notes || null, module: v.module || null,
    };
    try {
      if (project) await repo.updateProject(project.id, input);
      else await repo.createProject(input);
      invalidate();
      toast(project ? "Projet mis à jour." : "Projet ajouté.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    }
  });

  return (
    <Dialog open={open} onClose={onClose} title={project ? "Modifier le projet" : "Nouveau projet"}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <ErrorState message={error} />}
        <Field label="Nom du projet" htmlFor="p-title" error={form.formState.errors.title?.message}>
          <Input id="p-title" {...form.register("title")} />
        </Field>
        <Field label="Description" htmlFor="p-desc">
          <Textarea id="p-desc" className="min-h-20" {...form.register("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date visée" htmlFor="p-date"><Input id="p-date" type="date" {...form.register("targetDate")} /></Field>
          <Field label="Responsable" htmlFor="p-who">
            <Select id="p-who" {...form.register("assignedPartner")}>
              <option value="both">{names.both}</option>
              <option value="one">{names.one}</option>
              <option value="two">{names.two}</option>
            </Select>
          </Field>
          <Field label="Statut" htmlFor="p-status">
            <Select id="p-status" {...form.register("status")}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Thème" htmlFor="p-module">
            <Select id="p-module" {...form.register("module")}>
              <option value="">Aucun</option>
              {futureModules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Notes" htmlFor="p-notes"><Textarea id="p-notes" className="min-h-20" {...form.register("notes")} /></Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" loading={form.formState.isSubmitting}>Enregistrer</Button>
        </div>
      </form>
    </Dialog>
  );
}
