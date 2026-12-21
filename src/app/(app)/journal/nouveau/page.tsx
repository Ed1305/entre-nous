"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/states";
import { JournalFormView } from "@/components/journal/journal-form";

export default function NewEntryPage() {
  return (
    <div>
      <Link href="/journal" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />Journal</Link>
      <PageHeader title="Nouvelle entrée" />
      <JournalFormView />
    </div>
  );
}
