import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, toISO } from "@/lib/pilotage";
import { peutVoirSysteme, type LigneSysteme } from "@/lib/systeme";
import { createClient } from "@/utils/supabase/server";
import { SystemeBoard } from "./systeme-board";

export default async function SystemePage() {
  const me = await getCurrentPerson();
  if (!me) return null;

  const supabase = (await createClient()) as unknown as SupabaseClient;
  // Sa propriétaire la remplit ; un administrateur la relit en lecture seule (coaching du lundi)
  let cible = { id: me.id, name: me.name };
  let lectureSeule = false;
  if (!peutVoirSysteme(me)) {
    if (!me.is_admin) notFound();
    const { data } = await supabase.from("people").select("id, name").eq("slug", "julie").maybeSingle();
    if (!data) notFound();
    cible = data as { id: string; name: string };
    lectureSeule = true;
  }

  const [{ data: lignes, error }, { data: jalons }, { data: appels }] = await Promise.all([
    supabase.from("systeme_suivi").select("jour, appels, rdv_fixes, rdv_faits, rdv_annules, recos, fsma, marche, ameliorer").eq("person_id", cible.id),
    supabase.from("systeme_jalons").select("jalon, fait").eq("person_id", cible.id),
    supabase.from("call_log").select("called_at, outcome").eq("person_id", cible.id).gte("called_at", "2026-12-06T00:00:00Z").limit(5000),
  ]);

  if (error) {
    return (
      <div>
        <h2 className="font-serif text-xl font-semibold text-ink">Mon système</h2>
        <p className="mt-3 rounded-2xl border border-line bg-card p-4 text-sm text-muted">La page n&apos;est pas encore activée : la migration 073 doit être exécutée dans Supabase (SQL Editor).</p>
      </div>
    );
  }

  // Appels et rendez-vous pris déjà notés dans le CRM, jour par jour (heure de Bruxelles)
  const crm: Record<string, { appels: number; rdv: number }> = {};
  const jourBxl = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Brussels" });
  for (const a of (appels as { called_at: string; outcome: string }[] | null) ?? []) {
    const j = jourBxl.format(new Date(a.called_at));
    crm[j] ??= { appels: 0, rdv: 0 };
    crm[j].appels += 1;
    if (a.outcome === "RDV pris") crm[j].rdv += 1;
  }

  return (
    <SystemeBoard
      prenom={cible.name.trim().split(/\s+/)[0]}
      lectureSeule={lectureSeule}
      aujourdhui={toISO(brusselsNow())}
      lignes={(lignes as LigneSysteme[] | null) ?? []}
      jalons={Object.fromEntries(((jalons as { jalon: string; fait: boolean }[] | null) ?? []).map((j) => [j.jalon, j.fait]))}
      crm={crm}
    />
  );
}
