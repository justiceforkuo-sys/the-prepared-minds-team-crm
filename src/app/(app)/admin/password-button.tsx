"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { envoyerNouveauMotDePasse } from "./password-actions";

export function PasswordButton({ personId, nom }: { personId: string; nom: string }) {
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const envoyer = async () => {
    if (!window.confirm(`Envoyer à ${nom} un lien pour choisir un nouveau mot de passe ?`)) return;
    setEnCours(true);
    setMessage(null);
    const r = await envoyerNouveauMotDePasse(personId);
    setMessage(r.ok ? r.message : r.error);
    setEnCours(false);
  };

  return (
    <div className="rounded-xl border border-line p-2.5">
      <button type="button" onClick={envoyer} disabled={enCours} className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-50">
        <KeyRound size={13} /> {enCours ? "Envoi…" : "Envoyer un lien de nouveau mot de passe"}
      </button>
      <p className="mt-1.5 text-[11px] text-muted">Le lien part à l&apos;adresse de connexion de la personne. Tu ne vois ni le lien ni son mot de passe.</p>
      {message && <p className="mt-1 text-[11px] text-ink">{message}</p>}
    </div>
  );
}
