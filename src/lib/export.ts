"use client";
import { categories, challengeById, questionById, questions } from "@/content";
import type { Answer, ChallengeCompletion, Couple, Favorite, GameSession, JournalEntry, Repository, SessionItemRow, SharedProject } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { saveFile } from "@/lib/save-file";

export interface ExportData {
  couple: Couple;
  sessions: GameSession[];
  items: SessionItemRow[];
  answers: Answer[];
  favorites: Favorite[];
  completions: ChallengeCompletion[];
  journal: JournalEntry[];
  projects: SharedProject[];
}

export async function collectExport(repo: Repository, couple: Couple): Promise<ExportData> {
  const [sessions, items, answers, favorites, completions, journal, projects] = await Promise.all([
    repo.listSessions(), repo.listAllSessionItems(), repo.listAnswers(), repo.listFavorites(),
    repo.listChallengeCompletions(), repo.listJournal(), repo.listProjects(),
  ]);
  return { couple, sessions, items, answers, favorites, completions, journal, projects };
}

const stamp = () => new Date().toISOString().slice(0, 10);

/** JSON backup of everything this account can read (partner's private items are never included). */
export async function exportJson(data: ExportData, userId: string) {
  const payload = {
    application: "ENTRE NOUS",
    format: 1,
    exportedAt: new Date().toISOString(),
    exportedBy: userId,
    ...data,
  };
  await saveFile(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `entre-nous-sauvegarde-${stamp()}.json`);
}

export interface PdfSelection {
  progress: boolean;
  favorites: boolean;
  challenges: boolean;
  projects: boolean;
  journalIds: string[];
  answerIds: string[];
}

const STATUS: Record<string, string> = { idee: "Idée", planifie: "Planifié", en_cours: "En cours", termine: "Terminé" };

export async function exportPdf(data: ExportData, sel: PdfSelection) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 56;
  let y = M;
  const burgundy: [number, number, number] = [84, 37, 53];
  const muted: [number, number, number] = [130, 118, 122];
  const ink: [number, number, number] = [48, 37, 42];

  const ensure = (h: number) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const text = (t: string, size = 11, color = ink, font: "normal" | "bold" | "italic" = "normal", gap = 6) => {
    doc.setFont("times", font === "bold" ? "bold" : font === "italic" ? "italic" : "normal");
    if (font === "normal") doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(t, W - M * 2) as string[];
    for (const line of lines) {
      ensure(size * 1.4);
      doc.text(line, M, y);
      y += size * 1.4;
    }
    y += gap;
  };
  const heading = (t: string) => {
    ensure(60);
    y += 14;
    doc.setDrawColor(234, 225, 223);
    doc.line(M, y - 16, W - M, y - 16);
    text(t, 18, burgundy, "bold", 8);
  };

  // Cover
  doc.setFillColor(250, 248, 244);
  doc.rect(0, 0, W, H, "F");
  text("ENTRE NOUS", 12, muted, "bold", 24);
  text(`${data.couple.partnerOneName} & ${data.couple.partnerTwoName}`, 30, burgundy, "bold", 4);
  if (data.couple.coupleName) text(data.couple.coupleName, 14, muted, "italic");
  text(`Exporté le ${formatDate(new Date().toISOString())}`, 10, muted, "normal", 18);
  text("Deux cœurs, une histoire, mille découvertes.", 13, burgundy, "italic", 10);

  if (sel.progress) {
    heading("Notre progression");
    const discovered = new Set(data.items.filter((i) => i.discovered && i.questionId).map((i) => i.questionId!));
    const done = new Set(data.completions.map((c) => c.challengeId));
    text(`Questions découvertes : ${discovered.size} sur 120`);
    text(`Défis réalisés : ${done.size} sur 30`);
    text(`Parties jouées : ${data.sessions.length} (dont ${data.sessions.filter((s) => s.status === "completed").length} terminées)`);
    for (const c of categories) {
      const n = questions.filter((q) => q.categoryId === c.id && discovered.has(q.id)).length;
      text(`${c.name} : ${n} / 20`, 10, muted, "normal", 2);
    }
  }
  if (sel.favorites) {
    heading("Nos questions favorites");
    const favs = data.favorites.filter((f) => f.itemType === "question" && questionById[f.itemId]);
    if (!favs.length) text("Aucune question favorite pour l'instant.", 11, muted);
    for (const f of favs) text(`• ${questionById[f.itemId].question}`);
  }
  if (sel.challenges) {
    heading("Nos défis réalisés");
    if (!data.completions.length) text("Aucun défi réalisé pour l'instant.", 11, muted);
    for (const c of data.completions) {
      const ch = challengeById[c.challengeId];
      if (ch) text(`• ${ch.title} — ${formatDate(c.completedAt)}`);
    }
  }
  if (sel.projects) {
    heading("Nos projets partagés");
    if (!data.projects.length) text("Aucun projet pour l'instant.", 11, muted);
    const names = { one: data.couple.partnerOneName, two: data.couple.partnerTwoName, both: "Tous les deux" };
    for (const p of data.projects) {
      text(p.title, 12, ink, "bold", 2);
      text(`${STATUS[p.status]} · ${names[p.assignedPartner]}${p.targetDate ? ` · ${formatDate(p.targetDate)}` : ""}`, 10, muted, "normal", 2);
      if (p.description) text(p.description, 10);
    }
  }
  const answers = data.answers.filter((a) => sel.answerIds.includes(a.id));
  if (answers.length) {
    heading("Nos réponses");
    const byItem = new Map(data.items.map((i) => [i.id, i]));
    for (const a of answers) {
      const it = byItem.get(a.sessionItemId);
      const q = it?.questionId ? questionById[it.questionId]?.question : it?.challengeId ? challengeById[it.challengeId]?.title : "";
      text(q ?? "", 12, burgundy, "italic", 2);
      text(a.content, 11);
    }
  }
  const entries = data.journal.filter((j) => sel.journalIds.includes(j.id));
  if (entries.length) {
    heading("Notre journal");
    for (const j of entries) {
      text(j.title, 13, ink, "bold", 2);
      text(`${formatDate(j.entryDate)}${j.category ? ` · ${j.category}` : ""}`, 10, muted, "normal", 4);
      if (j.content) text(j.content, 11, ink, "normal", 12);
    }
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(`ENTRE NOUS · ${i} / ${pages}`, W / 2, H - 28, { align: "center" });
  }
  await saveFile(doc.output("blob"), `entre-nous-${stamp()}.pdf`);
}
