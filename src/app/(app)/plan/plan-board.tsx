"use client";

import { useState } from "react";
import {
  DEBUT_PLAN,
  FORMATION_BLOCS,
  JALONS,
  MALADIES,
  QUATRE_QUESTIONS,
  RITUELS_JOUR,
  SEMENCES,
  indicateurs,
  jourDuPlan,
  lundiDe,
  plusJours,
  rituelsFaits,
  type Donnees,
  type Valeur,
} from "@/lib/plan-perso";
import { enregistrerPlan } from "./actions";

type Onglet = "jour" | "semaine" | "fondations" | "plan90";
const ONGLETS: { id: Onglet; label: string }[] = [
  { id: "jour", label: "Aujourd'hui" },
  { id: "semaine", label: "Semaine et mois" },
  { id: "fondations", label: "Mes fondations" },
  { id: "plan90", label: "90 jours" },
];

const carte = "rounded-2xl border border-line bg-card p-3.5";
const champ = "w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink";

const dateLongue = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function PlanBoard({ initial, aujourdhui }: { initial: Donnees; aujourdhui: string }) {
  const [donnees, setDonnees] = useState(initial);
  const [onglet, setOnglet] = useState<Onglet>("jour");
  const [jour, setJour] = useState(aujourdhui);
  const [message, setMessage] = useState<string | null>(null);

  const lire = (cle: string): Valeur => donnees[cle] ?? {};
  const ecrire = (cle: string, patch: Valeur) => setDonnees((d) => ({ ...d, [cle]: { ...(d[cle] ?? {}), ...patch } }));

  const sauver = async (cle: string, valeur: Valeur) => {
    setMessage("Enregistrement…");
    const r = await enregistrerPlan(cle, valeur);
    setMessage(r.ok ? "Enregistré." : r.error);
  };
  /** Case à cocher ou choix : enregistré immédiatement. */
  const basculer = (cle: string, patch: Valeur) => {
    ecrire(cle, patch);
    void sauver(cle, { ...lire(cle), ...patch });
  };

  const texte = (cle: string, nom: string, label: string, lignes = 2, aide = "") => (
    <label className="mt-2 block">
      <span className="text-xs font-bold text-ink">{label}</span>
      {aide && <span className="ml-1.5 text-[11px] text-muted">{aide}</span>}
      <textarea
        rows={lignes}
        value={String(lire(cle)[nom] ?? "")}
        onChange={(e) => ecrire(cle, { [nom]: e.target.value })}
        onBlur={() => void sauver(cle, lire(cle))}
        className={`${champ} mt-1`}
      />
    </label>
  );

  const caseACocher = (cle: string, nom: string, label: string, detail = "") => (
    <label className="flex cursor-pointer items-start gap-2.5 py-1.5">
      <input type="checkbox" checked={lire(cle)[nom] === true} onChange={(e) => basculer(cle, { [nom]: e.target.checked })} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[var(--color-gold)]" />
      <span className="text-sm text-ink">
        {label}
        {detail && <span className="block text-[11px] text-muted">{detail}</span>}
      </span>
    </label>
  );

  const cleJour = `jour:${jour}`;
  const lundi = lundiDe(jour);
  const cleSemaine = `semaine:${lundi}`;
  const cleMois = `mois:${jour.slice(0, 7)}`;
  const ind = indicateurs(donnees, aujourdhui);
  const n = jourDuPlan(aujourdhui);

  const tableau: { label: string; valeur: string; ok: boolean; quand: string }[] = [
    { label: "Jours de lecture", valeur: `${ind.lecture} / 7`, ok: ind.lecture === 7, quand: "semaine" },
    { label: "Journal du soir", valeur: `${ind.journal} / 7`, ok: ind.journal === 7, quand: "semaine" },
    { label: "Semence écrite et tenue", valeur: ind.semenceTenue ? "Oui" : ind.semenceEcrite ? "Écrite" : "Non", ok: ind.semenceEcrite && ind.semenceTenue, quand: "semaine" },
    { label: "Dîner d'écoute", valeur: `${ind.diners} / 1`, ok: ind.diners >= 1, quand: "mois" },
    { label: "Pages du livre", valeur: `${ind.pagesLivre} / 4`, ok: ind.pagesLivre >= 4, quand: "mois" },
  ];

  return (
    <div>
      <h2 className="font-serif text-xl font-semibold text-ink">Mon plan</h2>
      <p className="mt-1 text-xs text-muted">
        Pas « qu&apos;est-ce que je gagne ? », mais « qu&apos;est-ce que je deviens ? ».{" "}
        {n === 0 ? `Départ le ${dateLongue(DEBUT_PLAN)}.` : n <= 90 ? `Jour ${n} sur 90.` : "Les 90 jours sont écoulés."}
      </p>
      <p className="mt-2 rounded-xl border border-gold bg-card px-3 py-2 text-sm font-bold text-ink">{QUATRE_QUESTIONS}</p>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {tableau.map((t) => (
          <div key={t.label} className={`${carte} !p-2.5`}>
            <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{t.label}</div>
            <div className={`mt-0.5 text-lg font-bold ${t.ok ? "text-green" : "text-ink"}`}>{t.valeur}</div>
            <div className="text-[10px] text-muted">{t.quand === "semaine" ? "cette semaine" : "ce mois-ci"}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
        {ONGLETS.map((o) => (
          <button key={o.id} onClick={() => setOnglet(o.id)} className={`rounded-full border px-3 py-1.5 ${onglet === o.id ? "border-gold bg-gold text-night" : "border-line text-muted"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 h-4 text-[11px] text-muted" aria-live="polite">{message}</div>

      {(onglet === "jour" || onglet === "semaine") && (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <button onClick={() => setJour(plusJours(jour, onglet === "jour" ? -1 : -7))} className="rounded-lg border border-line px-2.5 py-1 font-bold text-ink">← Avant</button>
          <span className="inline-block font-bold text-ink first-letter:uppercase">{onglet === "jour" ? dateLongue(jour) : `Semaine du ${dateLongue(lundi)}`}</span>
          <button
            onClick={() => {
              const suivant = plusJours(jour, onglet === "jour" ? 1 : 7);
              setJour(suivant > aujourdhui ? aujourdhui : suivant);
            }}
            disabled={jour >= aujourdhui}
            className="rounded-lg border border-line px-2.5 py-1 font-bold text-ink disabled:opacity-40"
          >
            Après →
          </button>
          {jour !== aujourdhui && (
            <button onClick={() => setJour(aujourdhui)} className="text-gold-light underline">Revenir à aujourd&apos;hui</button>
          )}
        </div>
      )}

      {onglet === "jour" && (
        <div key={jour} className="flex flex-col gap-3">
          <div className={carte}>
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-ink">Mes rituels</div>
              <div className="text-xs text-muted">{rituelsFaits(lire(cleJour))} / {RITUELS_JOUR.length}</div>
            </div>
            <div className="mt-1">
              {RITUELS_JOUR.map((r) => (
                <div key={r.id}>{caseACocher(cleJour, r.id, r.duree ? `${r.titre} (${r.duree})` : r.titre, r.detail)}</div>
              ))}
            </div>
          </div>
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Journal du soir</div>
            {texte(cleJour, "indices", "3 indices observés", 3, "Le succès laisse des indices : comment il serre la main, conclut, relance.")}
            {texte(cleJour, "seme", "Ce que j'ai semé aujourd'hui")}
            {texte(cleJour, "idee_texte", "Idée capturée")}
            {texte(cleJour, "victoire", "Mes victoires", 2, "À relire les jours de doute.")}
          </div>
        </div>
      )}

      {onglet === "semaine" && (
        <div key={lundi} className="flex flex-col gap-3">
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Dimanche : game plan et semence de la semaine (45 min)</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {SEMENCES.map((s) => (
                <label key={s.id} className="text-xs text-muted">
                  {s.label} (objectif)
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={lire(cleSemaine)[s.id] === undefined ? "" : String(lire(cleSemaine)[s.id])}
                    onChange={(e) => ecrire(cleSemaine, { [s.id]: Number(e.target.value) || 0 })}
                    onBlur={() => void sauver(cleSemaine, lire(cleSemaine))}
                    className={`${champ} mt-1`}
                  />
                </label>
              ))}
            </div>
            {texte(cleSemaine, "semence", "Mon game plan de la semaine", 4, "Chargé d'action massive, sinon je le refais.")}
            {caseACocher(cleSemaine, "vision_relue", "J'ai relu ma vision à 5 ans")}
            <label className="mt-1 block text-xs text-muted">
              Pages écrites du livre sur le closing (30 min, 1 page minimum)
              <input
                type="number"
                min={0}
                max={200}
                value={lire(cleSemaine).pages === undefined ? "" : String(lire(cleSemaine).pages)}
                onChange={(e) => ecrire(cleSemaine, { pages: Number(e.target.value) || 0 })}
                onBlur={() => void sauver(cleSemaine, lire(cleSemaine))}
                className={`${champ} mt-1`}
              />
            </label>
          </div>

          <div className={carte}>
            <div className="text-sm font-bold text-ink">Vendredi : chiffres, miroir et autodiagnostic (30 min)</div>
            {caseACocher(cleSemaine, "tenue", "J'ai tenu ma semence de la semaine")}
            {texte(cleSemaine, "miroir", "Si je n'aime pas la récolte, qu'ai-je semé ?")}
            <div className="mt-2 text-xs font-bold text-ink">Quelle maladie de l&apos;attitude m&apos;a touché ?</div>
            <div className="mt-1 flex flex-col gap-1.5">
              {MALADIES.map((m) => {
                const choisie = lire(cleSemaine).maladie === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => basculer(cleSemaine, { maladie: choisie ? "" : m.id })}
                    className={`rounded-xl border p-2.5 text-left text-xs ${choisie ? "border-gold bg-card-alt" : "border-line"}`}
                  >
                    <span className="font-bold text-ink">{m.nom}</span> <span className="text-muted">· {m.signal}</span>
                    {choisie && <span className="mt-1 block text-ink">Remède : {m.remede}</span>}
                  </button>
                );
              })}
            </div>
            {texte(cleSemaine, "remede", "Un mot, et mon remède pour la semaine suivante")}
          </div>

          <div className={carte}>
            <div className="text-sm font-bold text-ink">Une fois par mois</div>
            {caseACocher(cleMois, "diner", "Dîner d'écoute fait (2 h avec quelqu'un qui a déjà ce que je veux)")}
            {texte(cleMois, "invite", "Qui j'invite", 1)}
            {texte(cleMois, "notes_diner", "Ce que j'ai noté", 3)}
            {caseACocher(cleMois, "inventaire", "Inventaire de la loi de l'usage fait (20 min)")}
            {texte(cleMois, "talent", "Quel talent dort ?", 2, "Parole en public, closing, écriture… Un talent inutilisé diminue.")}
          </div>
        </div>
      )}

      {onglet === "fondations" && (
        <div className="flex flex-col gap-3">
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Ma boussole</div>
            {texte("fondations", "devise", "Mon filtre", 1)}
            {texte("fondations", "vision", "Ma vision à 5 ans", 4, "Relue chaque dimanche.")}
          </div>
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Mes raisons</div>
            {texte("fondations", "raisons_perso", "Personnelles", 3, "Respect, sentiment de gagner…")}
            {texte("fondations", "raisons_famille", "Familiales", 3)}
            {texte("fondations", "raisons_generosite", "Générosité", 3, "Donner, soutenir, faire monter la team.")}
            {texte("fondations", "allume", "Qu'est-ce qui m'allume ?", 3)}
            {texte("fondations", "eteint", "Qu'est-ce qui m'éteint ?", 3)}
          </div>
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Mes objectifs</div>
            <p className="mt-1 text-[11px] text-muted">« Payer les factures » est un objectif misérable : mes objectifs doivent changer ma poignée de main.</p>
            {texte("fondations", "obj_confiance", "Objectifs de confiance (semaine et mois)", 3, "Petites victoires qui nourrissent les grands rêves.")}
            {texte("fondations", "obj_economique", "Économique", 3, "Revenus, contrats, unités.")}
            {texte("fondations", "obj_choses", "Choses", 3, "Tout, même les petites.")}
            {texte("fondations", "obj_developpement", "Développement personnel", 3, "Scène, leadership, langues.")}
            {texte("fondations", "gameplan6", "Mon game plan sur 6 mois", 8, "Ne me dis pas, montre-moi.")}
          </div>
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Le jour qui change une vie : mes 4 moments</div>
            {texte("fondations", "moment_assez", "Mon « j'en ai assez »", 3)}
            {texte("fondations", "moment_decision", "Ma décision", 3)}
            {texte("fondations", "moment_desir", "Mon désir", 3)}
            {texte("fondations", "moment_ferai", "Mon « je le ferai »", 3)}
          </div>
        </div>
      )}

      {onglet === "plan90" && (
        <div className="flex flex-col gap-3">
          {JALONS.map((p) => (
            <div key={p.phase} className={carte}>
              <div className="text-sm font-bold text-ink">{p.phase}</div>
              <div className="text-[11px] text-muted">{p.periode}</div>
              <div className="mt-1">
                {p.items.map((j) => {
                  const fait = lire("jalons")[j.id] === true;
                  const retard = !fait && !!j.echeance && j.echeance < aujourdhui;
                  const detail = j.echeance ? `${retard ? "En retard · " : ""}avant le ${dateLongue(j.echeance)}` : "";
                  return <div key={j.id}>{caseACocher("jalons", j.id, j.texte, detail)}</div>;
                })}
              </div>
            </div>
          ))}
          <details className={carte}>
            <summary className="cursor-pointer text-sm font-bold text-ink">Formation team « Ce que tu deviens ici » (2 h)</summary>
            <p className="mt-2 text-xs text-muted">
              Des histoires vraies, pas des slides de théorie. Aucun nom de client, aucun lien personnel. Le premier mois reste centré sur FT2 et la FSMA : rien ne pousse un nouveau vers LinkedIn avant FT2.
            </p>
            <div className="mt-2 flex flex-col gap-2">
              {FORMATION_BLOCS.map((b) => (
                <div key={b.horaire} className="rounded-xl border border-line p-2.5 text-xs">
                  <div className="font-bold text-ink">{b.horaire} · {b.bloc}</div>
                  {b.contenu && <div className="mt-0.5 text-muted">{b.contenu}</div>}
                  {b.atelier && <div className="mt-0.5 text-ink">Atelier : {b.atelier}</div>}
                </div>
              ))}
            </div>
            <ul className="mt-2 list-disc pl-4 text-xs text-ink">
              <li>J+1 : message de chaque mentor avec la photo de l&apos;engagement.</li>
              <li>J+7 : le mentor vérifie la semence de la semaine et les 7 jours de lecture.</li>
              <li>J+30 : bilan individuel. Objectifs de confiance atteints ? Quelle maladie a reculé ?</li>
            </ul>
          </details>
          <p className="text-[11px] text-muted">Le temps de couple du vendredi soir et le sabbat restent intouchables.</p>
        </div>
      )}
    </div>
  );
}
