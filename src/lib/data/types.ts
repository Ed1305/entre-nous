import type { DeviceMode, GameMode, Slot } from "@/lib/game/engine";
import type { Verdict } from "@/lib/game/guessing";

export type { Verdict };

export type Experience = "decouverte" | "romantique" | "profond" | "equilibre";
export type Visibility = "private" | "shared";
export type SessionStatus = "active" | "paused" | "completed" | "abandoned";

export interface AuthUser {
  id: string;
  email: string;
}

export interface Profile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface Couple {
  id: string;
  partnerOneId: string;
  partnerTwoId: string | null;
  partnerOneName: string;
  partnerTwoName: string;
  coupleName: string | null;
  relationshipStart: string | null;
  experience: Experience;
  language: string;
  createdAt: string;
}

export interface NewCouple {
  partnerOneName: string;
  partnerTwoName: string;
  coupleName?: string | null;
  relationshipStart?: string | null;
  experience: Experience;
}

export interface SessionSettings {
  categoryIds?: string[];
  durationMinutes?: 15 | 30 | 45 | 60;
  startSlot?: Slot;
  /** Guessing game: the partner guesses the answer of the player whose turn it is. */
  guessing?: boolean;
}

export interface GameSession {
  id: string;
  coupleId: string;
  mode: GameMode;
  deviceMode: DeviceMode;
  settings: SessionSettings;
  currentPosition: number;
  currentSlot: Slot;
  status: SessionStatus;
  version: number;
  startedBy: string | null;
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface SessionItemRow {
  id: string;
  sessionId: string;
  coupleId: string;
  itemType: "question" | "challenge";
  questionId: string | null;
  challengeId: string | null;
  position: number;
  playerSlot: Slot;
  shownAt: string | null;
  answeredAt: string | null;
  skipped: boolean;
  discovered: boolean;
  followUpRevealed: boolean;
  /** Two phones: when both sealed rows were in. */
  revealedAt: string | null;
  verdict: Verdict | null;
}

export type SessionItemPatch = Partial<
  Pick<SessionItemRow, "shownAt" | "answeredAt" | "skipped" | "discovered" | "followUpRevealed" | "verdict">
>;

export interface Answer {
  id: string;
  sessionItemId: string;
  coupleId: string;
  authorId: string;
  content: string;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
}

/** Guessing game on two phones: the subject's real answer ("self") or the partner's guess. Sealed until both are in. */
export interface Guess {
  id: string;
  sessionItemId: string;
  coupleId: string;
  authorId: string;
  role: "self" | "guess";
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface Favorite {
  id: string;
  itemType: "question" | "challenge";
  itemId: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  coupleId: string;
  authorId: string;
  title: string;
  entryDate: string;
  category: string | null;
  content: string;
  photoPath: string | null;
  isFavorite: boolean;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
}

export type JournalInput = Pick<JournalEntry, "title" | "entryDate" | "category" | "content" | "visibility"> & {
  isFavorite?: boolean;
};

export interface ChallengeCompletion {
  id: string;
  challengeId: string;
  sessionId: string | null;
  note: string | null;
  completedAt: string;
}

export type ProjectStatus = "idee" | "planifie" | "en_cours" | "termine";
export type AssignedPartner = "one" | "two" | "both";

export interface SharedProject {
  id: string;
  module: string | null;
  title: string;
  description: string | null;
  targetDate: string | null;
  assignedPartner: AssignedPartner;
  status: ProjectStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProjectInput = Omit<SharedProject, "id" | "createdAt" | "updatedAt">;

export interface SessionBundle {
  session: GameSession;
  items: SessionItemRow[];
}

export type RealtimeEvent =
  | { type: "session"; session: GameSession }
  | { type: "item"; item: SessionItemRow }
  | { type: "answer"; answer: Answer }
  | { type: "guess"; guess: Guess }
  | { type: "presence"; online: string[] };
