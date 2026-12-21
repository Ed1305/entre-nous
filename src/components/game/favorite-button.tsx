"use client";
import { Star } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function FavoriteButton({
  itemType, itemId, active, className, withLabel,
}: { itemType: "question" | "challenge"; itemId: string; active: boolean; className?: string; withLabel?: boolean }) {
  const { repo, invalidate } = useApp();
  const toast = useToast();
  const toggle = async () => {
    try {
      const now = await repo.toggleFavorite(itemType, itemId);
      toast(now ? "Ajouté à vos favoris." : "Retiré de vos favoris.");
      invalidate();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Action impossible.", "error");
    }
  };
  return (
    <button
      onClick={toggle}
      aria-pressed={active}
      aria-label={active ? "Retirer des favoris" : "Ajouter aux favoris"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full p-2 text-sm transition-colors hover:bg-surface-2",
        active ? "text-gold" : "text-muted",
        className,
      )}
    >
      <Star className="h-[18px] w-[18px]" fill={active ? "currentColor" : "none"} />
      {withLabel && <span>{active ? "Favori" : "Ajouter aux favoris"}</span>}
    </button>
  );
}
