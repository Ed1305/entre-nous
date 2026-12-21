"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getRepository, type AuthUser, type Couple, type Profile, type Repository } from "@/lib/data";

interface AppState {
  repo: Repository;
  ready: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  couple: Couple | null;
  /** 1 or 2: which partner the signed-in account is in this couple. */
  mySlot: 1 | 2;
  myName: string;
  partnerName: string;
  version: number;
  refresh: () => Promise<void>;
  invalidate: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => getRepository(), []);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [version, setVersion] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const u = await repo.getUser();
      setUser(u);
      if (u) {
        const [p, c] = await Promise.all([repo.getMyProfile(), repo.getMyCouple()]);
        setProfile(p);
        setCouple(c);
      } else {
        setProfile(null);
        setCouple(null);
      }
    } finally {
      setReady(true);
      setVersion((v) => v + 1);
    }
  }, [repo]);

  useEffect(() => {
    void refresh();
    const offAuth = repo.onAuthChange(() => void refresh());
    return offAuth;
  }, [repo, refresh]);

  useEffect(() => {
    if (!couple) return;
    return repo.subscribeToCouple(() => setVersion((v) => v + 1));
  }, [repo, couple]);

  const mySlot: 1 | 2 = couple && user && couple.partnerTwoId === user.id ? 2 : 1;
  const myName = couple ? (mySlot === 1 ? couple.partnerOneName : couple.partnerTwoName) : profile?.displayName ?? "";
  const partnerName = couple ? (mySlot === 1 ? couple.partnerTwoName : couple.partnerOneName) : "";

  const value: AppState = {
    repo, ready, user, profile, couple, mySlot, myName, partnerName, version, refresh,
    invalidate: () => setVersion((v) => v + 1),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}
