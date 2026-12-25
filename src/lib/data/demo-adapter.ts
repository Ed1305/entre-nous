"use client";
/**
 * MODE DÉMO — données temporaires.
 * Everything is stored in this browser only (localStorage + IndexedDB for photos).
 * The signed-in account is kept per tab (sessionStorage), so two tabs can play as two
 * partners and see each other's moves through BroadcastChannel. Used in Étape 2 and
 * whenever NEXT_PUBLIC_SUPABASE_URL is not configured.
 */
import type { Repository } from "./repository";
import type {
  Answer, AuthUser, ChallengeCompletion, Couple, Favorite, GameSession, Guess, JournalEntry, Profile,
  RealtimeEvent, SessionItemRow, SharedProject,
} from "./types";
import { otherSlot } from "@/lib/game/engine";

interface DemoAccount { id: string; email: string; passwordHash: string }
interface Invite { code: string; coupleId: string; expiresAt: string; usedAt: string | null }
interface DB {
  accounts: DemoAccount[];
  profiles: Profile[];
  couples: Couple[];
  invites: Invite[];
  sessions: GameSession[];
  items: SessionItemRow[];
  answers: Answer[];
  guesses: Guess[];
  favorites: (Favorite & { coupleId: string })[];
  journal: JournalEntry[];
  completions: (ChallengeCompletion & { coupleId: string })[];
  projects: (SharedProject & { coupleId: string })[];
}

const KEY = "entre-nous-demo-db-v1";
const USER_KEY = "entre-nous-demo-user";
const empty = (): DB => ({
  accounts: [], profiles: [], couples: [], invites: [], sessions: [], items: [], answers: [], guesses: [],
  favorites: [], journal: [], completions: [], projects: [],
});

const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();

function load(): DB {
  if (typeof window === "undefined") return empty();
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return empty();
  }
}

let channel: BroadcastChannel | null = null;
const listeners = new Set<(msg: { kind: string; payload?: unknown }) => void>();
function bus() {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel("entre-nous-demo");
    channel.onmessage = (e) => listeners.forEach((l) => l(e.data));
  }
  return channel;
}
function emit(kind: string, payload?: unknown) {
  bus()?.postMessage({ kind, payload });
  listeners.forEach((l) => l({ kind, payload })); // same tab too
}

function save(db: DB, kind = "change", payload?: unknown) {
  localStorage.setItem(KEY, JSON.stringify(db));
  emit(kind, payload);
}

