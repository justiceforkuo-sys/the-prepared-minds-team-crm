// Bloc 12 : la route sur 12 mois. Fonctions pures (pas d'accès base) : les valeurs viennent des réglages
// (table objectifs_reglages, modifiable par Justice seule). Aucune cible ni paramètre n'est figé ici : les valeurs
// par défaut ci-dessous ne servent que si la table est injoignable, et restent alors « à valider ».
import { joursEntre, plusJours, type Objectif } from "@/lib/objectifs";

export interface Entonnoir {
  unites_par_contrat: number;
  dv1_par_contrat: number;
  taux_annulation: number;
  appels_par_dv1: number;
  jours_appels_semaine: number;
  semaines_par_mois: number;
  min_contrats_perso: number;
}

export interface Seuils {
  seuil_orange: number;
  fenetre_orange_semaines: number;
  ecart_alerte: number;
  fenetre_ecart_semaines: number;
  jours_sans_production: number;
  mots_temps: string[];
}

export interface CibleTrimestre {
  trimestre: string;
  texte: string;
  unites_mois: number | null;
  agrements_fsma: number | null;
  recrues: number | null;
}

export interface Reglages {
  entonnoir: Entonnoir;
  alertes: Seuils;
  cibles: CibleTrimestre[];
  valide: { entonnoir: boolean; alertes: boolean; cibles: boolean };
}

export const ENTONNOIR_SECOURS: Entonnoir = {
  unites_par_contrat: 77,
  dv1_par_contrat: 2,
  taux_annulation: 0.33,
  appels_par_dv1: 4,
  jours_appels_semaine: 5,
  semaines_par_mois: 4.3,
  min_contrats_perso: 5,
};

export const SEUILS_SECOURS: Seuils = {
  seuil_orange: 0.7,
  fenetre_orange_semaines: 2,
  ecart_alerte: 0.5,
  fenetre_ecart_semaines: 4,
  jours_sans_production: 30,
  mots_temps: ["job", "salarié", "emploi", "mi-temps", "temps plein"],
};

export interface Jalon {
  id: string;
  objectif_id: string;
  trimestre: string;
  date_jalon: string;
  libelle: string;
  cible: number | null;
  atteint_le: string | null;
  manuel: boolean;
}

export type ObjectifLite = Pick<Objectif, "id" | "collaborateur_id" | "numero" | "texte" | "date_limite" | "recurrence" | "categorie" | "est_principal" | "indicateur" | "cible" | "statut">;

export interface PeriodeOvb {
  period_month: string;
  start_date: string;
}

// ---------------------------------------------------------------- trimestres

export const TRIMESTRES = ["T4-2026", "T1-2027", "T2-2027", "T3-2027", "T4-2027"];

export function trimestreDe(iso: string): string {
  const m = Number(iso.slice(5, 7));
  return `T${Math.floor((m - 1) / 3) + 1}-${iso.slice(0, 4)}`;
}

export function libelleTrimestre(t: string): string {
  const [q, an] = t.split("-");
  const mois: Record<string, string> = { T1: "janv.–mars", T2: "avr.–juin", T3: "juil.–sept.", T4: "oct.–déc." };
  return `${q} ${an} (${mois[q] ?? ""})`;
}

/** Dernier jour du trimestre (ISO). */
export function finTrimestre(t: string): string {
  const [q, an] = t.split("-");
  const fin: Record<string, string> = { T1: "03-31", T2: "06-30", T3: "09-30", T4: "12-31" };
  return `${an}-${fin[q]}`;
}

/** Mois OVB (période de production) d'une date : même règle que ovb_period_for_date(). */
export function periodeDe(periodes: PeriodeOvb[], iso: string): string {
  let cle = iso.slice(0, 7);
  let meilleur = "";
  for (const p of periodes) if (p.start_date <= iso && p.start_date > meilleur) {
    meilleur = p.start_date;
    cle = p.period_month;
  }
  return cle;
}

export function debutPeriode(periodes: PeriodeOvb[], cle: string): string {
  return periodes.find((p) => p.period_month === cle)?.start_date ?? `${cle}-01`;
}

// ---------------------------------------------------------------- calcul à l'envers

export interface Rebours {
  contrats: number;
  dv1Mois: number;
  dv1TenusSemaine: number;
  dv1PlanifiesSemaine: number;
  appelsSemaine: number;
  appelsJour: number;
}

/**
 * unités visées / mois ÷ unités par contrat → contrats ; × DV1 par contrat → DV1 tenus / mois ; ÷ semaines par mois → par semaine ;
 * ÷ (1 − taux d'annulation) → DV1 à planifier ; × appels par DV1 fixé → appels / semaine ; ÷ jours d'appels → appels / jour.
 */
export function calculRebours(unitesMois: number, p: Entonnoir): Rebours {
  const garde = Math.min(0.9, Math.max(0, p.taux_annulation));
  const contrats = unitesMois / Math.max(1, p.unites_par_contrat);
  const dv1Mois = contrats * p.dv1_par_contrat;
  const dv1TenusSemaine = dv1Mois / Math.max(0.1, p.semaines_par_mois);
  const dv1PlanifiesSemaine = dv1TenusSemaine / (1 - garde);
  const appelsSemaine = dv1PlanifiesSemaine * p.appels_par_dv1;
  const appelsJour = appelsSemaine / Math.max(1, p.jours_appels_semaine);
  return { contrats, dv1Mois, dv1TenusSemaine, dv1PlanifiesSemaine, appelsSemaine, appelsJour };
}

