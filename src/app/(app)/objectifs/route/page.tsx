import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, mondayOf, toISO } from "@/lib/pilotage";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { joursEntre, plusJours } from "@/lib/objectifs";
import { TRIMESTRES, calculRebours, etatJalon, nombre, parametresPour, periodeDe, trimestreDe, unitesMoisVisees, type Entonnoir, type Jalon, type ObjectifLite } from "@/lib/route12";
import { chargerActivite, chargerDirects, chargerPeriodes, chargerProduction, chargerReglages, contextePerso, sommeDepuis } from "@/lib/route12-data";
import { OngletsObjectifs } from "../onglets";
import { CalculRebours } from "./calcul-rebours";
import { Frise, type JalonAffiche } from "./frise";

function Chiffre({ label, valeur, aide }: { label: string; valeur: string; aide?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-2.5">
      <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 text-lg font-bold text-ink">{valeur}</div>
      {aide && <div className="text-[10px] text-muted">{aide}</div>}
    </div>
  );
}

const COLONNES = "id, collaborateur_id, numero, texte, date_limite, recurrence, categorie, est_principal, indicateur, cible, statut";

export default async function RouteObjectifsPage({ searchParams }: { searchParams: Promise<{ de?: string }> }) {
  const me = await getCurrentPerson();
  if (!me) return null;
  const { de } = await searchParams;
  const cibleId = de && de !== me.id ? de : me.id;
  const autre = cibleId !== me.id;

  const supabase = (await createClient()) as unknown as SupabaseClient;
  const aujourdhui = toISO(brusselsNow());
  const lundi = toISO(mondayOf(brusselsNow()));

  const [reglages, periodes] = await Promise.all([chargerReglages(supabase), chargerPeriodes(supabase)]);
  // Uniquement les objectifs pro (la RLS écarte déjà les objectifs privés des autres).
  const { data: objData } = await supabase.from("objectifs").select(COLONNES).eq("collaborateur_id", cibleId).eq("categorie", "pro").eq("a_saisir", false).neq("statut", "abandonne").order("numero");
  const objectifs = (objData as ObjectifLite[] | null) ?? [];
  if (autre && objectifs.length === 0) notFound();

  let nom = me.name;
  if (autre) {
    const { data: p } = await (createServiceClient() as unknown as SupabaseClient).from("people").select("name").eq("id", cibleId).maybeSingle();
    nom = (p as { name: string } | null)?.name ?? "Collaborateur";
  }

  const ids = objectifs.map((o) => o.id);
  const [{ data: jData }, production, directs, activite, recos, { data: manuelData }] = await Promise.all([
    ids.length ? supabase.from("objectif_jalons").select("id, objectif_id, trimestre, date_jalon, libelle, cible, atteint_le, manuel").in("objectif_id", ids).order("date_jalon").limit(500) : { data: [] },
    chargerProduction([cibleId], periodes, aujourdhui),
    chargerDirects(),
    chargerActivite(cibleId, plusJours(aujourdhui, -35)),
    // Les recommandations sont un tableau personnel : seulement les siennes.
    autre ? { count: null } : supabase.from("recommandations").select("id", { count: "exact", head: true }).is("contact_date", null),
    supabase.from("entonnoir_parametres").select("*").eq("collaborateur_id", cibleId).maybeSingle(),
  ]);

  const ctx = contextePerso(production.get(cibleId), directs.get(cibleId) ?? 0);
  const jalons: JalonAffiche[] = ((jData as Jalon[] | null) ?? []).map((j) => {
    const o = objectifs.find((x) => x.id === j.objectif_id) as ObjectifLite;
    const e = etatJalon(j, o, ctx, periodes, aujourdhui);
    return { id: j.id, trimestre: j.trimestre, date: j.date_jalon, libelle: j.libelle, numero: o.numero, atteint: e.atteint, auto: e.auto, manuel: !e.capable, depasse: e.depasse };
  });

  const finSemaine = plusJours(lundi, 6);
  const dvPlanifies = sommeDepuis(activite.dvPlanifies, lundi, finSemaine);
  const dvRealises = sommeDepuis(activite.dvRealises, lundi, finSemaine);
  const appelsJoints = sommeDepuis(activite.appelsJoints, lundi, finSemaine);
  const appelsTotal = sommeDepuis(activite.appelsTotal, lundi, finSemaine);
  const recosAContacter = (recos as { count: number | null }).count;
  const periodeCourante = periodeDe(periodes, aujourdhui);

  // Calcul à l'envers : ce que demande l'objectif en unités, avec les paramètres de la personne.
  const prod = production.get(cibleId);
  const vise = unitesMoisVisees(objectifs, prod?.parPeriode[periodeCourante] ?? 0, aujourdhui);
  const { parametres, source } = parametresPour(reglages.entonnoir, (manuelData as (Partial<Entonnoir> & { source?: string }) | null) ?? null, prod?.contrats90 ?? 0, prod?.unites90 ?? 0);
  const rebours = vise ? calculRebours(vise.unites, parametres) : null;
  const sourceTexte =
    source === "manuel" ? "réglés à la main pour toi" : source === "perso_90j" ? `tes unités par contrat sur les 90 derniers jours (${nombre(parametres.unites_par_contrat, 1)} U), le reste vient de l'équipe` : "moyenne d'équipe des réglages (pas encore assez de contrats pour un calcul perso)";
  const joursEcoules = Math.min(reglages.entonnoir.jours_appels_semaine, Math.max(1, joursEntre(lundi, aujourdhui) + 1));
  const aPlanifier = rebours ? Math.ceil(rebours.dv1PlanifiesSemaine) : null;

  return (
    <div>
      <OngletsObjectifs me={me} actif="route" />
      <h2 className="font-serif text-xl font-semibold text-ink">{autre ? `Route 12 mois de ${nom}` : "Ma route 12 mois"}</h2>
      <p className="mb-4 mt-1 text-xs text-muted">
        Les jalons de tes objectifs pro, trimestre par trimestre. Vert : atteint · rouge : dépassé · les jalons FA et FT2 se cochent à la main (critères pas encore vérifiés).
      </p>

      {objectifs.length === 0 ? (
        <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">Aucun objectif pro pour l&apos;instant : ajoute-en un dans « Mes objectifs » pour voir ta route.</p>
      ) : (
        <Frise jalons={jalons} trimestres={TRIMESTRES} courant={trimestreDe(aujourdhui)} />
      )}

      <h3 className="mb-2 mt-6 text-sm font-bold text-ink">Ma semaine</h3>
      <p className="mb-2 text-xs text-muted">Ce qui a été fait cette semaine (lundi {plusJours(lundi, 0).slice(8, 10)}/{lundi.slice(5, 7)} au dimanche {finSemaine.slice(8, 10)}/{finSemaine.slice(5, 7)}). Mois de production OVB en cours : {periodeCourante}.</p>
      {vise && rebours ? (
        <p className="mb-2 text-xs text-muted">
          Pour tenir l&apos;objectif n°{vise.objectif.numero} (≈ {nombre(vise.unites)} U par mois
          {vise.objectif.recurrence === "mois" ? "" : ", estimation : reste à faire étalé sur les mois restants"}) :
          {!reglages.valide.entonnoir && <span className="ml-1.5 rounded-full border border-gold px-1.5 py-0.5 text-[10px] font-bold text-gold-light">paramètres à valider</span>}
        </p>
      ) : (
        <p className="mb-2 text-xs text-muted">Aucun objectif pro en unités avec une cible : ajoute-en un dans « Mes objectifs » pour que le CRM calcule ta semaine. Tu peux quand même essayer le calcul plus bas.</p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Chiffre label="DV à planifier" valeur={`${nombre(dvPlanifies)}${aPlanifier !== null ? ` / ${nombre(aPlanifier)}` : ""}`} aide={aPlanifier !== null ? "planifiés / à planifier cette semaine" : "d'après le suivi quotidien"} />
        <Chiffre label="DV réalisés" valeur={nombre(dvRealises)} aide={rebours ? `visé : ≈ ${nombre(rebours.dv1TenusSemaine, 1)} DV1 tenus / semaine` : "d'après le suivi quotidien"} />
        <Chiffre
          label="Appels joints"
          valeur={`${nombre(appelsJoints)}${rebours ? ` / ${nombre(rebours.appelsSemaine)}` : ""}`}
          aide={rebours ? `visé ≈ ${nombre(rebours.appelsJour, 1)} / jour · réel ${nombre(appelsJoints / joursEcoules, 1)} / jour (${nombre(appelsTotal)} appels passés)` : `sur ${nombre(appelsTotal)} appels (suivi des appels)`}
        />
        <Chiffre label="Recos à contacter" valeur={recosAContacter === null ? "—" : nombre(recosAContacter)} aide={recosAContacter === null ? "tableau personnel" : "sans date de contact"} />
      </div>

      <div className="mt-4">
        <CalculRebours parametres={parametres} defaut={Math.round(vise?.unites ?? 1000)} source={sourceTexte} valide={reglages.valide.entonnoir} />
      </div>
    </div>
  );
}
