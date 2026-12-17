"use client";

import { useState, useTransition } from "react";
import type { CibleTrimestre, Entonnoir, Reglages, Seuils } from "@/lib/route12";
import { libelleTrimestre, nombre } from "@/lib/route12";
import { enregistrerReglage } from "./actions";

const champ = "w-full rounded-lg border border-line bg-card-alt px-2.5 py-2 text-sm text-ink";
const carte = "rounded-2xl border border-line bg-card p-4";

function Etiquette({ valide }: { valide: boolean }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${valide ? "border-green text-green" : "border-gold text-gold-light"}`}>
      {valide ? "validé" : "à valider"}
    </span>
  );
}

function Pied({ valide, setValide, enregistrer, message, enCours }: { valide: boolean; setValide: (v: boolean) => void; enregistrer: () => void; message: string | null; enCours: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
      <label className="flex items-center gap-1.5 text-muted">
        <input type="checkbox" checked={valide} onChange={(e) => setValide(e.target.checked)} className="h-4 w-4 accent-[var(--color-gold)]" />
        Je valide ces valeurs
      </label>
      <button disabled={enCours} onClick={enregistrer} className="rounded-full bg-gold px-4 py-2 font-bold text-night disabled:opacity-50">
        Enregistrer
      </button>
      {message && <span className="text-muted">{message}</span>}
    </div>
  );
}

function Nombre({ label, valeur, onChange, pas = "any", aide }: { label: string; valeur: number; onChange: (n: number) => void; pas?: string; aide?: string }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input type="number" step={pas} value={Number.isFinite(valeur) ? valeur : ""} onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))} className={`${champ} mt-1`} />
      {aide && <span className="mt-0.5 block text-[10px]">{aide}</span>}
    </label>
  );
}

export function ReglagesForm({ reglages, moyenneCrm }: { reglages: Reglages; moyenneCrm: { contrats: number; unites: number } }) {
  return (
    <div className="flex flex-col gap-4">
      <BlocEntonnoir initial={reglages.entonnoir} valideInitial={reglages.valide.entonnoir} moyenneCrm={moyenneCrm} />
      <BlocCibles initial={reglages.cibles} valideInitial={reglages.valide.cibles} />
      <BlocAlertes initial={reglages.alertes} valideInitial={reglages.valide.alertes} />
    </div>
  );
}

function BlocEntonnoir({ initial, valideInitial, moyenneCrm }: { initial: Entonnoir; valideInitial: boolean; moyenneCrm: { contrats: number; unites: number } }) {
  const [v, setV] = useState(initial);
  const [valide, setValide] = useState(valideInitial);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const maj = (k: keyof Entonnoir) => (n: number) => setV((x) => ({ ...x, [k]: n }));
  return (
    <div className={carte}>
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold text-ink">Calcul à l&apos;envers : paramètres d&apos;équipe</h3>
        <Etiquette valide={valideInitial} />
      </div>
      <p className="mt-1 text-xs text-muted">
        Valeurs de départ, à remplacer par les vrais chiffres de l&apos;entonnoir. Chaque collaborateur est recalculé sur ses 90 derniers jours dès qu&apos;il a au moins {v.min_contrats_perso} contrats ; avant, il prend ces valeurs d&apos;équipe.
      </p>
      <p className="mt-1 text-xs text-muted">
        Repère : le CRM compte {moyenneCrm.contrats} contrats pour {nombre(moyenneCrm.unites)} unités sur les 90 derniers jours
        {moyenneCrm.contrats > 0 ? ` (${nombre(moyenneCrm.unites / moyenneCrm.contrats, 1)} U par contrat)` : ""}.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Nombre label="Unités par contrat" valeur={v.unites_par_contrat} onChange={maj("unites_par_contrat")} />
        <Nombre label="DV1 par contrat signé" valeur={v.dv1_par_contrat} onChange={maj("dv1_par_contrat")} />
        <Nombre label="Taux d'annulation" valeur={v.taux_annulation} onChange={maj("taux_annulation")} pas="0.01" aide="0,33 = 1 sur 3" />
        <Nombre label="Appels joints par DV1 fixé" valeur={v.appels_par_dv1} onChange={maj("appels_par_dv1")} />
        <Nombre label="Jours d'appels par semaine" valeur={v.jours_appels_semaine} onChange={maj("jours_appels_semaine")} />
        <Nombre label="Semaines par mois" valeur={v.semaines_par_mois} onChange={maj("semaines_par_mois")} pas="0.1" />
        <Nombre label="Contrats minimum pour le calcul perso" valeur={v.min_contrats_perso} onChange={maj("min_contrats_perso")} />
      </div>
      <Pied valide={valide} setValide={setValide} message={message} enCours={enCours} enregistrer={() => demarrer(async () => { const r = await enregistrerReglage("entonnoir", v, valide); setMessage(r.ok ? "Enregistré." : r.error); })} />
    </div>
  );
}

function BlocCibles({ initial, valideInitial }: { initial: CibleTrimestre[]; valideInitial: boolean }) {
  const [lignes, setLignes] = useState(initial);
  const [valide, setValide] = useState(valideInitial);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const maj = (i: number, patch: Partial<CibleTrimestre>) => setLignes((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const nul = (s: string) => (s === "" ? null : Number(s));
  return (
    <div className={carte}>
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold text-ink">Cibles d&apos;équipe par trimestre</h3>
        <Etiquette valide={valideInitial} />
      </div>
      <p className="mt-1 text-xs text-muted">Une proposition pour démarrer la réflexion, pas des chiffres décidés. Les champs chiffrés sont comparés au réel dans la vue d&apos;équipe ; laisse-les vides si la cible n&apos;est pas chiffrée.</p>
      <div className="mt-3 flex flex-col gap-3">
        {lignes.map((l, i) => (
          <div key={l.trimestre} className="rounded-xl border border-line p-3">
            <div className="text-xs font-bold text-ink">{libelleTrimestre(l.trimestre)}</div>
            <label className="mt-1 block text-xs text-muted">
              Cible (texte)
              <input value={l.texte} maxLength={300} onChange={(e) => maj(i, { texte: e.target.value })} className={`${champ} mt-1`} />
            </label>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="text-xs text-muted">
                Unités par mois visées
                <input type="number" value={l.unites_mois ?? ""} onChange={(e) => maj(i, { unites_mois: nul(e.target.value) })} className={`${champ} mt-1`} />
              </label>
              <label className="text-xs text-muted">
                Agréments FSMA visés
                <input type="number" value={l.agrements_fsma ?? ""} onChange={(e) => maj(i, { agrements_fsma: nul(e.target.value) })} className={`${champ} mt-1`} />
              </label>
              <label className="text-xs text-muted">
                Recrues actives visées
                <input type="number" value={l.recrues ?? ""} onChange={(e) => maj(i, { recrues: nul(e.target.value) })} className={`${champ} mt-1`} />
              </label>
            </div>
          </div>
        ))}
      </div>
      <Pied valide={valide} setValide={setValide} message={message} enCours={enCours} enregistrer={() => demarrer(async () => { const r = await enregistrerReglage("cibles_equipe", lignes, valide); setMessage(r.ok ? "Enregistré." : r.error); })} />
    </div>
  );
}

function BlocAlertes({ initial, valideInitial }: { initial: Seuils; valideInitial: boolean }) {
  const [v, setV] = useState(initial);
  const [mots, setMots] = useState(initial.mots_temps.join(", "));
  const [valide, setValide] = useState(valideInitial);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  const maj = (k: keyof Seuils) => (n: number) => setV((x) => ({ ...x, [k]: n }));
  return (
    <div className={carte}>
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-bold text-ink">Seuils des couleurs et des alertes</h3>
        <Etiquette valide={valideInitial} />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Nombre label="Orange sous ce rythme" valeur={v.seuil_orange} onChange={maj("seuil_orange")} pas="0.05" aide="0,7 = 70 % du rythme requis" />
        <Nombre label="… sur combien de semaines" valeur={v.fenetre_orange_semaines} onChange={maj("fenetre_orange_semaines")} />
        <Nombre label="Alerte d'écart au-delà de" valeur={v.ecart_alerte} onChange={maj("ecart_alerte")} pas="0.05" aide="0,5 = rythme réel sous 50 % du requis" />
        <Nombre label="… sur combien de semaines" valeur={v.fenetre_ecart_semaines} onChange={maj("fenetre_ecart_semaines")} />
        <Nombre label="Sans production depuis (jours)" valeur={v.jours_sans_production} onChange={maj("jours_sans_production")} />
      </div>
      <label className="mt-3 block text-xs text-muted">
        Mots qui signalent un objectif « qui prend du temps » (conflit de temps), séparés par des virgules
        <input value={mots} onChange={(e) => setMots(e.target.value)} className={`${champ} mt-1`} />
      </label>
      <Pied
        valide={valide}
        setValide={setValide}
        message={message}
        enCours={enCours}
        enregistrer={() =>
          demarrer(async () => {
            const r = await enregistrerReglage("alertes", { ...v, mots_temps: mots.split(",").map((m) => m.trim()).filter(Boolean) }, valide);
            setMessage(r.ok ? "Enregistré." : r.error);
          })
        }
      />
    </div>
  );
}
