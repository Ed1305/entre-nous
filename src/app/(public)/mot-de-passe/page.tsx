"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { useApp } from "@/components/providers/app-provider";
import { useToast } from "@/components/ui/toast";
import { newPasswordSchema, resetRequestSchema } from "@/lib/validation/schemas";

type Step = "checking" | "request" | "sent" | "choose";

/** Reads an error that Supabase puts in the URL when a reset link has expired or was already used. */
function linkError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  if (!params.get("error") && !params.get("error_code")) return null;
  return params.get("error_code") === "otp_expired"
    ? "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau ci-dessous."
    : "Ce lien n'est plus valide. Demandez-en un nouveau ci-dessous.";
}

export default function ResetPage() {
  const { repo, refresh } = useApp();
  const toast = useToast();
  const router = useRouter();
  const [step, setStep] = useState<Step>("checking");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ask = useForm<z.infer<typeof resetRequestSchema>>({ resolver: zodResolver(resetRequestSchema) });
  const choose = useForm<z.infer<typeof newPasswordSchema>>({ resolver: zodResolver(newPasswordSchema) });

  useEffect(() => {
    const bad = linkError();
    if (bad) {
      setError(bad);
      setStep("request");
      return;
    }
    void repo.isPasswordRecovery().then((r) => setStep(r ? "choose" : "request"));
  }, [repo]);

  const send = ask.handleSubmit(async (v) => {
    setError(null);
    try {
      await repo.requestPasswordReset(v.email);
      setEmail(v.email);
      if (repo.kind === "demo") setStep((await repo.isPasswordRecovery()) ? "choose" : "sent");
      else setStep("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible.");
    }
  });

  const save = choose.handleSubmit(async (v) => {
    setError(null);
    try {
      await repo.completePasswordReset(v.password);
      await refresh();
      toast("Mot de passe mis à jour. Connectez-vous avec le nouveau.");
      router.replace("/connexion");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Mise à jour impossible.");
    }
  });

  const subtitle = {
    checking: "",
    request: "Nous vous enverrons un lien par e-mail pour choisir un nouveau mot de passe.",
    sent: "",
    choose: "Choisissez votre nouveau mot de passe.",
  }[step];

  return (
    <AuthLayout
      title={step === "choose" ? "Nouveau mot de passe" : "Mot de passe oublié"}
      subtitle={subtitle}
      footer={<Link href="/connexion" className="font-medium text-primary underline underline-offset-4">Retour à la connexion</Link>}
    >
      {error && <div className="mb-5"><ErrorState message={error} /></div>}

      {step === "checking" && <p role="status" className="text-sm text-muted">Vérification du lien…</p>}

      {step === "request" && (
        <form onSubmit={send} className="space-y-5" noValidate>
          <Field label="E-mail" htmlFor="email" error={ask.formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" inputMode="email" {...ask.register("email")} />
          </Field>
          <Button type="submit" className="w-full" loading={ask.formState.isSubmitting}>Envoyer le lien</Button>
        </form>
      )}

      {step === "sent" && (
        <div className="space-y-4 rounded-[18px] border border-line bg-surface p-5">
          <MailCheck className="h-6 w-6 text-primary" aria-hidden />
          <p className="text-[15px] leading-relaxed">
            Si un compte existe pour <strong>{email}</strong>, un e-mail vient de partir. Ouvrez le lien qu&apos;il contient : il vous ramène ici pour choisir un nouveau mot de passe.
          </p>
          <p className="text-sm text-muted">Pensez à regarder dans les courriers indésirables. Le lien ne sert qu&apos;une fois.</p>
          <Button variant="ghost" size="sm" onClick={() => setStep("request")}>Renvoyer un lien</Button>
        </div>
      )}

      {step === "choose" && (
        <form onSubmit={save} className="space-y-5" noValidate>
          <Field label="Nouveau mot de passe" htmlFor="password" error={choose.formState.errors.password?.message} hint="Au moins 8 caractères.">
            <Input id="password" type="password" autoComplete="new-password" {...choose.register("password")} />
          </Field>
          <Field label="Confirmer" htmlFor="confirm" error={choose.formState.errors.confirm?.message}>
            <Input id="confirm" type="password" autoComplete="new-password" {...choose.register("confirm")} />
          </Field>
          <Button type="submit" className="w-full" loading={choose.formState.isSubmitting}>Enregistrer le mot de passe</Button>
        </form>
      )}
    </AuthLayout>
  );
}
