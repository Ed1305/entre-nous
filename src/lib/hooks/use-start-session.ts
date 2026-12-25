"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import { useToast } from "@/components/ui/toast";
import { buildSession, type BuildOptions, type DeviceMode, type SessionItem, type Slot } from "@/lib/game/engine";
import { findLiveGame } from "@/lib/game/live-game";

export interface StartInput extends Omit<BuildOptions, "discoveredIds" | "completedChallengeIds" | "seed"> {
  deviceMode?: DeviceMode;
  /** Replay exact items (favorites, a single question) instead of building from the mode. */
  items?: { itemType: "question" | "challenge"; id: string }[];
  /** Guessing game (default on): the partner guesses the answer before it is revealed. */
  guessing?: boolean;
}

export function useStartSession() {
  const { repo, couple, mySlot } = useApp();
  const router = useRouter();
  const toast = useToast();
  const [starting, setStarting] = useState(false);

  const start = async (input: StartInput) => {
    setStarting(true);
    try {
      const deviceMode: DeviceMode = input.deviceMode ?? (couple?.partnerTwoId ? "two_devices" : "one_device");
      if (deviceMode === "two_devices") {
        // Two phones, one game: if a two-phone game is already going, join it instead of starting a second one.
        const sessions = await repo.listSessions();
        const live = findLiveGame(sessions);
        if (live) {
          toast("Une partie à deux est déjà en cours : vous la rejoignez.");
          setStarting(false);
          router.push(`/jouer/partie?id=${live.id}`);
          return;
        }
        // Older two-phone games left open are paused, so both phones only ever see the new one.
        await Promise.all(
          sessions
            .filter((s) => s.deviceMode === "two_devices" && s.status === "active")
            .map((s) => repo.setSessionStatus(s.id, "paused")),
        );
      }
      const startSlot: Slot = input.startSlot ?? (deviceMode === "two_devices" ? mySlot : 1);
      let items: SessionItem[];
      if (input.items) {
        items = input.items.map((it, position) => ({
          ...it,
          position,
          playerSlot: (position % 2 === 0 ? startSlot : startSlot === 1 ? 2 : 1) as Slot,
        }));
      } else {
        const [discovered, completions] = await Promise.all([
          repo.listDiscoveredQuestionIds(),
          repo.listChallengeCompletions(),
        ]);
        items = buildSession({
          ...input,
          startSlot,
          discoveredIds: discovered,
          completedChallengeIds: completions.map((c) => c.challengeId),
          seed: Date.now() % 2_147_483_647,
        });
      }
      if (!items.length) throw new Error("Aucune question disponible pour cette sélection.");
      const s = await repo.createSession({
        mode: input.mode,
        deviceMode,
        settings: { categoryIds: input.categoryIds, durationMinutes: input.durationMinutes, startSlot, guessing: input.guessing ?? true },
        items,
      });
      router.push(`/jouer/partie?id=${s.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Impossible de lancer la partie.", "error");
      setStarting(false);
    }
  };

  return { start, starting };
}
