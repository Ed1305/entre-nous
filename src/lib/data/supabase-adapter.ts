"use client";
/**
 * Real backend: Supabase Auth + Postgres (RLS) + Storage + Realtime.
 * Only the public anon key is used here; every query is limited by Row Level Security.
 */
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { Repository } from "./repository";
import type {
  Answer, AuthUser, ChallengeCompletion, Couple, Favorite, GameSession, Guess, JournalEntry, Profile,
  RealtimeEvent, SessionItemRow, SharedProject,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const toCouple = (r: Row): Couple => ({
  id: r.id, partnerOneId: r.partner_one_id, partnerTwoId: r.partner_two_id, partnerOneName: r.partner_one_name,
  partnerTwoName: r.partner_two_name, coupleName: r.couple_name, relationshipStart: r.relationship_start,
  experience: r.experience, language: r.language, createdAt: r.created_at,
});
const toSession = (r: Row): GameSession => ({
  id: r.id, coupleId: r.couple_id, mode: r.mode, deviceMode: r.device_mode, settings: r.settings ?? {},
  currentPosition: r.current_position, currentSlot: r.current_slot, status: r.status, version: r.version,
  startedBy: r.started_by, startedAt: r.started_at, updatedAt: r.updated_at, completedAt: r.completed_at,
});
const toItem = (r: Row): SessionItemRow => ({
  id: r.id, sessionId: r.session_id, coupleId: r.couple_id, itemType: r.item_type, questionId: r.question_id,
  challengeId: r.challenge_id, position: r.position, playerSlot: r.player_slot, shownAt: r.shown_at,
  answeredAt: r.answered_at, skipped: r.skipped, discovered: r.discovered, followUpRevealed: r.follow_up_revealed,
  revealedAt: r.revealed_at ?? null, verdict: r.verdict ?? null,
});
const toGuess = (r: Row): Guess => ({
  id: r.id, sessionItemId: r.session_question_id, coupleId: r.couple_id, authorId: r.author_id, role: r.role,
  content: r.content, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toAnswer = (r: Row): Answer => ({
  id: r.id, sessionItemId: r.session_question_id, coupleId: r.couple_id, authorId: r.author_id, content: r.content,
  visibility: r.visibility, createdAt: r.created_at, updatedAt: r.updated_at,
});
const toJournal = (r: Row): JournalEntry => ({
  id: r.id, coupleId: r.couple_id, authorId: r.author_id, title: r.title, entryDate: r.entry_date, category: r.category,
  content: r.content, photoPath: r.photo_path, isFavorite: r.is_favorite, visibility: r.visibility,
  createdAt: r.created_at, updatedAt: r.updated_at,
});
const toProject = (r: Row): SharedProject => ({
  id: r.id, module: r.module, title: r.title, description: r.description, targetDate: r.target_date,
  assignedPartner: r.assigned_partner, status: r.status, notes: r.notes, createdAt: r.created_at, updatedAt: r.updated_at,
});

/** Public address of the site (inside the Android app the origin is https://localhost). */
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, "");

const MESSAGES: Record<string, string> = {
  "Invalid login credentials": "E-mail ou mot de passe incorrect.",
  "User already registered": "Un compte existe déjà avec cet e-mail.",
  "Email not confirmed": "Confirmez d'abord votre e-mail grâce au lien reçu.",
  "Email address not authorized": "Cette adresse ne peut pas recevoir d'e-mail pour l'instant (envoi limité). Contactez l'administrateur de l'application.",
  "For security purposes": "Patientez une minute avant de redemander un e-mail.",
  "Request rate limit": "Trop de tentatives. Patientez quelques minutes avant de réessayer.",
  "Too many requests": "Trop de tentatives. Patientez quelques minutes avant de réessayer.",
  "rate limit": "Trop d'e-mails envoyés. Réessayez dans une heure.",
  too_many_attempts: "Trop de codes essayés. Réessayez dans une heure.",
  "New password should be different": "Choisissez un mot de passe différent de l'ancien.",
  already_in_couple: "Vous faites déjà partie d'un espace couple.",
  invalid_or_expired_code: "Ce code est invalide ou a expiré.",
  round_not_revealed: "Attendez que vos deux réponses soient révélées.",
  only_subject_judges: "C'est à la personne qui a répondu de juger la supposition.",
  couple_full: "Cet espace a déjà deux partenaires.",
  own_invite: "Ce code est celui de votre propre espace. Entrez le code reçu de votre partenaire.",
  confirmation_required: "Tapez SUPPRIMER pour confirmer.",
  no_couple: "Aucun espace couple.",
  not_authenticated: "Vous devez être connecté.",
  "Token has expired or is invalid": "Ce code est invalide ou a expiré.",
};

function fail(error: { message: string } | null): never | void {
  if (!error) return;
  const key = Object.keys(MESSAGES).find((k) => error.message.includes(k));
  if (/Failed to fetch|NetworkError|network/i.test(error.message)) throw new Error("Connexion impossible. Vérifiez votre réseau.");
  throw new Error(key ? MESSAGES[key] : "Une erreur est survenue. Réessayez.");
}

export class SupabaseRepository implements Repository {
  readonly kind = "supabase" as const;
  private sb: SupabaseClient;
  private coupleCache: Couple | null = null;
  private recovery = false;
  private recoveryPending = false;

  constructor(url: string, anonKey: string) {
    // Read before supabase-js consumes the URL: a reset link lands with "type=recovery".
    if (typeof window !== "undefined") this.recoveryPending = /type=recovery/.test(window.location.hash + window.location.search);
    // Implicit flow: e-mail links also work when opened in another browser or the mail app.
    this.sb = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
    });
    this.sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") this.recovery = true;
    });
  }

  private async uid() {
    const { data } = await this.sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new Error(MESSAGES.not_authenticated);
    return id;
  }
  private async coupleId() {
    const c = this.coupleCache ?? (await this.getMyCouple());
    if (!c) throw new Error(MESSAGES.no_couple);
    return c.id;
  }

  // ── auth ──
  private sessionChecked = false;
  async getUser(): Promise<AuthUser | null> {
    const { data } = await this.sb.auth.getSession();
    const u = data.session?.user;
    if (u && !this.sessionChecked) {
      // Once per launch, ask the server whether this account still exists (it may have been
      // deleted, e.g. after a reset of the database). A network error keeps the session.
      const check = await this.sb.auth.getUser();
      const status = (check.error as { status?: number } | null)?.status;
      if (check.error && (status === 401 || status === 403 || status === 404)) {
        await this.sb.auth.signOut({ scope: "local" });
        this.coupleCache = null;
        return null;
      }
      if (!check.error) this.sessionChecked = true;
    }
    return u ? { id: u.id, email: u.email ?? "" } : null;
  }
  onAuthChange(cb: (u: AuthUser | null) => void) {
    const { data } = this.sb.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
      this.coupleCache = null;
      cb(session?.user ? { id: session.user.id, email: session.user.email ?? "" } : null);
    });
    return () => data.subscription.unsubscribe();
  }
  async signUp(email: string, password: string, displayName: string) {
    const { data, error } = await this.sb.auth.signUp({
      email: email.trim(), password,
      options: { data: { display_name: displayName.trim() }, emailRedirectTo: `${siteUrl()}/connexion/` },
    });
    fail(error);
    return { needsConfirmation: !data.session };
  }
  async signIn(email: string, password: string) {
    fail((await this.sb.auth.signInWithPassword({ email: email.trim(), password })).error);
  }
  async signOut() {
    this.coupleCache = null;
    await this.sb.removeAllChannels();
    fail((await this.sb.auth.signOut()).error);
  }
  async requestPasswordReset(email: string) {
    // Uses Supabase's default "Reset password" e-mail: its link signs the user in temporarily
    // and comes back to /mot-de-passe/, where the new password is chosen.
    fail((await this.sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl()}/mot-de-passe/` })).error);
  }
  async isPasswordRecovery() {
    if (this.recovery) return true;
    // The link's tokens may still be being processed; wait briefly for the PASSWORD_RECOVERY event.
    if (!this.recoveryPending) return false;
    await new Promise((r) => setTimeout(r, 1500));
    return this.recovery;
  }
  async completePasswordReset(newPassword: string) {
    const { data } = await this.sb.auth.getSession();
    if (!data.session) throw new Error("Ce lien a expiré. Demandez-en un nouveau.");
    fail((await this.sb.auth.updateUser({ password: newPassword })).error);
    this.recovery = false;
    await this.sb.auth.signOut();
  }

  // ── profile and couple ──
  async getMyProfile(): Promise<Profile | null> {
    const id = await this.uid().catch(() => null);
    if (!id) return null;
    const { data, error } = await this.sb.from("profiles").select("*").eq("id", id).maybeSingle();
    fail(error);
    return data ? { id: data.id, displayName: data.display_name, avatarUrl: data.avatar_url } : null;
  }
  async updateMyProfile(patch: Partial<Pick<Profile, "displayName">>) {
    fail((await this.sb.from("profiles").update({ display_name: patch.displayName }).eq("id", await this.uid())).error);
  }
  async getMyCouple() {
    if (!(await this.getUser())) return null;
    const { data, error } = await this.sb.from("couples").select("*").limit(1).maybeSingle();
    fail(error);
    this.coupleCache = data ? toCouple(data) : null;
    return this.coupleCache;
  }
  async createCouple(input: Parameters<Repository["createCouple"]>[0]) {
    const { data, error } = await this.sb.rpc("create_couple", {
      p_partner_one_name: input.partnerOneName, p_partner_two_name: input.partnerTwoName,
      p_couple_name: input.coupleName ?? null, p_relationship_start: input.relationshipStart ?? null,
      p_experience: input.experience,
    });
    fail(error);
    this.coupleCache = toCouple(data);
    return this.coupleCache;
  }
  async updateCouple(patch: Parameters<Repository["updateCouple"]>[0]) {
    const row: Row = {};
    if (patch.partnerOneName !== undefined) row.partner_one_name = patch.partnerOneName;
    if (patch.partnerTwoName !== undefined) row.partner_two_name = patch.partnerTwoName;
    if (patch.coupleName !== undefined) row.couple_name = patch.coupleName;
    if (patch.relationshipStart !== undefined) row.relationship_start = patch.relationshipStart;
    if (patch.experience !== undefined) row.experience = patch.experience;
    fail((await this.sb.from("couples").update(row).eq("id", await this.coupleId())).error);
    this.coupleCache = null;
  }
  async createInvite() {
    const { data, error } = await this.sb.rpc("create_invite");
    fail(error);
    return data as string;
  }
  async previewInvite(code: string) {
    const { data, error } = await this.sb.rpc("preview_invite", { p_code: code });
    fail(error);
    return (data as string | null) ?? null;
  }
  async acceptInvite(code: string, opts?: { replaceSolo?: boolean }) {
    // Leaving a solo space: its photos go first, through the Storage API (SQL can't delete them).
    if (opts?.replaceSolo) await this.removeCouplePhotos();
    const { data, error } = await this.sb.rpc("accept_invite", { p_code: code, p_replace_solo: Boolean(opts?.replaceSolo) });
    fail(error);
    // A wrong code returns null (the attempt is counted on the server) instead of an error.
    if (!data) throw new Error(MESSAGES.invalid_or_expired_code);
    this.coupleCache = null;
  }
  /** Storage objects can't be deleted from SQL, so photos go first through the Storage API. */
  private async removeCouplePhotos() {
    const coupleId = await this.coupleId().catch(() => null);
    if (!coupleId) return;
    const bucket = this.sb.storage.from("journal-photos");
    const { data: entries } = await bucket.list(coupleId, { limit: 1000 });
    for (const dir of entries ?? []) {
      const { data: files } = await bucket.list(`${coupleId}/${dir.name}`, { limit: 100 });
      const paths = (files ?? []).map((f) => `${coupleId}/${dir.name}/${f.name}`);
      if (paths.length) await bucket.remove(paths);
    }
  }
  async deleteCoupleSpace(confirm: string) {
    if (confirm !== "SUPPRIMER") throw new Error(MESSAGES.confirmation_required);
    await this.removeCouplePhotos();
    fail((await this.sb.rpc("delete_couple_space", { p_confirm: confirm })).error);
    this.coupleCache = null;
  }
  async deleteMyAccount(confirm: string) {
    if (confirm !== "SUPPRIMER") throw new Error(MESSAGES.confirmation_required);
    const c = await this.getMyCouple();
    const me = await this.uid();
    if (c?.partnerOneId === me) await this.removeCouplePhotos();
    else {
      // Leaving a space: remove my own journal photos only.
      const { data } = await this.sb.from("journal_entries").select("photo_path").eq("author_id", me).not("photo_path", "is", null);
      const paths = (data ?? []).map((r) => r.photo_path as string);
      if (paths.length) await this.sb.storage.from("journal-photos").remove(paths);
    }
    fail((await this.sb.rpc("delete_my_account", { p_confirm: confirm })).error);
    this.coupleCache = null;
    await this.sb.auth.signOut({ scope: "local" });
  }

  // ── sessions ──
  async listSessions() {
    const { data, error } = await this.sb.from("game_sessions").select("*").order("started_at", { ascending: false });
    fail(error);
    return (data ?? []).map(toSession);
  }
  async getSession(id: string) {
    const [s, i] = await Promise.all([
      this.sb.from("game_sessions").select("*").eq("id", id).maybeSingle(),
      this.sb.from("session_questions").select("*").eq("session_id", id).order("position"),
    ]);
    fail(s.error);
    fail(i.error);
    if (!s.data) return null;
    return { session: toSession(s.data), items: (i.data ?? []).map(toItem) };
  }
  async createSession(input: Parameters<Repository["createSession"]>[0]) {
    const coupleId = await this.coupleId();
    const { data, error } = await this.sb
      .from("game_sessions")
      .insert({
        couple_id: coupleId, mode: input.mode, device_mode: input.deviceMode, settings: input.settings,
        current_slot: input.items[0]?.playerSlot ?? 1, started_by: await this.uid(),
      })
      .select()
      .single();
    fail(error);
    const rows = input.items.map((it) => ({
      session_id: data.id, couple_id: coupleId, item_type: it.itemType,
      question_id: it.itemType === "question" ? it.id : null,
      challenge_id: it.itemType === "challenge" ? it.id : null,
      position: it.position, player_slot: it.playerSlot,
    }));
    const ins = await this.sb.from("session_questions").insert(rows);
    if (ins.error) {
      await this.sb.from("game_sessions").delete().eq("id", data.id);
      fail(ins.error);
    }
    return toSession(data);
  }
  async updateSessionItem(itemId: string, patch: Parameters<Repository["updateSessionItem"]>[1]) {
    const row: Row = {};
    if (patch.shownAt !== undefined) row.shown_at = patch.shownAt;
    if (patch.answeredAt !== undefined) row.answered_at = patch.answeredAt;
    if (patch.skipped !== undefined) row.skipped = patch.skipped;
    if (patch.discovered !== undefined) row.discovered = patch.discovered;
    if (patch.followUpRevealed !== undefined) row.follow_up_revealed = patch.followUpRevealed;
    if (patch.verdict !== undefined) row.verdict = patch.verdict;
    fail((await this.sb.from("session_questions").update(row).eq("id", itemId)).error);
  }
  async advanceSession(sessionId: string, expectedPosition: number) {
    const { data, error } = await this.sb.rpc("advance_session", { p_session_id: sessionId, p_expected_position: expectedPosition });
    fail(error);
    return toSession(data);
  }
  async goToPosition(sessionId: string, position: number) {
    const { data, error } = await this.sb.rpc("go_to_position", { p_session_id: sessionId, p_position: position });
    fail(error);
    return toSession(data);
  }
  async setSessionStatus(sessionId: string, status: GameSession["status"]) {
    fail((await this.sb.from("game_sessions")
      .update({ status, completed_at: status === "completed" ? new Date().toISOString() : null })
      .eq("id", sessionId)).error);
  }
  async listDiscoveredQuestionIds() {
    const { data, error } = await this.sb.from("session_questions").select("question_id").eq("discovered", true).not("question_id", "is", null);
    fail(error);
    return [...new Set((data ?? []).map((r) => r.question_id as string))];
  }
  async listAllSessionItems() {
    const { data, error } = await this.sb.from("session_questions").select("*");
    fail(error);
    return (data ?? []).map(toItem);
  }

  // ── answers ──
  async listAnswers(sessionId?: string) {
    let query = this.sb.from("answers").select("*, session_questions!inner(session_id)").order("created_at", { ascending: false });
    if (sessionId) query = query.eq("session_questions.session_id", sessionId);
    const { data, error } = await query;
    fail(error);
    return (data ?? []).map(toAnswer);
  }
  async saveAnswer(sessionItemId: string, content: string, visibility: Answer["visibility"]) {
    const { data, error } = await this.sb
      .from("answers")
      .upsert(
        { session_question_id: sessionItemId, couple_id: await this.coupleId(), author_id: await this.uid(), content, visibility },
        { onConflict: "session_question_id,author_id" },
      )
      .select()
      .single();
    fail(error);
    return toAnswer(data);
  }
  async setAnswerVisibility(answerId: string, visibility: Answer["visibility"]) {
    fail((await this.sb.from("answers").update({ visibility }).eq("id", answerId)).error);
  }
  async deleteAnswer(answerId: string) {
    fail((await this.sb.from("answers").delete().eq("id", answerId)).error);
  }

  // ── guessing game ──
  async listGuesses(sessionId: string) {
    const { data, error } = await this.sb
      .from("guesses")
      .select("*, session_questions!inner(session_id)")
      .eq("session_questions.session_id", sessionId);
    fail(error);
    return (data ?? []).map(toGuess);
  }
  async saveGuess(sessionItemId: string, content: string) {
    const me = await this.uid();
    const existing = await this.sb.from("guesses").select("id").eq("session_question_id", sessionItemId).eq("author_id", me).maybeSingle();
    fail(existing.error);
    const res = existing.data
      ? await this.sb.from("guesses").update({ content }).eq("id", existing.data.id).select().single()
      : await this.sb
          .from("guesses")
          // role is set by the database from the author's seat
          .insert({ session_question_id: sessionItemId, couple_id: await this.coupleId(), author_id: me, role: "self", content })
          .select()
          .single();
    if (res.error?.code === "PGRST116") throw new Error("Les réponses sont déjà révélées.");
    fail(res.error);
    return toGuess(res.data);
  }

  // ── favorites ──
  async listFavorites(): Promise<Favorite[]> {
    const { data, error } = await this.sb.from("favorites").select("*").order("created_at", { ascending: false });
    fail(error);
    return (data ?? []).map((r) => ({ id: r.id, itemType: r.item_type, itemId: r.item_id, createdAt: r.created_at }));
  }
  async toggleFavorite(itemType: Favorite["itemType"], itemId: string) {
    const coupleId = await this.coupleId();
    const { data } = await this.sb.from("favorites").select("id").eq("item_type", itemType).eq("item_id", itemId).maybeSingle();
    if (data) {
      fail((await this.sb.from("favorites").delete().eq("id", data.id)).error);
      return false;
    }
    fail((await this.sb.from("favorites").insert({ couple_id: coupleId, item_type: itemType, item_id: itemId, created_by: await this.uid() })).error);
    return true;
  }

  // ── journal ──
  async listJournal() {
    const { data, error } = await this.sb.from("journal_entries").select("*").order("entry_date", { ascending: false }).order("created_at", { ascending: false });
    fail(error);
    return (data ?? []).map(toJournal);
  }
  async getJournalEntry(id: string) {
    const { data, error } = await this.sb.from("journal_entries").select("*").eq("id", id).maybeSingle();
    fail(error);
    return data ? toJournal(data) : null;
  }
  async createJournalEntry(input: Parameters<Repository["createJournalEntry"]>[0]) {
    const { data, error } = await this.sb
      .from("journal_entries")
      .insert({
        couple_id: await this.coupleId(), author_id: await this.uid(), title: input.title, entry_date: input.entryDate,
        category: input.category, content: input.content, visibility: input.visibility, is_favorite: input.isFavorite ?? false,
      })
      .select()
      .single();
    fail(error);
    return toJournal(data);
  }
  async updateJournalEntry(id: string, patch: Parameters<Repository["updateJournalEntry"]>[1]) {
    const row: Row = {};
    if (patch.title !== undefined) row.title = patch.title;
    if (patch.entryDate !== undefined) row.entry_date = patch.entryDate;
    if (patch.category !== undefined) row.category = patch.category;
    if (patch.content !== undefined) row.content = patch.content;
    if (patch.visibility !== undefined) row.visibility = patch.visibility;
    if (patch.isFavorite !== undefined) row.is_favorite = patch.isFavorite;
    const { data, error } = await this.sb.from("journal_entries").update(row).eq("id", id).select("id");
    fail(error);
    if (!data?.length) throw new Error("Seul l'auteur peut modifier cette entrée.");
  }
  async deleteJournalEntry(id: string) {
    const entry = await this.getJournalEntry(id);
    if (entry?.photoPath) await this.sb.storage.from("journal-photos").remove([entry.photoPath]);
    fail((await this.sb.from("journal_entries").delete().eq("id", id)).error);
  }
  async uploadJournalPhoto(entryId: string, file: File) {
    const entry = await this.getJournalEntry(entryId);
    if (!entry) throw new Error("Entrée introuvable.");
    const path = `${entry.coupleId}/${entryId}/${crypto.randomUUID()}.jpg`;
    fail((await this.sb.storage.from("journal-photos").upload(path, file, { contentType: "image/jpeg", upsert: false })).error);
    if (entry.photoPath) await this.sb.storage.from("journal-photos").remove([entry.photoPath]);
    fail((await this.sb.from("journal_entries").update({ photo_path: path }).eq("id", entryId)).error);
    return path;
  }
  async removeJournalPhoto(entryId: string) {
    const entry = await this.getJournalEntry(entryId);
    if (entry?.photoPath) await this.sb.storage.from("journal-photos").remove([entry.photoPath]);
    fail((await this.sb.from("journal_entries").update({ photo_path: null }).eq("id", entryId)).error);
  }
  async getPhotoUrl(path: string) {
    const { data } = await this.sb.storage.from("journal-photos").createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  }

  // ── challenges ──
  async listChallengeCompletions(): Promise<ChallengeCompletion[]> {
    const { data, error } = await this.sb.from("challenge_completions").select("*").order("completed_at", { ascending: false });
    fail(error);
    return (data ?? []).map((r) => ({ id: r.id, challengeId: r.challenge_id, sessionId: r.session_id, note: r.note, completedAt: r.completed_at }));
  }
  async completeChallenge(challengeId: string, sessionId: string | null = null, note: string | null = null) {
    fail((await this.sb.from("challenge_completions").insert({
      couple_id: await this.coupleId(), challenge_id: challengeId, session_id: sessionId, note, completed_by: await this.uid(),
    })).error);
  }
  async uncompleteChallenge(challengeId: string) {
    fail((await this.sb.from("challenge_completions").delete().eq("challenge_id", challengeId)).error);
  }

  // ── projects ──
  async listProjects() {
    const { data, error } = await this.sb.from("shared_projects").select("*").order("created_at");
    fail(error);
    return (data ?? []).map(toProject);
  }
  private projectRow(p: Partial<Parameters<Repository["createProject"]>[0]>) {
    const row: Row = {};
    if (p.title !== undefined) row.title = p.title;
    if (p.description !== undefined) row.description = p.description;
    if (p.targetDate !== undefined) row.target_date = p.targetDate;
    if (p.assignedPartner !== undefined) row.assigned_partner = p.assignedPartner;
    if (p.status !== undefined) row.status = p.status;
    if (p.notes !== undefined) row.notes = p.notes;
    if (p.module !== undefined) row.module = p.module;
    return row;
  }
  async createProject(input: Parameters<Repository["createProject"]>[0]) {
    const { data, error } = await this.sb
      .from("shared_projects")
      .insert({ ...this.projectRow(input), couple_id: await this.coupleId(), created_by: await this.uid() })
      .select()
      .single();
    fail(error);
    return toProject(data);
  }
  async updateProject(id: string, patch: Parameters<Repository["updateProject"]>[1]) {
    fail((await this.sb.from("shared_projects").update(this.projectRow(patch)).eq("id", id)).error);
  }
  async deleteProject(id: string) {
    fail((await this.sb.from("shared_projects").delete().eq("id", id)).error);
  }

  // ── realtime ──
  subscribeToSession(sessionId: string, userId: string, cb: (e: RealtimeEvent) => void) {
    let channel: RealtimeChannel | null = null;
    let cancelled = false;
    void this.coupleId().then((coupleId) => {
      if (cancelled) return;
      channel = this.sb
        .channel(`session:${sessionId}`, { config: { presence: { key: userId } } })
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "game_sessions", filter: `id=eq.${sessionId}` }, (p) =>
          cb({ type: "session", session: toSession(p.new) }))
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "session_questions", filter: `session_id=eq.${sessionId}` }, (p) =>
          cb({ type: "item", item: toItem(p.new) }))
        .on("postgres_changes", { event: "*", schema: "public", table: "answers", filter: `couple_id=eq.${coupleId}` }, (p) => {
          if (p.eventType !== "DELETE") cb({ type: "answer", answer: toAnswer(p.new) });
        })
        .on("postgres_changes", { event: "*", schema: "public", table: "guesses", filter: `couple_id=eq.${coupleId}` }, (p) => {
          if (p.eventType !== "DELETE") cb({ type: "guess", guess: toGuess(p.new) });
        })
        .on("presence", { event: "sync" }, () => {
          cb({ type: "presence", online: Object.keys(channel!.presenceState()) });
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void channel!.track({ at: Date.now() });
        });
    });
    return () => {
      cancelled = true;
      if (channel) void this.sb.removeChannel(channel);
    };
  }
  subscribeToCouple(cb: () => void) {
    let channel: RealtimeChannel | null = null;
    let cancelled = false;
    void this.coupleId().then((coupleId) => {
      if (cancelled) return;
      const filter = `couple_id=eq.${coupleId}`;
      channel = this.sb.channel(`couple:${coupleId}`);
      for (const table of ["game_sessions", "favorites", "challenge_completions", "journal_entries", "shared_projects"])
        channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, () => cb());
      channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "couples", filter: `id=eq.${coupleId}` }, () => cb());
      channel.subscribe();
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (channel) void this.sb.removeChannel(channel);
    };
  }
}
