import type { GameSession } from "@/lib/data";

/** A two-phone game counts as "live" while someone touched it in the last 30 minutes. */
export const LIVE_WINDOW_MS = 30 * 60 * 1000;

export function findLiveGame(sessions: GameSession[], now = Date.now()): GameSession | null {
  return (
    sessions
      .filter((s) => s.deviceMode === "two_devices" && s.status === "active" && now - new Date(s.updatedAt).getTime() < LIVE_WINDOW_MS)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
  );
}
