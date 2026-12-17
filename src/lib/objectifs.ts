// Suivi des objectifs (devoir « Mes 10 objectifs à 12 mois »).
// Trois niveaux de confidentialité : pro (équipe et mentor), perso (mentor), privé (la personne seule).

export type Categorie = "pro" | "perso" | "prive";
export type Indicateur = "unites" | "rdv" | "recos" | "fsma" | "collabs" | "revenus";
export type Statut = "en_cours" | "atteint" | "abandonne" | "revu";
export type Recurrence = "jour" | "semaine" | "mois" | "trimestre";

export interface Objectif {
  id: string;
  collaborateur_id: string;
  numero: number;
  texte: string;
  date_limite: string | null;
  recurrence: Recurrence | null;
  categorie: Categorie;
  est_principal: boolean;
  pourquoi: string | null;
  premiere_action: string | null;
  action_du_jour: string | null;
  obstacles: string | null;
  indicateur: Indicateur | null;
  cible: number | null;
  statut: Statut;
  a_saisir: boolean;
}

export interface ActionObjectif {
  id: string;
  objectif_id: string;
  ordre: number | null;
  action: string;
  pour_quand: string | null;
  fait: boolean;
}

export interface Suivi {
  id: string;
  objectif_id: string;
  etape: "J+1" | "J+7" | "J+30";
  date_prevue: string;
  date_faite: string | null;
  note: string | null;
  changement_plan: string | null;
}

/** Résumé d'un objectif privé pour le mentor : seulement le numéro et « avancé ce mois-ci ». */
export interface PriveResume {
  objectif_id: string;
  collaborateur_id: string;
  numero: number;
  a_saisir: boolean;
  avance: boolean;
}

export const OBJECTIF_COLONNES =
  "id, collaborateur_id, numero, texte, date_limite, recurrence, categorie, est_principal, pourquoi, premiere_action, action_du_jour, obstacles, indicateur, cible, statut, a_saisir";

export const CATEGORIES: { id: Categorie; label: string; aide: string }[] = [
  { id: "pro", label: "Pro (OVB)", aide: "Visible par ton mentor et Justice." },
  { id: "perso", label: "Perso", aide: "Visible par ton mentor." },
  { id: "prive", label: "Privé", aide: "Visible par toi seul : ton mentor voit seulement « avancé oui/non »." },
];

export const INDICATEURS: { id: Indicateur; label: string }[] = [
  { id: "unites", label: "Unités / points" },
  { id: "rdv", label: "RDV / DV clients" },
  { id: "recos", label: "Recommandations" },
  { id: "fsma", label: "Modules FSMA" },
  { id: "collabs", label: "Collaborateurs en direct" },
  { id: "revenus", label: "Revenus" },
];

export const QUESTIONS_SUIVI = [
  "As-tu fait ta première action ?",
  "Ton action du jour est-elle tenue chaque jour ?",
  "Quels obstacles as-tu rencontrés, et que fais-tu pour les lever ?",
];

const MS_JOUR = 86400000;

/** Nombre de jours entre deux dates ISO (positif si « vers » est après « de »). */
export function joursEntre(de: string, vers: string): number {
  return Math.round((Date.parse(`${vers}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / MS_JOUR);
}

export function plusJours(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T12:00:00Z`) + n * MS_JOUR).toISOString().slice(0, 10);
}

/** Série de jours consécutifs « Fait » qui se termine aujourd'hui (ou hier : la journée n'est pas finie). */
export function serieDeJours(jours: string[], aujourdhui: string): number {
  const faits = new Set(jours);
  let courant = faits.has(aujourdhui) ? aujourdhui : plusJours(aujourdhui, -1);
  let n = 0;
  while (faits.has(courant)) {
    n++;
    courant = plusJours(courant, -1);
  }
  return n;
}

export function dateCourte(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-BE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Libellé d'une échéance de suivi par rapport à aujourd'hui. */
export function echeanceSuivi(datePrevue: string, aujourdhui: string): { texte: string; retard: boolean } {
  const d = joursEntre(aujourdhui, datePrevue);
  if (d < 0) return { texte: `en retard de ${-d} jour${d === -1 ? "" : "s"}`, retard: true };
  if (d === 0) return { texte: "dû aujourd'hui", retard: false };
  if (d === 1) return { texte: "demain", retard: false };
  return { texte: `dans ${d} jours`, retard: false };
}
