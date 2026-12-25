import { beforeEach, describe, expect, it } from "vitest";

// Minimal browser globals for the demo adapter (Node 22 already has crypto and BroadcastChannel).
class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
const local = new MemStorage();
const tabA = new MemStorage();
const tabB = new MemStorage();
Object.assign(globalThis, { window: globalThis, localStorage: local, sessionStorage: tabA });

const { DemoRepository } = await import("@/lib/data/demo-adapter");
const { buildSession } = await import("@/lib/game/engine");

const asTab = (s: MemStorage) => Object.assign(globalThis, { sessionStorage: s });
const repo = new DemoRepository();

async function setupCouple() {
  asTab(tabA);
  await repo.signUp("amani@example.com", "motdepasse1", "Amani");
  await repo.createCouple({ partnerOneName: "Amani", partnerTwoName: "Garden", experience: "equilibre" });
  const code = await repo.createInvite();
  asTab(tabB);
  await repo.signUp("garden@example.com", "motdepasse2", "Garden");
  await repo.acceptInvite(code);
  return code;
}

beforeEach(() => {
  local.clear(); tabA.clear(); tabB.clear();
});

describe("demo repository (two tabs = two phones)", () => {
  it("never stores passwords in plain text", async () => {
    await repo.signUp("a@example.com", "secret-123", "A");
    expect(local.getItem("entre-nous-demo-db-v1")).not.toContain("secret-123");
  });

  it("links two accounts with a single-use invite code", async () => {
    const code = await setupCouple();
    const couple = await repo.getMyCouple();
    expect(couple?.partnerTwoId).toBeTruthy();
    asTab(new MemStorage());
    await repo.signUp("third@example.com", "motdepasse3", "Tiers");
    await expect(repo.acceptInvite(code)).rejects.toThrow();
  });

  it("only the first 'Suivant' counts when both phones tap at once", async () => {
    await setupCouple();
    asTab(tabA);
    const items = buildSession({ mode: "aleatoire", seed: 3 }).slice(0, 5);
    const s = await repo.createSession({ mode: "aleatoire", deviceMode: "two_devices", settings: {}, items });
    const a = await repo.advanceSession(s.id, 0);
    asTab(tabB);
    const b = await repo.advanceSession(s.id, 0); // stale tap from the partner's phone
    expect(a.currentPosition).toBe(1);
    expect(b.currentPosition).toBe(1);
    expect(b.currentSlot).toBe(2);
  });

  it("completes the session after the last item", async () => {
    await setupCouple();
    const items = buildSession({ mode: "question_du_jour" });
    const s = await repo.createSession({ mode: "question_du_jour", deviceMode: "one_device", settings: {}, items });
    const done = await repo.advanceSession(s.id, 0);
    expect(done.status).toBe("completed");
    expect(done.completedAt).toBeTruthy();
  });

  it("keeps private answers and journal entries away from the partner", async () => {
    await setupCouple();
    asTab(tabA);
    const items = buildSession({ mode: "classique", seed: 1 }).slice(0, 2);
    const s = await repo.createSession({ mode: "classique", deviceMode: "two_devices", settings: {}, items });
    const bundle = (await repo.getSession(s.id))!;
    await repo.saveAnswer(bundle.items[0].id, "Ma réponse privée", "private");
    await repo.saveAnswer(bundle.items[1].id, "Ma réponse partagée", "shared");
    await repo.createJournalEntry({ title: "Secret", entryDate: "2026-12-21", category: null, content: "x", visibility: "private" });
    await repo.createJournalEntry({ title: "Pour nous", entryDate: "2026-12-21", category: null, content: "y", visibility: "shared" });

    asTab(tabB);
    const seen = await repo.listAnswers(s.id);
    expect(seen.map((a) => a.content)).toEqual(["Ma réponse partagée"]);
    expect((await repo.listJournal()).map((j) => j.title)).toEqual(["Pour nous"]);
    // partner cannot edit or delete someone else's entry
    const shared = (await repo.listJournal())[0];
    await expect(repo.updateJournalEntry(shared.id, { title: "piraté" })).rejects.toThrow();
  });

  it("shares favorites, challenges and projects between both partners", async () => {
    await setupCouple();
    asTab(tabA);
    await repo.toggleFavorite("question", "se-decouvrir-01");
    await repo.completeChallenge("defi-05");
    await repo.createProject({ title: "Voyage à Zanzibar", description: null, targetDate: null, assignedPartner: "both", status: "idee", notes: null, module: null });
    asTab(tabB);
    expect((await repo.listFavorites()).map((f) => f.itemId)).toEqual(["se-decouvrir-01"]);
    expect((await repo.listChallengeCompletions()).map((c) => c.challengeId)).toEqual(["defi-05"]);
    expect((await repo.listProjects()).map((p) => p.title)).toEqual(["Voyage à Zanzibar"]);
  });

  it("requires the typed confirmation to delete the couple space", async () => {
    await setupCouple();
    asTab(tabA);
    await expect(repo.deleteCoupleSpace("oui")).rejects.toThrow();
    await repo.deleteCoupleSpace("SUPPRIMER");
    expect(await repo.getMyCouple()).toBeNull();
    asTab(tabB);
    expect(await repo.getMyCouple()).toBeNull();
  });

  it("resets a password and accepts only the new one", async () => {
    asTab(tabA);
    await repo.signUp("reset@example.com", "ancien-mdp-1", "R");
    await repo.signOut();
    await repo.requestPasswordReset("reset@example.com");
    expect(await repo.isPasswordRecovery()).toBe(true);
    await repo.completePasswordReset("nouveau-mdp-2");
    expect(await repo.isPasswordRecovery()).toBe(false);
    await expect(repo.signIn("reset@example.com", "ancien-mdp-1")).rejects.toThrow();
    await repo.signIn("reset@example.com", "nouveau-mdp-2");
    expect((await repo.getUser())?.email).toBe("reset@example.com");
  });

  it("refuses data access without an account", async () => {
    asTab(new MemStorage());
    await expect(repo.listSessions()).rejects.toThrow();
  });
});

