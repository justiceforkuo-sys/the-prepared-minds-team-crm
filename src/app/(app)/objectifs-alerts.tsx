import Link from "next/link";
import { Target } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { echeanceSuivi, joursEntre, plusJours } from "@/lib/objectifs";

type SuiviLigne = { id: string; etape: string; date_prevue: string; objectifs: { collaborateur_id: string; numero: number } };
type ObjLigne = { id: string; collaborateur_id: string; numero: number; texte: string; date_limite: string | null; est_principal: boolean; statut: string };

// Alertes du mentor sur les objectifs de ses filleuls : suivis J+1 / J+7 / J+30 dus, décrochage, échéances proches.
// Tout passe par la session : la RLS exclut les objectifs privés et les personnes qu'on ne suit pas.
export async function ObjectifsAlerts({ moiId, aujourdhui }: { moiId: string; aujourdhui: string }) {
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const demain = plusJours(aujourdhui, 1);

  const [{ data: suivisData }, { data: objData }] = await Promise.all([
    supabase
      .from("objectif_suivis")
      .select("id, etape, date_prevue, objectifs!inner(collaborateur_id, numero)")
      .is("date_faite", null)
      .lte("date_prevue", demain)
      .order("date_prevue")
      .limit(100),
    supabase
      .from("objectifs")
      .select("id, collaborateur_id, numero, texte, date_limite, est_principal, statut")
      .eq("statut", "en_cours")
      .neq("collaborateur_id", moiId)
      .limit(500),
  ]);

  const suivis = ((suivisData as unknown as SuiviLigne[] | null) ?? []).filter((s) => s.objectifs && s.objectifs.collaborateur_id !== moiId);
  const objectifs = (objData as ObjLigne[] | null) ?? [];

  // Décrochage : l'objectif principal a déjà eu des « Fait aujourd'hui », mais plus depuis 3 jours.
  const principaux = objectifs.filter((o) => o.est_principal);
  let decroches: ObjLigne[] = [];
  if (principaux.length) {
    const { data: jours } = await supabase.from("objectif_jours").select("objectif_id, jour").in("objectif_id", principaux.map((o) => o.id)).limit(5000);
    const dernier = new Map<string, string>();
    for (const j of (jours as { objectif_id: string; jour: string }[] | null) ?? []) if (!dernier.get(j.objectif_id) || j.jour > (dernier.get(j.objectif_id) as string)) dernier.set(j.objectif_id, j.jour);
    decroches = principaux.filter((o) => dernier.has(o.id) && joursEntre(dernier.get(o.id) as string, aujourdhui) >= 3);
  }

  const echeances = objectifs
    .filter((o) => o.date_limite && joursEntre(aujourdhui, o.date_limite) >= 0 && joursEntre(aujourdhui, o.date_limite) < 30)
    .sort((a, b) => (a.date_limite as string).localeCompare(b.date_limite as string));

  const total = suivis.length + decroches.length + echeances.length;
  if (total === 0) return null;

  const ids = [...new Set([...suivis.map((s) => s.objectifs.collaborateur_id), ...decroches.map((o) => o.collaborateur_id), ...echeances.map((o) => o.collaborateur_id)])];
  const noms = new Map<string, string>();
  const { data: ps } = await (createServiceClient() as unknown as SupabaseClient).from("people").select("id, name").in("id", ids);
  for (const p of (ps as { id: string; name: string }[] | null) ?? []) noms.set(p.id, p.name);
  const nom = (id: string) => (noms.get(id) ?? "Collaborateur").replace(/^([^,]+), (.+)$/, "$2 $1");

  return (
    <div className="mb-3 rounded-2xl border border-line bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
          <Target size={13} /> Objectifs : suivis et alertes
          <span className="rounded-full border border-gold px-1.5 text-[10px] text-gold-light">{total}</span>
        </div>
        <Link href="/objectifs/suivis" className="text-xs text-gold-light">
          Ouvrir les suivis
        </Link>
      </div>
      <div className="flex flex-col gap-1.5 text-xs">
        {suivis.map((s) => {
          const e = echeanceSuivi(s.date_prevue, aujourdhui);
          return (
            <Link key={s.id} href="/objectifs/suivis" className={e.retard ? "font-bold text-red" : "text-ink"}>
              {e.retard ? "🔴" : "🟠"} Suivi {s.etape} de {nom(s.objectifs.collaborateur_id)} : {e.texte}
            </Link>
          );
        })}
        {decroches.map((o) => (
          <Link key={o.id} href={`/objectifs/mes?de=${o.collaborateur_id}`} className="text-[#e08a3a]">
            🟠 {nom(o.collaborateur_id)} : pas de « Fait aujourd&apos;hui » depuis 3 jours sur son objectif principal
          </Link>
        ))}
        {echeances.slice(0, 6).map((o) => (
          <Link key={o.id} href={`/objectifs/mes?de=${o.collaborateur_id}`} className="text-muted">
            ⏳ {nom(o.collaborateur_id)} · objectif n°{o.numero} : échéance dans {joursEntre(aujourdhui, o.date_limite as string)} jour(s)
          </Link>
        ))}
        {echeances.length > 6 && <div className="text-[11px] text-muted">… et {echeances.length - 6} autre(s) échéance(s) dans les 30 jours.</div>}
      </div>
    </div>
  );
}
