import { describe, expect, it } from "vitest";
import { findLiveGame } from "@/lib/game/live-game";
import type { GameSession } from "@/lib/data";

const now = Date.parse("2026-12-25T15:00:00Z");
const game = (id: string, minutesAgo: number, extra: Partial<GameSession> = {}): GameSession => ({
  id, coupleId: "c", mode: "classique", deviceMode: "two_devices", settings: {}, currentPosition: 0, currentSlot: 1,
  status: "active", version: 0, startedBy: "u", startedAt: new Date(now - minutesAgo * 60_000).toISOString(),
  updatedAt: new Date(now - minutesAgo * 60_000).toISOString(), completedAt: null, ...extra,
});

describe("findLiveGame", () => {
  it("picks the most recently touched active two-phone game", () => {
    expect(findLiveGame([game("old", 20), game("new", 2)], now)?.id).toBe("new");
  });
  it("ignores one-phone, paused, finished and stale games", () => {
    expect(findLiveGame([
      game("one", 1, { deviceMode: "one_device" }),
      game("paused", 1, { status: "paused" }),
      game("done", 1, { status: "completed" }),
      game("stale", 45),
    ], now)).toBeNull();
  });
});
