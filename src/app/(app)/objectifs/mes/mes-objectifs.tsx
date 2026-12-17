"use client";

import { useState, useTransition } from "react";
import { Check, ChevronDown, ChevronUp, Lock, Pencil, Plus, Target, Trash2 } from "lucide-react";
import {
  CATEGORIES,
  INDICATEURS,
  dateCourte,
  echeanceSuivi,
  joursEntre,
  serieDeJours,
  type ActionObjectif,
  type Categorie,
  type Objectif,
  type PriveResume,
  type Suivi,
} from "@/lib/objectifs";
import { ajouterAction, avanceCeMois, basculerAction, enregistrerObjectif, faitAujourdhui, supprimerAction, supprimerObjectif, type ObjectifSaisie } from "./actions";

export interface Automatique {
  unites: number | null;
  collabs: number | null;
}

const carte = "rounded-2xl border border-line bg-card p-3.5";
const champ = "w-full rounded-lg border border-line bg-card-alt px-2.5 py-2 text-sm text-ink";

const vide = (n: number): ObjectifSaisie & { numeroAffiche: number } => ({
  texte: "",
  date_limite: null,
  recurrence: null,
  categorie: "pro",
  est_principal: false,
  pourquoi: null,
  premiere_action: null,
  action_du_jour: null,
  obstacles: null,
  indicateur: null,
  cible: null,
  statut: "en_cours",
  numeroAffiche: n,
});

