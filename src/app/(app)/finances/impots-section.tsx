"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import type { Frais, FraisPct } from "./frais-section";
import type { Recu } from "./recus-section";

// Préparation de la déclaration d'impôt d'un salarié indépendant complémentaire, une année de revenus à la fois.
// Le CRM rassemble les montants et les documents : il ne calcule pas l'impôt et n'envoie rien à l'administration.

export type ImpotDonnees = Record<string, string | number | boolean>;
export type ImpotLigne = { annee: number; donnees: ImpotDonnees };

type Champ = { id: string; label: string; aide?: string; texte?: boolean };

const SALAIRE: Champ[] = [
  { id: "sal_imposable", label: "Rémunération imposable", aide: "Sur ta fiche fiscale 281.10." },
  { id: "sal_precompte", label: "Précompte professionnel retenu", aide: "Sur la fiche 281.10." },
  { id: "sal_vacances", label: "Pécule de vacances (s'il est indiqué à part)" },
  { id: "sal_frais_reels", label: "Frais réels liés au salaire", aide: "Seulement si tu ne prends pas le forfait." },
];

const AVANTAGES: Champ[] = [
  { id: "ep_pension", label: "Épargne-pension versée" },
  { id: "ep_long", label: "Épargne à long terme versée" },
  { id: "dons", label: "Dons avec attestation" },
  { id: "garde", label: "Frais de garde d'enfants" },
  { id: "habitation", label: "Emprunt habitation (intérêts et capital)" },
];

const SITUATION: Champ[] = [
  { id: "etat_civil", label: "État civil au 1er janvier de l'année suivante", texte: true },
  { id: "charges", label: "Enfants et personnes à charge", texte: true },
  { id: "commune", label: "Commune de domicile au 1er janvier de l'année suivante", texte: true },
];

const DOCUMENTS: { id: string; label: string }[] = [
  { id: "doc_28110", label: "Fiche fiscale 281.10 de mon employeur" },
  { id: "doc_28150", label: "Fiche 281.50 ou relevé annuel des commissions OVB" },
  { id: "doc_social", label: "Attestation des cotisations sociales d'indépendant" },
  { id: "doc_frais", label: "Factures et justificatifs des frais professionnels" },
  { id: "doc_epargne", label: "Attestations d'épargne-pension, assurance, emprunt, dons, garde" },
  { id: "doc_role", label: "Dernier avertissement-extrait de rôle" },
];

const eur = (n: number) => n.toLocaleString("fr-BE", { style: "currency", currency: "EUR" });
const num = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
const champCls = "w-full rounded-md border border-line bg-card-alt px-2 py-1.5 text-sm text-ink outline-none focus:border-gold";

