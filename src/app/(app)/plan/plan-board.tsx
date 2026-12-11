"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Building2, PhoneCall, ScrollText } from "lucide-react";
import { VoiceTextarea } from "@/components/voice-textarea";
import {
  DEBUT_PLAN,
  FORMATION_BLOCS,
  INDICES_OBSERVES,
  JALONS,
  MALADIES,
  QUATRE_QUESTIONS,
  RITUELS_JOUR,
  RITUELS_MOIS,
  RITUELS_SEMAINE,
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
import { Livres } from "./livres";

type Onglet = "jour" | "semaine" | "livres" | "fondations" | "plan90" | "partenaires";
export interface ResumePartenaires {
  total: number;
  aAppeler: number;
  relances: number;
  rdv: number;
}
const ONGLETS: { id: Onglet; label: string }[] = [
  { id: "jour", label: "Mes rituels" },
  { id: "semaine", label: "Semaine et mois" },
  { id: "livres", label: "Mes livres" },
  { id: "fondations", label: "Mes fondations" },
  { id: "plan90", label: "90 jours" },
];

const carte = "rounded-2xl border border-line bg-card p-3.5";

const JOURS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

const dateLongue = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function PlanBoard({ initial, aujourdhui, partenaires }: { initial: Donnees; aujourdhui: string; partenaires: ResumePartenaires | null }) {
  const [donnees, setDonnees] = useState(initial);
  const [onglet, setOnglet] = useState<Onglet>("jour");
  const [jour, setJour] = useState(aujourdhui);
  const [message, setMessage] = useState<string | null>(null);

  // Copie toujours à jour des données, pour que l'enregistrement différé envoie la dernière version.
  const courant = useRef(initial);
  const attente = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const lire = (cle: string): Valeur => donnees[cle] ?? {};
  const ecrire = (cle: string, patch: Valeur) => {
    courant.current = { ...courant.current, [cle]: { ...(courant.current[cle] ?? {}), ...patch } };
    setDonnees(courant.current);
  };

  const sauver = async (cle: string) => {
    clearTimeout(attente.current.get(cle));
    attente.current.delete(cle);
    setMessage("Enregistrement…");
    const r = await enregistrerPlan(cle, courant.current[cle] ?? {});
    setMessage(r.ok ? "Enregistré." : r.error);
  };
  /** Case à cocher ou compteur : enregistré immédiatement. */
  const basculer = (cle: string, patch: Valeur) => {
    ecrire(cle, patch);
    void sauver(cle);
  };
  /** Texte écrit ou dicté : enregistré tout seul après une courte pause. */
  const saisir = (cle: string, patch: Valeur) => {
    ecrire(cle, patch);
    setMessage("…");
    clearTimeout(attente.current.get(cle));
    attente.current.set(cle, setTimeout(() => void sauver(cle), 900));
  };

  // En quittant la page, ce qui attend encore est envoyé.
  useEffect(() => {
    const enAttente = attente.current;
    return () => {
      for (const [cle, minuterie] of enAttente) {
        clearTimeout(minuterie);
        void enregistrerPlan(cle, courant.current[cle] ?? {});
      }
    };
  }, []);

  const texte = (cle: string, nom: string, label: string, lignes = 2, aide = "") => (
    <div className="mt-2">
      <div className="mb-1">
        <span className="text-xs font-bold text-ink">{label}</span>
        {aide && <span className="ml-1.5 text-[11px] text-muted">{aide}</span>}
      </div>
      <VoiceTextarea key={`${cle}:${nom}`} value={String(lire(cle)[nom] ?? "")} onChange={(v) => saisir(cle, { [nom]: v })} rows={lignes} placeholder="Écris, ou appuie sur le micro pour dicter." className="!text-sm" />
    </div>
  );

  const coche = (cle: string, nom: string, titre: string, desactive = false) => (
    <input
      type="checkbox"
      aria-label={titre}
      checked={lire(cle)[nom] === true}
      disabled={desactive}
      onChange={(e) => basculer(cle, { [nom]: e.target.checked })}
      className="h-6 w-6 cursor-pointer accent-[var(--color-gold)] disabled:cursor-default disabled:opacity-25"
    />
  );

  const compteur = (cle: string, nom: string, titre: string) => {
    const v = Number(lire(cle)[nom]) || 0;
    const bouton = "h-8 w-8 flex-shrink-0 rounded-lg border border-line text-base font-bold text-ink disabled:opacity-30";
    return (
      <span className="inline-flex items-center gap-1">
        <button type="button" aria-label={`Moins : ${titre}`} disabled={v <= 0} onClick={() => basculer(cle, { [nom]: Math.max(0, (Number(courant.current[cle]?.[nom]) || 0) - 1) })} className={bouton}>−</button>
        <span className="w-6 text-center text-sm font-bold text-ink">{v}</span>
        <button type="button" aria-label={`Plus : ${titre}`} disabled={v >= 999} onClick={() => basculer(cle, { [nom]: (Number(courant.current[cle]?.[nom]) || 0) + 1 })} className={bouton}>+</button>
      </span>
    );
  };

  const cleJour = `jour:${jour}`;
  const lundi = lundiDe(jour);
  const cleSemaine = `semaine:${lundi}`;
  const cleMois = `mois:${jour.slice(0, 7)}`;
  const semaine = Array.from({ length: 7 }, (_, i) => plusJours(lundi, i));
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
        {[...ONGLETS, ...(partenaires ? [{ id: "partenaires" as Onglet, label: "Appels partenaires" }] : [])].map((o) => (
          <button key={o.id} onClick={() => setOnglet(o.id)} className={`rounded-full border px-3 py-1.5 ${onglet === o.id ? "border-gold bg-gold text-night" : "border-line text-muted"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 h-4 text-[11px] text-muted" aria-live="polite">{message}</div>

      {(onglet === "jour" || onglet === "semaine") && (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          <button onClick={() => setJour(plusJours(jour, -7))} className="rounded-lg border border-line px-2.5 py-1 font-bold text-ink">← Semaine avant</button>
          <span className="font-bold text-ink">Semaine du {dateLongue(lundi)}</span>
          <button
            onClick={() => {
              const suivant = plusJours(jour, 7);
              setJour(suivant > aujourdhui ? aujourdhui : suivant);
            }}
            disabled={lundi >= lundiDe(aujourdhui)}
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
        <div className="flex flex-col gap-3">
          <div className={`${carte} overflow-x-auto !p-2`}>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="p-1.5 text-left font-bold text-muted">Rituel</th>
                  {semaine.map((d, i) => (
                    <th key={d} className={`p-0.5 ${d === jour ? "bg-card-alt" : ""}`}>
                      <button type="button" disabled={d > aujourdhui} onClick={() => setJour(d)} className={`w-full rounded-md px-1 py-1 text-center disabled:opacity-40 ${d === jour ? "bg-gold text-night" : "text-muted"}`} title="Choisir ce jour pour le journal">
                        <span className="block text-[10px] font-bold">{JOURS[i]}</span>
                        <span className="block text-xs font-bold">{Number(d.slice(8))}</span>
                      </button>
                    </th>
                  ))}
                  <th className="hidden p-1.5 font-bold text-muted sm:table-cell">Total</th>
                </tr>
              </thead>
              <tbody>
                {RITUELS_JOUR.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <th className="p-1.5 text-left font-bold text-ink" title={r.detail || r.titre}>
                      <span className="sm:hidden">{r.court}</span>
                      <span className="hidden sm:inline">{r.titre}</span>
                      {r.duree && <span className="hidden font-normal text-muted sm:inline"> · {r.duree}</span>}
                    </th>
                    {semaine.map((d) => (
                      <td key={d} className={`p-0.5 text-center ${d === jour ? "bg-card-alt" : ""}`}>
                        {coche(`jour:${d}`, r.id, `${r.titre}, ${dateLongue(d)}`, d > aujourdhui)}
                      </td>
                    ))}
                    <td className="hidden p-1.5 text-center font-bold text-ink sm:table-cell">{semaine.filter((d) => lire(`jour:${d}`)[r.id] === true).length} / 7</td>
                  </tr>
                ))}
                <tr className="border-t border-line">
                  <th className="p-1.5 text-left font-bold text-muted">Fait</th>
                  {semaine.map((d) => (
                    <td key={d} className={`p-0.5 text-center text-[11px] text-muted ${d === jour ? "bg-card-alt" : ""}`}>
                      {rituelsFaits(lire(`jour:${d}`))}/{RITUELS_JOUR.length}
                    </td>
                  ))}
                  <td className="hidden sm:table-cell" />
                </tr>
              </tbody>
            </table>
          </div>

          <div key={jour} className={carte}>
            <div className="text-sm font-bold text-ink">Journal · {dateLongue(jour)}</div>
            <div className="mt-2 text-xs font-bold text-ink">Où ai-je observé des indices ?</div>
            <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {INDICES_OBSERVES.map((o) => (
                <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-xs text-ink">
                  {coche(cleJour, o.id, o.label)}
                  {o.label}
                </label>
              ))}
            </div>
            {texte(cleJour, "indices", "3 indices observés", 3, "Le succès laisse des indices.")}
            {texte(cleJour, "seme", "Ce que j'ai semé")}
            {texte(cleJour, "idee_texte", "Idée capturée")}
            {texte(cleJour, "victoire", "Mes victoires", 2, "À relire les jours de doute.")}
          </div>
        </div>
      )}

      {onglet === "semaine" && (
        <div key={lundi} className="flex flex-col gap-3">
          <div className={`${carte} overflow-x-auto !p-2`}>
            <table className="w-full border-collapse text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="p-1.5 text-left font-bold">Quand</th>
                  <th className="p-1.5 text-left font-bold">Rendez-vous de la semaine</th>
                  <th className="p-1.5 font-bold">Fait</th>
                </tr>
              </thead>
              <tbody>
                {RITUELS_SEMAINE.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="p-1.5 text-muted">{r.jour}</td>
                    <td className="p-1.5 font-bold text-ink">{r.titre}</td>
                    <td className="p-1.5 text-center">{coche(cleSemaine, r.id, r.titre)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={`${carte} overflow-x-auto !p-2`}>
            <table className="w-full border-collapse text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="p-1.5 text-left font-bold">Ma semence</th>
                  <th className="p-1.5 font-bold">Objectif</th>
                  <th className="p-1.5 font-bold">Fait</th>
                </tr>
              </thead>
              <tbody>
                {SEMENCES.map((x) => (
                  <tr key={x.id} className="border-t border-line">
                    <td className="p-1.5 font-bold text-ink">{x.label}</td>
                    <td className="p-1.5 text-center">{compteur(cleSemaine, x.id, `objectif ${x.label}`)}</td>
                    <td className="p-1.5 text-center">{compteur(cleSemaine, `fait_${x.id}`, `fait ${x.label}`)}</td>
                  </tr>
                ))}
                <tr className="border-t border-line">
                  <td className="p-1.5 font-bold text-ink">Pages du livre sur le closing</td>
                  <td className="p-1.5 text-center text-sm font-bold text-ink">1</td>
                  <td className="p-1.5 text-center">{compteur(cleSemaine, "pages", "pages écrites")}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className={`${carte} overflow-x-auto !p-2`}>
            <table className="w-full border-collapse text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="p-1.5 font-bold">Touché</th>
                  <th className="p-1.5 text-left font-bold">Maladie de l&apos;attitude</th>
                  <th className="p-1.5 text-left font-bold">Remède</th>
                </tr>
              </thead>
              <tbody>
                {MALADIES.map((m) => (
                  <tr key={m.id} className={`border-t border-line align-top ${lire(cleSemaine)[`m_${m.id}`] === true ? "bg-card-alt" : ""}`}>
                    <td className="p-1.5 text-center">{coche(cleSemaine, `m_${m.id}`, m.nom)}</td>
                    <td className="p-1.5">
                      <span className="block font-bold text-ink">{m.nom}</span>
                      <span className="text-muted">{m.signal}</span>
                    </td>
                    <td className="p-1.5 text-ink">{m.remede}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={carte}>
            <div className="text-sm font-bold text-ink">En quelques mots (écris ou dicte)</div>
            {texte(cleSemaine, "semence", "Mon game plan de la semaine", 4, "Chargé d'action massive, sinon je le refais.")}
            {texte(cleSemaine, "miroir", "Si je n'aime pas la récolte, qu'ai-je semé ?")}
            {texte(cleSemaine, "remede", "Un mot, et mon remède pour la semaine suivante")}
          </div>

          <div className={carte}>
            <div className="text-sm font-bold text-ink">Une fois par mois</div>
            <table className="mt-1 w-full border-collapse text-xs">
              <tbody>
                {RITUELS_MOIS.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="p-1.5 font-bold text-ink">{r.titre}</td>
                    <td className="p-1.5 text-right">{coche(cleMois, r.id, r.titre)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {texte(cleMois, "invite", "Qui j'invite", 1)}
            {texte(cleMois, "notes_diner", "Ce que j'ai noté", 3)}
            {texte(cleMois, "talent", "Quel talent dort ?", 2, "Parole en public, closing, écriture… Un talent inutilisé diminue.")}
          </div>
        </div>
      )}

      {onglet === "livres" && <Livres donnees={donnees} aujourdhui={aujourdhui} basculer={basculer} />}

      {onglet === "partenaires" && partenaires && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">
            Un appel partenaire a un seul but : décrocher un rendez-vous de 20 minutes. On ne vend rien au téléphone, on vient protéger les gens qu&apos;ils accompagnent.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Structures suivies", valeur: partenaires.total },
              { label: "À appeler", valeur: partenaires.aAppeler },
              { label: "Relances à faire", valeur: partenaires.relances },
              { label: "RDV fixés", valeur: partenaires.rdv },
            ].map((c) => (
              <div key={c.label} className={`${carte} !p-2.5`}>
                <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{c.label}</div>
                <div className={`mt-0.5 text-lg font-bold ${c.label === "Relances à faire" && c.valeur > 0 ? "text-gold-light" : "text-ink"}`}>{c.valeur}</div>
              </div>
            ))}
          </div>
          <Link href="/plan/partenaires/chasse" className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 hover:border-gold">
            <Building2 size={20} className="flex-shrink-0 text-gold-light" />
            <span className="text-xs text-muted">
              <span className="block text-sm font-bold text-ink">Ma chasse aux partenaires</span>
              Les contacts à appeler, les rendez-vous, les relances et le mail de confirmation.
            </span>
          </Link>
          <Link href="/plan/partenaires" className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 hover:border-gold">
            <ScrollText size={20} className="flex-shrink-0 text-gold-light" />
            <span className="text-xs text-muted">
              <span className="block text-sm font-bold text-ink">Les scripts par type de partenaire</span>
              Comptables, maisons de repos, tarification, notaires, kinés… : un script par type, les 5 mots-clés et les objections.
            </span>
          </Link>
          <Link href="/scripts/entrainement?mode=partenaire" className="flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 hover:border-gold">
            <PhoneCall size={20} className="flex-shrink-0 text-gold-light" />
            <span className="text-xs text-muted">
              <span className="block text-sm font-bold text-ink">S&apos;entraîner aux appels partenaires</span>
              Claude joue le décideur : tu décroches un rendez-vous, puis tu reçois ton retour et une note sur 10.
            </span>
          </Link>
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
              <table className="mt-1 w-full border-collapse text-xs">
                <tbody>
                  {p.items.map((j) => {
                    const fait = lire("jalons")[j.id] === true;
                    const retard = !fait && !!j.echeance && j.echeance < aujourdhui;
                    return (
                      <tr key={j.id} className="border-t border-line align-top">
                        <td className="w-9 p-1.5">{coche("jalons", j.id, j.texte)}</td>
                        <td className="p-1.5 font-bold text-ink">{j.texte}</td>
                        <td className={`whitespace-nowrap p-1.5 text-right ${retard ? "font-bold text-red" : "text-muted"}`}>
                          {j.echeance ? `${retard ? "En retard · " : ""}${j.echeance.slice(8)}/${j.echeance.slice(5, 7)}` : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
