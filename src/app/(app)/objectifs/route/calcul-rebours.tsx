"use client";

import { useState } from "react";
import { calculRebours, nombre, type Entonnoir } from "@/lib/route12";

/** Le calcul à l'envers, étape par étape, pour un nombre d'unités par mois choisi. */
export function CalculRebours({ parametres, defaut, source, valide }: { parametres: Entonnoir; defaut: number; source: string; valide: boolean }) {
  const [unites, setUnites] = useState<number>(defaut);
  const r = calculRebours(Number.isFinite(unites) && unites > 0 ? unites : 0, parametres);
  const etapes = [
    { texte: `÷ ${nombre(parametres.unites_par_contrat, 1)} U par contrat`, valeur: `${nombre(r.contrats, 1)} contrats / mois` },
    { texte: `× ${nombre(parametres.dv1_par_contrat, 1)} DV1 par contrat`, valeur: `${nombre(r.dv1Mois, 1)} DV1 tenus / mois` },
    { texte: `÷ ${nombre(parametres.semaines_par_mois, 1)} semaines`, valeur: `${nombre(r.dv1TenusSemaine, 1)} DV1 tenus / semaine` },
    { texte: `÷ (1 − ${nombre(parametres.taux_annulation * 100)} % d'annulations)`, valeur: `${nombre(r.dv1PlanifiesSemaine, 1)} DV1 à planifier / semaine` },
    { texte: `× ${nombre(parametres.appels_par_dv1, 1)} appels joints par DV1 fixé`, valeur: `${nombre(r.appelsSemaine)} appels joints / semaine` },
    { texte: `÷ ${nombre(parametres.jours_appels_semaine)} jours d'appels`, valeur: `${nombre(r.appelsJour, 1)} appels joints / jour` },
  ];
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-bold text-ink">Le calcul à l&apos;envers</h4>
        {!valide && <span className="rounded-full border border-gold px-1.5 py-0.5 text-[10px] font-bold text-gold-light">paramètres à valider</span>}
      </div>
      <p className="mt-1 text-xs text-muted">Paramètres : {source}.</p>
      <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink">
        Unités visées par mois
        <input
          type="number"
          min={0}
          value={Number.isFinite(unites) ? unites : ""}
          onChange={(e) => setUnites(e.target.value === "" ? NaN : Number(e.target.value))}
          className="w-28 rounded-lg border border-line bg-card-alt px-2.5 py-1.5 text-sm text-ink"
        />
      </label>
      <ol className="mt-3 flex flex-col gap-1.5 text-xs">
        {etapes.map((e) => (
          <li key={e.valeur} className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-muted">{e.texte}</span>
            <span className="text-muted">→</span>
            <strong className="text-ink">{e.valeur}</strong>
          </li>
        ))}
      </ol>
    </div>
  );
}
