"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button, buttonClasses } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { useApp } from "@/components/providers/app-provider";
import { inviteCodeSchema } from "@/lib/validation/schemas";

function JoinForm() {
  const { repo, user, couple, ready, refresh } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  // Someone who already created their own space alone can still join: they confirm leaving it first.
  const solo = Boolean(couple && user && couple.partnerOneId === user.id && !couple.partnerTwoId);
  const [pending, setPending] = useState<{ code: string; name: string; sessions: number; journal: number; favorites: number } | null>(null);
  const [joining, setJoining] = useState(false);
  const { register, handleSubmit, formState, setValue } = useForm<z.infer<typeof inviteCodeSchema>>({
    resolver: zodResolver(inviteCodeSchema),
  });

  useEffect(() => {
    const c = params.get("code");
    if (c) setValue("code", c.toUpperCase());
  }, [params, setValue]);

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      if (solo) {
        const name = await repo.previewInvite(v.code);
        if (!name) throw new Error("Ce code est invalide ou a expiré.");
        const [sessions, journal, favorites] = await Promise.all([repo.listSessions(), repo.listJournal(), repo.listFavorites()]);
        setPending({ code: v.code, name, sessions: sessions.length, journal: journal.length, favorites: favorites.length });
        return;
      }
      await repo.acceptInvite(v.code);
      await refresh();
      router.replace("/tableau-de-bord");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de rejoindre cet espace.");
    }
  });

  const next = `/rejoindre${params.get("code") ? `?code=${params.get("code")}` : ""}`;

  if (!ready) return null;
  if (!user)
    return (
      <div className="space-y-3">
        <p className="text-[15px] text-muted">Créez d&apos;abord votre propre compte, puis entrez le code reçu.</p>
        <Link href={`/inscription?suite=${encodeURIComponent(next)}`} className={buttonClasses("primary", "md", "w-full")}>Créer mon compte</Link>
        <Link href={`/connexion?suite=${encodeURIComponent(next)}`} className={buttonClasses("secondary", "md", "w-full")}>J&apos;ai déjà un compte</Link>
      </div>
    );
  const confirmJoin = async () => {
    if (!pending) return;
    setJoining(true);
    setError(null);
    try {
      await repo.acceptInvite(pending.code, { replaceSolo: true });
      await refresh();
      router.replace("/tableau-de-bord");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de rejoindre cet espace.");
      setJoining(false);
    }
  };

  if (pending) {
    const parts = [
      pending.sessions && `${pending.sessions} partie${pending.sessions > 1 ? "s" : ""}`,
      pending.journal && `${pending.journal} page${pending.journal > 1 ? "s" : ""} de journal`,
      pending.favorites && `${pending.favorites} favori${pending.favorites > 1 ? "s" : ""}`,
    ].filter(Boolean);
    return (
      <div className="space-y-5">
        {error && <ErrorState message={error} />}
        <p className="font-serif text-2xl text-ink">Rejoindre l&apos;espace de {pending.name} ?</p>
        <p className="text-[15px] text-muted">
          Vous aviez déjà créé votre propre espace. Pour rejoindre celui de {pending.name}, il sera supprimé
          {parts.length ? <> avec ce qu&apos;il contient : <span className="text-ink">{parts.join(", ")}</span>.</> : ". Il ne contient encore rien."}
          {" "}Votre compte reste le même.
        </p>
        <Button variant="danger" className="w-full" loading={joining} onClick={confirmJoin}>Supprimer mon espace et rejoindre {pending.name}</Button>
        <Button variant="secondary" className="w-full" disabled={joining} onClick={() => setPending(null)}>Annuler</Button>
      </div>
    );
  }

  if (couple && !solo)
    return (
      <div className="space-y-4">
        <p className="text-[15px] text-muted">Vous faites déjà partie d&apos;un espace couple.</p>
        <Link href="/tableau-de-bord" className={buttonClasses("primary", "md", "w-full")}>Aller au tableau de bord</Link>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {error && <ErrorState message={error} />}
      <Field label="Code d'invitation" htmlFor="code" error={formState.errors.code?.message}>
        <Input id="code" autoCapitalize="characters" autoComplete="off" className="font-mono text-lg tracking-[0.3em] uppercase" maxLength={8} {...register("code")} />
      </Field>
      <Button type="submit" className="w-full" loading={formState.isSubmitting}>Rejoindre notre espace</Button>
      {solo ? (
        <p className="text-sm text-muted">
          Vous avez déjà votre propre espace. Après le code, nous vous demanderons de confirmer avant de le quitter.{" "}
          <Link href="/tableau-de-bord" className="text-primary underline underline-offset-4">Revenir à mon espace</Link>
        </p>
      ) : (
        <p className="text-sm text-muted">
          Pas de code ? <Link href="/bienvenue" className="text-primary underline underline-offset-4">Créer votre propre espace</Link>
        </p>
      )}
    </form>
  );
}

export default function JoinPage() {
  return (
    <AuthLayout title="Rejoindre votre partenaire" subtitle="Entrez le code à 8 caractères que votre partenaire vous a envoyé.">
      <Suspense>
        <JoinForm />
      </Suspense>
    </AuthLayout>
  );
}
