import { otherSlot, type Slot } from "./engine";

/** How the subject judged the partner's guess. */
export type Verdict = "exact" | "close" | "miss";

export const VERDICT_POINTS: Record<Verdict, number> = { exact: 2, close: 1, miss: 0 };
export const VERDICT_LABELS: Record<Verdict, string> = { exact: "Bien deviné", close: "Presque", miss: "Raté" };

export interface ScoredItem {
  itemType: "question" | "challenge";
  playerSlot: Slot;
  verdict: Verdict | null;
}

export interface GuesserScore {
  points: number;
  max: number;
  rounds: number;
  exact: number;
  /** 0–100, or null before any judged round. */
  percent: number | null;
}

export interface GuessScore {
  /** Keyed by the guesser's slot: how well each partner knows the other. */
  bySlot: Record<Slot, GuesserScore>;
  rounds: number;
  /** Shared match over all judged rounds, 0–100, or null before any. */
  match: number | null;
  /** Slot with the better percentage, "tie" when equal, null until both partners have guessed. */
  leader: Slot | "tie" | null;
}

const empty = (): GuesserScore => ({ points: 0, max: 0, rounds: 0, exact: 0, percent: null });

/** The guesser is always the partner of the player whose turn it is (the subject). */
export function scoreGuesses(items: Iterable<ScoredItem>): GuessScore {
  const bySlot: Record<Slot, GuesserScore> = { 1: empty(), 2: empty() };
  for (const it of items) {
    if (it.itemType !== "question" || !it.verdict) continue;
    const s = bySlot[otherSlot(it.playerSlot)];
    s.points += VERDICT_POINTS[it.verdict];
    s.max += VERDICT_POINTS.exact;
    s.rounds += 1;
    if (it.verdict === "exact") s.exact += 1;
  }
  for (const s of Object.values(bySlot)) s.percent = s.max ? Math.round((s.points / s.max) * 100) : null;
  const rounds = bySlot[1].rounds + bySlot[2].rounds;
  const points = bySlot[1].points + bySlot[2].points;
  const max = bySlot[1].max + bySlot[2].max;
  let leader: GuessScore["leader"] = null;
  if (bySlot[1].rounds && bySlot[2].rounds) {
    // Compare percentages so an odd number of rounds stays fair.
    const p1 = bySlot[1].percent!;
    const p2 = bySlot[2].percent!;
    leader = p1 === p2 ? "tie" : p1 > p2 ? 1 : 2;
  }
  return { bySlot, rounds, match: max ? Math.round((points / max) * 100) : null, leader };
}
