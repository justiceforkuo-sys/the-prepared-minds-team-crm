// « Mon plan » : plan d'attaque Jim Rohn (28/11/2026). Logique pure, partagée par la page et Aujourd'hui.
// Réservé à une seule personne pour le moment ; les textes personnels vivent en base, pas dans le code.

export function peutVoirPlanPerso(personne: { slug: string | null }): boolean {
  return personne.slug === "justice";
}

/** Premier jour du plan sur 90 jours. */
export const DEBUT_PLAN = "2026-11-30";

export type Valeur = Record<string, string | number | boolean>;
export type Donnees = Record<string, Valeur>;

export const RITUELS_JOUR: { id: string; court: string; titre: string; detail: string; duree: string }[] = [
  { id: "audio", court: "Audio", titre: "Audio Jim Rohn ou Brian Tracy", detail: "Le matin, pendant le sport.", duree: "30 min" },
  { id: "sport", court: "Sport", titre: "Sport", detail: "Les petites disciplines préparent les grandes.", duree: "" },
  { id: "lecture", court: "Lecture", titre: "Lecture, sans exception", detail: "Saute un repas, pas tes 30 minutes.", duree: "30 min" },
  { id: "priere", court: "Prière", titre: "Temps de prière", detail: "", duree: "" },
  { id: "idee", court: "Idée", titre: "Une idée capturée", detail: "", duree: "" },
  { id: "journal", court: "Journal", titre: "Journal du soir", detail: "3 indices observés et ce que j'ai semé.", duree: "10 min" },
];

export const MALADIES: { id: string; nom: string; signal: string; remede: string }[] = [
  { id: "negligence", nom: "Négligence", signal: "Une reco pas rappelée, un dossier pas relancé", remede: "Règle des 24-48 h, suivi des dossiers chaque jour" },
  { id: "indifference", nom: "Indifférence", signal: "Je fais « correct », sans feu", remede: "Tout donner dans ce que je fais, choisir une direction et foncer" },
  { id: "doute", nom: "Doute de soi", signal: "« Est-ce que je peux vraiment ? »", remede: "Relire mes victoires dans le journal, devenir un croyant" },
  { id: "inquietude", nom: "Inquiétude", signal: "Je rumine la nuit", remede: "L'abandonner : écrire, prier, agir sur ce que je contrôle" },
  { id: "prudence", nom: "Excès de prudence", signal: "« Et si ça rate ? »", remede: "Tout est risqué ; ne pas essayer coûte plus cher" },
  { id: "pessimisme", nom: "Pessimisme", signal: "Je cherche d'abord ce qui cloche", remede: "Chercher ce qui va, la vertu avant la faute" },
  { id: "plainte", nom: "Plainte", signal: "Je râle sur la lenteur d'un partenaire", remede: "5 minutes de plainte = 5 minutes perdues ; mon système me protège" },
];

export const SEMENCES: { id: string; label: string }[] = [
  { id: "recos", label: "Recommandations demandées" },
  { id: "structures", label: "Structures contactées" },
  { id: "posts", label: "Posts LinkedIn" },
  { id: "recrues", label: "Nouvelles recrues approchées" },
];

export const QUATRE_QUESTIONS = "Pourquoi ? Pourquoi pas ? Pourquoi pas moi ? Pourquoi pas maintenant ?";

export const JALONS: { phase: string; periode: string; items: { id: string; texte: string; echeance?: string }[] }[] = [
  {
    phase: "Jours 1 à 30 : incarner",
    periode: "30 nov. → 29 déc. 2026",
    items: [
      { id: "lecture30", texte: "Lecture 30 min et journal du soir : 30 jours sur 30", echeance: "2026-12-29" },
      { id: "raisons", texte: "Liste des raisons et réponses « allumé / éteint » écrites", echeance: "2026-12-06" },
      { id: "gameplan6", texte: "Game plan sur 6 mois écrit", echeance: "2026-12-13" },
      { id: "diner1", texte: "Premier dîner d'écoute réservé", echeance: "2026-12-31" },
      { id: "moments", texte: "Mes 4 moments écrits (j'en ai assez, décision, désir, je le ferai)" },
      { id: "futurleader", texte: "Formation Futur Leader : glisser « Qu'est-ce que tu deviens ici ? »", echeance: "2026-12-12" },
    ],
  },
  {
    phase: "Jours 31 à 60 : transmettre",
    periode: "30 déc. → 28 janv. 2027",
    items: [
      { id: "formation", texte: "Formation team « Ce que tu deviens ici » (13 janv., à confirmer)", echeance: "2027-01-13" },
      { id: "repartent", texte: "Chaque membre de la team directe a son game plan sur 14 jours et sa liste de raisons" },
      { id: "mentors", texte: "Suivi des mentors : J+1, J+7, J+30" },
      { id: "diner2", texte: "Deuxième dîner d'écoute", echeance: "2027-01-28" },
    ],
  },
  {
    phase: "Jours 61 à 90 : mesurer et ajuster",
    periode: "29 janv. → 27 févr. 2027",
    items: [
      { id: "bilan", texte: "Bilan : lecture tenue ? semence tenue ? quelle maladie revient ?", echeance: "2027-02-27" },
      { id: "bilanteam", texte: "Bilan team : game plans tenus, avancée vers FT2 ou l'agrément FSMA", echeance: "2027-02-27" },
      { id: "gameplanneuf", texte: "Nouveau game plan sur 6 mois si le premier n'était pas assez massif" },
    ],
  },
];

