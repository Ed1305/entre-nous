"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Logo } from "./logo";
import { safeNext } from "@/lib/security/safe-redirect";

function Splash() {
  return (
    <div role="status" aria-label="Chargement" className="flex min-h-dvh items-center justify-center">
      <Logo className="animate-pulse" />
    </div>
  );
}

/** Signed in AND member of a couple space. */
export function RequireCouple({ children }: { children: ReactNode }) {
  const { ready, user, couple } = useApp();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(`/connexion?suite=${encodeURIComponent(path)}`);
    else if (!couple) router.replace("/bienvenue");
  }, [ready, user, couple, router, path]);
  if (!ready || !user || !couple) return <Splash />;
  return <>{children}</>;
}

/** Signed in, couple optional (onboarding, join). */
export function RequireUser({ children }: { children: ReactNode }) {
  const { ready, user } = useApp();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (ready && !user) router.replace(`/connexion?suite=${encodeURIComponent(path)}`);
  }, [ready, user, router, path]);
  if (!ready || !user) return <Splash />;
  return <>{children}</>;
}

/** Signed-out pages: send signed-in people onward. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { ready, user, couple } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!ready || !user) return;
    const next = new URLSearchParams(window.location.search).get("suite");
    router.replace(safeNext(next, couple ? "/tableau-de-bord" : "/bienvenue"));
  }, [ready, user, couple, router]);
  if (!ready) return <Splash />;
  return <>{children}</>;
}
