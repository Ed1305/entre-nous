"use client";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { useApp } from "@/components/providers/app-provider";
import { resetRequestSchema, resetSchema } from "@/lib/validation/schemas";
import { useToast } from "@/components/ui/toast";
import { useRouter } from "next/navigation";

export default function ResetPage() {
  const { repo } = useApp();
  const toast = useToast();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const step1 = useForm<z.infer<typeof resetRequestSchema>>({ resolver: zodResolver(resetRequestSchema) });
  const step2 = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });

  const send = step1.handleSubmit(async (v) => {
    setError(null);
    try {
      await repo.requestPasswordReset(v.email);
      setEmail(v.email);
      step2.setValue("email", v.email);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
    }
  });

  const reset = step2.handleSubmit(async (v) => {
    setError(null);
    try {
      await repo.resetPasswordWithCode(v.email, v.code, v.password);
      toast("Mot de passe mis à jour.");
      router.push("/connexion");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Code invalide.");
    }
  });

  return (
    <AuthLayout
      title="Mot de passe oublié"
      subtitle={email ? `Entrez le code à 6 chiffres envoyé à ${email}.` : "Nous vous enverrons un code à 6 chiffres par e-mail."}
      footer={<Link href="/connexion" className="font-medium text-primary underline underline-offset-4">Retour à la connexion</Link>}
    >
      {error && <div className="mb-5"><ErrorState message={error} /></div>}
      {!email ? (
        <form onSubmit={send} className="space-y-5" noValidate>
          <Field label="E-mail" htmlFor="email" error={step1.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" {...step1.register("email")} />
          </Field>
          <Button type="submit" className="w-full" loading={step1.formState.isSubmitting}>Envoyer le code</Button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-5" noValidate>
          {repo.kind === "demo" && <p className="rounded-xl bg-gold/15 px-3 py-2 text-sm">Mode démo : le code est 000000.</p>}
          <Field label="Code" htmlFor="code" error={step2.formState.errors.code?.message}>
            <Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} {...step2.register("code")} />
          </Field>
          <Field label="Nouveau mot de passe" htmlFor="password" error={step2.formState.errors.password?.message}>
            <Input id="password" type="password" autoComplete="new-password" {...step2.register("password")} />
          </Field>
          <Field label="Confirmer" htmlFor="confirm" error={step2.formState.errors.confirm?.message}>
            <Input id="confirm" type="password" autoComplete="new-password" {...step2.register("confirm")} />
          </Field>
          <Button type="submit" className="w-full" loading={step2.formState.isSubmitting}>Changer le mot de passe</Button>
        </form>
      )}
    </AuthLayout>
  );
}
