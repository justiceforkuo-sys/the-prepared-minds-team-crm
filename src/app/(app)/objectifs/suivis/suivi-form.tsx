"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { enregistrerSuivi } from "../mes/actions";

const champ = "w-full rounded-lg border border-line bg-card-alt px-2.5 py-2 text-sm text-ink";

export function SuiviForm({
  suiviId,
  nom,
  lien,
  etape,
  prevu,
  echeance,
  objectif,
  contexte,
  note: noteInitiale,
  changement: changementInitial,
}: {
  suiviId: string;
  nom: string;
  lien: string;
  etape: string;
  prevu: string;
  echeance: { texte: string; retard: boolean };
  objectif: string;
  contexte: { question: string; reponse: string | null }[];
  note: string;
  changement: string;
}) {
  const [note, setNote] = useState(noteInitiale);
  const [changement, setChangement] = useState(changementInitial);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const envoyer = (fait: boolean) =>
    demarrer(async () => {
      const r = await enregistrerSuivi(suiviId, note, changement, fait);
      setMessage(r.ok ? (fait ? null : "Brouillon enregistré.") : r.error);
    });

  return (
    <div className={`rounded-2xl border bg-card p-3.5 ${echeance.retard ? "border-red" : "border-line"}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Link href={lien} className="font-bold text-ink underline">
          {nom}
        </Link>
        <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-night">{etape}</span>
        <span className={`text-xs font-bold ${echeance.retard ? "text-red" : "text-muted"}`}>
          {prevu} · {echeance.texte}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">{objectif}</p>
      <div className="mt-2 flex flex-col gap-1.5 text-xs">
        {contexte.map((c) => (
          <div key={c.question}>
            <div className="font-bold text-ink">{c.question}</div>
            <div className="text-muted">{c.reponse ?? "Pas renseigné dans la fiche."}</div>
          </div>
        ))}
      </div>
      <label className="mt-2 block text-xs text-muted">
        Note du suivi
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={3000} className={`${champ} mt-1`} />
      </label>
      <label className="mt-2 block text-xs text-muted">
        Que change-t-on au plan ?
        <textarea value={changement} onChange={(e) => setChangement(e.target.value)} rows={2} maxLength={3000} className={`${champ} mt-1`} />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
        <button disabled={enCours} onClick={() => envoyer(true)} className="rounded-full bg-gold px-4 py-2 text-night disabled:opacity-50">
          Marquer le suivi comme fait
        </button>
        <button disabled={enCours} onClick={() => envoyer(false)} className="rounded-full border border-line px-4 py-2 text-ink disabled:opacity-50">
          Enregistrer la note
        </button>
        {message && <span className="font-normal text-muted">{message}</span>}
      </div>
    </div>
  );
}
