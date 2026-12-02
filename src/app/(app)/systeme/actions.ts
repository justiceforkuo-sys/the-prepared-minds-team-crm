"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { CHAMPS_NOMBRE, JALONS_IDS, JOURS_PLAN, peutVoirSysteme } from "@/lib/systeme";
import { createClient } from "@/utils/supabase/server";

export type SystemeResult = { ok: true } | { ok: false; error: string };

export interface PatchJour {
  appels?: number | null;
  rdv_fixes?: number | null;
  rdv_faits?: number | null;
  rdv_annules?: number | null;
  recos?: number | null;
  fsma?: number | null;
  marche?: string | null;
  ameliorer?: string | null;
}

/** Enregistre la ligne du jour (la sienne seulement : la RLS le garantit aussi). */
export async function enregistrerJour(jour: string, patch: PatchJour): Promise<SystemeResult> {
  const me = await getCurrentPerson();
  if (!me) return { ok: false, error: "Session expirée." };
  if (!peutVoirSysteme(me)) return { ok: false, error: "Page réservée." };
  if (!JOURS_PLAN.includes(jour)) return { ok: false, error: "Ce jour ne fait pas partie du plan." };
  const aujourdhui = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" }).format(new Date());
  if (jour > aujourdhui) return { ok: false, error: "Tu ne peux pas remplir un jour à venir." };

  const ligne: Record<string, unknown> = { person_id: me.id, jour, updated_at: new Date().toISOString() };
  for (const { id } of CHAMPS_NOMBRE) {
    if (!(id in patch)) continue;
    const v = patch[id];
    if (v !== null && v !== undefined && !(Number.isInteger(v) && v >= 0 && v <= 999)) return { ok: false, error: "Entre un nombre entier entre 0 et 999." };
    ligne[id] = v ?? null;
  }
  for (const id of ["marche", "ameliorer"] as const) {
    if (!(id in patch)) continue;
    const v = patch[id];
    if (typeof v === "string" && v.length > 2000) return { ok: false, error: "Texte trop long (2 000 caractères au maximum)." };
    ligne[id] = v && v.trim() ? v : null;
  }
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { error } = await supabase.from("systeme_suivi").upsert(ligne, { onConflict: "person_id,jour" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/systeme");
  return { ok: true };
}

export async function cocherJalon(jalon: string, fait: boolean): Promise<SystemeResult> {
  const me = await getCurrentPerson();
  if (!me) return { ok: false, error: "Session expirée." };
  if (!peutVoirSysteme(me)) return { ok: false, error: "Page réservée." };
  if (!JALONS_IDS.includes(jalon)) return { ok: false, error: "Étape inconnue." };
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { error } = await supabase.from("systeme_jalons").upsert({ person_id: me.id, jalon, fait, updated_at: new Date().toISOString() }, { onConflict: "person_id,jalon" });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/systeme");
  return { ok: true };
}