export function MesObjectifs({
  nom,
  lectureSeule,
  aujourdhui,
  objectifs,
  actions,
  jours,
  avancesMois,
  suivis,
  resumesPrives,
  auto,
}: {
  nom: string;
  lectureSeule: boolean;
  aujourdhui: string;
  objectifs: Objectif[];
  actions: ActionObjectif[];
  jours: { objectif_id: string; jour: string }[];
  avancesMois: string[];
  suivis: Suivi[];
  resumesPrives: PriveResume[];
  auto: Automatique;
}) {
  const [, demarrer] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [formulaire, setFormulaire] = useState<(ObjectifSaisie & { numeroAffiche: number }) | null>(null);
  const [relire, setRelire] = useState(false);

  const lancer = (f: () => Promise<{ ok: true } | { ok: false; error: string }>) =>
    demarrer(async () => {
      const r = await f();
      setMessage(r.ok ? null : r.error);
    });

  const principal = objectifs.find((o) => o.est_principal && !o.a_saisir) ?? null;
  const autres = objectifs.filter((o) => o.id !== principal?.id);
  const joursPrincipal = principal ? jours.filter((j) => j.objectif_id === principal.id).map((j) => j.jour) : [];
  const faitAujourdhuiOk = joursPrincipal.includes(aujourdhui);
  const serie = serieDeJours(joursPrincipal, aujourdhui);
  const remplis = objectifs.filter((o) => !o.a_saisir);

  const ouvrirEdition = (o: Objectif) =>
    setFormulaire({
      id: o.id,
      texte: o.a_saisir ? "" : o.texte,
      date_limite: o.date_limite,
      recurrence: o.recurrence,
      categorie: o.categorie,
      est_principal: o.est_principal,
      pourquoi: o.pourquoi,
      premiere_action: o.premiere_action,
      action_du_jour: o.action_du_jour,
      obstacles: o.obstacles,
      indicateur: o.indicateur,
      cible: o.cible,
      statut: o.statut,
      numeroAffiche: o.numero,
    });

  return (
    <div>
      <h2 className="font-serif text-xl font-semibold text-ink">{lectureSeule ? `Objectifs de ${nom}` : "Mes objectifs"}</h2>
      <p className="mb-3 mt-1 text-xs text-muted">
        {lectureSeule
          ? "Lecture seule. Les objectifs privés ne sont jamais affichés : tu vois seulement s'ils ont avancé ce mois-ci."
          : "D'abord l'objectif n°1 : une action par jour. Tes objectifs privés ne sont visibles que par toi."}
      </p>
      {message && <p className="mb-3 rounded-xl border border-red px-3 py-2 text-xs text-red">{message}</p>}

      {principal ? (
        <div className="mb-4 rounded-2xl border border-gold bg-card p-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-gold-light">
            <Target size={13} /> Objectif principal · n°{principal.numero}
          </div>
          <p className="mt-1.5 font-serif text-lg font-semibold leading-snug text-ink">{principal.texte}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {principal.date_limite && (
              <span>
                Date limite : <strong className="text-ink">{dateCourte(principal.date_limite)}</strong> ·{" "}
                <strong className={joursEntre(aujourdhui, principal.date_limite) < 0 ? "text-red" : "text-gold-light"}>
                  {joursEntre(aujourdhui, principal.date_limite) < 0 ? `dépassée de ${-joursEntre(aujourdhui, principal.date_limite)} j` : `J-${joursEntre(aujourdhui, principal.date_limite)}`}
                </strong>
              </span>
            )}
            <span>
              Série : <strong className="text-ink">{serie} jour{serie > 1 ? "s" : ""}</strong> sans « jour zéro »
            </span>
          </div>
          {principal.pourquoi && (
            <p className="mt-2 text-xs text-muted">
              <strong className="text-ink">Pourquoi.</strong> {principal.pourquoi}
            </p>
          )}
          <div className="mt-3 rounded-xl border border-line bg-card-alt p-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Action du jour</div>
            <p className="mt-0.5 text-sm text-ink">{principal.action_du_jour ?? "À définir avec ton mentor."}</p>
            {!lectureSeule && (
              <button
                onClick={() => lancer(() => faitAujourdhui(principal.id, !faitAujourdhuiOk))}
                className={`mt-2 flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold ${faitAujourdhuiOk ? "bg-green text-night" : "bg-gold text-night"}`}
              >
                <Check size={16} /> {faitAujourdhuiOk ? "Fait aujourd'hui ✓ (annuler)" : "Fait aujourd'hui"}
              </button>
            )}
            {lectureSeule && <p className="mt-1 text-xs text-muted">{faitAujourdhuiOk ? "Fait aujourd'hui ✓" : "Pas encore fait aujourd'hui."}</p>}
          </div>
          {(principal.premiere_action || principal.obstacles) && (
            <div className="mt-2 grid gap-2 text-xs text-muted sm:grid-cols-2">
              {principal.premiere_action && (
                <p>
                  <strong className="text-ink">Première action.</strong> {principal.premiere_action}
                </p>
              )}
              {principal.obstacles && (
                <p>
                  <strong className="text-ink">Obstacles.</strong> {principal.obstacles}
                </p>
              )}
            </div>
          )}
          <Suivis suivis={suivis.filter((s) => s.objectif_id === principal.id)} aujourdhui={aujourdhui} />
          {!lectureSeule && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
              <button onClick={() => ouvrirEdition(principal)} className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-ink">
                <Pencil size={12} /> Modifier
              </button>
            </div>
          )}
          <PlanAction
            objectif={principal}
            actions={actions.filter((a) => a.objectif_id === principal.id)}
            lectureSeule={lectureSeule}
            lancer={lancer}
            ouvert
          />
        </div>
      ) : (
        <div className={`${carte} mb-4 text-sm text-muted`}>
          {lectureSeule ? "Aucun objectif principal défini." : "Tu n'as pas encore d'objectif principal : c'est ta « baguette magique », celui qui change tout. Ajoute-le ci-dessous et coche « objectif principal »."}
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2 text-xs font-bold">
        <button onClick={() => setRelire((v) => !v)} className="rounded-full border border-line px-3 py-1.5 text-ink">
          {relire ? "Masquer" : "Relire mes objectifs"}
        </button>
        {!lectureSeule && (
          <button
            onClick={() => setFormulaire(vide(objectifs.length + 1))}
            className="flex items-center gap-1 rounded-full bg-gold px-3 py-1.5 text-night"
          >
            <Plus size={13} /> Ajouter un objectif
          </button>
        )}
      </div>

      {relire && (
        <div className={`${carte} mb-4`}>
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Relis-les au présent, à voix haute</div>
          <ol className="mt-2 flex flex-col gap-1.5 text-sm text-ink">
            {remplis.map((o) => (
              <li key={o.id}>
                <strong>{o.numero}.</strong> {o.texte}
              </li>
            ))}
          </ol>
          {remplis.length === 0 && <p className="mt-2 text-xs text-muted">Rien à relire pour l&apos;instant.</p>}
        </div>
      )}

      {formulaire && (
        <Formulaire
          key={formulaire.id ?? "nouveau"}
          valeurs={formulaire}
          annuler={() => setFormulaire(null)}
          enregistrer={(v) =>
            lancer(async () => {
              const r = await enregistrerObjectif(v);
              if (r.ok) setFormulaire(null);
              return r;
            })
          }
          supprimer={
            formulaire.id
              ? () =>
                  lancer(async () => {
                    const r = await supprimerObjectif(formulaire.id!);
                    if (r.ok) setFormulaire(null);
                    return r;
                  })
              : undefined
          }
        />
      )}

      <div className="flex flex-col gap-2.5">
        {autres.map((o) => (
          <CarteObjectif
            key={o.id}
            objectif={o}
            lectureSeule={lectureSeule}
            actions={actions.filter((a) => a.objectif_id === o.id)}
            avance={avancesMois.includes(o.id)}
            auto={auto}
            lancer={lancer}
            modifier={() => ouvrirEdition(o)}
          />
        ))}
        {lectureSeule &&
          resumesPrives.map((r) => (
            <div key={r.objectif_id} className={`${carte} flex items-center gap-2 text-sm text-muted`}>
              <Lock size={14} className="flex-shrink-0" />
              <span>
                Objectif privé n°{r.numero} ·{" "}
                {r.a_saisir ? "pas encore saisi" : <>avancé ce mois-ci : <strong className="text-ink">{r.avance ? "oui" : "non"}</strong></>}
              </span>
            </div>
          ))}
      </div>
      {!lectureSeule && objectifs.length === 0 && <p className="mt-2 text-xs text-muted">Aucun objectif pour l&apos;instant : ajoute le premier.</p>}
    </div>
  );
}

function Suivis({ suivis, aujourdhui }: { suivis: Suivi[]; aujourdhui: string }) {
  if (suivis.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
      {suivis.map((s) => {
        const e = echeanceSuivi(s.date_prevue, aujourdhui);
        const couleur = s.date_faite ? "border-green text-green" : e.retard ? "border-red text-red" : "border-line text-muted";
        return (
          <span key={s.id} className={`rounded-full border px-2.5 py-1 ${couleur}`}>
            {s.etape} · {dateCourte(s.date_prevue)} · {s.date_faite ? "fait" : e.texte}
          </span>
        );
      })}
    </div>
  );
}

function PlanAction({
  objectif,
  actions,
  lectureSeule,
  lancer,
  ouvert = false,
}: {
  objectif: Objectif;
  actions: ActionObjectif[];
  lectureSeule: boolean;
  lancer: (f: () => Promise<{ ok: true } | { ok: false; error: string }>) => void;
  ouvert?: boolean;
}) {
  const [visible, setVisible] = useState(ouvert);
  const [action, setAction] = useState("");
  const [quand, setQuand] = useState("");
  if (lectureSeule && actions.length === 0) return null;
  const faites = actions.filter((a) => a.fait).length;
  return (
    <div className="mt-3">
      <button onClick={() => setVisible((v) => !v)} className="flex items-center gap-1 text-xs font-bold text-muted">
        {visible ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Plan d&apos;action ({faites}/{actions.length})
      </button>
      {visible && (
        <div className="mt-2 flex flex-col gap-1.5">
          {actions.map((a) => (
            <div key={a.id} className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={a.fait}
                disabled={lectureSeule}
                onChange={(e) => lancer(() => basculerAction(a.id, e.target.checked))}
                className="mt-1 h-4 w-4 accent-[var(--color-gold)]"
              />
              <span className={a.fait ? "text-muted line-through" : ""}>
                {a.action}
                {a.pour_quand && <span className="ml-1 text-xs text-muted">({a.pour_quand})</span>}
              </span>
              {!lectureSeule && (
                <button aria-label="Supprimer l'action" onClick={() => lancer(() => supprimerAction(a.id))} className="ml-auto text-muted">
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
          {!lectureSeule && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Nouvelle action" maxLength={600} className={`${champ} flex-1`} />
              <input value={quand} onChange={(e) => setQuand(e.target.value)} placeholder="Pour quand ?" maxLength={200} className={`${champ} w-40`} />
              <button
                onClick={() => {
                  if (!action.trim()) return;
                  lancer(() => ajouterAction(objectif.id, action, quand));
                  setAction("");
                  setQuand("");
                }}
                className="rounded-lg bg-gold px-3 text-sm font-bold text-night"
              >
                Ajouter
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CarteObjectif({
  objectif: o,
  lectureSeule,
  actions,
  avance,
  auto,
  lancer,
  modifier,
}: {
  objectif: Objectif;
  lectureSeule: boolean;
  actions: ActionObjectif[];
  avance: boolean;
  auto: Automatique;
  lancer: (f: () => Promise<{ ok: true } | { ok: false; error: string }>) => void;
  modifier: () => void;
}) {
  const prive = o.categorie === "prive";
  // Indicateur automatique : seulement quand le CRM sait le mesurer et qu'une cible existe.
  const valeurAuto = o.indicateur === "unites" ? auto.unites : o.indicateur === "collabs" ? auto.collabs : null;
  const automatique = valeurAuto !== null && o.cible !== null && o.cible > 0;
  const pourcent = automatique ? Math.min(100, Math.round(((valeurAuto as number) / (o.cible as number)) * 100)) : 0;

  if (o.a_saisir) {
    return (
      <div className={`${carte} flex items-center gap-2 text-sm`}>
        <Lock size={14} className="flex-shrink-0 text-gold-light" />
        <span className="text-ink">{o.texte}</span>
        {!lectureSeule && (
          <button onClick={modifier} className="ml-auto rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-night">
            Le saisir
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={carte}>
      <div className="flex items-start gap-2">
        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-bold text-muted">n°{o.numero}</span>
        <p className="flex-1 text-sm font-bold text-ink">{o.texte}</p>
        <span className={`flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${prive ? "bg-night text-gold-light" : "border border-line text-muted"}`}>
          {prive && <Lock size={10} />} {CATEGORIES.find((c) => c.id === (o.categorie as Categorie))?.label}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted">
        {o.date_limite && <span>Échéance : {dateCourte(o.date_limite)}</span>}
        {o.recurrence && <span>Rythme : {o.recurrence === "jour" ? "chaque jour" : o.recurrence === "semaine" ? "chaque semaine" : o.recurrence === "mois" ? "chaque mois" : "chaque trimestre"}</span>}
        {o.statut !== "en_cours" && <span className="font-bold text-ink">{o.statut === "atteint" ? "Atteint ✓" : o.statut === "abandonne" ? "Abandonné" : "Revu"}</span>}
      </div>
      {automatique ? (
        <div className="mt-2">
          <div className="h-2 overflow-hidden rounded-full bg-card-alt">
            <div className="h-full rounded-full bg-gold" style={{ width: `${pourcent}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {valeurAuto} / {o.cible} {o.indicateur === "unites" ? "unités ce mois (calcul automatique)" : "collaborateurs en direct (calcul automatique)"}
          </div>
        </div>
      ) : (
        <label className="mt-2 flex items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={avance}
            disabled={lectureSeule}
            onChange={(e) => lancer(() => avanceCeMois(o.id, e.target.checked))}
            className="h-4 w-4 accent-[var(--color-gold)]"
          />
          Avancé ce mois-ci
        </label>
      )}
      {!lectureSeule && (
        <button onClick={modifier} className="mt-2 flex items-center gap-1 text-xs font-bold text-muted">
          <Pencil size={12} /> Modifier
        </button>
      )}
      <PlanAction objectif={o} actions={actions} lectureSeule={lectureSeule} lancer={lancer} />
    </div>
  );
}

function Formulaire({
  valeurs,
  annuler,
  enregistrer,
  supprimer,
}: {
  valeurs: ObjectifSaisie & { numeroAffiche: number };
  annuler: () => void;
  enregistrer: (v: ObjectifSaisie) => void;
  supprimer?: () => void;
}) {
  const [v, setV] = useState(valeurs);
  const maj = <K extends keyof ObjectifSaisie>(k: K, val: ObjectifSaisie[K]) => setV((x) => ({ ...x, [k]: val }));
  const sensible = /ch[oô]mage|cr[ée]dit|sant[ée]|enfant|dette|maladie/i.test(v.texte) && v.categorie !== "prive";
  return (
    <div className={`${carte} mb-4 border-gold`}>
      <div className="text-sm font-bold text-ink">{v.id ? `Modifier l'objectif n°${v.numeroAffiche}` : "Nouvel objectif"}</div>
      <div className="mt-2 flex flex-col gap-2">
        <label className="text-xs text-muted">
          Mon objectif, au présent (« Le 9 janvier, j&apos;ai… »)
          <textarea value={v.texte} onChange={(e) => maj("texte", e.target.value)} rows={2} maxLength={1500} className={`${champ} mt-1`} />
        </label>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => maj("categorie", c.id)}
              className={`rounded-full border px-3 py-1.5 ${v.categorie === c.id ? "border-gold bg-gold text-night" : "border-line text-muted"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted">{CATEGORIES.find((c) => c.id === v.categorie)?.aide}</p>
        {sensible && <p className="rounded-lg border border-gold px-2.5 py-1.5 text-[11px] text-gold-light">Chômage, crédits, santé ou enfants : choisis « Privé ».</p>}
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="text-xs text-muted">
            Date limite
            <input type="date" value={v.date_limite ?? ""} onChange={(e) => maj("date_limite", e.target.value || null)} className={`${champ} mt-1`} />
          </label>
          <label className="text-xs text-muted">
            Ce que je mesure
            <select value={v.indicateur ?? ""} onChange={(e) => maj("indicateur", e.target.value || null)} className={`${champ} mt-1`}>
              <option value="">Déclaratif (case du mois)</option>
              {INDICATEURS.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Cible chiffrée
            <input
              type="number"
              inputMode="decimal"
              value={v.cible ?? ""}
              onChange={(e) => maj("cible", e.target.value === "" ? null : Number(e.target.value))}
              className={`${champ} mt-1`}
            />
          </label>
        </div>
        <label className="text-xs text-muted">
          Pourquoi c&apos;est important
          <textarea value={v.pourquoi ?? ""} onChange={(e) => maj("pourquoi", e.target.value)} rows={2} maxLength={1500} className={`${champ} mt-1`} />
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-muted">
            Ma première action
            <input value={v.premiere_action ?? ""} onChange={(e) => maj("premiere_action", e.target.value)} maxLength={1000} className={`${champ} mt-1`} />
          </label>
          <label className="text-xs text-muted">
            Mon action du jour
            <input value={v.action_du_jour ?? ""} onChange={(e) => maj("action_du_jour", e.target.value)} maxLength={1000} className={`${champ} mt-1`} />
          </label>
        </div>
        <label className="text-xs text-muted">
          Mes obstacles, et comment je les lève
          <textarea value={v.obstacles ?? ""} onChange={(e) => maj("obstacles", e.target.value)} rows={2} maxLength={1500} className={`${champ} mt-1`} />
        </label>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={v.est_principal} onChange={(e) => maj("est_principal", e.target.checked)} className="h-4 w-4 accent-[var(--color-gold)]" />
            C&apos;est mon objectif principal (la baguette magique)
          </label>
          {v.id && (
            <select value={v.statut} onChange={(e) => maj("statut", e.target.value)} className={`${champ} w-auto`}>
              <option value="en_cours">En cours</option>
              <option value="atteint">Atteint</option>
              <option value="revu">Revu</option>
              <option value="abandonne">Abandonné</option>
            </select>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
        <button onClick={() => enregistrer(v)} className="rounded-full bg-gold px-4 py-2 text-night">
          Enregistrer
        </button>
        <button onClick={annuler} className="rounded-full border border-line px-4 py-2 text-ink">
          Annuler
        </button>
        {supprimer && (
          <button
            onClick={() => {
              if (confirm("Supprimer définitivement cet objectif et son plan d'action ?")) supprimer();
            }}
            className="ml-auto rounded-full border border-red px-4 py-2 text-red"
          >
            Supprimer
          </button>
        )}
      </div>
    </div>
  );
}
