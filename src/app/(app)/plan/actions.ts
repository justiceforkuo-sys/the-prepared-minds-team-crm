"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { peutVoirPlanPerso, type Valeur } from "@/lib/plan-perso";
import { createClient } from "@/utils/supabase/server";

export type PlanResult = { ok: true } | { ok: false; error: string };

const CLE = /^(jour:\d{4}-\d{2}-\d{2}|semaine:\d{4}-\d{2}-\d{2}|mois:\d{4}-\d{2}|livre:[a-z0-9-]{1,32}|fondations|jalons)$/;

/** Enregistre un bloc du plan. La RLS limite l'écriture au propriétaire (client de session, pas le rôle service). */
export async function enregistrerPlan(cle: string, valeur: Valeur): Promise<PlanResult> {
  const me = await getCurrentPerson();
  if (!me) return { ok: false, error: "Session expirée." };
  if (!peutVoirPlanPerso(me)) return { ok: false, error: "Page réservée." };
  if (!CLE.test(cle)) return { ok: false, error: "Données invalides." };
  const entrees = Object.entries(valeur ?? {});
  const valides = entrees.every(([k, v]) => k.length <= 40 && (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v)) || (typeof v === "string" && v.length <= 6000)));
  if (!valides || entrees.length > 60) return { ok: false, error: "Texte trop long ou données invalides." };

  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { error } = await supabase
    .from("plan_perso")
    .upsert({ owner_id: me.id, cle, valeur, updated_at: new Date().toISOString() }, { onConflict: "owner_id,cle" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/plan");
  revalidatePath("/");
  return { ok: true };
}
