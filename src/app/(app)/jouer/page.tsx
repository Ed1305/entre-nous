"use client";
import Link from "next/link";
import { useState } from "react";
import { BookHeart, Clock, Dice5, Gem, HeartHandshake, ListOrdered, Smartphone, Sun, Target, Trophy } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useStartSession } from "@/lib/hooks/use-start-session";
import { categories, type CategoryId } from "@/content";
import { MODE_LABELS, SOIREE_SIZES, type DeviceMode, type GameMode, type Slot } from "@/lib/game/engine";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/states";
import { Segmented, Switch } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

type Choice = GameMode | "souvenirs";

const MODES: { id: Choice; letter: string; icon: typeof Dice5; text: string }[] = [
  { id: "classique", letter: "A", icon: ListOrdered, text: "Vous répondez à tour de rôle, catégorie par catégorie." },
  { id: "aleatoire", letter: "B", icon: Dice5, text: "Une question au hasard, jamais deux fois la même dans la partie." },
  { id: "soiree", letter: "C", icon: Clock, text: "Une soirée de 15 à 60 minutes, avec un mélange de thèmes." },
  { id: "profonde", letter: "D", icon: HeartHandshake, text: "Intimité émotionnelle et confiance, en douceur." },
  { id: "fiances", letter: "E", icon: Gem, text: "Mariage, finances, famille, foi, foyer et projets." },
  { id: "defis", letter: "F", icon: Target, text: "Des activités à vivre ensemble, au hasard." },
  { id: "question_du_jour", letter: "G", icon: Sun, text: "La même question pour vous deux, chaque jour." },
  { id: "souvenirs", letter: "H", icon: BookHeart, text: "Relire vos réponses partagées et votre journal." },
];

