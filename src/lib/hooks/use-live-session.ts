"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers/app-provider";
import type { Answer, Guess, SessionBundle } from "@/lib/data";

/**
 * Keeps one game session in sync across devices.
 * Realtime events update state immediately; a refetch on resume / reconnect / every 15 s
 * (while visible, two-phone mode) reconciles anything a dropped connection missed.
 * The database row is always the source of truth.
 */
export function useLiveSession(sessionId: string | null) {
  const { repo, user } = useApp();
  const [bundle, setBundle] = useState<SessionBundle | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [online, setOnline] = useState<string[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const versionRef = useRef(-1);

  const reload = useCallback(async () => {
    if (!sessionId) return;
    try {
      const [b, a, g] = await Promise.all([repo.getSession(sessionId), repo.listAnswers(sessionId), repo.listGuesses(sessionId).catch(() => [])]);
      if (!b) {
        setStatus("missing");
        return;
      }
      versionRef.current = b.session.version;
      setBundle(b);
      setAnswers(a);
      setGuesses(g);
      setStatus("ready");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion perdue.");
      setStatus((s) => (s === "loading" ? "error" : s));
    }
  }, [repo, sessionId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!sessionId || !user) return;
    const off = repo.subscribeToSession(sessionId, user.id, (e) => {
      if (e.type === "session") {
        if (e.session.version < versionRef.current) return;
        versionRef.current = e.session.version;
        setBundle((b) => (b ? { ...b, session: e.session } : b));
      } else if (e.type === "item") {
        setBundle((b) => (b ? { ...b, items: b.items.map((i) => (i.id === e.item.id ? e.item : i)) } : b));
        // A round was just revealed: my partner's sealed row is now readable.
        if (e.item.revealedAt) void repo.listGuesses(sessionId).then(setGuesses).catch(() => {});
      } else if (e.type === "guess") {
        setGuesses((list) => [e.guess, ...list.filter((g) => g.id !== e.guess.id)]);
      } else if (e.type === "answer") {
        setAnswers((list) => [e.answer, ...list.filter((a) => a.id !== e.answer.id)]);
      } else if (e.type === "presence") {
        setOnline(e.online);
      }
    });
    return off;
  }, [repo, sessionId, user]);

  const twoDevices = bundle?.session.deviceMode === "two_devices";
  useEffect(() => {
    const onWake = () => document.visibilityState === "visible" && void reload();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);
    const t = twoDevices ? setInterval(onWake, 15_000) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
      if (t) clearInterval(t);
    };
  }, [reload, twoDevices]);

  /** Apply a fresh session row returned by a write (keeps newest version). */
  const applySession = useCallback((s: SessionBundle["session"]) => {
    if (s.version < versionRef.current) return;
    versionRef.current = s.version;
    setBundle((b) => (b ? { ...b, session: s } : b));
  }, []);

  const patchItem = useCallback((id: string, patch: Partial<SessionBundle["items"][number]>) => {
    setBundle((b) => (b ? { ...b, items: b.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) } : b));
  }, []);

  return { bundle, answers, setAnswers, guesses, setGuesses, online, status, error, reload, applySession, patchItem };
}
