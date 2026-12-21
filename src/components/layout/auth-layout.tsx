import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { DemoBanner } from "./demo-banner";
import { ThemeToggle } from "./theme-toggle";

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <DemoBanner />
      <div className="grid flex-1 lg:grid-cols-[1.05fr_1fr]">
        <aside className="relative hidden overflow-hidden bg-[#542535] p-12 text-[#FAF8F4] lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 opacity-60" style={{ background: "radial-gradient(80% 60% at 80% 10%, #713448 0%, transparent 70%), radial-gradient(60% 50% at 10% 100%, #c5a36b33 0%, transparent 70%)" }} />
          <Link href="/" className="relative text-[#FAF8F4]"><Logo className="text-[#FAF8F4]" /></Link>
          <div className="relative max-w-md">
            <p className="font-serif text-5xl leading-[1.1]">
              <em className="font-normal">Deux cœurs,</em>
              <br />une histoire,
              <br />mille découvertes.
            </p>
            <p className="mt-6 text-[15px] leading-relaxed text-[#F2E3E5]/80">
              Un espace pour mieux se connaître, se comprendre et construire quelque chose de beau ensemble.
            </p>
          </div>
          <p className="relative text-xs tracking-[0.2em] text-[#F2E3E5]/60">ENTRE NOUS</p>
        </aside>
        <main className="pt-safe flex flex-col px-5 py-8 sm:px-10">
          <div className="flex items-center justify-between">
            <Link href="/" className="lg:invisible"><Logo /></Link>
            <ThemeToggle />
          </div>
          <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
            <h1 className="text-4xl text-ink">{title}</h1>
            {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-sm text-muted">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
