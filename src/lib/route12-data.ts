// Chargement des données du Bloc 12 (côté serveur). Les réglages passent par la session (lecture ouverte à tous) ;
// les chiffres de production, d'activité et d'appels passent par le rôle service, et seulement pour des personnes
// dont la RLS a déjà montré les objectifs à celui qui consulte.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/utils/supabase/service";
import {
  ENTONNOIR_SECOURS,
  SEUILS_SECOURS,
  periodeDe,
  type CibleTrimestre,
  type ContextePerso,
  type Entonnoir,
  type PeriodeOvb,
  type Reglages,
  type Seuils,
} from "@/lib/route12";
import { plusJours } from "@/lib/objectifs";

export async function chargerReglages(supabase: SupabaseClient): Promise<Reglages> {
  const { data } = await supabase.from("objectifs_reglages").select("cle, valeur, valide");
  const lignes = (data as { cle: string; valeur: unknown; valide: boolean }[] | null) ?? [];
  const get = (cle: string) => lignes.find((l) => l.cle === cle);
  const e = get("entonnoir");
  const a = get("alertes");
  const c = get("cibles_equipe");
  return {
    entonnoir: { ...ENTONNOIR_SECOURS, ...((e?.valeur as Partial<Entonnoir>) ?? {}) },
    alertes: { ...SEUILS_SECOURS, ...((a?.valeur as Partial<Seuils>) ?? {}) },
    cibles: Array.isArray(c?.valeur) ? (c?.valeur as CibleTrimestre[]) : [],
    valide: { entonnoir: !!e?.valide, alertes: !!a?.valide, cibles: !!c?.valide },
  };
}

export async function chargerPeriodes(supabase: SupabaseClient): Promise<PeriodeOvb[]> {
  const { data } = await supabase.from("ovb_periods").select("period_month, start_date").order("start_date");
  return (data as PeriodeOvb[] | null) ?? [];
}

export interface Production {
  /** unités par mois OVB */
  parPeriode: Record<string, number>;
  contrats90: number;
  unites90: number;
  dernierContrat: string | null;
}

/** Production par personne (propriétaire du client) : unités par mois OVB, contrats et unités des 90 derniers jours. */
export async function chargerProduction(ids: string[] | "tous", periodes: PeriodeOvb[], aujourdhui: string): Promise<Map<string, Production>> {
  const svc = createServiceClient() as unknown as SupabaseClient;
  let q = svc.from("client_policies").select("units, created_at, clients!inner(owner_id)").limit(20000);
  if (ids !== "tous") {
    if (ids.length === 0) return new Map();
    q = q.in("clients.owner_id", ids);
  }
  const { data } = await q;
  const limite90 = plusJours(aujourdhui, -90);
  const res = new Map<string, Production>();
  for (const p of (data as unknown as { units: number; created_at: string; clients: { owner_id: string } }[] | null) ?? []) {
    const id = p.clients.owner_id;
    const jour = p.created_at.slice(0, 10);
    const r = res.get(id) ?? { parPeriode: {}, contrats90: 0, unites90: 0, dernierContrat: null };
    const cle = periodeDe(periodes, jour);
    r.parPeriode[cle] = (r.parPeriode[cle] ?? 0) + Number(p.units);
    if (jour >= limite90 && jour <= aujourdhui && Number(p.units) > 0) {
      r.contrats90 += 1;
      r.unites90 += Number(p.units);
    }
    if (Number(p.units) > 0 && (!r.dernierContrat || jour > r.dernierContrat)) r.dernierContrat = jour;
    res.set(id, r);
  }
  return res;
}

/** Collaborateurs actifs en direct, par personne. */
export async function chargerDirects(): Promise<Map<string, number>> {
  const svc = createServiceClient() as unknown as SupabaseClient;
  const { data } = await svc.from("people").select("reports_to").eq("active", true).not("reports_to", "is", null);
  const res = new Map<string, number>();
  for (const p of (data as { reports_to: string }[] | null) ?? []) res.set(p.reports_to, (res.get(p.reports_to) ?? 0) + 1);
  return res;
}

export interface Activite {
  /** DV planifiés par jour */
  dvPlanifies: Map<string, number>;
  dvRealises: Map<string, number>;
  /** appels joints par jour (réponse obtenue) */
  appelsJoints: Map<string, number>;
  appelsTotal: Map<string, number>;
}

const JOINTS = ["Répondu", "RDV pris", "À rappeler", "Pas intéressé"];

/** Activité réelle d'une personne depuis une date : DV (suivi quotidien) et appels (journal des appels). */
export async function chargerActivite(personId: string, depuis: string): Promise<Activite> {
  const svc = createServiceClient() as unknown as SupabaseClient;
  const [{ data: act }, { data: appels }] = await Promise.all([
    svc.from("daily_activity").select("date, dv_planifies, dv_realises").eq("person_id", personId).gte("date", depuis).limit(1000),
    svc.from("call_log").select("called_at, outcome").eq("person_id", personId).gte("called_at", `${depuis}T00:00:00Z`).limit(20000),
  ]);
  const a: Activite = { dvPlanifies: new Map(), dvRealises: new Map(), appelsJoints: new Map(), appelsTotal: new Map() };
  for (const r of (act as { date: string; dv_planifies: number; dv_realises: number }[] | null) ?? []) {
    a.dvPlanifies.set(r.date, (a.dvPlanifies.get(r.date) ?? 0) + (r.dv_planifies ?? 0));
    a.dvRealises.set(r.date, (a.dvRealises.get(r.date) ?? 0) + (r.dv_realises ?? 0));
  }
  for (const r of (appels as { called_at: string; outcome: string }[] | null) ?? []) {
    const jour = new Date(r.called_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
    a.appelsTotal.set(jour, (a.appelsTotal.get(jour) ?? 0) + 1);
    if (JOINTS.includes(r.outcome)) a.appelsJoints.set(jour, (a.appelsJoints.get(jour) ?? 0) + 1);
  }
  return a;
}

export function sommeDepuis(m: Map<string, number>, depuis: string, jusqua: string): number {
  let n = 0;
  for (const [jour, v] of m) if (jour >= depuis && jour <= jusqua) n += v;
  return n;
}

export function contextePerso(prod: Production | undefined, directs: number): ContextePerso {
  return { unites: prod?.parPeriode ?? {}, directs };
}