export interface ParametresPerso {
  parametres: Entonnoir;
  source: "equipe" | "perso_90j" | "manuel";
}

/**
 * Paramètres d'une personne : ligne « manuel » si elle existe ; sinon, dès qu'elle a assez de contrats sur 90 jours,
 * ses propres unités par contrat ; sinon les valeurs d'équipe des réglages.
 */
export function parametresPour(
  base: Entonnoir,
  manuel: Partial<Entonnoir> & { source?: string } | null,
  contrats90: number,
  unites90: number,
): ParametresPerso {
  if (manuel && manuel.source === "manuel") {
    return { parametres: { ...base, ...manuel }, source: "manuel" };
  }
  if (contrats90 >= base.min_contrats_perso && unites90 > 0) {
    return { parametres: { ...base, unites_par_contrat: unites90 / contrats90 }, source: "perso_90j" };
  }
  return { parametres: base, source: "equipe" };
}

/**
 * Unités visées par mois pour une personne, à partir de ses objectifs en unités encore en cours.
 * Récurrent mensuel : la cible. Avec une date limite : le reste à faire (cible − unités de la période) étalé sur les mois restants
 * (au moins un mois). C'est une estimation : elle s'affiche comme telle.
 */
export function unitesMoisVisees(objectifs: ObjectifLite[], unitesPeriodeCourante: number, aujourdhui: string): { unites: number; objectif: ObjectifLite } | null {
  const candidats = objectifs
    .filter((o) => o.indicateur === "unites" && o.cible && o.cible > 0 && o.statut === "en_cours")
    .sort((a, b) => Number(b.est_principal) - Number(a.est_principal) || a.numero - b.numero);
  const o = candidats[0];
  if (!o) return null;
  if (o.recurrence === "mois" || !o.date_limite) return { unites: o.cible as number, objectif: o };
  const restant = Math.max(0, (o.cible as number) - unitesPeriodeCourante);
  const mois = Math.max(1, joursEntre(aujourdhui, o.date_limite) / 30.4);
  return { unites: restant / mois, objectif: o };
}

// ---------------------------------------------------------------- jalons

/** Un jalon est manuel s'il est marqué ainsi, ou s'il touche au FA ou au FT2 (critères pas encore vérifiés : jamais coché tout seul). */
export function jalonManuel(j: Jalon, o: Pick<ObjectifLite, "texte">): boolean {
  return j.manuel || /\b(FA|FT2)\b/i.test(`${j.libelle} ${o.texte}`);
}

export interface ContextePerso {
  /** unités par mois OVB ('YYYY-MM') */
  unites: Record<string, number>;
  /** collaborateurs actifs en direct */
  directs: number;
}

export interface EtatJalon {
  atteint: boolean;
  /** coché par le CRM (indicateur) et non à la main */
  auto: boolean;
  /** le CRM sait mesurer ce jalon tout seul (unités par mois, collaborateurs en direct), hors FA et FT2 */
  capable: boolean;
  /** marqué manuel, ou touche au FA / FT2 */
  manuel: boolean;
  depasse: boolean;
}

export function etatJalon(j: Jalon, o: ObjectifLite, ctx: ContextePerso, periodes: PeriodeOvb[], aujourdhui: string): EtatJalon {
  const manuel = jalonManuel(j, o);
  const depassePossible = j.date_jalon < aujourdhui;
  const capable = !manuel && j.cible !== null && ((o.indicateur === "unites" && o.recurrence === "mois") || o.indicateur === "collabs");
  if (j.atteint_le) return { atteint: true, auto: false, capable, manuel, depasse: false };
  if (capable) {
    if (o.indicateur === "unites") {
      const cle = periodeDe(periodes, j.date_jalon);
      const commence = debutPeriode(periodes, cle) <= aujourdhui;
      if (commence && (ctx.unites[cle] ?? 0) >= (j.cible as number)) return { atteint: true, auto: true, capable, manuel, depasse: false };
    } else if (ctx.directs >= (j.cible as number)) {
      return { atteint: true, auto: true, capable, manuel, depasse: false };
    }
  }
  return { atteint: false, auto: false, capable, manuel, depasse: depassePossible };
}

// ---------------------------------------------------------------- rythme et couleur

export type Couleur = "vert" | "orange" | "rouge" | "inconnu";

export interface Rythme {
  /** DV planifiés par semaine, moyenne réelle sur la fenêtre */
  reel: number;
  requis: number;
  ratio: number;
}

export function ratioRythme(dvPlanifiesFenetre: number, semaines: number, requisSemaine: number): Rythme {
  const reel = dvPlanifiesFenetre / Math.max(1, semaines);
  return { reel, requis: requisSemaine, ratio: requisSemaine > 0 ? reel / requisSemaine : 1 };
}

/** vert = à l'heure · orange = sous le seuil sur la fenêtre courte · rouge = au moins un jalon dépassé et non atteint. */
export function couleurAvecSeuil(jalonDepasse: boolean, ratioCourt: number | null, seuilOrange: number): Couleur {
  if (jalonDepasse) return "rouge";
  if (ratioCourt === null) return "inconnu";
  return ratioCourt < seuilOrange ? "orange" : "vert";
}

export const nombre = (n: number, decimales = 0) => n.toLocaleString("fr-BE", { maximumFractionDigits: decimales, minimumFractionDigits: 0 });

/** Début d'une fenêtre de N semaines qui se termine aujourd'hui (incluse). */
export function debutFenetre(aujourdhui: string, semaines: number): string {
  return plusJours(aujourdhui, -(semaines * 7 - 1));
}
