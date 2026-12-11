import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, toISO } from "@/lib/pilotage";
import { peutUtiliserPartenaires } from "@/lib/partenaires-acces";
import { peutVoirPlanPerso, type Donnees, type Valeur } from "@/lib/plan-perso";
import { createServiceClient } from "@/utils/supabase/service";
import { createClient } from "@/utils/supabase/server";
import { PlanBoard } from "./plan-board";

export default async function PlanPage() {
  const me = await getCurrentPerson();
  if (!me || !peutVoirPlanPerso(me)) notFound();

  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { data, error } = await supabase.from("plan_perso").select("cle, valeur").eq("owner_id", me.id).limit(2000);

  if (error) {
    return (
      <div>
        <h2 className="font-serif text-xl font-semibold text-ink">Mon plan</h2>
        <p className="mt-3 rounded-2xl border border-line bg-card p-4 text-sm text-muted">
          La page n&apos;est pas encore activée : la migration 071 doit être exécutée dans Supabase (SQL Editor).
        </p>
      </div>
    );
  }

  const donnees: Donnees = Object.fromEntries(((data as { cle: string; valeur: Valeur }[] | null) ?? []).map((l) => [l.cle, l.valeur]));
  const aujourdhui = toISO(brusselsNow());

  // Section « Appels aux partenaires » (réservée à Justice) : un petit résumé de la chasse, sans bloquer la page si la table manque.
  let partenaires: { total: number; aAppeler: number; relances: number; rdv: number } | null = null;
  if (peutUtiliserPartenaires(me)) {
    const svc = createServiceClient() as unknown as SupabaseClient;
    const { data: chasse, error: erreurChasse } = await svc.from("partenaires_chasse").select("statut, relance_le").eq("owner_id", me.id).limit(5000);
    const lignes = (chasse as { statut: string; relance_le: string | null }[] | null) ?? [];
    partenaires = erreurChasse
      ? { total: 0, aAppeler: 0, relances: 0, rdv: 0 }
      : {
          total: lignes.length,
          aAppeler: lignes.filter((l) => l.statut === "a_appeler").length,
          relances: lignes.filter((l) => l.relance_le && l.relance_le <= aujourdhui && !["partenaire", "sans_suite", "ecarte"].includes(l.statut)).length,
          rdv: lignes.filter((l) => l.statut === "rdv_fixe").length,
        };
  }
  return <PlanBoard initial={donnees} aujourdhui={aujourdhui} partenaires={partenaires} />;
}
