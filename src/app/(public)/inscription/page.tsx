"use client";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AuthLayout } from "@/components/layout/auth-layout";
import { RedirectIfSignedIn } from "@/components/layout/guards";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { useApp } from "@/components/providers/app-provider";
import { signUpSchema } from "@/lib/validation/schemas";

export default function SignUpPage() {
  const { repo, refresh } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [checkMail, setCheckMail] = useState(false);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof signUpSchema>>({ resolver: zodResolver(signUpSchema) });

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      const r = await repo.signUp(v.email, v.password, v.displayName);
      if (r.needsConfirmation) setCheckMail(true);
      else await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inscription impossible.");
    }
  });

  if (checkMail)
    return (
      <AuthLayout title="Vérifiez vos e-mails" subtitle="Nous vous avons envoyé un lien pour confirmer votre adresse. Revenez ensuite vous connecter.">
        <Link href="/connexion" className="font-medium text-primary underline underline-offset-4">Aller à la connexion</Link>
      </AuthLayout>
    );

  return (
    <RedirectIfSignedIn>
      <AuthLayout
        title="Créer votre compte"
        subtitle="Chacun de vous a son propre compte. Vous relierez vos deux comptes juste après."
        footer={<>Déjà inscrit ? <Link href="/connexion" className="font-medium text-primary underline underline-offset-4">Se connecter</Link></>}
      >
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          {error && <ErrorState message={error} />}
          <Field label="Votre prénom" htmlFor="displayName" error={formState.errors.displayName?.message}>
            <Input id="displayName" autoComplete="given-name" {...register("displayName")} />
          </Field>
          <Field label="E-mail" htmlFor="email" error={formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" inputMode="email" {...register("email")} />
          </Field>
          <Field label="Mot de passe" htmlFor="password" error={formState.errors.password?.message} hint="Au moins 8 caractères.">
            <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
          </Field>
          <Field label="Confirmer le mot de passe" htmlFor="confirm" error={formState.errors.confirm?.message}>
            <Input id="confirm" type="password" autoComplete="new-password" {...register("confirm")} />
          </Field>
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>Créer mon compte</Button>
        </form>
      </AuthLayout>
    </RedirectIfSignedIn>
  );
}
