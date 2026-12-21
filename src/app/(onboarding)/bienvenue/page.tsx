"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Check } from "lucide-react";
import { RequireUser } from "@/components/layout/guards";
import { Logo } from "@/components/layout/logo";
import { DemoBanner } from "@/components/layout/demo-banner";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { InvitePanel } from "@/components/couple/invite-panel";
import { useApp } from "@/components/providers/app-provider";
import { coupleSchema, type CoupleForm } from "@/lib/validation/schemas";
import type { Experience } from "@/lib/data";
import { cn } from "@/lib/cn";

const EXPERIENCES: { id: Experience; title: string; text: string }[] = [
  { id: "decouverte", title: "Découverte", text: "Des questions légères pour apprendre à se connaître." },
  { id: "romantique", title: "Romantique", text: "Tendresse, attentions et souvenirs à deux." },
  { id: "profond", title: "Profond", text: "Émotions, confiance et conversations qui comptent." },
  { id: "equilibre", title: "Équilibré", text: "Un peu de tout, au rythme de votre soirée." },
];

const RULES = [
  ["Chacun son tour", "Vous répondez à tour de rôle. L'application indique à qui c'est le tour."],
  ["Écouter sans juger", "Accueillez la réponse de l'autre avec curiosité, sans la corriger."],
  ["Passer, c'est permis", "Chacun peut passer une question, sans avoir à se justifier."],
  ["Respecter les limites", "Ce que l'autre ne veut pas partager lui appartient."],
  ["Aucune mauvaise réponse", "Il n'y a ni score, ni note, ni compatibilité. Seulement vous deux."],
];

