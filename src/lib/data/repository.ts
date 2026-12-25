import type { SessionItem } from "@/lib/game/engine";
import type {
  Answer, AuthUser, ChallengeCompletion, Couple, Favorite, GameSession, Guess, JournalEntry, JournalInput,
  NewCouple, Profile, ProjectInput, RealtimeEvent, SessionBundle, SessionItemRow, SessionItemPatch, SessionSettings,
  SessionStatus, SharedProject, Visibility,
} from "./types";
import type { DeviceMode, GameMode } from "@/lib/game/engine";

/**
 * One interface, two implementations:
 *  - demo-adapter.ts   : stores everything in this browser (clearly labelled "Mode démo")
 *  - supabase-adapter.ts : real accounts, sync and two-phone play
 */
export interface Repository {
  readonly kind: "demo" | "supabase";

  // Auth
  getUser(): Promise<AuthUser | null>;
  onAuthChange(cb: (user: AuthUser | null) => void): () => void;
  signUp(email: string, password: string, displayName: string): Promise<{ needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Sends the reset e-mail (Supabase's default template: a link back to /mot-de-passe/). */
  requestPasswordReset(email: string): Promise<void>;
  /** True when this page was opened from the reset link (a temporary recovery session exists). */
  isPasswordRecovery(): Promise<boolean>;
  /** Sets the new password during a recovery session, then signs out. */
  completePasswordReset(newPassword: string): Promise<void>;

  // Profile and couple
  getMyProfile(): Promise<Profile | null>;
  updateMyProfile(patch: Partial<Pick<Profile, "displayName">>): Promise<void>;
  getMyCouple(): Promise<Couple | null>;
  createCouple(input: NewCouple): Promise<Couple>;
  updateCouple(patch: Partial<NewCouple>): Promise<void>;
  createInvite(): Promise<string>;
  /** Whose space this code opens (their first name), without using it. Null when the code is wrong or expired. */
  previewInvite(code: string): Promise<string | null>;
  /**
   * Joins the partner's space. With replaceSolo, someone who already made their own space alone
   * leaves it (it is deleted) in the same step; a space with two partners is never left this way.
   */
  acceptInvite(code: string, opts?: { replaceSolo?: boolean }): Promise<void>;
  deleteCoupleSpace(confirm: string): Promise<void>;
  deleteMyAccount(confirm: string): Promise<void>;

  // Sessions
  listSessions(): Promise<GameSession[]>;
  getSession(id: string): Promise<SessionBundle | null>;
  createSession(input: {
    mode: GameMode;
    deviceMode: DeviceMode;
    settings: SessionSettings;
    items: SessionItem[];
  }): Promise<GameSession>;
  updateSessionItem(itemId: string, patch: SessionItemPatch): Promise<void>;
  /** Moves to expectedPosition + 1 only if nobody moved already. Returns the fresh session. */
  advanceSession(sessionId: string, expectedPosition: number): Promise<GameSession>;
  goToPosition(sessionId: string, position: number): Promise<GameSession>;
  setSessionStatus(sessionId: string, status: SessionStatus): Promise<void>;
  listDiscoveredQuestionIds(): Promise<string[]>;
  /** All session items of the couple (history, statistics, exports). */
  listAllSessionItems(): Promise<SessionItemRow[]>;

  // Answers
  listAnswers(sessionId?: string): Promise<Answer[]>;
  saveAnswer(sessionItemId: string, content: string, visibility: Visibility): Promise<Answer>;
  setAnswerVisibility(answerId: string, visibility: Visibility): Promise<void>;
  deleteAnswer(answerId: string): Promise<void>;

  // Guessing game (two phones). My own rows always; my partner's once the round is revealed.
  listGuesses(sessionId: string): Promise<Guess[]>;
  /** Saves (or changes, until the reveal) my sealed answer or guess for this question. */
  saveGuess(sessionItemId: string, content: string): Promise<Guess>;

  // Favorites
  listFavorites(): Promise<Favorite[]>;
  toggleFavorite(itemType: Favorite["itemType"], itemId: string): Promise<boolean>;

  // Journal
  listJournal(): Promise<JournalEntry[]>;
  getJournalEntry(id: string): Promise<JournalEntry | null>;
  createJournalEntry(input: JournalInput): Promise<JournalEntry>;
  updateJournalEntry(id: string, patch: Partial<JournalInput>): Promise<void>;
  deleteJournalEntry(id: string): Promise<void>;
  uploadJournalPhoto(entryId: string, file: File): Promise<string>;
  removeJournalPhoto(entryId: string): Promise<void>;
  getPhotoUrl(path: string): Promise<string | null>;

  // Challenges
  listChallengeCompletions(): Promise<ChallengeCompletion[]>;
  completeChallenge(challengeId: string, sessionId?: string | null, note?: string | null): Promise<void>;
  uncompleteChallenge(challengeId: string): Promise<void>;

  // Shared projects (Construisons notre demain)
  listProjects(): Promise<SharedProject[]>;
  createProject(input: ProjectInput): Promise<SharedProject>;
  updateProject(id: string, patch: Partial<ProjectInput>): Promise<void>;
  deleteProject(id: string): Promise<void>;

  // Realtime (Two-Phone Mode)
  subscribeToSession(sessionId: string, userId: string, cb: (e: RealtimeEvent) => void): () => void;
  /** Fires whenever couple data changes on another device, so lists can refresh. */
  subscribeToCouple(cb: () => void): () => void;
}