async function hash(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`entre-nous:${text}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ── photos in IndexedDB ───────────────────────────────────────
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("entre-nous-demo-photos", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("photos");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbPut(key: string, value: Blob | null) {
  const db = await idb();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction("photos", "readwrite");
    if (value) tx.objectStore("photos").put(value, key);
    else tx.objectStore("photos").delete(key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function idbGet(key: string): Promise<Blob | null> {
  const db = await idb();
  return new Promise((res, rej) => {
    const req = db.transaction("photos").objectStore("photos").get(key);
    req.onsuccess = () => res((req.result as Blob) ?? null);
    req.onerror = () => rej(req.error);
  });
}

export class DemoRepository implements Repository {
  readonly kind = "demo" as const;

  private currentId(): string | null {
    return typeof window === "undefined" ? null : sessionStorage.getItem(USER_KEY);
  }
  private requireUser(db = load()): DemoAccount {
    const acc = db.accounts.find((a) => a.id === this.currentId());
    if (!acc) throw new Error("Vous devez être connecté.");
    return acc;
  }
  private coupleOf(db: DB, userId: string) {
    return db.couples.find((c) => c.partnerOneId === userId || c.partnerTwoId === userId) ?? null;
  }
  private requireCouple(db = load()): Couple {
    const c = this.coupleOf(db, this.requireUser(db).id);
    if (!c) throw new Error("Aucun espace couple.");
    return c;
  }

  // ── auth ──
  async getUser(): Promise<AuthUser | null> {
    const acc = load().accounts.find((a) => a.id === this.currentId());
    return acc ? { id: acc.id, email: acc.email } : null;
  }
  onAuthChange(cb: (u: AuthUser | null) => void) {
    const l = (m: { kind: string }) => {
      if (m.kind === "auth") void this.getUser().then(cb);
    };
    listeners.add(l);
    return () => void listeners.delete(l);
  }
  async signUp(email: string, password: string, displayName: string) {
    const db = load();
    const e = email.trim().toLowerCase();
    if (db.accounts.some((a) => a.email === e)) throw new Error("Un compte existe déjà avec cet e-mail.");
    const id = uid();
    db.accounts.push({ id, email: e, passwordHash: await hash(password) });
    db.profiles.push({ id, displayName: displayName.trim(), avatarUrl: null });
    sessionStorage.setItem(USER_KEY, id);
    save(db);
    listeners.forEach((l) => l({ kind: "auth" }));
    return { needsConfirmation: false };
  }
  async signIn(email: string, password: string) {
    const db = load();
    const acc = db.accounts.find((a) => a.email === email.trim().toLowerCase());
    if (!acc || acc.passwordHash !== (await hash(password))) throw new Error("E-mail ou mot de passe incorrect.");
    sessionStorage.setItem(USER_KEY, acc.id);
    listeners.forEach((l) => l({ kind: "auth" }));
  }
  async signOut() {
    sessionStorage.removeItem(USER_KEY);
    listeners.forEach((l) => l({ kind: "auth" }));
  }
  async requestPasswordReset(email: string) {
    // Demo: no e-mail is sent; the reset form opens directly for an existing account.
    const acc = load().accounts.find((a) => a.email === email.trim().toLowerCase());
    if (acc) sessionStorage.setItem("entre-nous-demo-recovery", acc.id);
  }
  async isPasswordRecovery() {
    return typeof window !== "undefined" && Boolean(sessionStorage.getItem("entre-nous-demo-recovery"));
  }
  async completePasswordReset(newPassword: string) {
    const id = sessionStorage.getItem("entre-nous-demo-recovery");
    const db = load();
    const acc = db.accounts.find((a) => a.id === id);
    if (!acc) throw new Error("Ce lien a expiré. Demandez-en un nouveau.");
    acc.passwordHash = await hash(newPassword);
    save(db);
    sessionStorage.removeItem("entre-nous-demo-recovery");
  }

  // ── profile and couple ──
  async getMyProfile() {
    const id = this.currentId();
    return load().profiles.find((p) => p.id === id) ?? null;
  }
  async updateMyProfile(patch: Partial<Pick<Profile, "displayName">>) {
    const db = load();
    const p = db.profiles.find((x) => x.id === this.requireUser(db).id)!;
    Object.assign(p, patch);
    save(db);
  }
  async getMyCouple() {
    const id = this.currentId();
    return id ? this.coupleOf(load(), id) : null;
  }
  async createCouple(input: Parameters<Repository["createCouple"]>[0]) {
    const db = load();
    const me = this.requireUser(db);
    if (this.coupleOf(db, me.id)) throw new Error("Vous avez déjà un espace couple.");
    const c: Couple = {
      id: uid(), partnerOneId: me.id, partnerTwoId: null,
      partnerOneName: input.partnerOneName, partnerTwoName: input.partnerTwoName,
      coupleName: input.coupleName ?? null, relationshipStart: input.relationshipStart ?? null,
      experience: input.experience, language: "fr", createdAt: now(),
    };
    db.couples.push(c);
    save(db);
    return c;
  }
  async updateCouple(patch: Parameters<Repository["updateCouple"]>[0]) {
    const db = load();
    const c = db.couples.find((x) => x.id === this.requireCouple(db).id)!;
    Object.assign(c, patch);
    save(db);
  }
  async createInvite() {
    const db = load();
    const c = this.requireCouple(db);
    if (c.partnerTwoId) throw new Error("Votre espace a déjà deux partenaires.");
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const code = Array.from(bytes, (b) => alphabet[b % 32]).join("");
    db.invites.forEach((i) => { if (i.coupleId === c.id && !i.usedAt) i.expiresAt = now(); });
    db.invites.push({ code, coupleId: c.id, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString(), usedAt: null });
    save(db);
    return code;
  }
  private findInvite(db: DB, code: string) {
    return db.invites.find((i) => i.code === code.trim().toUpperCase() && !i.usedAt && i.expiresAt > now()) ?? null;
  }
  async previewInvite(code: string) {
    const db = load();
    const me = this.requireUser(db);
    const inv = this.findInvite(db, code);
    if (!inv) return null;
    if (this.coupleOf(db, me.id)?.id === inv.coupleId) throw new Error("Ce code est celui de votre propre espace. Entrez le code reçu de votre partenaire.");
    const c = db.couples.find((x) => x.id === inv.coupleId)!;
    if (c.partnerTwoId) throw new Error("Cet espace a déjà deux partenaires.");
    return c.partnerOneName;
  }
  async acceptInvite(code: string, opts?: { replaceSolo?: boolean }) {
    const db = load();
    const me = this.requireUser(db);
    const mine = this.coupleOf(db, me.id);
    if (mine && (!opts?.replaceSolo || mine.partnerOneId !== me.id || mine.partnerTwoId)) throw new Error("Vous faites déjà partie d'un espace couple.");
    const inv = this.findInvite(db, code);
    if (!inv) throw new Error("Ce code est invalide ou a expiré.");
    if (mine?.id === inv.coupleId) throw new Error("Ce code est celui de votre propre espace. Entrez le code reçu de votre partenaire.");
    const c = db.couples.find((x) => x.id === inv.coupleId)!;
    if (c.partnerTwoId) throw new Error("Cet espace a déjà deux partenaires.");
    if (mine) await this.deleteCoupleSpace("SUPPRIMER"); // the solo space, after the code was checked
    const db2 = load();
    const target = db2.couples.find((x) => x.id === inv.coupleId)!;
    target.partnerTwoId = me.id;
    db2.invites.find((i) => i.code === inv.code)!.usedAt = now();
    save(db2);
  }
  async deleteCoupleSpace(confirm: string) {
    if (confirm !== "SUPPRIMER") throw new Error("Tapez SUPPRIMER pour confirmer.");
    const db = load();
    const c = this.requireCouple(db);
    const keep = <T extends { coupleId: string }>(rows: T[]) => rows.filter((r) => r.coupleId !== c.id);
    db.couples = db.couples.filter((x) => x.id !== c.id);
    db.invites = keep(db.invites);
    db.sessions = keep(db.sessions);
    db.items = keep(db.items);
    db.answers = keep(db.answers);
    db.guesses = keep(db.guesses);
    db.favorites = keep(db.favorites);
    db.journal = keep(db.journal);
    db.completions = keep(db.completions);
    db.projects = keep(db.projects);
    save(db);
  }
  async deleteMyAccount(confirm: string) {
    if (confirm !== "SUPPRIMER") throw new Error("Tapez SUPPRIMER pour confirmer.");
    const db = load();
    const me = this.requireUser(db);
    const c = this.coupleOf(db, me.id);
    if (c?.partnerOneId === me.id) await this.deleteCoupleSpace("SUPPRIMER");
    const db2 = load();
    if (c && c.partnerTwoId === me.id) {
      const cc = db2.couples.find((x) => x.id === c.id);
      if (cc) cc.partnerTwoId = null;
    }
    db2.answers = db2.answers.filter((a) => a.authorId !== me.id);
    db2.guesses = db2.guesses.filter((g) => g.authorId !== me.id);
    db2.journal = db2.journal.filter((j) => j.authorId !== me.id);
    db2.accounts = db2.accounts.filter((a) => a.id !== me.id);
    db2.profiles = db2.profiles.filter((p) => p.id !== me.id);
    save(db2);
    await this.signOut();
  }

  // ── sessions ──
  async listSessions() {
    const db = load();
    const c = this.requireCouple(db);
    return db.sessions.filter((s) => s.coupleId === c.id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }
  async getSession(id: string) {
    const db = load();
    const c = this.requireCouple(db);
    const session = db.sessions.find((s) => s.id === id && s.coupleId === c.id);
    if (!session) return null;
    return { session, items: db.items.filter((i) => i.sessionId === id).sort((a, b) => a.position - b.position) };
  }
  async createSession(input: Parameters<Repository["createSession"]>[0]) {
    const db = load();
    const c = this.requireCouple(db);
    const me = this.requireUser(db);
    const s: GameSession = {
      id: uid(), coupleId: c.id, mode: input.mode, deviceMode: input.deviceMode, settings: input.settings,
      currentPosition: 0, currentSlot: input.items[0]?.playerSlot ?? 1, status: "active", version: 0,
      startedBy: me.id, startedAt: now(), updatedAt: now(), completedAt: null,
    };
    db.sessions.push(s);
    for (const it of input.items) {
      db.items.push({
        id: uid(), sessionId: s.id, coupleId: c.id, itemType: it.itemType,
        questionId: it.itemType === "question" ? it.id : null,
        challengeId: it.itemType === "challenge" ? it.id : null,
        position: it.position, playerSlot: it.playerSlot, shownAt: null, answeredAt: null,
        skipped: false, discovered: false, followUpRevealed: false, revealedAt: null, verdict: null,
      });
    }
    save(db, "session", { sessionId: s.id });
    return s;
  }
  async updateSessionItem(itemId: string, patch: Parameters<Repository["updateSessionItem"]>[1]) {
    const db = load();
    const c = this.requireCouple(db);
    const it = db.items.find((i) => i.id === itemId && i.coupleId === c.id);
    if (!it) throw new Error("Élément introuvable.");
    if (patch.verdict !== undefined && patch.verdict !== it.verdict) {
      // Same rule as the database: on two phones only the subject judges, after the reveal.
      const s = db.sessions.find((x) => x.id === it.sessionId);
      if (s?.deviceMode === "two_devices") {
        if (!it.revealedAt) throw new Error("Attendez que vos deux réponses soient révélées.");
        const subject = it.playerSlot === 1 ? c.partnerOneId : c.partnerTwoId;
        if (subject !== this.requireUser(db).id) throw new Error("C'est à la personne qui a répondu de juger la supposition.");
      }
    }
    Object.assign(it, patch);
    save(db, "item", it);
  }
  private writeSession(db: DB, s: GameSession) {
    s.version += 1;
    s.updatedAt = now();
    save(db, "session-row", s);
    return s;
  }
  async advanceSession(sessionId: string, expectedPosition: number) {
    const db = load();
    const c = this.requireCouple(db);
    const s = db.sessions.find((x) => x.id === sessionId && x.coupleId === c.id);
    if (!s) throw new Error("Partie introuvable.");
    if (s.currentPosition !== expectedPosition) return s;
    const total = db.items.filter((i) => i.sessionId === sessionId).length;
    if (s.currentPosition + 1 >= total) {
      s.status = "completed";
      s.completedAt = now();
    } else {
      s.currentPosition += 1;
      s.currentSlot = otherSlot(s.currentSlot);
      s.status = "active";
    }
    return this.writeSession(db, s);
  }
  async goToPosition(sessionId: string, position: number) {
    const db = load();
    const c = this.requireCouple(db);
    const s = db.sessions.find((x) => x.id === sessionId && x.coupleId === c.id);
    if (!s) throw new Error("Partie introuvable.");
    const item = db.items.find((i) => i.sessionId === sessionId && i.position === position);
    if (!item) return s;
    s.currentPosition = position;
    s.currentSlot = item.playerSlot;
    if (s.status === "completed") { s.status = "active"; s.completedAt = null; }
    return this.writeSession(db, s);
  }
  async setSessionStatus(sessionId: string, status: GameSession["status"]) {
    const db = load();
    const c = this.requireCouple(db);
    const s = db.sessions.find((x) => x.id === sessionId && x.coupleId === c.id);
    if (!s) return;
    s.status = status;
    s.completedAt = status === "completed" ? now() : null;
    this.writeSession(db, s);
  }
  async listDiscoveredQuestionIds() {
    const db = load();
    const c = this.requireCouple(db);
    return [...new Set(db.items.filter((i) => i.coupleId === c.id && i.discovered && i.questionId).map((i) => i.questionId!))];
  }

  async listAllSessionItems() {
    const db = load();
    const c = this.requireCouple(db);
    return db.items.filter((i) => i.coupleId === c.id);
  }

  // ── answers ──
  private visibleAnswers(db: DB, meId: string, coupleId: string) {
    return db.answers.filter((a) => a.coupleId === coupleId && (a.authorId === meId || a.visibility === "shared"));
  }
  async listAnswers(sessionId?: string) {
    const db = load();
    const me = this.requireUser(db);
    const c = this.requireCouple(db);
    const ids = sessionId ? new Set(db.items.filter((i) => i.sessionId === sessionId).map((i) => i.id)) : null;
    return this.visibleAnswers(db, me.id, c.id)
      .filter((a) => !ids || ids.has(a.sessionItemId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async saveAnswer(sessionItemId: string, content: string, visibility: Answer["visibility"]) {
    const db = load();
    const me = this.requireUser(db);
    const c = this.requireCouple(db);
    let a = db.answers.find((x) => x.sessionItemId === sessionItemId && x.authorId === me.id);
    if (a) Object.assign(a, { content, visibility, updatedAt: now() });
    else {
      a = { id: uid(), sessionItemId, coupleId: c.id, authorId: me.id, content, visibility, createdAt: now(), updatedAt: now() };
      db.answers.push(a);
    }
    save(db, "answer", a);
    return a;
  }
  async setAnswerVisibility(answerId: string, visibility: Answer["visibility"]) {
    const db = load();
    const me = this.requireUser(db);
    const a = db.answers.find((x) => x.id === answerId && x.authorId === me.id);
    if (!a) throw new Error("Réponse introuvable.");
    a.visibility = visibility;
    a.updatedAt = now();
    save(db, "answer", a);
  }
  async deleteAnswer(answerId: string) {
    const db = load();
    const me = this.requireUser(db);
    db.answers = db.answers.filter((a) => !(a.id === answerId && a.authorId === me.id));
    save(db);
  }

  // ── guessing game ──
  async listGuesses(sessionId: string) {
    const db = load();
    const me = this.requireUser(db);
    const c = this.requireCouple(db);
    const items = new Map(db.items.filter((i) => i.sessionId === sessionId && i.coupleId === c.id).map((i) => [i.id, i]));
    return db.guesses.filter((g) => {
      const it = items.get(g.sessionItemId);
      return it && (g.authorId === me.id || it.revealedAt);
    });
  }
  async saveGuess(sessionItemId: string, content: string) {
    const db = load();
    const me = this.requireUser(db);
    const c = this.requireCouple(db);
    const it = db.items.find((i) => i.id === sessionItemId && i.coupleId === c.id);
    const s = it && db.sessions.find((x) => x.id === it.sessionId);
    if (!it || !s || it.itemType !== "question" || s.deviceMode !== "two_devices") throw new Error("Élément introuvable.");
    if (it.revealedAt) throw new Error("Les réponses sont déjà révélées.");
    const mySlot = c.partnerOneId === me.id ? 1 : 2;
    let g = db.guesses.find((x) => x.sessionItemId === sessionItemId && x.authorId === me.id);
    if (g) Object.assign(g, { content, updatedAt: now() });
    else {
      g = {
        id: uid(), sessionItemId, coupleId: c.id, authorId: me.id, role: mySlot === it.playerSlot ? "self" : "guess",
        content, createdAt: now(), updatedAt: now(),
      };
      db.guesses.push(g);
    }
    const both = db.guesses.filter((x) => x.sessionItemId === sessionItemId).length >= 2;
    if (both && !it.revealedAt) it.revealedAt = now();
    save(db, "guess", g);
    if (both) emit("item", it);
    return g;
  }

  // ── favorites ──
  async listFavorites() {
    const db = load();
    const c = this.requireCouple(db);
    return db.favorites.filter((f) => f.coupleId === c.id);
  }
  async toggleFavorite(itemType: Favorite["itemType"], itemId: string) {
    const db = load();
    const c = this.requireCouple(db);
    const i = db.favorites.findIndex((f) => f.coupleId === c.id && f.itemType === itemType && f.itemId === itemId);
    if (i >= 0) { db.favorites.splice(i, 1); save(db); return false; }
    db.favorites.push({ id: uid(), coupleId: c.id, itemType, itemId, createdAt: now() });
    save(db);
    return true;
  }

  // ── journal ──
  async listJournal() {
    const db = load();
    const me = this.requireUser(db);
    const c = this.requireCouple(db);
    return db.journal
      .filter((j) => j.coupleId === c.id && (j.authorId === me.id || j.visibility === "shared"))
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate) || b.createdAt.localeCompare(a.createdAt));
  }
  async getJournalEntry(id: string) {
    return (await this.listJournal()).find((j) => j.id === id) ?? null;
  }
  async createJournalEntry(input: Parameters<Repository["createJournalEntry"]>[0]) {
    const db = load();
    const me = this.requireUser(db);
    const c = this.requireCouple(db);
    const e: JournalEntry = {
      id: uid(), coupleId: c.id, authorId: me.id, photoPath: null, isFavorite: false,
      ...input, createdAt: now(), updatedAt: now(),
    };
    db.journal.push(e);
    save(db);
    return e;
  }
  private ownEntry(db: DB, id: string) {
    const me = this.requireUser(db);
    const e = db.journal.find((j) => j.id === id && j.authorId === me.id);
    if (!e) throw new Error("Seul l'auteur peut modifier cette entrée.");
    return e;
  }
  async updateJournalEntry(id: string, patch: Parameters<Repository["updateJournalEntry"]>[1]) {
    const db = load();
    Object.assign(this.ownEntry(db, id), patch, { updatedAt: now() });
    save(db);
  }
  async deleteJournalEntry(id: string) {
    const db = load();
    const e = this.ownEntry(db, id);
    if (e.photoPath) await idbPut(e.photoPath, null);
    db.journal = db.journal.filter((j) => j.id !== id);
    save(db);
  }
  async uploadJournalPhoto(entryId: string, file: File) {
    const db = load();
    const e = this.ownEntry(db, entryId);
    const path = `${e.coupleId}/${entryId}/${uid()}`;
    if (e.photoPath) await idbPut(e.photoPath, null);
    await idbPut(path, file);
    e.photoPath = path;
    save(db);
    return path;
  }
  async removeJournalPhoto(entryId: string) {
    const db = load();
    const e = this.ownEntry(db, entryId);
    if (e.photoPath) await idbPut(e.photoPath, null);
    e.photoPath = null;
    save(db);
  }
  async getPhotoUrl(path: string) {
    const blob = await idbGet(path);
    return blob ? URL.createObjectURL(blob) : null;
  }

  // ── challenges ──
  async listChallengeCompletions() {
    const db = load();
    const c = this.requireCouple(db);
    return db.completions.filter((x) => x.coupleId === c.id);
  }
  async completeChallenge(challengeId: string, sessionId: string | null = null, note: string | null = null) {
    const db = load();
    const c = this.requireCouple(db);
    db.completions.push({ id: uid(), coupleId: c.id, challengeId, sessionId, note, completedAt: now() });
    save(db);
  }
  async uncompleteChallenge(challengeId: string) {
    const db = load();
    const c = this.requireCouple(db);
    db.completions = db.completions.filter((x) => !(x.coupleId === c.id && x.challengeId === challengeId));
    save(db);
  }

  // ── projects ──
  async listProjects() {
    const db = load();
    const c = this.requireCouple(db);
    return db.projects.filter((p) => p.coupleId === c.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  async createProject(input: Parameters<Repository["createProject"]>[0]) {
    const db = load();
    const c = this.requireCouple(db);
    const p = { ...input, id: uid(), coupleId: c.id, createdAt: now(), updatedAt: now() };
    db.projects.push(p);
    save(db);
    return p;
  }
  async updateProject(id: string, patch: Parameters<Repository["updateProject"]>[1]) {
    const db = load();
    const c = this.requireCouple(db);
    const p = db.projects.find((x) => x.id === id && x.coupleId === c.id);
    if (!p) throw new Error("Projet introuvable.");
    Object.assign(p, patch, { updatedAt: now() });
    save(db);
  }
  async deleteProject(id: string) {
    const db = load();
    const c = this.requireCouple(db);
    db.projects = db.projects.filter((x) => !(x.id === id && x.coupleId === c.id));
    save(db);
  }

  // ── realtime ──
  subscribeToSession(sessionId: string, userId: string, cb: (e: RealtimeEvent) => void) {
    bus();
    const online = new Map<string, number>();
    const l = (m: { kind: string; payload?: unknown }) => {
      if (m.kind === "session-row" && (m.payload as GameSession).id === sessionId) cb({ type: "session", session: m.payload as GameSession });
      if (m.kind === "item" && (m.payload as SessionItemRow).sessionId === sessionId) cb({ type: "item", item: m.payload as SessionItemRow });
      if (m.kind === "answer") {
        const a = m.payload as Answer;
        if (a.authorId === userId || a.visibility === "shared") cb({ type: "answer", answer: a });
      }
      if (m.kind === "guess") {
        const g = m.payload as Guess;
        // Sealed: a partner's row only reaches me once the round is revealed (I refetch then).
        if (g.authorId === userId) cb({ type: "guess", guess: g });
      }
      if (m.kind === "presence") {
        const p = m.payload as { sessionId: string; userId: string; leaving?: boolean };
        if (p.sessionId !== sessionId) return;
        if (p.leaving) online.delete(p.userId);
        else online.set(p.userId, Date.now());
        cb({ type: "presence", online: [...online.keys()] });
      }
    };
    listeners.add(l);
    const beat = () => emit("presence", { sessionId, userId });
    beat();
    const t = setInterval(() => {
      beat();
      for (const [k, v] of online) if (Date.now() - v > 12_000) online.delete(k);
    }, 5000);
    return () => {
      clearInterval(t);
      emit("presence", { sessionId, userId, leaving: true });
      listeners.delete(l);
    };
  }
  subscribeToCouple(cb: () => void) {
    bus();
    const l = (m: { kind: string }) => { if (m.kind !== "presence") cb(); };
    listeners.add(l);
    return () => void listeners.delete(l);
  }
}
