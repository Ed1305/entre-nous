import { describe, expect, it } from "vitest";
import { categories, challenges, questions } from "@/content";
import { buildSession, questionOfTheDay, SOIREE_SIZES, type GameMode } from "@/lib/game/engine";

const modes: GameMode[] = ["classique", "aleatoire", "soiree", "profonde", "fiances", "defis", "question_du_jour"];

describe("content", () => {
  it("has 120 unique questions, 20 per category, and 30 unique challenges", () => {
    expect(questions).toHaveLength(120);
    expect(new Set(questions.map((q) => q.question)).size).toBe(120);
    for (const c of categories) expect(questions.filter((q) => q.categoryId === c.id)).toHaveLength(20);
    expect(challenges).toHaveLength(30);
    expect(new Set(challenges.map((c) => c.title)).size).toBe(30);
  });
});

describe("buildSession", () => {
  it.each(modes)("%s never repeats an item and alternates players", (mode) => {
    for (const seed of [1, 2, 3, 42, 999]) {
      const s = buildSession({ mode, seed, durationMinutes: 60 });
      const keys = s.map((i) => `${i.itemType}:${i.id}`);
      expect(new Set(keys).size).toBe(keys.length);
      s.forEach((it, i) => {
        expect(it.position).toBe(i);
        expect(it.playerSlot).toBe(i % 2 === 0 ? 1 : 2);
      });
    }
  });

  it("random mode covers all 120 questions once", () => {
    const s = buildSession({ mode: "aleatoire", seed: 7 });
    expect(s).toHaveLength(120);
    expect(new Set(s.map((i) => i.id)).size).toBe(120);
  });

  it("random mode is shuffled differently per seed", () => {
    const a = buildSession({ mode: "aleatoire", seed: 1 }).map((i) => i.id).join();
    const b = buildSession({ mode: "aleatoire", seed: 2 }).map((i) => i.id).join();
    expect(a).not.toBe(b);
  });

  it("starts with partner two when asked", () => {
    const s = buildSession({ mode: "classique", startSlot: 2, seed: 1 });
    expect(s[0].playerSlot).toBe(2);
    expect(s[1].playerSlot).toBe(1);
  });

  it.each([15, 30, 45, 60] as const)("soirée %i min has the right size and mixes categories", (d) => {
    const s = buildSession({ mode: "soiree", durationMinutes: d, seed: 3 });
    const size = SOIREE_SIZES[d];
    expect(s.filter((i) => i.itemType === "question")).toHaveLength(size.questions);
    expect(s.filter((i) => i.itemType === "challenge")).toHaveLength(size.challenges);
    const cats = new Set(s.filter((i) => i.itemType === "question").map((i) => questions.find((q) => q.id === i.id)!.categoryId));
    expect(cats.size).toBeGreaterThanOrEqual(Math.min(4, size.questions));
  });

  it("deep conversation leans on intimacy and trust", () => {
    const s = buildSession({ mode: "profonde", seed: 5 });
    const core = s.filter((i) => /^(intimite-emotionnelle|confiance-communication)/.test(i.id));
    expect(core.length / s.length).toBeGreaterThan(0.5);
  });

  it("fiancés mode starts with Notre avenir", () => {
    const s = buildSession({ mode: "fiances", seed: 5 });
    expect(s.slice(0, 20).every((i) => i.id.startsWith("notre-avenir"))).toBe(true);
    expect(s.length).toBeGreaterThan(20);
  });

  it("classic mode puts undiscovered questions first", () => {
    const s = buildSession({ mode: "classique", categoryIds: ["se-decouvrir"], discoveredIds: ["se-decouvrir-01"], seed: 1 });
    expect(s[0].id).toBe("se-decouvrir-02");
    expect(s.at(-1)!.id).toBe("se-decouvrir-01");
  });

  it("challenges mode puts uncompleted challenges first", () => {
    const s = buildSession({ mode: "defis", completedChallengeIds: ["defi-01"], seed: 1 });
    expect(s).toHaveLength(30);
    expect(s.at(-1)!.id).toBe("defi-01");
  });
});

describe("questionOfTheDay", () => {
  it("is stable within a day and changes the next day", () => {
    const a = questionOfTheDay(new Date(2026, 11, 21, 8));
    const b = questionOfTheDay(new Date(2026, 11, 21, 22));
    const c = questionOfTheDay(new Date(2026, 11, 22, 8));
    expect(a.id).toBe(b.id);
    expect(a.id).not.toBe(c.id);
  });
  it("does not repeat over 120 days", () => {
    const ids = new Set<string>();
    for (let d = 0; d < 120; d++) ids.add(questionOfTheDay(new Date(2027, 0, 1 + d)).id);
    expect(ids.size).toBe(120);
  });
});
