"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, ArrowRight, Check, CircleCheck, EyeOff, Feather, Lock, MessageCircleQuestion, Pencil, SkipForward, Sparkles, Trophy, Users, X,
} from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useLiveSession } from "@/lib/hooks/use-live-session";
import { useData } from "@/lib/hooks/use-data";
import { categoryById, challengeById, challengeCategoryLabels, questionById } from "@/content";
import { MODE_LABELS, otherSlot } from "@/lib/game/engine";
import { findLiveGame } from "@/lib/game/live-game";
import { scoreGuesses, VERDICT_LABELS, VERDICT_POINTS, type Verdict } from "@/lib/game/guessing";
import { ScoreSummary } from "@/components/game/score-summary";
import type { Answer, Guess, SessionItemRow, Visibility } from "@/lib/data";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button, buttonClasses } from "@/components/ui/button";
import { Progress } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { ErrorState, EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { FavoriteButton } from "@/components/game/favorite-button";
import { MemoryDialog } from "@/components/game/memory-dialog";
import { answerSchema, guessSchema } from "@/lib/validation/schemas";
import { cn } from "@/lib/cn";
import { formatDuration } from "@/lib/format";

function Game() {
  const params = useSearchParams();
  const id = params.get("id");
  const router = useRouter();
  const toast = useToast();
  const { repo, user, couple, mySlot, invalidate } = useApp();
  const live = useLiveSession(id);
  const favs = useData(() => repo.listFavorites(), []);
  const [thanks, setThanks] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  const session = live.bundle?.session;
  const items = live.bundle?.items ?? [];
  const item = items.find((i) => i.position === session?.currentPosition) ?? null;
  const names = { 1: couple!.partnerOneName, 2: couple!.partnerTwoName } as const;
  const twoDevices = session?.deviceMode === "two_devices";
  const guessing = Boolean(session?.settings.guessing);
  const score = useMemo(() => scoreGuesses(live.bundle?.items ?? []), [live.bundle?.items]);
  const myTurn = !twoDevices || item?.playerSlot === mySlot;
  const partnerId = mySlot === 1 ? couple!.partnerTwoId : couple!.partnerOneId;
  const partnerHere = Boolean(partnerId && live.online.includes(partnerId));

  // Reset the "thank you" panel whenever the current item changes (on either phone).
  useEffect(() => {
    setThanks(Boolean(item?.answeredAt));
    setComposerOpen(false);
  }, [item?.id, item?.answeredAt]);

  // Re-open a paused session when I open it. If it gets paused while I'm in it (my partner
  // started a newer two-phone game), follow them to that game.
  const openedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!session) return;
    const firstLook = openedRef.current !== session.id;
    openedRef.current = session.id;
    if (session.status !== "paused") return;
    if (firstLook) void repo.setSessionStatus(session.id, "active");
    else
      void repo.listSessions().then((list) => {
        const live = findLiveGame(list);
        if (live && live.id !== session.id) router.replace(`/jouer/partie?id=${live.id}`);
      }).catch(() => {});
  }, [repo, router, session]);

  const itemAnswers = useMemo(
    () => (item ? live.answers.filter((a) => a.sessionItemId === item.id) : []),
    [live.answers, item],
  );
  const myAnswer = itemAnswers.find((a) => a.authorId === user?.id) ?? null;
  const partnerAnswers = itemAnswers.filter((a) => a.authorId !== user?.id);

  if (live.status === "loading") return <div role="status" className="flex min-h-dvh items-center justify-center"><Logo className="animate-pulse" /></div>;
  if (live.status === "missing" || !id)
    return (
      <div className="mx-auto max-w-md px-5 py-20">
        <EmptyState title="Partie introuvable" text="Cette partie n'existe plus ou n'appartient pas à votre espace." action={<Link className={buttonClasses()} href="/jouer">Lancer une partie</Link>} />
      </div>
    );
  if (live.status === "error" || !session) return <div className="mx-auto max-w-md px-5 py-20"><ErrorState message={live.error ?? "Erreur"} onRetry={live.reload} /></div>;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Action impossible.", "error");
      void live.reload();
    } finally {
      setBusy(null);
    }
  };

  const updateItem = (patch: Partial<SessionItemRow>) =>
    run("item", async () => {
      if (!item) return;
      live.patchItem(item.id, patch);
      await repo.updateSessionItem(item.id, patch);
    });

  const advance = () =>
    run("next", async () => {
      const s = await repo.advanceSession(session.id, session.currentPosition);
      live.applySession(s);
      if (s.status === "completed") invalidate();
    });

  const previous = () =>
    run("prev", async () => {
      if (session.currentPosition === 0) return;
      live.applySession(await repo.goToPosition(session.id, session.currentPosition - 1));
    });

  const markAnswered = () =>
    run("answered", async () => {
      if (!item) return;
      const patch = { answeredAt: item.answeredAt ?? new Date().toISOString(), discovered: true, skipped: false };
      live.patchItem(item.id, patch);
      await repo.updateSessionItem(item.id, patch);
      setThanks(true);
    });

  const skip = () =>
    run("skip", async () => {
      if (!item) return;
      live.patchItem(item.id, { skipped: true });
      await repo.updateSessionItem(item.id, { skipped: true });
      const s = await repo.advanceSession(session.id, session.currentPosition);
      live.applySession(s);
    });

  const exit = () =>
    run("exit", async () => {
      if (session.status === "active") await repo.setSessionStatus(session.id, "paused");
      invalidate();
      router.push("/tableau-de-bord");
    });

  const completeChallenge = () =>
    run("challenge", async () => {
      if (!item?.challengeId) return;
      await repo.completeChallenge(item.challengeId, session.id);
      const patch = { answeredAt: new Date().toISOString(), discovered: true };
      live.patchItem(item.id, patch);
      await repo.updateSessionItem(item.id, patch);
      invalidate();
      setThanks(true);
    });

  // ── Completed ──
  if (session.status === "completed") {
    const answered = items.filter((i) => i.answeredAt && i.itemType === "question").length;
    const skipped = items.filter((i) => i.skipped).length;
    const challengesDone = items.filter((i) => i.itemType === "challenge" && i.answeredAt).length;
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
        <Sparkles className="h-8 w-8 text-gold" aria-hidden />
        <h1 className="mt-6 text-4xl leading-tight sm:text-5xl">Merci pour ce moment à deux.</h1>
        <p className="mt-4 text-[15px] text-muted">
          {answered} question{answered > 1 ? "s" : ""} partagée{answered > 1 ? "s" : ""}
          {challengesDone ? `, ${challengesDone} défi${challengesDone > 1 ? "s" : ""} relevé${challengesDone > 1 ? "s" : ""}` : ""}
          {skipped ? `, ${skipped} passée${skipped > 1 ? "s" : ""}` : ""} · {formatDuration(new Date(session.completedAt!).getTime() - new Date(session.startedAt).getTime())}
        </p>
        {guessing && score.rounds > 0 && <ScoreSummary score={score} names={names} className="mt-8 w-full" />}
        <div className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button onClick={() => setMemoryOpen(true)}><Feather className="h-4 w-4" />Écrire un souvenir de ce moment</Button>
          <Link href="/tableau-de-bord" className={buttonClasses("secondary")}>Retour au tableau de bord</Link>
        </div>
        <Link href="/jouer" className="mt-5 text-sm text-primary underline underline-offset-4">Nouvelle partie</Link>
        <MemoryDialog
          open={memoryOpen}
          onClose={() => setMemoryOpen(false)}
          defaults={{ title: `Notre soirée ${MODE_LABELS[session.mode]}`, category: "Partie", content: "" }}
        />
      </main>
    );
  }

  if (!item) return <div className="mx-auto max-w-md px-5 py-20"><ErrorState message="Cette partie ne contient aucune question." /></div>;

  const question = item.questionId ? questionById[item.questionId] : null;
  const challenge = item.challengeId ? challengeById[item.challengeId] : null;
  const category = question ? categoryById[question.categoryId] : null;
  const isFav = Boolean(favs.data?.some((f) => f.itemType === item.itemType && f.itemId === (question?.id ?? challenge?.id)));
  const turnName = names[item.playerSlot];

  // ── Guessing round: the partner guesses the answer of the player whose turn it is ──
  const isGuessRound = guessing && Boolean(question);
  const subjectName = names[item.playerSlot];
  const guesserName = names[otherSlot(item.playerSlot)];
  const amSubject = mySlot === item.playerSlot;
  const itemGuesses = live.guesses.filter((g) => g.sessionItemId === item.id);
  const myGuess = itemGuesses.find((g) => g.authorId === user?.id) ?? null;
  const selfRow = itemGuesses.find((g) => g.role === "self") ?? null;
  const guessRow = itemGuesses.find((g) => g.role === "guess") ?? null;
  const revealed = Boolean(item.revealedAt);
  const canJudge = isGuessRound && !item.verdict && (twoDevices ? revealed && amSubject : true);
  const guessHint = !isGuessRound || thanks
    ? null
    : !twoDevices
      ? `${guesserName}, devine à voix haute ce que ${subjectName} va répondre. Puis ${subjectName} donne sa vraie réponse.`
      : !revealed
        ? amSubject
          ? `Réponds pour toi : ${guesserName} essaie de deviner ta réponse.`
          : `Devine ce que ${subjectName} va répondre.`
        : amSubject
          ? "Vos deux réponses sont révélées. À toi de juger sa supposition."
          : `${subjectName} juge ta supposition.`;

  const judge = (verdict: Verdict) =>
    run("verdict", async () => {
      const patch = { verdict, answeredAt: item.answeredAt ?? new Date().toISOString(), discovered: true, skipped: false };
      live.patchItem(item.id, patch);
      await repo.updateSessionItem(item.id, patch);
      invalidate();
      setThanks(true);
    });

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top */}
      <header className="pt-safe border-b border-line/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Logo compact />
          <div className="min-w-0 flex-1 px-2 text-center">
            <p className="truncate text-sm font-medium">{MODE_LABELS[session.mode]}</p>
            <p className="text-xs text-muted">{item.itemType === "challenge" ? "Défi" : "Question"} {session.currentPosition + 1} / {items.length}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button onClick={exit} aria-label="Quitter la partie" className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface hover:bg-surface-2">
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
        <Progress value={session.currentPosition + (item.answeredAt || item.skipped ? 1 : 0)} max={items.length} label="Progression de la partie" className="mx-auto max-w-3xl px-4 pb-3" />
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:py-10">
        {twoDevices && (
          <p className={cn("mb-4 inline-flex items-center gap-2 self-center rounded-full px-3 py-1 text-xs", partnerHere ? "bg-success/15 text-success" : "bg-surface-2 text-muted")}>
            <Users className="h-3.5 w-3.5" />
            {partnerHere ? `${names[mySlot === 1 ? 2 : 1]} est connecté·e` : `En attente de ${names[mySlot === 1 ? 2 : 1]}`}
          </p>
        )}
        {guessing && (
          <p className="mb-4 inline-flex items-center gap-2 self-center rounded-full bg-gold/15 px-3 py-1 text-xs" aria-label="Score de la partie">
            <Trophy className="h-3.5 w-3.5 text-gold" aria-hidden />
            {names[1]} {score.bySlot[1].points} pt · {names[2]} {score.bySlot[2].points} pt
          </p>
        )}

        {/* Card */}
        <section aria-live="polite" className="relative overflow-hidden rounded-[22px] border border-line bg-surface px-6 py-10 text-center shadow-soft sm:px-12 sm:py-14 animate-fade-up" key={item.id}>
          <div aria-hidden className="card-grain absolute inset-0" />
          <span aria-hidden className="pointer-events-none absolute -left-2 -top-6 font-serif text-[140px] leading-none text-blush">“</span>
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
              {category ? category.name : challenge ? `Défi · ${challengeCategoryLabels[challenge.category]} · ${challenge.durationMinutes} min` : ""}
            </p>
            {question && (
              <h1 className="mx-auto mt-6 max-w-xl text-3xl leading-snug text-ink sm:text-[40px]">{question.question}</h1>
            )}
            {challenge && (
              <>
                <h1 className="mt-6 text-3xl text-ink sm:text-[40px]">{challenge.title}</h1>
                <p className="mx-auto mt-4 max-w-lg text-[17px] leading-relaxed text-muted">{challenge.description}</p>
              </>
            )}
            {question && item.followUpRevealed && (
              <p className="mx-auto mt-6 max-w-md border-t border-line pt-5 font-serif text-lg italic text-wine animate-fade-up">
                {question.followUp}
              </p>
            )}
          </div>
        </section>

        {/* Turn */}
        <p className="mt-6 text-center font-serif text-xl text-primary">
          {challenge ? "À vous deux." : `C'est au tour de ${turnName}.`}
        </p>
        {guessHint && <p className="mt-1 text-center text-sm text-muted">{guessHint}</p>}
        {!isGuessRound && twoDevices && !myTurn && question && !thanks && (
          <p className="mt-1 text-center text-sm text-muted">Écoute et accueille sa réponse. Tu pourras répondre à la prochaine.</p>
        )}

        {/* Guessing: both answers once revealed (two phones), or the verdict (one phone) */}
        {isGuessRound && twoDevices && revealed && (
          <RevealPanel selfRow={selfRow} guessRow={guessRow} subjectName={subjectName} guesserName={guesserName} verdict={item.verdict} />
        )}
        {isGuessRound && !twoDevices && item.verdict && <VerdictResult verdict={item.verdict} guesserName={guesserName} className="mt-5" />}

        {/* Partner's shared answers */}
        {!isGuessRound && partnerAnswers.length > 0 && (
          <div className="mt-5 space-y-2">
            {partnerAnswers.map((a) => (
              <div key={a.id} className="rounded-2xl bg-blush px-4 py-3 text-[15px]">
                <p className="mb-1 text-xs text-muted">{names[mySlot === 1 ? 2 : 1]} a partagé :</p>
                <p className="whitespace-pre-wrap">{a.content}</p>
              </div>
            ))}
          </div>
        )}

        {/* Thank you */}
        {thanks ? (
          <div className="mt-6 rounded-[18px] border border-line bg-surface p-5 text-center animate-fade-up">
            <p className="font-serif text-xl">Merci d&apos;avoir partagé cela.</p>
            <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
              {question && !item.followUpRevealed && (
                <Button variant="soft" onClick={() => updateItem({ followUpRevealed: true })}>
                  <MessageCircleQuestion className="h-4 w-4" />Approfondir
                </Button>
              )}
              <Button onClick={advance} loading={busy === "next"}>
                Passer à la prochaine question <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="secondary" onClick={() => setMemoryOpen(true)}>
                <Feather className="h-4 w-4" />Enregistrer un souvenir
              </Button>
            </div>
          </div>
        ) : isGuessRound ? (
          <div className="mt-6 space-y-3">
            {twoDevices && !revealed && (
              <SealedComposer
                key={item.id}
                amSubject={amSubject}
                subjectName={subjectName}
                guesserName={guesserName}
                partnerName={amSubject ? guesserName : subjectName}
                existing={myGuess}
                onSave={async (text) => {
                  const g = await repo.saveGuess(item.id, text);
                  live.setGuesses((list) => [g, ...list.filter((x) => x.id !== g.id)]);
                  void live.reload(); // if mine was the second, the round is now revealed
                }}
              />
            )}
            {canJudge && <VerdictButtons guesserName={guesserName} onPick={judge} busy={busy === "verdict"} />}
            {twoDevices && revealed && !item.verdict && !amSubject && (
              <p className="text-center text-sm text-muted">En attente du verdict de {subjectName}…</p>
            )}
          </div>
        ) : (
          myTurn && (
            <div className="mt-6 space-y-3">
              {question && (
                <AnswerComposer
                  open={composerOpen}
                  onOpen={() => setComposerOpen(true)}
                  existing={myAnswer}
                  onSave={async (text, visibility) => {
                    const a = await repo.saveAnswer(item.id, text, visibility);
                    live.setAnswers((list) => [a, ...list.filter((x) => x.id !== a.id)]);
                  }}
                />
              )}
              <div className="flex justify-center">
                {challenge ? (
                  <Button size="lg" onClick={completeChallenge} loading={busy === "challenge"}>
                    <CircleCheck className="h-5 w-5" />Défi réalisé
                  </Button>
                ) : (
                  <Button size="lg" onClick={markAnswered} loading={busy === "answered"}>
                    <Check className="h-5 w-5" />{twoDevices ? "J'ai répondu" : `${turnName} a répondu`}
                  </Button>
                )}
              </div>
            </div>
          )
        )}
      </main>

      {/* Bottom controls */}
      <nav aria-label="Contrôles de la partie" className="pb-safe sticky bottom-0 border-t border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-6 gap-1 px-2 py-2">
          <Control label="Précédente" onClick={previous} disabled={session.currentPosition === 0 || !!busy}><ArrowLeft className="h-5 w-5" /></Control>
          <Control label="Favori" active={isFav} as={<FavoriteButton itemType={item.itemType} itemId={(question?.id ?? challenge?.id)!} active={isFav} />} />
          <Control label="Approfondir" onClick={() => updateItem({ followUpRevealed: !item.followUpRevealed })} disabled={!question} active={item.followUpRevealed}>
            <MessageCircleQuestion className="h-5 w-5" />
          </Control>
          <Control label="Passer" onClick={skip} disabled={!!busy}><SkipForward className="h-5 w-5" /></Control>
          <Control label={item.discovered ? "Découverte" : "Découvrir"} active={item.discovered} onClick={() => updateItem({ discovered: !item.discovered })}>
            <Sparkles className="h-5 w-5" />
          </Control>
          <Control label="Suivante" onClick={advance} disabled={!!busy}><ArrowRight className="h-5 w-5" /></Control>
        </div>
      </nav>

      <MemoryDialog
        open={memoryOpen}
        onClose={() => setMemoryOpen(false)}
        defaults={{
          title: question ? question.question : challenge!.title,
          category: category?.name ?? "Défi",
          content: myAnswer?.content ?? "",
        }}
      />
    </div>
  );
}

