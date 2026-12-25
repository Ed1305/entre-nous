"use client";
import Link from "next/link";
import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { ErrorState } from "@/components/ui/states";

export function InvitePanel() {
  const { repo, couple, partnerName } = useApp();
  const toast = useToast();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (couple?.partnerTwoId)
    return <p className="text-[15px] text-muted">{partnerName} a rejoint votre espace. Vous pouvez jouer chacun sur votre téléphone.</p>;

  // Inside the Android app the origin is https://localhost, so prefer the public site address.
  const site = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
  const link = code ? `${site.replace(/\/$/, "")}/rejoindre/?code=${code}` : "";
  const message = code
    ? `Rejoins-moi sur ENTRE NOUS. Crée ton compte puis entre ce code : ${code}\n${link}`
    : "";

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      setCode(await repo.createInvite());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de créer le code.");
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "ENTRE NOUS", text: message });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(message);
    toast("Invitation copiée.");
  };

  return (
    <div className="space-y-4">
      {error && <ErrorState message={error} />}
      {!code ? (
        <Button onClick={create} loading={busy}>Créer un code d&apos;invitation</Button>
      ) : (
        <>
          <div className="rounded-2xl border border-line bg-surface-2 p-5 text-center">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">Code d&apos;invitation</p>
            <p className="mt-2 font-mono text-3xl tracking-[0.3em] text-primary" aria-live="polite">{code}</p>
            <p className="mt-2 text-xs text-muted">Valable 7 jours, une seule fois.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={share}><Share2 className="h-4 w-4" />Envoyer l&apos;invitation</Button>
            <Button variant="secondary" onClick={() => navigator.clipboard.writeText(code).then(() => toast("Code copié."))}>
              <Copy className="h-4 w-4" />Copier le code
            </Button>
          </div>
        </>
      )}
      <p className="text-sm text-muted">
        {partnerName} vous a déjà envoyé un code ?{" "}
        <Link href="/rejoindre" className="text-primary underline underline-offset-4">Rejoindre son espace</Link>
      </p>
      {repo.kind === "demo" && (
        <p className="text-xs text-muted">
          Mode démo : ouvrez un autre onglet, créez un deuxième compte et entrez ce code pour essayer le jeu à deux.
        </p>
      )}
    </div>
  );
}
