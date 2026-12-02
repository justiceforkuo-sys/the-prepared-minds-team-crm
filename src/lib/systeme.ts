// « Mon système » : plan de travail de décembre 2026 d'une collaboratrice. Contenu fixe + règles de calcul, partagés par la page et les actions.

export function peutVoirSysteme(personne: { slug: string | null }): boolean {
  return personne.slug === "julie";
}

export const OBJECTIF_APPELS_SEMAINE = 15;
export const OBJECTIF_FSMA_SEMAINE = 2;

export const OBJECTIFS: { titre: string; texte: string }[] = [
  { titre: "Appeler", texte: "3 appels minimum chaque jour de semaine, soit 15 par semaine." },
  { titre: "Rencontrer", texte: "3 à 4 rendez-vous chaque lundi, plus tes blocs du mardi, du mercredi et du jeudi." },
  { titre: "Te former", texte: "Avancer dans tes modules FSMA, 2 séances par semaine." },
  { titre: "Mesurer", texte: "Remplir ton rapport chaque soir, pour savoir à tout moment où tu en es." },
];

/** Les semaines du plan : du lundi 7 au jeudi 31 décembre 2026, sauf le 25. */
export const SEMAINES: { titre: string; jours: string[] }[] = [
  { titre: "Semaine 1", jours: ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"] },
  { titre: "Semaine 2", jours: ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"] },
  { titre: "Semaine 3", jours: ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"] },
  { titre: "Semaine 4", jours: ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"] },
];
export const JOURS_PLAN = SEMAINES.flatMap((s) => s.jours);

export type ChampNombre = "appels" | "rdv_fixes" | "rdv_faits" | "rdv_annules" | "recos" | "fsma";
export const CHAMPS_NOMBRE: { id: ChampNombre; label: string }[] = [
  { id: "appels", label: "Appels" },
  { id: "rdv_fixes", label: "RDV fixés" },
  { id: "rdv_faits", label: "RDV faits" },
  { id: "rdv_annules", label: "RDV annulés" },
  { id: "recos", label: "Recos prises" },
  { id: "fsma", label: "FSMA (modules)" },
];

export interface LigneSysteme {
  jour: string;
  appels: number | null;
  rdv_fixes: number | null;
  rdv_faits: number | null;
  rdv_annules: number | null;
  recos: number | null;
  fsma: number | null;
  marche: string | null;
  ameliorer: string | null;
}

export function totalSemaine(lignes: Map<string, LigneSysteme>, jours: string[], champ: ChampNombre): number {
  return jours.reduce((s, j) => s + (lignes.get(j)?.[champ] ?? 0), 0);
}

/** Semaine type : une ligne par plage horaire, de lundi à dimanche. */
export const SEMAINE_TYPE: { heure: string; jours: string[] }[] = [
  { heure: "7h-8h", jours: Array(7).fill("Réveil + lecture") },
  { heure: "8h-9h", jours: [...Array(5).fill("CRM + 3 appels"), "", ""] },
  { heure: "9h-10h", jours: [...Array(5).fill("Planification"), "", ""] },
  { heure: "10h-12h", jours: ["Rendez-vous (10h-12h30)", "", "", "", "", "Meeting Futurs Leaders (10h-14h)", "FSMA"] },
  { heure: "11h30-16h", jours: ["", "Shift", "Shift", "Shift", "Shift", "", ""] },
  { heure: "13h30-17h30", jours: ["Rendez-vous", "", "", "", "", "", ""] },
  { heure: "16h-19h", jours: ["Bilan de la semaine (18h-18h45)", "FSMA (16h30-18h30)", "Rendez-vous (17h-19h)", "Rendez-vous (17h-19h)", "Off dès 16h", "Shift du soir (17h15-23h)", "Shift du soir (17h-21h)"] },
  { heure: "19h-21h", jours: ["Coaching Team Obstiné (18h45-20h15)", "Rendez-vous (19h-20h30)", "", "Meeting OVB (19h30-21h)", "Soirée libre", "", ""] },
  { heure: "20h30-21h", jours: ["Lecture + rapport", "Lecture + rapport", "Lecture + rapport", "Lecture + rapport (21h-21h30)", "Lecture + rapport", "", ""] },
  { heure: "21h30", jours: [...Array(5).fill("Au lit"), "", ""] },
];
export const JOURS_SEMAINE = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export const RITUELS: { titre: string; points: string[] }[] = [
  { titre: "8h-9h : CRM + appels", points: ["Encode dans le CRM tes nouveaux contacts de la veille.", "Passe tes appels : 3 minimum. Un appel sans réponse compte aussi.", "Note chaque appel dans le CRM avant de passer au suivant."] },
  { titre: "9h-10h : planification", points: ["Regarde tes rendez-vous du jour et prépare chacun.", "Liste tes relances et tes rappels.", "Toute recommandation reçue est contactée dans les 24 à 48 h."] },
  { titre: "Pendant tes blocs de rendez-vous", points: ["Les blocs sont en « disponible » : on peut te placer des rendez-vous dessus via ton calendrier.", "Termine chaque entretien en demandant des recommandations."] },
  { titre: "Lundi, 18h-18h45 : bilan de la semaine", points: ["Encode les rendez-vous du jour dans le CRM.", "Cale tes rendez-vous du reste de la semaine."] },
  { titre: "20h30 : fin d'activité", points: ["15 minutes de lecture.", "15 minutes de rapport : remplis la ligne du jour dans « Mon suivi ».", "21h30 : au lit. Ta journée de demain se gagne ce soir."] },
];

export const JALONS: { phase: string; items: { id: string; texte: string }[] }[] = [
  {
    phase: "Avant le lundi 7 décembre",
    items: [
      { id: "guide", texte: "Lire le guide du CRM (section onboarding)" },
      { id: "whatsapp", texte: "Installer WhatsApp sur ton PC" },
      { id: "contacts", texte: "Mettre tous tes contacts dans le CRM : sans eux, ton premier lundi est vide" },
      { id: "momentum", texte: "Samedi 5 décembre : journée de lancement (Momentum Day)" },
    ],
  },
  {
    phase: "Semaine du 7 décembre",
    items: [
      { id: "lundi7", texte: "Lundi 7 : premier jour fort, 3 à 4 rendez-vous" },
      { id: "appels15", texte: "15 appels dans la semaine" },
      { id: "fsma2", texte: "2 séances FSMA faites" },
      { id: "futurs12", texte: "Samedi 12 : formation Futurs Leaders (10h-14h)" },
    ],
  },
  {
    phase: "D'ici le 31 décembre",
    items: [
      { id: "rapports4", texte: "4 semaines complètes de rapports remplis" },
      { id: "victoire", texte: "Une première victoire : un premier contrat ou une première recommandation transformée en rendez-vous" },
      { id: "fsma_exam", texte: "Modules FSMA avancés, avec une date d'examen en vue" },
    ],
  },
];
export const JALONS_IDS = JALONS.flatMap((p) => p.items.map((i) => i.id));

export const REGLES: string[] = [
  "Je protège avant de vendre. On écoute d'abord la situation de la personne, la solution vient après.",
  "Recommandation reçue = contact sous 24 à 48 h. Un message d'abord, puis un appel 24 h plus tard s'il n'y a pas de réponse.",
  "Chaque entretien se termine par une demande de recommandations.",
  "Le CRM est ta mémoire. Ce qui n'est pas encodé n'existe pas.",
  "Tes liens à toi. Dans tes messages aux clients, tu utilises tes propres liens OVB, jamais ceux de quelqu'un d'autre.",
];

export const LIRE_AGENDA: string[] = [
  "Blocs en « disponible » (planification, CRM, rendez-vous, FSMA) : on peut te placer un rendez-vous dessus via ton calendrier.",
  "Blocs en « occupé » (fin d'activité, rapport, au lit, vendredi soir) : personne ne peut te réserver.",
  "Un rappel s'affiche avant chaque bloc de travail.",
];