export const FORMATION_BLOCS: { horaire: string; bloc: string; contenu: string; atelier: string }[] = [
  { horaire: "0:00 – 0:10", bloc: "Accueil", contenu: "La question n'est pas ce que tu gagnes ici, c'est ce que tu deviens ici.", atelier: "Chacun écrit en une phrase ce qu'il veut devenir dans 12 mois." },
  { horaire: "0:10 – 0:35", bloc: "Trouve comment ça marche", contenu: "Lire 30 min par jour, écouter, observer. « L'effet cumulé » comme livre fondateur.", atelier: "Chacun choisit son livre du mois et un top performer à observer." },
  { horaire: "0:35 – 0:55", bloc: "Les lois de base", contenu: "Loi de l'usage ; semer et récolter, en 7 points.", atelier: "« Ma semence de la semaine » : RDV DV, recos demandées, heures d'étude FSMA." },
  { horaire: "0:55 – 1:05", bloc: "Pause", contenu: "", atelier: "" },
  { horaire: "1:05 – 1:30", bloc: "Les objectifs", contenu: "Assez de raisons, tout devient possible. Long terme et court terme, trois catégories.", atelier: "Fiche : 3 raisons, 1 rêve, 3 objectifs de confiance sur 14 jours vers FT2 et FSMA." },
  { horaire: "1:30 – 1:50", bloc: "Les maladies de l'attitude", contenu: "Négligence, indifférence, doute, inquiétude, excès de prudence, pessimisme, plainte.", atelier: "En trios : chacun nomme sa maladie principale, les deux autres proposent un remède." },
  { horaire: "1:50 – 2:00", bloc: "Engagement", contenu: QUATRE_QUESTIONS, atelier: "Chacun lit son engagement à voix haute, le mentor le prend en photo." },
];

/** Lundi (YYYY-MM-DD) de la semaine d'une date. */
export function lundiDe(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function plusJours(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Jour du plan (1 à 90) ; 0 avant le départ. */
export function jourDuPlan(aujourdhui: string): number {
  const n = Math.round((Date.parse(aujourdhui) - Date.parse(DEBUT_PLAN)) / 86400000) + 1;
  return n < 1 ? 0 : n;
}

export function rituelsFaits(jour: Valeur | undefined): number {
  return RITUELS_JOUR.filter((r) => jour?.[r.id] === true).length;
}

export interface Indicateurs {
  lecture: number;
  journal: number;
  semenceEcrite: boolean;
  semenceTenue: boolean;
  diners: number;
  pagesLivre: number;
}

/** Les cinq indicateurs : lecture, journal et semence sur la semaine ; dîners et pages sur le mois. */
export function indicateurs(donnees: Donnees, aujourdhui: string): Indicateurs {
  const lundi = lundiDe(aujourdhui);
  const jours = Array.from({ length: 7 }, (_, i) => donnees[`jour:${plusJours(lundi, i)}`]);
  const semaine = donnees[`semaine:${lundi}`] ?? {};
  const mois = aujourdhui.slice(0, 7);
  const pagesLivre = Object.entries(donnees)
    .filter(([cle]) => cle.startsWith(`semaine:${mois}`))
    .reduce((s, [, v]) => s + (Number(v.pages) || 0), 0);
  return {
    lecture: jours.filter((j) => j?.lecture === true).length,
    journal: jours.filter((j) => j?.journal === true).length,
    semenceEcrite: semaine.semence_ecrite === true || SEMENCES.some((s) => Number(semaine[s.id]) > 0) || !!String(semaine.semence ?? "").trim(),
    semenceTenue: semaine.tenue === true,
    diners: donnees[`mois:${mois}`]?.diner === true ? 1 : 0,
    pagesLivre,
  };
}

/** Les rendez-vous hebdomadaires à cocher (vendredi et dimanche). */
export const RITUELS_SEMAINE: { id: string; jour: string; titre: string }[] = [
  { id: "chiffres", jour: "Ven.", titre: "Rituel des chiffres (les 5 indicateurs)" },
  { id: "miroir_fait", jour: "Ven.", titre: "Question du miroir" },
  { id: "autodiag", jour: "Ven.", titre: "Autodiagnostic des maladies de l'attitude" },
  { id: "tenue", jour: "Ven.", titre: "Semence de la semaine tenue" },
  { id: "gameplan", jour: "Dim.", titre: "Game plan de la semaine écrit" },
  { id: "semence_ecrite", jour: "Dim.", titre: "Semence de la semaine écrite" },
  { id: "vision_relue", jour: "Dim.", titre: "Vision à 5 ans relue" },
];

export const RITUELS_MOIS: { id: string; titre: string }[] = [
  { id: "diner_reserve", titre: "Dîner d'écoute réservé" },
  { id: "diner", titre: "Dîner d'écoute fait (2 h)" },
  { id: "inventaire", titre: "Inventaire de la loi de l'usage (20 min)" },
];

/** Raccourcis du journal : où ai-je observé un indice ? */
export const INDICES_OBSERVES: { id: string; label: string }[] = [
  { id: "ind_main", label: "Poignée de main, posture" },
  { id: "ind_ecoute", label: "Écoute, questions" },
  { id: "ind_closing", label: "Conclusion" },
  { id: "ind_relance", label: "Relance" },
];

/** Objectif de lecture sur 12 mois à partir du début du plan. */
export const OBJECTIF_LIVRES = 54;

/** Nombre de livres qu'il faudrait avoir terminés à cette date pour tenir le rythme. */
export function livresAttendus(aujourdhui: string): number {
  const jours = Math.min(365, Math.max(0, jourDuPlan(aujourdhui)));
  return Math.floor((OBJECTIF_LIVRES * jours) / 365);
}
