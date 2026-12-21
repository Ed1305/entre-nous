"use client";
import { useApp } from "@/components/providers/app-provider";

/** Visible whenever the app runs on local demo storage instead of Supabase. */
export function DemoBanner() {
  const { repo } = useApp();
  if (repo.kind !== "demo") return null;
  return (
    <div role="note" className="no-print border-b border-gold/40 bg-gold/15 px-4 py-1.5 text-center text-xs text-ink">
      <strong className="font-semibold">Mode démo</strong> · données temporaires enregistrées sur cet appareil uniquement
    </div>
  );
}