export function ImpotsSection({
  personId,
  activitePrincipale,
  initial,
  recus,
  estim,
  frais,
  pcts,
}: {
  personId: string;
  activitePrincipale: string | null;
  initial: ImpotLigne[];
  recus: Recu[];
  /** Colonnes de revenus d'indépendant (commissions). */
  estim: string[];
  frais: Frais[];
  pcts: FraisPct[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const courante = new Date().getFullYear();
  const annees = [courante - 1, courante];
  const [annee, setAnnee] = useState(courante - 1);
  const [lignes, setLignes] = useState(initial);
  const [open, setOpen] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const d = lignes.find((l) => l.annee === annee)?.donnees ?? {};

  const ecrire = (patch: ImpotDonnees) =>
    setLignes((cur) => [...cur.filter((l) => l.annee !== annee), { annee, donnees: { ...(cur.find((l) => l.annee === annee)?.donnees ?? {}), ...patch } }]);
  const sauver = async (donnees: ImpotDonnees) => {
    const { error } = await supabase
      .from("finance_impots")
      .upsert({ person_id: personId, annee, donnees, updated_at: new Date().toISOString() }, { onConflict: "person_id,annee" });
    setMsg(error ? error.message : "Enregistré.");
  };
  const cocher = (id: string, v: boolean) => {
    ecrire({ [id]: v });
    void sauver({ ...d, [id]: v });
  };

  // Montants déjà saisis ailleurs dans Finances pour l'année choisie
  const commissionsCrm = recus.filter((r) => r.mois.startsWith(String(annee)) && estim.includes(r.source)).reduce((s, r) => s + (r.montant ?? 0), 0);
  const fraisCrm =
    Math.round(
      frais
        .filter((f) => f.spent_on.startsWith(String(annee)))
        .reduce((s, f) => s + f.montant * (pcts.find((p) => p.annee === annee && p.categorie === f.categorie)?.pct ?? 0), 0) * 100,
    ) / 100;

  // Un montant saisi ici remplace celui repris du CRM
  const commissions = String(d.ind_commissions ?? "") !== "" ? num(d.ind_commissions) : commissionsCrm;
  const fraisPro = String(d.ind_frais ?? "") !== "" ? num(d.ind_frais) : fraisCrm;
  const cotisations = num(d.ind_cotisations);
  const resultat = commissions - fraisPro - cotisations;

  const saisie = (c: Champ, indice = "") => (
    <label key={c.id} className="block text-xs text-muted">
      <span className="font-bold text-ink">{c.label}</span>
      {c.aide && <span className="ml-1.5 text-[11px]">{c.aide}</span>}
      <input
        inputMode={c.texte ? "text" : "decimal"}
        value={String(d[c.id] ?? "")}
        placeholder={indice || (c.texte ? "" : "0,00 €")}
        onChange={(e) => ecrire({ [c.id]: e.target.value.slice(0, 200) })}
        onBlur={() => void sauver(d)}
        className={`${champCls} mt-1`}
      />
    </label>
  );

  const bloc = (titre: string, enfants: React.ReactNode) => (
    <div className="mt-3 rounded-xl border border-line p-3">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted">{titre}</div>
      <div className="grid gap-2 sm:grid-cols-2">{enfants}</div>
    </div>
  );

  const recapitulatif = () => {
    const l = (c: Champ) => `${c.label} : ${String(d[c.id] ?? "") || "—"}`;
    return [
      `Préparation de la déclaration : revenus ${annee}`,
      activitePrincipale ? `Activité principale : ${activitePrincipale}` : "",
      "",
      "SALAIRE",
      ...SALAIRE.map(l),
      "",
      "ACTIVITÉ INDÉPENDANTE COMPLÉMENTAIRE",
      `Commissions reçues : ${eur(commissions)}`,
      `Frais professionnels déductibles : ${eur(fraisPro)}`,
      `Cotisations sociales payées : ${eur(cotisations)}`,
      `Versements anticipés : ${String(d.ind_va ?? "") || "—"}`,
      `Résultat (commissions − frais − cotisations) : ${eur(resultat)}`,
      "",
      "AVANTAGES FISCAUX",
      ...AVANTAGES.map(l),
      "",
      "SITUATION",
      ...SITUATION.map(l),
      "",
      "DOCUMENTS",
      ...DOCUMENTS.map((x) => `${d[x.id] === true ? "[x]" : "[ ]"} ${x.label}`),
    ].join("\n");
  };

  return (
    <div className="mb-4 rounded-2xl border border-gold bg-card p-3.5">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-left">
        <span className="text-sm font-bold text-ink">Mes impôts</span>
        <span className="text-xs text-muted">{open ? "Masquer" : "Afficher"}</span>
      </button>
      {open && (
        <div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {annees.map((a) => (
              <button key={a} onClick={() => setAnnee(a)} className={`rounded-full border px-3 py-1 text-xs font-bold ${a === annee ? "border-gold bg-gold text-night" : "border-line text-muted"}`}>
                Revenus {a}
              </button>
            ))}
            <span className="text-[11px] text-muted">{msg}</span>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            {annee < courante
              ? `Revenus ${annee} (exercice d'imposition ${annee + 1}). Le délai habituel de dépôt est passé : vérifie ta situation sur MyMinfin ou auprès du SPF Finances ou d'un comptable.`
              : `Revenus ${annee} (exercice d'imposition ${annee + 1}) : encode au fur et à mesure, tu déclareras en ${annee + 1}.`}{" "}
            Le CRM rassemble tes données ; il ne calcule pas l&apos;impôt et n&apos;envoie rien à l&apos;administration.
          </p>

          <div key={annee}>
            {bloc(`Salaire${activitePrincipale ? ` · ${activitePrincipale}` : ""}`, SALAIRE.map((c) => saisie(c)))}
            {bloc(
              "Activité indépendante complémentaire",
              <>
                {saisie({ id: "ind_commissions", label: "Commissions reçues", aide: `Repris du CRM si vide : ${eur(commissionsCrm)}` }, eur(commissionsCrm))}
                {saisie({ id: "ind_frais", label: "Frais professionnels déductibles", aide: `Repris des frais si vide : ${eur(fraisCrm)}` }, eur(fraisCrm))}
                {saisie({ id: "ind_cotisations", label: "Cotisations sociales d'indépendant payées" })}
                {saisie({ id: "ind_va", label: "Versements anticipés" })}
              </>,
            )}
            <p className="mt-2 rounded-xl border border-line bg-card-alt p-2.5 text-xs text-ink">
              Résultat de l&apos;activité indépendante (commissions − frais − cotisations) : <strong>{eur(resultat)}</strong>
            </p>
            {bloc("Avantages fiscaux", AVANTAGES.map((c) => saisie(c)))}
            {bloc("Ma situation", SITUATION.map((c) => saisie(c)))}
            <div className="mt-3 rounded-xl border border-line p-3">
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted">Documents à rassembler</div>
              {DOCUMENTS.map((x) => (
                <label key={x.id} className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-ink">
                  <input type="checkbox" checked={d[x.id] === true} onChange={(e) => cocher(x.id, e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--color-gold)]" />
                  {x.label}
                </label>
              ))}
              <label className="mt-2 flex cursor-pointer items-center gap-2.5 border-t border-line pt-2 text-sm font-bold text-ink">
                <input type="checkbox" checked={d.declaree === true} onChange={(e) => cocher("declaree", e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--color-gold)]" />
                Déclaration {annee} déposée
              </label>
            </div>
          </div>

          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(recapitulatif());
                setMsg("Récapitulatif copié.");
              } catch {
                setMsg("Copie impossible sur cet appareil.");
              }
            }}
            className="mt-3 rounded-lg bg-gold px-3 py-2 text-xs font-bold text-night"
          >
            Copier le récapitulatif {annee}
          </button>
        </div>
      )}
    </div>
  );
}
