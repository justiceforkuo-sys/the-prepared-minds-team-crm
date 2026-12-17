import Link from "next/link";
import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, toISO } from "@/lib/pilotage";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { OBJECTIF_COLONNES, type ActionObjectif, type Objectif, type PriveResume, type Suivi } from "@/lib/objectifs";
import { MesObjectifs, type Automatique } from "./mes-objectifs";
import { OngletsObjectifs } from "../onglets";

export default async function MesObjectifsPage({ searchParams }: { searchParams: Promise<{ de?: string }> }) {
  const me = await getCurrentPerson();
  if (!me) return null;
  const { de } = await searchParams;
  const cibleId = de && de !== me.id ? de : me.id;
  const lectureSeule = cibleId !== me.id;

  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { data: objs } = await supabase.from("objectifs").select(OBJECTIF_COLONNES).eq("collaborateur_id", cibleId).order("numero");
  const objectifs = (objs as Objectif[] | null) ?? [];
  // Voir les objectifs d'un autre : seulement si la RLS en laisse voir au moins un (mentor, hiérarchie, admin).
  let resumes: PriveResume[] = [];
  if (lectureSeule) {
    const { data: r } = await supabase.rpc("objectifs_prives_resume");
    resumes = ((r as PriveResume[] | null) ?? []).filter((x) => x.collaborateur_id === cibleId);
    if (objectifs.length === 0 && resumes.length === 0) notFound();
  }

  let nomCible = me.name;
  if (lectureSeule) {
    // Le nom seul, une fois l'accès établi par la RLS.
    const { data: p } = await (createServiceClient() as unknown as SupabaseClient).from("people").select("name").eq("id", cibleId).maybeSingle();
    nomCible = (p as { name: string } | null)?.name ?? "Collaborateur";
  }

  const ids = objectifs.map((o) => o.id);
  const aujourdhui = toISO(brusselsNow());
  const mois = aujourdhui.slice(0, 7);
  const vide = { data: [] as unknown[] };
  const [actions, jours, moisFaits, suivis] = await Promise.all([
    ids.length ? supabase.from("objectif_actions").select("id, objectif_id, ordre, action, pour_quand, fait").in("objectif_id", ids).order("ordre") : vide,
    ids.length ? supabase.from("objectif_jours").select("objectif_id, jour").in("objectif_id", ids).gte("jour", "2026-01-01").limit(2000) : vide,
    ids.length ? supabase.from("objectif_mois").select("objectif_id").in("objectif_id", ids).eq("mois", mois) : vide,
    ids.length ? supabase.from("objectif_suivis").select("id, objectif_id, etape, date_prevue, date_faite, note, changement_plan").in("objectif_id", ids).order("date_prevue") : vide,
  ]);

  // Indicateurs automatiques (pour soi-même seulement) : unités de la période de production et collaborateurs en direct.
  const auto: Automatique = { unites: null, collabs: null };
  if (!lectureSeule) {
    const [{ data: prod }, { count }] = await Promise.all([
      supabase.rpc("get_team_production"),
      supabase.from("people").select("id", { count: "exact", head: true }).eq("reports_to", me.id).eq("active", true),
    ]);
    const moi = ((prod as { depth: number; units_this_month: number }[] | null) ?? []).find((r) => r.depth === 0);
    auto.unites = moi?.units_this_month ?? 0;
    auto.collabs = count ?? 0;
  }

  return (
    <div>
      <OngletsObjectifs me={me} actif="mes" />
      {lectureSeule && (
        <Link href="/objectifs/suivis" className="mb-3 flex items-center gap-1.5 text-sm text-muted">
          ← Suivis des objectifs
        </Link>
      )}
      <MesObjectifs
        nom={nomCible}
        lectureSeule={lectureSeule}
        aujourdhui={aujourdhui}
        objectifs={objectifs}
        actions={(actions.data as ActionObjectif[]) ?? []}
        jours={((jours.data as { objectif_id: string; jour: string }[]) ?? []).map((j) => ({ objectif_id: j.objectif_id, jour: j.jour }))}
        avancesMois={((moisFaits.data as { objectif_id: string }[]) ?? []).map((m) => m.objectif_id)}
        suivis={(suivis.data as Suivi[]) ?? []}
        resumesPrives={resumes}
        auto={auto}
      />
    </div>
  );
}
