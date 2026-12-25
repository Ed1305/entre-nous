"use client";
import { Trophy } from "lucide-react";
import type { GuessScore } from "@/lib/game/guessing";
import { Progress } from "@/components/ui/card";
import { cn } from "@/lib/cn";

/** "Who knows the other better": each partner's guessing score and the couple's match. */
export function ScoreSummary({
  score, names, className, compact,
}: { score: GuessScore; names: { 1: string; 2: string }; className?: string; compact?: boolean }) {
  const headline =
    score.leader === "tie"
      ? "Égalité : vous vous connaissez aussi bien l'un que l'autre."
      : score.leader
        ? `${names[score.leader]} connaît le mieux l'autre.`
        : score.rounds
          ? "Continuez à deviner : il faut que chacun ait deviné au moins une fois."
          : "Aucune supposition jugée pour l'instant.";
  return (
    <div className={cn("rounded-[18px] border border-line bg-surface p-5 text-left", className)}>
      <p className="flex items-center gap-2 font-serif text-xl text-ink">
        <Trophy className="h-5 w-5 shrink-0 text-gold" aria-hidden />
        {headline}
      </p>
      <div className={cn("mt-4 grid gap-4", compact ? "grid-cols-2" : "sm:grid-cols-2")}>
        {([1, 2] as const).map((slot) => {
          const s = score.bySlot[slot];
          const other = names[slot === 1 ? 2 : 1];
          return (
            <div key={slot}>
              <p className="text-sm text-muted">{names[slot]} devine {other}</p>
              <p className="mt-1 font-serif text-3xl text-ink">
                {s.percent === null ? "–" : `${s.percent} %`}
              </p>
              <p className="text-xs text-muted">
                {s.rounds ? `${s.points} / ${s.max} points · ${s.exact} bien deviné${s.exact > 1 ? "s" : ""} sur ${s.rounds}` : "Pas encore de tour"}
              </p>
              <Progress className="mt-2" value={s.points} max={Math.max(s.max, 1)} label={`Score de ${names[slot]}`} />
            </div>
          );
        })}
      </div>
      {score.match !== null && (
        <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
          Votre accord à deux : <span className="font-medium text-ink">{score.match} %</span>
        </p>
      )}
    </div>
  );
}
