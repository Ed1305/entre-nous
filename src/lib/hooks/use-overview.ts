"use client";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "./use-data";

/** Everything the dashboard and lists need, computed from stored data (never hard-coded). */
export function useOverview() {
  const { repo } = useApp();
  return useData(async () => {
    const [discovered, favorites, completions, sessions, journal] = await Promise.all([
      repo.listDiscoveredQuestionIds(),
      repo.listFavorites(),
      repo.listChallengeCompletions(),
      repo.listSessions(),
      repo.listJournal(),
    ]);
    return {
      discovered: new Set(discovered),
      favorites,
      favoriteKeys: new Set(favorites.map((f) => `${f.itemType}:${f.itemId}`)),
      completions,
      completedIds: new Set(completions.map((c) => c.challengeId)),
      sessions,
      journal,
    };
  }, []);
}
