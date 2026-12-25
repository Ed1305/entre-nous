"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, PlayCircle, Target, UserPlus } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useOverview } from "@/lib/hooks/use-overview";
import { useStartSession } from "@/lib/hooks/use-start-session";
import { useData } from "@/lib/hooks/use-data";
import { categories, challengeById, questionById, questions } from "@/content";
import { questionOfTheDay, MODE_LABELS } from "@/lib/game/engine";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, Eyebrow, Progress, SectionTitle } from "@/components/ui/card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { FavoriteButton } from "@/components/game/favorite-button";
import { ScoreSummary } from "@/components/game/score-summary";
import { formatDate, formatDay } from "@/lib/format";

export default function DashboardPage() {
  const { couple, repo } = useApp();
  const { data, loading, error } = useOverview();
  const { start, starting } = useStartSession();
  const daily = questionOfTheDay();
  const active = data?.sessions.find((s) => s.status === "active" || s.status === "paused");
  const latest = data?.sessions[0];
  const latestBundle = useData(() => (latest ? repo.getSession(latest.id) : Promise.resolve(null)), [latest?.id]);
  const lastItem = latestBundle.data?.items.find((i) => i.position === latestBundle.data?.session.currentPosition);
  const lastQuestion = lastItem?.questionId ? questionById[lastItem.questionId] : null;

  const exploredCats = data ? categories.filter((c) => questions.some((q) => q.categoryId === c.id && data.discovered.has(q.id))).length : 0;
  const stats = data && [
    { label: "Questions découvertes", value: data.discovered.size, of: 120 },
    { label: "Défis réalisés", value: data.completedIds.size, of: 30 },
    { label: "Catégories explorées", value: exploredCats, of: 6 },
    { label: "Questions favorites", value: data.favorites.filter((f) => f.itemType === "question").length },
  ];

  return (
    <div className="space-y-12">
      <header>
        <Eyebrow className="mb-2">{formatDay(new Date())}</Eyebrow>
        <h1 className="text-4xl leading-tight sm:text-5xl">
          Bonjour, {couple!.partnerOneName} <span className="italic text-wine">&amp;</span> {couple!.partnerTwoName}
        </h1>
        <p className="mt-3 text-[15px] text-muted">Chaque conversation est une nouvelle occasion de se découvrir.</p>
      </header>

      {error && <ErrorState message={error} />}

      {!couple!.partnerTwoId && (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-primary"><UserPlus className="h-5 w-5" /></span>
            <div>
              <p className="font-medium">Invitez {couple!.partnerTwoName} à vous rejoindre</p>
              <p className="text-sm text-muted">Pour jouer chacun sur son téléphone et synchroniser votre progression.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/parametres#partenaire" className={buttonClasses("soft", "sm")}>Inviter</Link>
            <Link href="/rejoindre" className={buttonClasses("secondary", "sm")}>J&apos;ai reçu un code</Link>
          </div>
        </Card>
      )}

      <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-[20px] bg-[#542535] p-7 text-[#FAF8F4] shadow-soft sm:p-9">
          <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(70% 90% at 100% 0%, #713448 0%, transparent 70%), radial-gradient(50% 60% at 0% 100%, #c5a36b26 0%, transparent 70%)" }} />
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2E3E5]/70">{active ? "Partie en cours" : "Ce soir"}</p>
            <h2 className="mt-3 max-w-md text-3xl leading-tight sm:text-4xl">Votre prochaine conversation commence ici.</h2>
            <p className="mt-3 text-[15px] text-[#F2E3E5]/80">Une question peut ouvrir une belle discussion.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/jouer" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FAF8F4] px-5 text-[15px] font-medium text-[#542535] hover:bg-white">
                Lancer une partie <ArrowRight className="h-4 w-4" />
              </Link>
              {active && (
                <Link href={`/jouer/partie?id=${active.id}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#F2E3E5]/40 px-5 text-[15px] text-[#FAF8F4] hover:bg-white/10">
                  <PlayCircle className="h-4 w-4" /> Reprendre · {MODE_LABELS[active.mode]}
                </Link>
              )}
            </div>
          </div>
        </div>

        <Card className="card-grain flex flex-col p-6">
          <div className="flex items-start justify-between">
            <Eyebrow>Une question pour aujourd&apos;hui</Eyebrow>
            <FavoriteButton itemType="question" itemId={daily.id} active={Boolean(data?.favoriteKeys.has(`question:${daily.id}`))} className="-mr-2 -mt-2" />
          </div>
          <p className="mt-1 text-xs text-muted">{categories.find((c) => c.id === daily.categoryId)?.name}</p>
          <p className="mt-5 flex-1 font-serif text-2xl leading-snug text-ink">« {daily.question} »</p>
          <Button variant="outline" className="mt-6 self-start" loading={starting} onClick={() => start({ mode: "question_du_jour" })}>
            Répondre ensemble
          </Button>
        </Card>
      </section>

      <section aria-labelledby="progress-title">
        <h2 id="progress-title" className="sr-only">Votre progression</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {loading || !stats
            ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)
            : stats.map((s) => (
                <Card key={s.label} className="p-5">
                  <p className="text-sm text-muted">{s.label}</p>
                  <p className="mt-3 font-serif text-4xl text-ink">
                    {s.value}
                    {s.of && <span className="ml-1 text-base text-muted">/ {s.of}</span>}
                  </p>
                  {s.of && <Progress className="mt-3" value={s.value} max={s.of} label={s.label} />}
                </Card>
              ))}
        </div>
      </section>

      {data && (
        <section>
          <SectionTitle eyebrow="Jeu des devinettes" title="Qui connaît le mieux l'autre ?" />
          {data.guessScore.rounds ? (
            <ScoreSummary score={data.guessScore} names={{ 1: couple!.partnerOneName, 2: couple!.partnerTwoName }} />
          ) : (
            <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">Lancez une partie : à chaque question, l&apos;un répond et l&apos;autre devine. Votre score apparaîtra ici.</p>
              <Link href="/jouer" className={buttonClasses("soft", "sm")}>Jouer</Link>
            </Card>
          )}
        </section>
      )}

      <section>
        <SectionTitle eyebrow="Six univers" title="Catégories" action={<Link href="/categories" className="text-sm text-primary underline underline-offset-4">Tout voir</Link>} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => {
            const qs = questions.filter((q) => q.categoryId === c.id);
            const done = data ? qs.filter((q) => data.discovered.has(q.id)).length : 0;
            return (
              <Card key={c.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blush text-primary">
                    <CategoryIcon name={c.icon} className="h-5 w-5" />
                  </span>
                  <Link href={`/categories/${c.id}`} aria-label={`Voir ${c.name}`} className="rounded-full p-1.5 text-muted hover:bg-surface-2"><ArrowUpRight className="h-4 w-4" /></Link>
                </div>
                <h3 className="mt-4 text-xl">{c.name}</h3>
                <p className="mt-1 flex-1 text-sm text-muted">{c.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-muted">
                  <span>{qs.length} questions</span>
                  <span>{done} découvertes</span>
                </div>
                <Progress className="mt-2" value={done} max={qs.length} label={`Progression ${c.name}`} />
                <Button variant="soft" size="sm" className="mt-5 self-start" disabled={starting} onClick={() => start({ mode: "classique", categoryIds: [c.id] })}>
                  Commencer
                </Button>
              </Card>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="Récemment" title="Votre activité" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5">
            <Eyebrow className="mb-3">Dernière question</Eyebrow>
            {lastQuestion && latest ? (
              <>
                <p className="font-serif text-lg leading-snug">{lastQuestion.question}</p>
                <p className="mt-2 text-xs text-muted">{MODE_LABELS[latest.mode]} · {formatDate(latest.updatedAt)}</p>
              </>
            ) : (
              <p className="text-sm text-muted">Aucune partie pour l&apos;instant. Votre première question vous attend.</p>
            )}
          </Card>
          <Card className="p-5">
            <Eyebrow className="mb-3">Défis réalisés</Eyebrow>
            {data?.completions.length ? (
              <ul className="space-y-2.5">
                {[...data.completions].sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, 3).map((c) => (
                  <li key={c.id} className="flex items-start gap-2.5 text-sm">
                    <Target className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span><span className="text-ink">{challengeById[c.challengeId]?.title}</span><br /><span className="text-xs text-muted">{formatDate(c.completedAt)}</span></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Pas encore de défi relevé. <Link href="/defis" className="text-primary underline underline-offset-4">Découvrir les défis</Link></p>
            )}
          </Card>
          <Card className="p-5">
            <Eyebrow className="mb-3">Journal</Eyebrow>
            {data?.journal.length ? (
              <ul className="space-y-2.5">
                {data.journal.slice(0, 3).map((j) => (
                  <li key={j.id}>
                    <Link href={`/journal/entree?id=${j.id}`} className="flex items-start gap-2.5 text-sm hover:text-primary">
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-rose" />
                      <span><span>{j.title}</span><br /><span className="text-xs text-muted">{formatDate(j.entryDate)}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Votre journal est vide. <Link href="/journal/nouveau" className="text-primary underline underline-offset-4">Écrire un premier souvenir</Link></p>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}
