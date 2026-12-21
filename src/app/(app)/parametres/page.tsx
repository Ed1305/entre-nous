"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Download, FileText, LogOut, Moon, Printer, ShieldCheck, Sun } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { ErrorState, PageHeader } from "@/components/ui/states";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { InvitePanel } from "@/components/couple/invite-panel";
import { ExportPdfDialog } from "@/components/settings/export-dialog";
import { collectExport, exportJson } from "@/lib/export";
import type { Experience } from "@/lib/data";

function Section({ id, title, text, children }: { id?: string; title: string; text?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 grid gap-4 border-t border-line py-8 md:grid-cols-[260px_1fr] md:gap-10">
      <div>
        <h2 className="text-xl">{title}</h2>
        {text && <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

const coupleEdit = z.object({
  partnerOneName: z.string().trim().min(1, "Indiquez un prénom.").max(60),
  partnerTwoName: z.string().trim().min(1, "Indiquez un prénom.").max(60),
  coupleName: z.string().trim().max(80).optional(),
  relationshipStart: z.string().optional(),
  experience: z.enum(["decouverte", "romantique", "profond", "equilibre"]),
});

export default function SettingsPage() {
  const { repo, user, profile, couple, mySlot, partnerName, refresh } = useApp();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const router = useRouter();
  const [pdfOpen, setPdfOpen] = useState(false);
  const [danger, setDanger] = useState<"account" | "space" | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [dangerError, setDangerError] = useState<string | null>(null);
  const [dangerBusy, setDangerBusy] = useState(false);
  const [displayName, setDisplayName] = useState(profile?.displayName ?? "");

  const form = useForm<z.infer<typeof coupleEdit>>({
    resolver: zodResolver(coupleEdit),
    values: {
      partnerOneName: couple!.partnerOneName,
      partnerTwoName: couple!.partnerTwoName,
      coupleName: couple!.coupleName ?? "",
      relationshipStart: couple!.relationshipStart ?? "",
      experience: couple!.experience,
    },
  });

  const saveCouple = form.handleSubmit(async (v) => {
    try {
      await repo.updateCouple({ ...v, coupleName: v.coupleName || null, relationshipStart: v.relationshipStart || null, experience: v.experience as Experience });
      await refresh();
      toast("Profil de couple mis à jour.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Enregistrement impossible.", "error");
    }
  });

  const saveName = async () => {
    if (!displayName.trim()) return toast("Indiquez un prénom.", "error");
    try {
      await repo.updateMyProfile({ displayName: displayName.trim().slice(0, 60) });
      await refresh();
      toast("Prénom mis à jour.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Enregistrement impossible.", "error");
    }
  };

  const json = async () => {
    try {
      await exportJson(await collectExport(repo, couple!), user!.id);
      toast("Sauvegarde créée.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Export impossible.", "error");
    }
  };

  const runDanger = async () => {
    setDangerBusy(true);
    setDangerError(null);
    try {
      if (danger === "space") await repo.deleteCoupleSpace(confirmText);
      else await repo.deleteMyAccount(confirmText);
      await refresh();
      router.replace(danger === "space" ? "/bienvenue" : "/");
    } catch (e) {
      setDangerError(e instanceof Error ? e.message : "Suppression impossible.");
    } finally {
      setDangerBusy(false);
    }
  };

  const isCreator = mySlot === 1;

  return (
    <div>
      <PageHeader eyebrow="Paramètres" title="Votre espace" />

      <Section title="Mon profil" text={`Connecté avec ${user?.email}.`}>
        <div className="flex max-w-md items-end gap-2">
          <Field label="Mon prénom" htmlFor="dn" className="flex-1"><Input id="dn" value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></Field>
          <Button variant="secondary" onClick={saveName}>Enregistrer</Button>
        </div>
      </Section>

      <Section title="Notre couple" text="Ces informations sont visibles par vous deux.">
        <form onSubmit={saveCouple} className="grid max-w-xl gap-4 sm:grid-cols-2" noValidate>
          <Field label="Premier partenaire" htmlFor="s-p1" error={form.formState.errors.partnerOneName?.message}><Input id="s-p1" {...form.register("partnerOneName")} /></Field>
          <Field label="Deuxième partenaire" htmlFor="s-p2" error={form.formState.errors.partnerTwoName?.message}><Input id="s-p2" {...form.register("partnerTwoName")} /></Field>
          <Field label="Surnom du couple" htmlFor="s-cn"><Input id="s-cn" {...form.register("coupleName")} /></Field>
          <Field label="Début de la relation" htmlFor="s-rs"><Input id="s-rs" type="date" {...form.register("relationshipStart")} /></Field>
          <Field label="Expérience" htmlFor="s-exp">
            <Select id="s-exp" {...form.register("experience")}>
              <option value="decouverte">Découverte</option>
              <option value="romantique">Romantique</option>
              <option value="profond">Profond</option>
              <option value="equilibre">Équilibré</option>
            </Select>
          </Field>
          <Field label="Langue" htmlFor="s-lang"><Select id="s-lang" disabled><option>Français</option></Select></Field>
          <div className="sm:col-span-2"><Button type="submit" loading={form.formState.isSubmitting}>Enregistrer</Button></div>
        </form>
      </Section>

      <Section id="partenaire" title="Mon/ma partenaire" text="Chacun a son propre compte. Reliez-les pour jouer sur deux téléphones et partager votre progression.">
        <Card className="p-5"><InvitePanel /></Card>
      </Section>

      <Section title="Apparence">
        <Segmented
          label="Thème"
          value={theme}
          onChange={setTheme}
          options={[{ value: "light", label: "Clair" }, { value: "dark", label: "Bordeaux" }]}
        />
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">{theme === "light" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}Le thème est enregistré sur cet appareil.</p>
      </Section>

      <Section title="Exporter et imprimer" text="Vos données vous appartiennent.">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setPdfOpen(true)}><FileText className="h-4 w-4" />Exporter en PDF</Button>
          <Button variant="secondary" onClick={json}><Download className="h-4 w-4" />Sauvegarde JSON</Button>
          <Link href="/imprimer" className={buttonClasses("secondary")}><Printer className="h-4 w-4" />Cartes à imprimer</Link>
        </div>
        <p className="mt-2 text-sm text-muted">La sauvegarde contient ce que votre compte peut lire. Les réponses privées de {partnerName} n&apos;y figurent jamais.</p>
      </Section>

      <Section title="Confidentialité">
        <div className="flex items-start gap-3 rounded-[18px] bg-surface-2 p-4 text-sm leading-relaxed">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          <div className="space-y-2">
            <p>Vos réponses écrites et votre journal sont <strong>privés par défaut</strong>. {partnerName} ne les voit que si vous choisissez « Partager ».</p>
            <p>Seuls vous deux avez accès à votre espace. Les données sont chiffrées pendant leur transfert (HTTPS) ; elles ne sont pas chiffrées de bout en bout.</p>
            {repo.kind === "demo" && <p>En mode démo, tout reste dans ce navigateur et disparaît si vous effacez ses données.</p>}
          </div>
        </div>
      </Section>

      <Section title="Compte">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={async () => { await repo.signOut(); router.replace("/"); }}><LogOut className="h-4 w-4" />Se déconnecter</Button>
        </div>
      </Section>

      <Section title="Zone sensible" text="Ces actions sont définitives.">
        <div className="space-y-3">
          {isCreator && (
            <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-medium">Supprimer notre espace couple</p><p className="text-sm text-muted">Parties, réponses, favoris, journal et projets seront effacés pour vous deux.</p></div>
              <Button variant="danger" size="sm" onClick={() => { setDanger("space"); setConfirmText(""); }}>Supprimer l&apos;espace</Button>
            </Card>
          )}
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-medium">Supprimer mon compte</p><p className="text-sm text-muted">{isCreator ? "Votre espace couple sera aussi supprimé, puisque vous l'avez créé." : "Vous quitterez l'espace ; vos réponses et entrées seront effacées."}</p></div>
            <Button variant="danger" size="sm" onClick={() => { setDanger("account"); setConfirmText(""); }}>Supprimer mon compte</Button>
          </Card>
        </div>
      </Section>

      <ExportPdfDialog open={pdfOpen} onClose={() => setPdfOpen(false)} />
      <Dialog
        open={danger !== null}
        onClose={() => setDanger(null)}
        title={danger === "space" ? "Supprimer votre espace couple ?" : "Supprimer votre compte ?"}
        description="Cette action ne peut pas être annulée. Tapez SUPPRIMER pour confirmer."
      >
        <div className="space-y-4">
          {dangerError && <ErrorState message={dangerError} />}
          <Field label="Confirmation" htmlFor="confirm-del"><Input id="confirm-del" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" /></Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDanger(null)}>Annuler</Button>
            <Button variant="danger" disabled={confirmText !== "SUPPRIMER"} loading={dangerBusy} onClick={runDanger}>Supprimer définitivement</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
