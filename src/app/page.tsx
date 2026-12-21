"use client";
import Link from "next/link";
import { RedirectIfSignedIn } from "@/components/layout/guards";
import { Logo } from "@/components/layout/logo";
import { DemoBanner } from "@/components/layout/demo-banner";
import { buttonClasses } from "@/components/ui/button";

export default function HomePage() {
  return (
    <RedirectIfSignedIn>
      <div className="flex min-h-dvh flex-col">
        <DemoBanner />
        <main className="pt-safe pb-safe relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 text-center">
          <div aria-hidden className="card-grain absolute inset-0" />
          <div className="relative flex max-w-xl flex-col items-center animate-fade-up">
            <Logo className="mb-14" />
            <p className="mb-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-muted">Un jeu pour deux</p>
            <h1 className="text-5xl leading-[1.08] text-ink sm:text-6xl">
              Deux cœurs, <em className="text-wine">une histoire</em>, mille découvertes.
            </h1>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-muted">
              Des questions qui ouvrent de belles conversations, des défis pour créer des souvenirs, et un espace rien qu&apos;à vous.
            </p>
            <div className="mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href="/inscription" className={buttonClasses("primary", "lg")}>Commencer notre aventure</Link>
              <Link href="/connexion" className={buttonClasses("secondary", "lg")}>J&apos;ai déjà un compte</Link>
            </div>
            <p className="mt-6 text-sm text-muted">
              Votre partenaire vous a invité ?{" "}
              <Link href="/rejoindre" className="font-medium text-primary underline underline-offset-4">Rejoindre son espace</Link>
            </p>
          </div>
        </main>
      </div>
    </RedirectIfSignedIn>
  );
}
