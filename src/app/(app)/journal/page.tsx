"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, Lock, Plus, Search, Star, Users } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "@/lib/hooks/use-data";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/ui/states";
import { Segmented } from "@/components/ui/segmented";
import { JOURNAL_CATEGORIES } from "@/components/journal/journal-form";
import { formatDate } from "@/lib/format";

export default function JournalPage() {
  const { repo, user, partnerName } = useApp();
  const { data, loading, error } = useData(() => repo.listJournal(), []);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [who, setWho] = useState<"tous" | "moi" | "partage" | "favoris">("tous");

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? []).filter((j) => {
      if (cat && j.category !== cat) return false;
      if (who === "moi" && j.authorId !== user?.id) return false;
      if (who === "partage" && j.visibility !== "shared") return false;
      if (who === "favoris" && !j.isFavorite) return false;
      return !needle || `${j.title} ${j.content}`.toLowerCase().includes(needle);
    });
  }, [data, q, cat, who, user?.id]);

  return (
    <div>
      <PageHeader
        eyebrow="Notre journal"
        title="Les pages de votre histoire"
        subtitle={`Vos entrées sont privées par défaut. Vous choisissez celles que ${partnerName} peut lire.`}
        action={<Link href="/journal/nouveau" className={buttonClasses()}><Plus className="h-4 w-4" />Nouvelle entrée</Link>}
      />
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <label htmlFor="j-search" className="sr-only">Rechercher</label>
          <Input id="j-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un souvenir…" className="pl-10" />
        </div>
        <label className="sr-only" htmlFor="j-cat">Catégorie</label>
        <select id="j-cat" value={cat} onChange={(e) => setCat(e.target.value)} className="h-11 rounded-xl border border-line bg-surface px-3 text-sm">
          <option value="">Toutes les catégories</option>
          {JOURNAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <Segmented label="Filtrer" value={who} onChange={setWho} options={[{ value: "tous", label: "Tout" }, { value: "moi", label: "Les miennes" }, { value: "partage", label: "Partagées" }, { value: "favoris", label: "Favoris" }]} />
      </div>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingBlock /> : !data?.length ? (
        <EmptyState icon={<BookOpen className="h-5 w-5" />} title="Votre journal vous attend" text="Notez une conversation, une soirée, une promesse. Par exemple : « Notre première soirée ENTRE NOUS »." action={<Link href="/journal/nouveau" className={buttonClasses()}>Écrire la première page</Link>} />
      ) : !list.length ? (
        <p className="text-sm text-muted">Aucune entrée ne correspond à votre recherche.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((j) => (
            <li key={j.id}>
              <Link href={`/journal/entree?id=${j.id}`} className="block h-full">
                <Card className="h-full p-5 transition-colors hover:border-rose">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>{formatDate(j.entryDate)}</span>
                    <span className="flex items-center gap-1.5">
                      {j.isFavorite && <Star className="h-3.5 w-3.5 text-gold" fill="currentColor" aria-label="Favori" />}
                      {j.visibility === "shared" ? <><Users className="h-3.5 w-3.5" />Partagée</> : <><Lock className="h-3.5 w-3.5" />Privée</>}
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl leading-snug">{j.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{j.content || "—"}</p>
                  <div className="mt-4 flex gap-2">
                    {j.category && <Badge tone="rose">{j.category}</Badge>}
                    {j.authorId !== user?.id && <Badge>De {partnerName}</Badge>}
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
