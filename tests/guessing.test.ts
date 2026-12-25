import { describe, expect, it } from "vitest";
import { scoreGuesses, type ScoredItem } from "@/lib/game/guessing";

const q = (playerSlot: 1 | 2, verdict: ScoredItem["verdict"]): ScoredItem => ({ itemType: "question", playerSlot, verdict });

describe("scoreGuesses", () => {
  it("credits the guesser, who is the partner of the subject", () => {
    const s = scoreGuesses([q(1, "exact")]);
    expect(s.bySlot[2]).toMatchObject({ points: 2, max: 2, rounds: 1, exact: 1, percent: 100 });
    expect(s.bySlot[1].rounds).toBe(0);
  });

  it("counts exact 2, close 1, miss 0 and gives a shared match", () => {
    const s = scoreGuesses([q(1, "exact"), q(2, "close"), q(1, "miss"), q(2, "miss")]);
    expect(s.bySlot[2]).toMatchObject({ points: 2, max: 4, percent: 50 });
    expect(s.bySlot[1]).toMatchObject({ points: 1, max: 4, percent: 25 });
    expect(s.match).toBe(38);
    expect(s.leader).toBe(2);
  });

  it("ignores challenges and rounds not judged yet", () => {
    const s = scoreGuesses([q(1, null), { itemType: "challenge", playerSlot: 1, verdict: "exact" }]);
    expect(s.rounds).toBe(0);
    expect(s.match).toBeNull();
    expect(s.leader).toBeNull();
  });

  it("names no leader until both partners have guessed, and reports ties", () => {
    expect(scoreGuesses([q(1, "exact")]).leader).toBeNull();
    expect(scoreGuesses([q(1, "close"), q(2, "close")]).leader).toBe("tie");
  });

  it("compares percentages, so an extra round does not decide alone", () => {
    const s = scoreGuesses([q(1, "exact"), q(1, "miss"), q(2, "exact")]);
    expect(s.bySlot[2].percent).toBe(50);
    expect(s.bySlot[1].percent).toBe(100);
    expect(s.leader).toBe(1);
  });
});
