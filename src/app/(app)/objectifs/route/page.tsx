import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, mondayOf, toISO } from "@/lib/pilotage";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { plusJours } from "@/lib/objectifs";
import { TRIMESTRES, etatJalon, nombre, periodeDe, trimestreDe, type Jalon, type ObjectifLite } from "@/lib/route12";
import { chargerActivite, chargerDirects, chargerPeriodes, chargerProduction, contextePerso, sommeDepuis } from "@/lib/route12-data";
import { OngletsObjectifs } from "../onglets";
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

  const periodes = await chargerPeriodes(supabase);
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
  const [{ data: jData }, production, directs, activite, recos] = await Promise.all([
    ids.length ? supabase.from("objectif_jalons").select("id, objectif_id, trimestre, date_jalon, libelle, cible, atteint_le, manuel").in("objectif_id", ids).order("date_jalon").limit(500) : { data: [] },
    chargerProduction([cibleId], periodes, aujourdhui),
    chargerDirects(),
    chargerActivite(cibleId, plusJours(aujourdhui, -35)),
    // Les recommandations sont un tableau personnel : seulement les siennes.
    autre ? { count: null } : supabase.from("recommandations").select("id", { count: "exact", head: true }).is("contact_date", null),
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
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Chiffre label="DV planifiés" valeur={nombre(dvPlanifies)} aide="d'après le suivi quotidien" />
        <Chiffre label="DV réalisés" valeur={nombre(dvRealises)} aide="d'après le suivi quotidien" />
        <Chiffre label="Appels joints" valeur={nombre(appelsJoints)} aide={`sur ${nombre(appelsTotal)} appels (suivi des appels)`} />
        <Chiffre label="Recos à contacter" valeur={recosAContacter === null ? "—" : nombre(recosAContacter)} aide={recosAContacter === null ? "tableau personnel" : "sans date de contact"} />
      </div>
    </div>
  );
}