describe("guessing game (two tabs = two phones)", () => {
  async function guessRound() {
    await setupCouple();
    asTab(tabA); // Amani is partner 1 and the subject of the first question
    const items = buildSession({ mode: "classique", seed: 2, startSlot: 1 }).slice(0, 2);
    const s = await repo.createSession({ mode: "classique", deviceMode: "two_devices", settings: { guessing: true }, items });
    const item = (await repo.getSession(s.id))!.items[0];
    return { s, item };
  }

  it("keeps each answer sealed until both are in, then reveals both", async () => {
    const { s, item } = await guessRound();
    const mine = await repo.saveGuess(item.id, "Le bord de mer");
    expect(mine.role).toBe("self");
    asTab(tabB);
    expect(await repo.listGuesses(s.id)).toHaveLength(0);
    const guess = await repo.saveGuess(item.id, "La montagne");
    expect(guess.role).toBe("guess");
    expect((await repo.getSession(s.id))!.items[0].revealedAt).toBeTruthy();
    expect((await repo.listGuesses(s.id)).map((g) => g.content).sort()).toEqual(["La montagne", "Le bord de mer"]);
    await expect(repo.saveGuess(item.id, "Changé après coup")).rejects.toThrow();
  });

  it("lets only the subject judge, and only after the reveal", async () => {
    const { s, item } = await guessRound();
    await expect(repo.updateSessionItem(item.id, { verdict: "exact" })).rejects.toThrow();
    await repo.saveGuess(item.id, "Le bord de mer");
    asTab(tabB);
    await repo.saveGuess(item.id, "La mer");
    await expect(repo.updateSessionItem(item.id, { verdict: "exact" })).rejects.toThrow();
    asTab(tabA);
    await repo.updateSessionItem(item.id, { verdict: "close" });
    expect((await repo.getSession(s.id))!.items[0].verdict).toBe("close");
  });
});

describe("joining after creating your own space", () => {
  it("lets someone with a solo space join their partner after confirming, and keeps it on a wrong code", async () => {
    asTab(tabA);
    await repo.signUp("garden@example.com", "motdepasse1", "Garden");
    await repo.createCouple({ partnerOneName: "Garden", partnerTwoName: "Amani", experience: "equilibre" });
    const code = await repo.createInvite();
    asTab(tabB);
    await repo.signUp("amani@example.com", "motdepasse2", "Amani");
    const solo = await repo.createCouple({ partnerOneName: "Amani", partnerTwoName: "Garden", experience: "equilibre" });
    await expect(repo.acceptInvite(code)).rejects.toThrow();
    expect(await repo.previewInvite("ZZZZZZZZ")).toBeNull();
    expect(await repo.previewInvite(code)).toBe("Garden");
    await expect(repo.acceptInvite("ZZZZZZZZ", { replaceSolo: true })).rejects.toThrow();
    expect((await repo.getMyCouple())?.id).toBe(solo.id);
    await repo.acceptInvite(code, { replaceSolo: true });
    const joined = await repo.getMyCouple();
    expect(joined?.id).not.toBe(solo.id);
    expect(joined?.partnerOneName).toBe("Garden");
  });

  it("never lets a linked partner leave this way, nor use their own code", async () => {
    await setupCouple();
    const tabC = new MemStorage();
    asTab(tabC);
    await repo.signUp("autre@example.com", "motdepasse3", "Autre");
    await repo.createCouple({ partnerOneName: "Autre", partnerTwoName: "X", experience: "equilibre" });
    const other = await repo.createInvite();
    await expect(repo.previewInvite(other)).rejects.toThrow(); // own code
    await expect(repo.acceptInvite(other, { replaceSolo: true })).rejects.toThrow();
    asTab(tabB);
    await expect(repo.acceptInvite(other, { replaceSolo: true })).rejects.toThrow();
  });
});
