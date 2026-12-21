"use client";
import { useState } from "react";
import { Printer } from "lucide-react";
import { categories, challenges, questions } from "@/content";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/states";
import { Segmented } from "@/components/ui/segmented";

export default function PrintPage() {
  const [kind, setKind] = useState<"questions" | "defis">("questions");
  const [cat, setCat] = useState<string>("all");
  const list = kind === "questions" ? questions.filter((q) => cat === "all" || q.categoryId === cat) : [];

  return (
    <div>
      <div className="no-print">
        <PageHeader eyebrow="Impression" title="Cartes à imprimer" subtitle="Imprimez vos cartes pour jouer sans écran. Astuce : choisissez « Enregistrer en PDF » dans la fenêtre d'impression." action={<Button onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimer</Button>} />
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Segmented label="Cartes" value={kind} onChange={setKind} options={[{ value: "questions", label: "Questions" }, { value: "defis", label: "Défis" }]} />
          {kind === "questions" && (
            <select aria-label="Catégorie" value={cat} onChange={(e) => setCat(e.target.value)} className="h-10 rounded-full border border-line bg-surface px-3 text-sm">
              <option value="all">Toutes les catégories (120)</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name} (20)</option>)}
            </select>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-0">
        {kind === "questions"
          ? list.map((q, i) => (
              <div key={q.id} className="flex aspect-[3/2] break-inside-avoid flex-col justify-between rounded-[18px] border border-line bg-surface p-6 print:rounded-none print:border-dashed">
                <div className="flex justify-between text-[10px] uppercase tracking-[0.2em] text-muted"><span>{categories.find((c) => c.id === q.categoryId)?.name}</span><span>{String(i + 1).padStart(3, "0")}</span></div>
                <p className="text-center font-serif text-xl leading-snug text-ink">{q.question}</p>
                <p className="text-center font-serif text-xs italic text-muted">Pour aller plus loin : {q.followUp}</p>
              </div>
            ))
          : challenges.map((c) => (
              <div key={c.id} className="flex aspect-[3/2] break-inside-avoid flex-col justify-between rounded-[18px] border border-line bg-surface p-6 print:rounded-none print:border-dashed">
                <div className="flex justify-between text-[10px] uppercase tracking-[0.2em] text-muted"><span>Défi</span><span>{c.durationMinutes} min</span></div>
                <div className="text-center">
                  <p className="font-serif text-2xl text-primary">{c.title}</p>
                  <p className="mt-3 text-sm leading-relaxed text-ink">{c.description}</p>
                </div>
                <p className="text-center text-[10px] tracking-[0.3em] text-muted">ENTRE NOUS</p>
              </div>
            ))}
      </div>
    </div>
  );
}
