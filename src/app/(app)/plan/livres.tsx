"use client";

import { useState } from "react";
import { DEBUT_PLAN, OBJECTIF_LIVRES, livresAttendus, type Donnees, type Valeur } from "@/lib/plan-perso";

const PAGES_PAR_JOUR = 40;
const champ = "w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink";

/** Tableau des livres : une ligne par livre (clé « livre:… »), à cocher en cours, lu, ou déjà lu avant. */
export function Livres({ donnees, aujourdhui, basculer }: { donnees: Donnees; aujourdhui: string; basculer: (cle: string, patch: Valeur) => void }) {
  const [titre, setTitre] = useState("");
  const [auteur, setAuteur] = useState("");

  const livres = Object.entries(donnees)
    .filter(([cle, v]) => cle.startsWith("livre:") && v.retire !== true)
    .map(([cle, v]) => ({ cle, titre: String(v.titre ?? ""), auteur: String(v.auteur ?? ""), statut: String(v.statut ?? "a_lire"), ordre: Number(v.ordre) || 0, pages: Number(v.pages) || 0, finirLe: String(v.finir_le ?? ""), note: String(v.note ?? ""), source: String(v.source ?? ""), aAcheter: v.a_acheter === true }))
    .sort((a, b) => a.ordre - b.ordre);
  const aAcheter = livres.filter((l) => l.aAcheter);
  const lus = livres.filter((l) => l.statut === "lu").length;
  const enCours = livres.filter((l) => l.statut === "en_cours").length;
  const attendus = livresAttendus(aujourdhui);
  const avance = lus - attendus;

  const cocher = (cle: string, statut: string, coche: boolean) => basculer(cle, { statut: coche ? statut : "a_lire", lu_le: coche && statut === "lu" ? aujourdhui : "" });

  const ajouter = () => {
    if (!titre.trim()) return;
    // Numéro suivant, livres retirés compris, pour ne jamais réutiliser une clé.
    const ordre = Math.max(0, ...Object.entries(donnees).filter(([cle]) => cle.startsWith("livre:")).map(([, v]) => Number(v.ordre) || 0)) + 1;
    basculer(`livre:ajout-${ordre}`, { titre: titre.trim().slice(0, 200), auteur: auteur.trim().slice(0, 120), statut: "a_lire", ordre });
    setTitre("");
    setAuteur("");
  };

  const case_ = (cle: string, statut: string, actuel: string, label: string) => (
    <td className="p-1.5 text-center">
      <input type="checkbox" aria-label={label} checked={actuel === statut} onChange={(e) => cocher(cle, statut, e.target.checked)} className="h-6 w-6 cursor-pointer accent-[var(--color-gold)]" />
    </td>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-line bg-card p-3.5">
        <div className="text-sm font-bold text-ink">
          {lus} / {OBJECTIF_LIVRES} livres lus
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-card-alt">
          <div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (lus / OBJECTIF_LIVRES) * 100)}%` }} />
        </div>
        <p className={`mt-2 text-xs ${avance < 0 ? "font-bold text-red" : "text-muted"}`}>
          {aujourdhui < DEBUT_PLAN
            ? "Le compte démarre le 30 novembre, pour 12 mois : environ un livre par semaine."
            : `Attendu à ce jour : ${attendus}. ${avance < 0 ? `${-avance} livre(s) de retard.` : avance > 0 ? `${avance} livre(s) d'avance.` : "Tu es dans le rythme."}`}
        </p>
        <p className="mt-1 text-xs text-muted">
          Rythme : {PAGES_PAR_JOUR} pages par jour, dans l&apos;ordre de la liste (nombres de pages approximatifs).
        </p>
        <p className="mt-1 text-xs text-muted">
          {enCours} en cours · {livres.length} sur ta liste{livres.length < OBJECTIF_LIVRES ? ` · encore ${OBJECTIF_LIVRES - livres.length} à choisir` : ""}
        </p>
      </div>

      {aAcheter.length > 0 && (
        <details className="rounded-2xl border border-gold bg-card p-3.5">
          <summary className="cursor-pointer text-sm font-bold text-ink">À acheter ({aAcheter.length})</summary>
          <p className="mt-1 text-[11px] text-muted">Coche « Acheté » : le livre quitte cette liste et reste dans ton tableau de lecture.</p>
          <table className="mt-2 w-full border-collapse text-xs">
            <tbody>
              {aAcheter.map((l) => (
                <tr key={l.cle} className="border-t border-line">
                  <td className="p-1.5">
                    <span className="block font-bold text-ink">{l.titre}</span>
                    <span className="text-muted">
                      {l.auteur}
                      {l.source ? ` · ${l.source}` : ""}
                    </span>
                  </td>
                  <td className="whitespace-nowrap p-1.5 text-right">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-muted">
                      Acheté
                      <input type="checkbox" checked={false} onChange={() => basculer(l.cle, { a_acheter: false })} className="h-6 w-6 cursor-pointer accent-[var(--color-gold)]" />
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      <div className="overflow-x-auto rounded-2xl border border-line bg-card p-2">
        <table className="w-full border-collapse text-xs">
          <thead className="text-muted">
            <tr>
              <th className="p-1.5 text-left font-bold">Livre</th>
              <th className="p-1.5 font-bold">En cours</th>
              <th className="p-1.5 font-bold">Lu</th>
              <th className="p-1.5 font-bold">Lu avant</th>
              <th className="p-1.5" />
            </tr>
          </thead>
          <tbody>
            {livres.map((l, rang) => (
              <tr key={l.cle} className={`border-t border-line ${l.statut === "en_cours" ? "bg-card-alt" : ""}`}>
                <td className="p-1.5">
                  <span className={`block font-bold ${l.statut === "lu" ? "text-green" : "text-ink"}`}>
                    {rang + 1}. {l.titre}
                  </span>
                  <span className="block text-muted">
                    {l.auteur}
                    {l.aAcheter && <span className="ml-1.5 rounded-full border border-gold px-1.5 text-[10px] font-bold text-gold-light">à acheter</span>}
                  </span>
                  {(l.pages > 0 || l.note) && (
                    <span className={`block text-[11px] ${l.finirLe && l.finirLe < aujourdhui && l.statut !== "lu" && l.statut !== "avant" ? "font-bold text-red" : "text-muted"}`}>
                      {l.pages > 0 ? `~${l.pages} pages` : l.note}
                      {l.finirLe ? ` · à finir le ${l.finirLe.slice(8)}/${l.finirLe.slice(5, 7)}` : ""}
                    </span>
                  )}
                </td>
                {case_(l.cle, "en_cours", l.statut, `En cours : ${l.titre}`)}
                {case_(l.cle, "lu", l.statut, `Lu : ${l.titre}`)}
                {case_(l.cle, "avant", l.statut, `Déjà lu avant : ${l.titre}`)}
                <td className="p-1.5 text-right">
                  <button
                    type="button"
                    aria-label={`Retirer ${l.titre}`}
                    title="Retirer de la liste"
                    onClick={() => window.confirm(`Retirer « ${l.titre} » de ta liste ?`) && basculer(l.cle, { retire: true })}
                    className="px-1.5 text-base text-muted"
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ajouter();
        }}
        className="rounded-2xl border border-line bg-card p-3.5"
      >
        <div className="text-sm font-bold text-ink">Ajouter un livre</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
          <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Titre" className={champ} />
          <input value={auteur} onChange={(e) => setAuteur(e.target.value)} placeholder="Auteur" className={champ} />
          <button type="submit" disabled={!titre.trim()} className="rounded-lg bg-gold px-4 py-2 text-sm font-bold text-night disabled:opacity-40">
            Ajouter
          </button>
        </div>
      </form>
    </div>
  );
}