function Onboarding() {
  const { repo, profile, couple, refresh } = useApp();
  const router = useRouter();
  const [step, setStep] = useState(couple ? 5 : 1);
  const [experience, setExperience] = useState<Experience>("equilibre");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useForm<CoupleForm>({
    resolver: zodResolver(coupleSchema),
    defaultValues: { partnerOneName: profile?.displayName ?? "", partnerTwoName: "", coupleName: "", relationshipStart: "", language: "fr" },
  });

  useEffect(() => {
    if (profile && !form.getValues("partnerOneName")) form.setValue("partnerOneName", profile.displayName);
  }, [profile, form]);

  const createSpace = async () => {
    setSaving(true);
    setError(null);
    try {
      const v = form.getValues();
      await repo.createCouple({
        partnerOneName: v.partnerOneName.trim(),
        partnerTwoName: v.partnerTwoName.trim(),
        coupleName: v.coupleName?.trim() || null,
        relationshipStart: v.relationshipStart || null,
        experience,
      });
      await refresh();
      setStep(5);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de créer votre espace.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <header className="pt-safe mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-5">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pb-12">
        <ol aria-label={`Étape ${step} sur 5`} className="mb-10 flex gap-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <li key={i} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-primary" : "bg-line")} />
          ))}
        </ol>

        {step > 1 && step < 5 && (
          <button onClick={() => setStep(step - 1)} className="mb-6 inline-flex items-center gap-1.5 self-start text-sm text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Retour
          </button>
        )}

        <div key={step} className="animate-fade-up">
          {step === 1 && (
            <section className="pt-8 text-center">
              <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.24em] text-muted">Bienvenue</p>
              <h1 className="text-5xl leading-tight">Bienvenue dans ENTRE NOUS.</h1>
              <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-muted">
                Un espace pour mieux se connaître, se comprendre et construire quelque chose de beau ensemble.
              </p>
              <Button size="lg" className="mt-10" onClick={() => setStep(2)}>Commencer notre aventure</Button>
              <p className="mt-6 text-sm text-muted">
                Votre partenaire a déjà créé votre espace ?{" "}
                <Link href="/rejoindre" className="text-primary underline underline-offset-4">J&apos;ai un code</Link>
              </p>
            </section>
          )}

          {step === 2 && (
            <section>
              <h1 className="text-4xl">Votre profil de couple</h1>
              <p className="mt-2 text-[15px] text-muted">Ces prénoms s&apos;afficheront pendant le jeu.</p>
              <form
                className="mt-8 space-y-5"
                noValidate
                onSubmit={form.handleSubmit(() => setStep(3))}
              >
                <Field label="Nom du premier partenaire (vous)" htmlFor="p1" error={form.formState.errors.partnerOneName?.message}>
                  <Input id="p1" autoComplete="given-name" {...form.register("partnerOneName")} />
                </Field>
                <Field label="Nom du deuxième partenaire" htmlFor="p2" error={form.formState.errors.partnerTwoName?.message}>
                  <Input id="p2" autoComplete="off" {...form.register("partnerTwoName")} />
                </Field>
                <Field label="Surnom du couple (facultatif)" htmlFor="cn" error={form.formState.errors.coupleName?.message}>
                  <Input id="cn" placeholder="Par exemple : Nous deux" {...form.register("coupleName")} />
                </Field>
                <Field label="Début de la relation (facultatif)" htmlFor="rs" error={form.formState.errors.relationshipStart?.message}>
                  <Input id="rs" type="date" max={new Date().toISOString().slice(0, 10)} {...form.register("relationshipStart")} />
                </Field>
                <Field label="Langue préférée" htmlFor="lang">
                  <Select id="lang" {...form.register("language")}>
                    <option value="fr">Français</option>
                  </Select>
                </Field>
                <Button type="submit" className="w-full">Continuer</Button>
              </form>
            </section>
          )}

          {step === 3 && (
            <section>
              <h1 className="text-4xl">Quelle expérience vous ressemble ?</h1>
              <p className="mt-2 text-[15px] text-muted">Vous pourrez changer cela à tout moment.</p>
              <div role="radiogroup" aria-label="Expérience" className="mt-8 grid gap-3 sm:grid-cols-2">
                {EXPERIENCES.map((x) => (
                  <button
                    key={x.id}
                    role="radio"
                    aria-checked={experience === x.id}
                    onClick={() => setExperience(x.id)}
                    className={cn(
                      "relative rounded-[18px] border p-5 text-left transition-colors",
                      experience === x.id ? "border-primary bg-blush" : "border-line bg-surface hover:bg-surface-2",
                    )}
                  >
                    {experience === x.id && <Check className="absolute right-4 top-4 h-4 w-4 text-primary" />}
                    <p className="font-serif text-xl">{x.title}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{x.text}</p>
                  </button>
                ))}
              </div>
              <Button className="mt-8 w-full" onClick={() => setStep(4)}>Continuer</Button>
            </section>
          )}

          {step === 4 && (
            <section>
              <h1 className="text-4xl">Nos règles du jeu</h1>
              <ol className="mt-8 space-y-4">
                {RULES.map(([t, d], i) => (
                  <li key={t} className="flex gap-4 rounded-[18px] border border-line bg-surface p-4">
                    <span className="font-serif text-2xl leading-none text-gold">{i + 1}</span>
                    <div>
                      <p className="font-medium">{t}</p>
                      <p className="mt-0.5 text-sm text-muted">{d}</p>
                    </div>
                  </li>
                ))}
              </ol>
              {error && <div className="mt-5"><ErrorState message={error} /></div>}
              <Button className="mt-8 w-full" loading={saving} onClick={createSpace}>Nous sommes d&apos;accord</Button>
            </section>
          )}

          {step === 5 && (
            <section>
              <h1 className="text-4xl">Votre espace est prêt.</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Invitez votre partenaire pour jouer chacun sur votre téléphone. Vous pouvez aussi jouer ensemble sur un seul appareil et l&apos;inviter plus tard.
              </p>
              <div className="mt-8 rounded-[18px] border border-line bg-surface p-5">
                <InvitePanel />
              </div>
              <Button size="lg" className="mt-8 w-full" onClick={() => router.push("/tableau-de-bord")}>Entrer dans notre espace</Button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <RequireUser>
      <Onboarding />
    </RequireUser>
  );
}
