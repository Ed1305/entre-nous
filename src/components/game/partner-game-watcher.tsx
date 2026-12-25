"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { findLiveGame } from "@/lib/game/live-game";
import { MODE_LABELS } from "@/lib/game/engine";
import type { GameSession } from "@/lib/data";
import { Button } from "@/components/ui/button";

const OPENED_KEY = "entre-nous-opened-games";

/**
 * Two phones, one game: when my partner starts a two-phone game, it opens on my phone too
 * (once, right after they start it); afterwards a banner lets me join it from any page.
 */
export function PartnerGameWatcher() {
  const { repo, user, couple, partnerName, version } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [live, setLive] = useState<GameSession | null>(null);
  const linked = Boolean(couple?.partnerTwoId);

  useEffect(() => {
    if (!linked || !user) return;
    let cancelled = false;
    const check = () =>
      repo.listSessions().then((list) => {
        if (cancelled) return;
        const game = findLiveGame(list);
        setLive(game && game.startedBy !== user.id ? game : null);
      }).catch(() => {});
    void check();
    // Realtime bumps `version`; this also covers a dropped connection.
    const t = setInterval(() => document.visibilityState === "visible" && void check(), 20_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [repo, user, linked, version]);

  // Open a freshly started game automatically, once per game on this phone.
  useEffect(() => {
    if (!live) return;
    const fresh = Date.now() - new Date(live.startedAt).getTime() < 3 * 60 * 1000;
    const opened: string[] = JSON.parse(sessionStorage.getItem(OPENED_KEY) ?? "[]");
    if (fresh && !opened.includes(live.id)) {
      sessionStorage.setItem(OPENED_KEY, JSON.stringify([...opened, live.id].slice(-20)));
      router.push(`/jouer/partie?id=${live.id}`);
    }
  }, [live, router]);

  if (!live || pathname?.startsWith("/jouer/partie")) return null;
  return (
    <div className="no-print border-b border-line bg-blush px-4 py-3 sm:px-6 lg:px-10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm">
          <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          {partnerName} vous attend dans une partie à deux · {MODE_LABELS[live.mode]}
        </p>
        <Button size="sm" onClick={() => router.push(`/jouer/partie?id=${live.id}`)}>Rejoindre la partie</Button>
      </div>
    </div>
  );
}