export default function PlayPage() {
  const { couple } = useApp();
  const { start, starting } = useStartSession();
  const linked = Boolean(couple?.partnerTwoId);
  const [mode, setMode] = useState<Choice>("classique");
  const [cats, setCats] = useState<CategoryId[]>(categories.map((c) => c.id));
  const [duration, setDuration] = useState<"15" | "30" | "45" | "60">("30");
  const [device, setDevice] = useState<DeviceMode>(linked ? "two_devices" : "one_device");
  const [first, setFirst] = useState<"1" | "2">("1");
  const [guessing, setGuessing] = useState(true);

  const toggleCat = (id: CategoryId) =>
    setCats((x) => (x.includes(id) ? (x.length > 1 ? x.filter((c) => c !== id) : x) : [...x, id]));

  const launch = () => {
    if (mode === "souvenirs") return;
    void start({
      mode,
      categoryIds: mode === "classique" || mode === "aleatoire" || mode === "soiree" ? cats : undefined,
      durationMinutes: mode === "soiree" ? (Number(duration) as 15 | 30 | 45 | 60) : undefined,
      deviceMode: device,
      startSlot: Number(first) as Slot,
      guessing: mode !== "defis" && guessing,
    });
  };

  return (
    <div>
      <PageHeader eyebrow="Jouer maintenant" title="Comment voulez-vous jouer ?" subtitle="Choisissez un mode, puis lancez la partie. Vous pouvez la quitter et la reprendre quand vous voulez." />

      <div role="radiogroup" aria-label="Mode de jeu" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODES.map(({ id, letter, icon: Icon, text }) => (
          <button
            key={id}
            role="radio"
            aria-checked={mode === id}
            onClick={() => setMode(id)}
            className={cn(
              "flex flex-col rounded-[18px] border p-5 text-left transition-colors",
              mode === id ? "border-primary bg-blush" : "border-line bg-surface hover:bg-surface-2",
            )}
          >
            <span className="flex items-center justify-between">
              <Icon className="h-5 w-5 text-primary" aria-hidden />
              <span className="font-serif text-sm text-muted">Mode {letter}</span>
            </span>
            <span className="mt-4 font-serif text-xl text-ink">{id === "souvenirs" ? "Nos souvenirs" : MODE_LABELS[id]}</span>
            <span className="mt-1.5 text-sm leading-relaxed text-muted">{text}</span>
          </button>
        ))}
      </div>

      <Card className="mt-8 space-y-7 p-6">
        {mode === "souvenirs" ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[15px] text-muted">Retrouvez les réponses que vous avez choisi de partager et vos pages de journal.</p>
            <Link href="/souvenirs" className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-[15px] font-medium text-on-primary">Ouvrir nos souvenirs</Link>
          </div>
        ) : (
          <>
            {(mode === "classique" || mode === "aleatoire" || mode === "soiree") && (
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Catégories</legend>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      aria-pressed={cats.includes(c.id)}
                      onClick={() => toggleCat(c.id)}
                      className={cn("rounded-full border px-3.5 py-1.5 text-sm", cats.includes(c.id) ? "border-primary bg-primary text-on-primary" : "border-line text-muted hover:text-ink")}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {mode === "soiree" && (
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Durée de la soirée</legend>
                <Segmented
                  label="Durée"
                  value={duration}
                  onChange={setDuration}
                  options={(["15", "30", "45", "60"] as const).map((d) => ({ value: d, label: `${d} min` }))}
                />
                <p className="mt-2 text-sm text-muted">
                  Environ {SOIREE_SIZES[Number(duration) as 15].questions} questions
                  {SOIREE_SIZES[Number(duration) as 15].challenges ? " et un défi" : ""}.
                </p>
              </fieldset>
            )}

            {mode !== "defis" && (
              <div className="flex items-start justify-between gap-4 rounded-[16px] bg-blush/60 p-4">
                <div>
                  <p className="flex items-center gap-2 font-medium" id="guessing-label"><Trophy className="h-4 w-4 text-gold" aria-hidden />Jeu des devinettes</p>
                  <p className="mt-1 text-sm text-muted">
                    {guessing
                      ? device === "two_devices"
                        ? "À chaque question, l'un répond et l'autre devine sa réponse. Vos deux réponses restent cachées jusqu'à ce que vous ayez tous les deux écrit, puis celui qui a répondu juge la supposition. Le score montre qui connaît le mieux l'autre."
                        : "À chaque question, l'un devine à voix haute ce que l'autre va répondre, puis celui qui répond juge la supposition. Le score montre qui connaît le mieux l'autre."
                      : "Désactivé : vous répondez simplement à tour de rôle, sans score."}
                  </p>
                </div>
                <Switch checked={guessing} onChange={setGuessing} label="Jeu des devinettes" />
              </div>
            )}

            <div className="grid gap-6 sm:grid-cols-2">
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Appareils</legend>
                <Segmented
                  label="Appareils"
                  value={device}
                  onChange={setDevice}
                  options={[
                    { value: "one_device", label: "Un téléphone" },
                    ...(linked ? [{ value: "two_devices" as const, label: "Deux téléphones" }] : []),
                  ]}
                />
                <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
                  {linked
                    ? device === "two_devices"
                      ? `La partie s'ouvre aussi sur le téléphone de votre partenaire.`
                      : "Vous vous passez le téléphone à chaque tour."
                    : <>Invitez votre partenaire dans <Link className="text-primary underline underline-offset-4" href="/parametres#partenaire">Paramètres</Link> pour jouer sur deux téléphones.</>}
                </p>
              </fieldset>
              {mode !== "defis" && mode !== "question_du_jour" && (
                <fieldset>
                  <legend className="mb-3 text-sm font-medium">Qui commence ?</legend>
                  <Segmented
                    label="Qui commence"
                    value={first}
                    onChange={setFirst}
                    options={[{ value: "1", label: couple!.partnerOneName }, { value: "2", label: couple!.partnerTwoName }]}
                  />
                </fieldset>
              )}
            </div>

            <Button size="lg" onClick={launch} loading={starting} className="w-full sm:w-auto">Lancer la partie</Button>
          </>
        )}
      </Card>
    </div>
  );
}
