"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { createClient } from "@/utils/supabase/server";
import { brusselsNow, toISO } from "@/lib/pilotage";

export type Resultat = { ok: true } | { ok: false; error: string };

// Toutes les écritures passent par le client de session : la RLS réserve les objectifs à leur propriétaire
// (et les suivis au propriétaire et à son mentor).
async function contexte() {
  const me = await getCurrentPerson();
  if (!me) return null;
  const supabase = (await createClient()) as unknown as SupabaseClient;
  return { me, supabase };
}

const CATEGORIES = ["pro", "perso", "prive"];
const INDICATEURS = ["unites", "rdv", "recos", "fsma", "collabs", "revenus"];
const STATUTS = ["en_cours", "atteint", "abandonne", "revu"];
const RECURRENCES = ["jour", "semaine", "mois", "trimestre"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function rafraichir() {
  revalidatePath("/objectifs/mes");
  revalidatePath("/objectifs/suivis");
  revalidatePath("/");
}

function texteOuNull(v: unknown, max: number): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (t.length > max) throw new Error("Texte trop long.");
  return t === "" ? null : t;
}

export interface ObjectifSaisie {
  id?: string;
  texte: string;
  date_limite: string | null;
  recurrence: string | null;
  categorie: string;
  est_principal: boolean;
  pourquoi: string | null;
  premiere_action: string | null;
  action_du_jour: string | null;
  obstacles: string | null;
  indicateur: string | null;
  cible: number | null;
  statut: string;
}

/** Crée un objectif (numéro libre suivant) ou met à jour le sien. */
export async function enregistrerObjectif(s: ObjectifSaisie): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  try {
    const texte = texteOuNull(s.texte, 1500);
    if (!texte) return { ok: false, error: "Écris ton objectif au présent." };
    if (!CATEGORIES.includes(s.categorie)) return { ok: false, error: "Catégorie invalide." };
    if (!STATUTS.includes(s.statut)) return { ok: false, error: "Statut invalide." };
    if (s.indicateur && !INDICATEURS.includes(s.indicateur)) return { ok: false, error: "Indicateur invalide." };
    if (s.recurrence && !RECURRENCES.includes(s.recurrence)) return { ok: false, error: "Rythme invalide." };
    if (s.date_limite && !DATE.test(s.date_limite)) return { ok: false, error: "Date invalide." };
    if (s.cible !== null && !Number.isFinite(s.cible)) return { ok: false, error: "Cible invalide." };

    const champs = {
      texte,
      date_limite: s.date_limite || null,
      recurrence: s.recurrence || null,
      categorie: s.categorie,
      est_principal: !!s.est_principal,
      pourquoi: texteOuNull(s.pourquoi, 1500) ?? null,
      premiere_action: texteOuNull(s.premiere_action, 1000) ?? null,
      action_du_jour: texteOuNull(s.action_du_jour, 1000) ?? null,
      obstacles: texteOuNull(s.obstacles, 1500) ?? null,
      indicateur: s.indicateur || null,
      cible: s.cible,
      statut: s.statut,
      a_saisir: false,
    };

    // Un seul objectif principal : on retire l'ancien avant d'en poser un nouveau.
    if (champs.est_principal) {
      let q = c.supabase.from("objectifs").update({ est_principal: false }).eq("collaborateur_id", c.me.id).eq("est_principal", true);
      if (s.id) q = q.neq("id", s.id);
      const { error } = await q;
      if (error) return { ok: false, error: error.message };
    }

    if (s.id) {
      const { error } = await c.supabase.from("objectifs").update(champs).eq("id", s.id).eq("collaborateur_id", c.me.id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { data: pris } = await c.supabase.from("objectifs").select("numero").eq("collaborateur_id", c.me.id);
      const utilises = new Set(((pris as { numero: number }[] | null) ?? []).map((r) => r.numero));
      let numero = 1;
      while (utilises.has(numero)) numero++;
      if (numero > 12) return { ok: false, error: "Tu as déjà 12 objectifs : en terminer un avant d'en ajouter." };
      const { error } = await c.supabase.from("objectifs").insert({ ...champs, collaborateur_id: c.me.id, numero });
      if (error) return { ok: false, error: error.message };
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur." };
  }
  rafraichir();
  return { ok: true };
}

export async function supprimerObjectif(id: string): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  const { error } = await c.supabase.from("objectifs").delete().eq("id", id).eq("collaborateur_id", c.me.id);
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}

/** « Fait aujourd'hui » sur l'objectif principal : un clic, annulable. */
export async function faitAujourdhui(objectifId: string, fait: boolean): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  const jour = toISO(brusselsNow());
  const { error } = fait
    ? await c.supabase.from("objectif_jours").upsert({ objectif_id: objectifId, jour }, { onConflict: "objectif_id,jour" })
    : await c.supabase.from("objectif_jours").delete().eq("objectif_id", objectifId).eq("jour", jour);
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}

/** Case « avancé ce mois-ci » des objectifs sans indicateur automatique. */
export async function avanceCeMois(objectifId: string, avance: boolean): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  const mois = toISO(brusselsNow()).slice(0, 7);
  const { error } = avance
    ? await c.supabase.from("objectif_mois").upsert({ objectif_id: objectifId, mois }, { onConflict: "objectif_id,mois" })
    : await c.supabase.from("objectif_mois").delete().eq("objectif_id", objectifId).eq("mois", mois);
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}

export async function basculerAction(actionId: string, fait: boolean): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  const { error } = await c.supabase.from("objectif_actions").update({ fait }).eq("id", actionId);
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}

export async function ajouterAction(objectifId: string, action: string, pourQuand: string): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  const a = action.trim();
  if (!a || a.length > 600 || pourQuand.length > 200) return { ok: false, error: "Action vide ou trop longue." };
  const { data } = await c.supabase.from("objectif_actions").select("ordre").eq("objectif_id", objectifId).order("ordre", { ascending: false }).limit(1);
  const ordre = ((data as { ordre: number | null }[] | null)?.[0]?.ordre ?? 0) + 1;
  const { error } = await c.supabase.from("objectif_actions").insert({ objectif_id: objectifId, ordre, action: a, pour_quand: pourQuand.trim() || null });
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}

export async function supprimerAction(actionId: string): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  const { error } = await c.supabase.from("objectif_actions").delete().eq("id", actionId);
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}

/** Remplit un suivi J+1 / J+7 / J+30 (le propriétaire ou son mentor : la RLS décide). */
export async function enregistrerSuivi(suiviId: string, note: string, changementPlan: string, fait: boolean): Promise<Resultat> {
  const c = await contexte();
  if (!c) return { ok: false, error: "Session expirée." };
  if (note.length > 3000 || changementPlan.length > 3000) return { ok: false, error: "Texte trop long." };
  const { error } = await c.supabase
    .from("objectif_suivis")
    .update({ note: note.trim() || null, changement_plan: changementPlan.trim() || null, date_faite: fait ? toISO(brusselsNow()) : null })
    .eq("id", suiviId);
  if (error) return { ok: false, error: error.message };
  rafraichir();
  return { ok: true };
}
