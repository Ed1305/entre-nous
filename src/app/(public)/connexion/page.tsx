"use client";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AuthLayout } from "@/components/layout/auth-layout";
import { RedirectIfSignedIn } from "@/components/layout/guards";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { useApp } from "@/components/providers/app-provider";
import { signInSchema } from "@/lib/validation/schemas";
import { clearFailures, lockRemaining, readFailures, recordFailure } from "@/lib/security/attempts";
import { useState } from "react";

export default function SignInPage() {
  const { repo, refresh } = useApp();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof signInSchema>>({ resolver: zodResolver(signInSchema) });

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    const wait = lockRemaining(readFailures(), Date.now());
    if (wait > 0) {
      setError(`Trop de tentatives. Réessayez dans ${Math.ceil(wait / 60000)} min.`);
      return;
    }
    try {
      await repo.signIn(v.email, v.password);
      clearFailures();
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Connexion impossible.";
      if (message.includes("incorrect")) recordFailure(); // only wrong e-mail or password counts
      setError(message);
    }
  });

  return (
    <RedirectIfSignedIn>
      <AuthLayout
        title="Bon retour"
        subtitle="Retrouvez votre espace à deux."
        footer={<>Pas encore de compte ? <Link href="/inscription" className="font-medium text-primary underline underline-offset-4">Créer un compte</Link></>}
      >
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          {error && <ErrorState message={error} />}
          <Field label="E-mail" htmlFor="email" error={formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" inputMode="email" {...register("email")} />
          </Field>
          <Field label="Mot de passe" htmlFor="password" error={formState.errors.password?.message}>
            <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
          </Field>
          <div className="text-right">
            <Link href="/mot-de-passe" className="text-sm text-primary underline underline-offset-4">Mot de passe oublié ?</Link>
          </div>
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>Se connecter</Button>
        </form>
      </AuthLayout>
    </RedirectIfSignedIn>
  );
}
