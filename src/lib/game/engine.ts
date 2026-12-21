import { categories, challenges, questions, type CategoryId, type Question } from "@/content";

export type GameMode =
  | "classique"
  | "aleatoire"
  | "soiree"
  | "profonde"
  | "fiances"
  | "defis"
  | "question_du_jour";

export type DeviceMode = "one_device" | "two_devices";
export type Slot = 1 | 2;

export interface SessionItem {
  itemType: "question" | "challenge";
  id: string;
  position: number;
  playerSlot: Slot;
}

export interface BuildOptions {
  mode: GameMode;
  categoryIds?: CategoryId[];
  durationMinutes?: 15 | 30 | 45 | 60;
  /** Questions already discovered by the couple: played last, never removed. */
  discoveredIds?: Iterable<string>;
  completedChallengeIds?: Iterable<string>;
  startSlot?: Slot;
  seed?: number;
  /** For question_du_jour; defaults to today. */
  date?: Date;
}

export const MODE_LABELS: Record<GameMode, string> = {
  classique: "Classique",
  aleatoire: "Aléatoire",
  soiree: "Soirée ensemble",
  profonde: "Conversation profonde",
  fiances: "Spécial fiancés",
  defis: "Défis",
  question_du_jour: "Question du jour",
};

export const SOIREE_SIZES: Record<15 | 30 | 45 | 60, { questions: number; challenges: number }> = {
  15: { questions: 4, challenges: 0 },
  30: { questions: 8, challenges: 0 },
  45: { questions: 12, challenges: 1 },
  60: { questions: 16, challenges: 1 },
};

const FIANCES_TAGS = new Set([
  "mariage", "finances", "famille", "foi", "foyer", "enfants",
  "attentes", "responsabilites", "engagement", "decisions",
]);

/** Small deterministic PRNG so sessions are reproducible in tests. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(list: readonly T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function otherSlot(slot: Slot): Slot {
  return slot === 1 ? 2 : 1;
}

/** Undiscovered first, keeping the original order inside each group. */
function freshFirst<T extends { id: string }>(list: T[], seen: Set<string>): T[] {
  return [...list.filter((x) => !seen.has(x.id)), ...list.filter((x) => seen.has(x.id))];
}

export function dateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Same question for both partners on the same calendar day; cycles through all 120 before repeating. */
export function questionOfTheDay(date = new Date()): Question {
  const order = shuffle(questions, mulberry32(20261221));
  const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return order[((dayNumber % order.length) + order.length) % order.length];
}

/** Round-robin across categories so a session mixes themes. */
function interleave(groups: Question[][]): Question[] {
  const out: Question[] = [];
  const max = Math.max(0, ...groups.map((g) => g.length));
  for (let i = 0; i < max; i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
}

export function selectItems(opts: BuildOptions): { itemType: "question" | "challenge"; id: string }[] {
  const rand = mulberry32(opts.seed ?? Date.now());
  const seen = new Set(opts.discoveredIds ?? []);
  const done = new Set(opts.completedChallengeIds ?? []);
  const cats = opts.categoryIds?.length ? opts.categoryIds : categories.map((c) => c.id);
  const q = (list: Question[]) => list.map((x) => ({ itemType: "question" as const, id: x.id }));

  switch (opts.mode) {
    case "classique": {
      const list = cats.flatMap((c) =>
        freshFirst(questions.filter((x) => x.categoryId === c), seen),
      );
      return q(list);
    }
    case "aleatoire": {
      const pool = questions.filter((x) => cats.includes(x.categoryId));
      return q(shuffle(pool, rand));
    }
    case "soiree": {
      const size = SOIREE_SIZES[opts.durationMinutes ?? 30];
      const groups = cats.map((c) =>
        freshFirst(shuffle(questions.filter((x) => x.categoryId === c), rand), seen),
      );
      const picked = interleave(groups).slice(0, size.questions);
      // gentle arc: lighter questions first, deeper ones later
      picked.sort((a, b) => a.difficulty - b.difficulty);
      const items: { itemType: "question" | "challenge"; id: string }[] = q(picked);
      const pool = freshFirst(shuffle(challenges, rand), done).slice(0, size.challenges);
      for (const c of pool) items.splice(Math.ceil(items.length / 2), 0, { itemType: "challenge", id: c.id });
      return items;
    }
    case "profonde": {
      const core = questions.filter(
        (x) => x.categoryId === "intimite-emotionnelle" || x.categoryId === "confiance-communication",
      );
      const deepOthers = questions.filter(
        (x) => x.difficulty === 3 && x.categoryId !== "intimite-emotionnelle" && x.categoryId !== "confiance-communication",
      );
      const list = freshFirst(shuffle([...core, ...deepOthers], rand), seen).slice(0, 16);
      list.sort((a, b) => a.difficulty - b.difficulty);
      return q(list);
    }
    case "fiances": {
      const avenir = questions.filter((x) => x.categoryId === "notre-avenir");
      const tagged = questions.filter(
        (x) => x.categoryId !== "notre-avenir" && x.tags.some((t) => FIANCES_TAGS.has(t)),
      );
      return q([...freshFirst(avenir, seen), ...freshFirst(tagged, seen)]);
    }
    case "defis":
      return freshFirst(shuffle(challenges, rand), done).map((c) => ({ itemType: "challenge" as const, id: c.id }));
    case "question_du_jour":
      return [{ itemType: "question", id: questionOfTheDay(opts.date).id }];
  }
}

/** Builds the ordered session with alternating players. No item can appear twice. */
export function buildSession(opts: BuildOptions): SessionItem[] {
  const start = opts.startSlot ?? 1;
  const seenIds = new Set<string>();
  const items = selectItems(opts).filter((it) => {
    const key = `${it.itemType}:${it.id}`;
    if (seenIds.has(key)) return false;
    seenIds.add(key);
    return true;
  });
  return items.map((it, position) => ({
    ...it,
    position,
    playerSlot: position % 2 === 0 ? start : otherSlot(start),
  }));
}

/** Rough duration used by history and the Soirée picker. */
export function estimateMinutes(items: SessionItem[]): number {
  return items.reduce((sum, it) => {
    if (it.itemType === "challenge") return sum + (challenges.find((c) => c.id === it.id)?.durationMinutes ?? 10);
    return sum + 3.5;
  }, 0);
}
