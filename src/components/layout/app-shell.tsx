"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { MoreHorizontal, PlayCircle, Settings, X } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useData } from "@/lib/hooks/use-data";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { DemoBanner } from "./demo-banner";
import { PartnerGameWatcher } from "@/components/game/partner-game-watcher";
import { MOBILE_PRIMARY, NAV_ITEMS } from "./nav-items";

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

function CoupleIndicator() {
  const { couple, mySlot } = useApp();
  if (!couple) return null;
  const linked = Boolean(couple.partnerTwoId);
  return (
    <div className="flex items-center gap-2.5" title={linked ? "Espace partagé à deux" : "Partenaire pas encore connecté"}>
      <div className="flex -space-x-2">
        {[couple.partnerOneName, couple.partnerTwoName].map((n, i) => (
          <span
            key={i}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border-2 border-bg font-serif text-sm",
              i === 0 ? "bg-primary text-on-primary" : "bg-rose text-white",
              !linked && i === 1 && "opacity-50",
              mySlot === i + 1 && "ring-2 ring-gold/60",
            )}
          >
            {initials(n)}
          </span>
        ))}
      </div>
      <span className="hidden text-sm text-ink md:block">
        {couple.coupleName || `${couple.partnerOneName} & ${couple.partnerTwoName}`}
      </span>
    </div>
  );
}

function SessionStatus() {
  const { repo } = useApp();
  const { data } = useData(() => repo.listSessions(), []);
  const active = data?.find((s) => s.status === "active" || s.status === "paused");
  if (!active) return null;
  return (
    <Link
      href={`/jouer/partie?id=${active.id}`}
      className="hidden items-center gap-2 rounded-full bg-blush px-3.5 py-2 text-sm text-primary hover:brightness-95 sm:flex"
    >
      <PlayCircle className="h-4 w-4" />
      Partie en cours · Reprendre
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const isActive = (href: string) => path === href || path.startsWith(href + "/");
  const secondary = NAV_ITEMS.filter((i) => !MOBILE_PRIMARY.includes(i.href));

  return (
    <div className="min-h-dvh">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        Aller au contenu
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface/60 px-5 py-7 backdrop-blur lg:flex">
        <Link href="/tableau-de-bord" className="mb-10 px-2"><Logo /></Link>
        <nav aria-label="Navigation principale" className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors",
                isActive(href) ? "bg-primary text-on-primary" : "text-ink/80 hover:bg-surface-2 hover:text-ink",
              )}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <p className="px-3 font-serif text-sm italic leading-snug text-muted">
          Deux cœurs, une histoire, mille découvertes.
        </p>
      </aside>

      <div className="lg:pl-64 print:pl-0">
        <DemoBanner />
        <header className="no-print pt-safe sticky top-0 z-20 border-b border-line/70 bg-bg/85 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <Link href="/tableau-de-bord" className="lg:hidden"><Logo /></Link>
            <div className="hidden lg:block"><CoupleIndicator /></div>
            <div className="flex items-center gap-2">
              <SessionStatus />
              <div className="lg:hidden"><CoupleIndicator /></div>
              <ThemeToggle />
              <Link href="/parametres" aria-label="Paramètres" className="hidden h-10 w-10 items-center justify-center rounded-full border border-line bg-surface hover:bg-surface-2 sm:flex">
                <Settings className="h-[18px] w-[18px]" />
              </Link>
            </div>
          </div>
        </header>
        <PartnerGameWatcher />

        <main id="contenu" className="mx-auto max-w-6xl px-4 pb-32 pt-8 sm:px-6 lg:px-10 lg:pb-16">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Navigation principale" className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {NAV_ITEMS.filter((i) => MOBILE_PRIMARY.includes(i.href)).map(({ href, short, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px]", isActive(href) ? "text-primary" : "text-muted")}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {short}
              </Link>
            </li>
          ))}
          <li>
            <button
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              aria-controls="menu-plus"
              className={cn("flex w-full flex-col items-center gap-1 py-2.5 text-[11px]", secondary.some((s) => isActive(s.href)) ? "text-primary" : "text-muted")}
            >
              <MoreHorizontal className="h-5 w-5" aria-hidden />
              Plus
            </button>
          </li>
        </ul>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Plus de pages">
          <button aria-label="Fermer le menu" className="absolute inset-0 bg-[#30252a]/30" onClick={() => setMoreOpen(false)} />
          <div id="menu-plus" className="pb-safe absolute inset-x-0 bottom-0 rounded-t-[24px] border-t border-line bg-surface p-5 animate-fade-up">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-serif text-lg">Plus</p>
              <button onClick={() => setMoreOpen(false)} aria-label="Fermer" className="rounded-full p-2 hover:bg-surface-2"><X className="h-5 w-5" /></button>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {[...secondary, { href: "/souvenirs", label: "Nos souvenirs", short: "Souvenirs", icon: NAV_ITEMS[6].icon }].map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link onClick={() => setMoreOpen(false)} href={href} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-sm hover:bg-surface-2">
                    <Icon className="h-[18px] w-[18px] text-primary" aria-hidden /> {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
