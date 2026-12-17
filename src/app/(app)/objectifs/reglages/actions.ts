"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { createClient } from "@/utils/supabase/server";

export type Resultat = { ok: true } | { ok: false; error: string };

const num = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null);

function nettoyer(cle: string, v: unknown): unknown | null {
  const o = (v ?? {}) as Record<string, unknown>;
  if (cle === "entonnoir") {
    const r = {
      unites_par_contrat: num(o.unites_par_contrat, 1, 5000),
      dv1_par_contrat: num(o.dv1_par_contrat, 0.1, 50),
      taux_annulation: num(o.taux_annulation, 0, 0.9),
      appels_par_dv1: num(o.appels_par_dv1, 0.1, 200),
      jours_appels_semaine: num(o.jours_appels_semaine, 1, 7),
      semaines_par_mois: num(o.semaines_par_mois, 1, 5),
      min_contrats_perso: num(o.min_contrats_perso, 1, 100),
    };
    return Object.values(r).every((x) => x !== null) ? r : null;
  }
  if (cle === "alertes") {
    const mots = Array.isArray(o.mots_temps) ? o.mots_temps.filter((m): m is string => typeof m === "string" && m.trim().length > 0 && m.length <= 40).map((m) => m.trim()) : null;
    const r = {
      seuil_orange: num(o.seuil_orange, 0.05, 1),
      fenetre_orange_semaines: num(o.fenetre_orange_semaines, 1, 12),
      ecart_alerte: num(o.ecart_alerte, 0.05, 1),
      fenetre_ecart_semaines: num(o.fenetre_ecart_semaines, 1, 26),
      jours_sans_production: num(o.jours_sans_production, 1, 365),
      mots_temps: mots,
    };
    return Object.values(r).every((x) => x !== null) && (mots?.length ?? 0) <= 30 ? r : null;
  }
  if (cle === "cibles_equipe" && Array.isArray(v) && v.length <= 12) {
    const lignes = v.map((l) => {
      const x = l as Record<string, unknown>;
      const nul = (n: unknown) => (n === null ? null : num(n, 0, 1000000));
      const u = nul(x.unites_mois), f = nul(x.agrements_fsma), r = nul(x.recrues);
      const ok = typeof x.trimestre === "string" && /^T[1-4]-\d{4}$/.test(x.trimestre) && typeof x.texte === "string" && x.texte.length <= 300 && (x.unites_mois === null || u !== null) && (x.agrements_fsma === null || f !== null) && (x.recrues === null || r !== null);
      return ok ? { trimestre: x.trimestre, texte: x.texte, unites_mois: u, agrements_fsma: f, recrues: r } : null;
    });
    return lignes.every(Boolean) ? lignes : null;
  }
  return null;
}

/** Enregistre un bloc de réglages. Réservé à Justice : contrôlé ici et par la RLS (est_justice). */
export async function enregistrerReglage(cle: "entonnoir" | "alertes" | "cibles_equipe", valeur: unknown, valide: boolean): Promise<Resultat> {
  const me = await getCurrentPerson();
  if (!me || me.slug !== "justice") return { ok: false, error: "Réservé à Justice." };
  const propre = nettoyer(cle, valeur);
  if (propre === null) return { ok: false, error: "Valeurs invalides : vérifie les nombres." };
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { error } = await supabase.from("objectifs_reglages").upsert({ cle, valeur: propre, valide, maj_le: new Date().toISOString() }, { onConflict: "cle" });
  if (error) return { ok: false, error: error.message };
  for (const p of ["/objectifs/reglages", "/objectifs/equipe", "/objectifs/route", "/"]) revalidatePath(p);
  return { ok: true };
}