function Control({
  label, onClick, disabled, active, children, as,
}: { label: string; onClick?: () => void; disabled?: boolean; active?: boolean; children?: React.ReactNode; as?: React.ReactNode }) {
  if (as)
    return (
      <div className="flex flex-col items-center gap-0.5 text-[11px] text-muted">
        {as}
        <span aria-hidden>{label}</span>
      </div>
    );
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[11px] transition-colors hover:bg-surface-2 disabled:opacity-40",
        active ? "text-primary" : "text-muted",
      )}
    >
      <span className="p-2">{children}</span>
      {label}
    </button>
  );
}

function SealedComposer({
  amSubject, subjectName, guesserName, partnerName, existing, onSave,
}: {
  amSubject: boolean; subjectName: string; guesserName: string; partnerName: string;
  existing: Guess | null; onSave: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState(existing?.content ?? "");
  const [editing, setEditing] = useState(!existing);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (existing && !editing)
    return (
      <div className="rounded-[18px] border border-line bg-surface p-5 text-center">
        <p className="inline-flex items-center gap-2 font-medium"><EyeOff className="h-4 w-4 text-primary" aria-hidden />{amSubject ? "Ta réponse est scellée." : "Ta supposition est scellée."}</p>
        <p className="mt-1 text-sm text-muted">En attente de {partnerName}… Vos deux réponses s&apos;afficheront en même temps.</p>
        <button onClick={() => setEditing(true)} className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-4">
          <Pencil className="h-3.5 w-3.5" />Modifier
        </button>
      </div>
    );

  const save = async () => {
    const r = guessSchema.safeParse(text);
    if (!r.success) return setError(r.error.issues[0].message);
    setSaving(true);
    setError(null);
    try {
      await onSave(r.data);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  };

  const label = amSubject ? "Ta vraie réponse" : `Ta supposition : que va répondre ${subjectName} ?`;
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4">
      <label htmlFor="guess" className="mb-2 block text-sm font-medium">{label}</label>
      <Textarea id="guess" value={text} onChange={(e) => setText(e.target.value)} placeholder={amSubject ? "Ce que tu répondrais vraiment…" : `Ce que ${subjectName} va répondre, d'après toi…`} />
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          {amSubject
            ? `Cachée jusqu'à ce que ${guesserName} ait deviné, puis montrée à vous deux. Tu peux aussi passer la question.`
            : `Cachée jusqu'à ce que ${subjectName} ait répondu, puis montrée à vous deux.`}
        </p>
        <Button size="sm" onClick={save} loading={saving}>{amSubject ? "Sceller ma réponse" : "Sceller ma supposition"}</Button>
      </div>
    </div>
  );
}

function RevealPanel({
  selfRow, guessRow, subjectName, guesserName, verdict,
}: { selfRow: Guess | null; guessRow: Guess | null; subjectName: string; guesserName: string; verdict: Verdict | null }) {
  return (
    <div className="mt-5 space-y-3 animate-fade-up">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-blush px-4 py-3 text-[15px]">
          <p className="mb-1 text-xs text-muted">La réponse de {subjectName}</p>
          <p className="whitespace-pre-wrap">{selfRow?.content ?? "…"}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface px-4 py-3 text-[15px]">
          <p className="mb-1 text-xs text-muted">La supposition de {guesserName}</p>
          <p className="whitespace-pre-wrap">{guessRow?.content ?? "…"}</p>
        </div>
      </div>
      {verdict && <VerdictResult verdict={verdict} guesserName={guesserName} />}
    </div>
  );
}

function VerdictResult({ verdict, guesserName, className }: { verdict: Verdict; guesserName: string; className?: string }) {
  const pts = VERDICT_POINTS[verdict];
  return (
    <p className={cn("text-center font-serif text-lg", verdict === "miss" ? "text-muted" : "text-primary", className)}>
      {VERDICT_LABELS[verdict]} · {guesserName} gagne {pts} point{pts > 1 ? "s" : ""}
    </p>
  );
}

function VerdictButtons({ guesserName, onPick, busy }: { guesserName: string; onPick: (v: Verdict) => void; busy: boolean }) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 text-center">
      <p className="text-sm font-medium">Comment était la supposition de {guesserName} ?</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(["exact", "close", "miss"] as const).map((v) => (
          <Button key={v} variant={v === "exact" ? "primary" : v === "close" ? "soft" : "secondary"} size="sm" disabled={busy} onClick={() => onPick(v)}>
            {VERDICT_LABELS[v]} <span className="opacity-70">+{VERDICT_POINTS[v]}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}

function AnswerComposer({
  open, onOpen, existing, onSave,
}: { open: boolean; onOpen: () => void; existing: Answer | null; onSave: (text: string, v: Visibility) => Promise<void> }) {
  const toast = useToast();
  const [text, setText] = useState(existing?.content ?? "");
  const [visibility, setVisibility] = useState<Visibility>(existing?.visibility ?? "private");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open && !existing)
    return (
      <div className="text-center">
        <button onClick={onOpen} className="text-sm text-primary underline underline-offset-4">Écrire ma réponse (facultatif)</button>
      </div>
    );

  const save = async () => {
    const r = answerSchema.safeParse(text);
    if (!r.success) return setError(r.error.issues[0].message);
    setSaving(true);
    setError(null);
    try {
      await onSave(r.data, visibility);
      toast(visibility === "shared" ? "Réponse partagée." : "Réponse gardée pour vous.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-[18px] border border-line bg-surface p-4">
      <label htmlFor="answer" className="sr-only">Votre réponse</label>
      <Textarea id="answer" value={text} onChange={(e) => setText(e.target.value)} placeholder="Quelques mots, juste pour vous ou pour vous deux…" />
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Visibilité" className="inline-flex rounded-full border border-line p-1 text-sm">
          {(["private", "shared"] as const).map((v) => (
            <button key={v} role="radio" aria-checked={visibility === v} onClick={() => setVisibility(v)} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1", visibility === v ? "bg-primary text-on-primary" : "text-muted")}>
              {v === "private" ? <><Lock className="h-3.5 w-3.5" />Garder pour moi</> : <><Users className="h-3.5 w-3.5" />Partager</>}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={save} loading={saving}>{existing ? "Mettre à jour" : "Enregistrer"}</Button>
      </div>
    </div>
  );
}

export default function GamePage() {
  return (
    <Suspense>
      <Game />
    </Suspense>
  );
}

