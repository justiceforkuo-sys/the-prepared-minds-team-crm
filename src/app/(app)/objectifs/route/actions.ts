"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { createClient } from "@/utils/supabase/server";
import { brusselsNow, toISO } from "@/lib/pilotage";

export type Resultat = { ok: true } | { ok: false; error: string };

/**
 * Coche ou décoche un jalon MANUEL (critères FA et FT2 compris : jamais cochés par le CRM).
 * La personne ou son mentor peut le faire ; la RLS limite la modification aux objectifs que l'on a le droit de voir.
 */
export async function cocherJalon(jalonId: string, atteint: boolean): Promise<Resultat> {
  const me = await getCurrentPerson();
  if (!me) return { ok: false, error: "Session expirée." };
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { error } = await supabase
    .from("objectif_jalons")
    .update({ atteint_le: atteint ? toISO(brusselsNow()) : null })
    .eq("id", jalonId);
  if (error) return { ok: false, error: error.message };
  for (const p of ["/objectifs/route", "/objectifs/equipe", "/"]) revalidatePath(p);
  return { ok: true };
}
