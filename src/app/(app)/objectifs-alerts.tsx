import Link from "next/link";
import { Target } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { echeanceSuivi, joursEntre, plusJours } from "@/lib/objectifs";
import { calculRebours, debutFenetre, parametresPour, periodeDe, ratioRythme, trimestreDe, unitesMoisVisees, type ObjectifLite } from "@/lib/route12";
import { chargerActivite, chargerPeriodes, chargerProduction, chargerReglages, sommeDepuis } from "@/lib/route12-data";

type SuiviLigne = { id: string; etape: string; date_prevue: string; objectifs: { collaborateur_id: string; numero: number } };
type ObjLigne = ObjectifLite;

const TEMPS = ["rdv", "recos", "unites", "collabs", "fsma"];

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
      .select("id, collaborateur_id, numero, texte, date_limite, recurrence, categorie, est_principal, indicateur, cible, statut")
      .eq("statut", "en_cours")
      // Seulement les objectifs pro : jamais de perso ni de privé dans les alertes du mentor.
      .eq("categorie", "pro")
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

  // Alertes de rythme (Bloc 12) : écart, absence de production, conflit de temps.
  type Alerte = { cle: string; collaborateurId: string; texte: string; niveau: "orange" | "rouge" };
  const alertes: Alerte[] = [];
  const parPersonne = new Map<string, ObjLigne[]>();
  for (const o of objectifs) parPersonne.set(o.collaborateur_id, [...(parPersonne.get(o.collaborateur_id) ?? []), o]);
  if (parPersonne.size > 0) {
    const [reglages, periodes] = await Promise.all([chargerReglages(supabase), chargerPeriodes(supabase)]);
    const idsPers = [...parPersonne.keys()];
    const debutEcart = debutFenetre(aujourdhui, reglages.alertes.fenetre_ecart_semaines);
    const [production, { data: manuelsData }, activites] = await Promise.all([
      chargerProduction(idsPers, periodes, aujourdhui),
      supabase.from("entonnoir_parametres").select("*").in("collaborateur_id", idsPers),
      Promise.all(idsPers.map(async (id) => [id, await chargerActivite(id, debutEcart)] as const)).then((l) => new Map(l)),
    ]);
    const manuels = new Map(((manuelsData as ({ collaborateur_id: string } & Record<string, unknown>)[] | null) ?? []).map((m) => [m.collaborateur_id, m]));
    const al = reglages.alertes;
    const motsTemps = al.mots_temps.map((m) => m.toLowerCase());
    for (const [id, objs] of parPersonne) {
      const prod = production.get(id);
      const vise = unitesMoisVisees(objs, prod?.parPeriode[periodeDe(periodes, aujourdhui)] ?? 0, aujourdhui);
      if (vise) {
        // 1. Aucun contrat depuis trop longtemps alors qu'un objectif en unités est en cours.
        const depuis = prod?.dernierContrat ? joursEntre(prod.dernierContrat, aujourdhui) : null;
        if (depuis === null || depuis > al.jours_sans_production) {
          alertes.push({ cle: `prod-${id}`, collaborateurId: id, niveau: "rouge", texte: depuis === null ? "aucun contrat enregistré alors qu'un objectif en unités est en cours" : `aucun contrat depuis ${depuis} jours alors qu'un objectif en unités est en cours` });
        }
        // 2. Écart entre l'objectif et le rythme réel de DV planifiés.
        const { parametres } = parametresPour(reglages.entonnoir, (manuels.get(id) as never) ?? null, prod?.contrats90 ?? 0, prod?.unites90 ?? 0);
        const requis = calculRebours(vise.unites, parametres).dv1PlanifiesSemaine;
        if (requis > 0) {
          const act = activites.get(id);
          const r = ratioRythme(act ? sommeDepuis(act.dvPlanifies, debutEcart, aujourdhui) : 0, al.fenetre_ecart_semaines, requis);
          if (r.ratio < 1 - al.ecart_alerte) {
            alertes.push({ cle: `ecart-${id}`, collaborateurId: id, niveau: "orange", texte: `rythme réel à ${Math.round(r.ratio * 100)} % de ce que demande l'objectif sur ${al.fenetre_ecart_semaines} semaines : recaler la date ou le rythme ?` });
          }
        }
      }
      // 3. Conflit de temps : un objectif « qui prend du temps » (job, emploi…) et un autre objectif pro à temps, au même trimestre.
      const prenant = objs.filter((o) => o.date_limite && motsTemps.some((m) => o.texte.toLowerCase().includes(m)));
      for (const a of prenant) {
        const tri = trimestreDe(a.date_limite as string);
        const autre = objs.find((o) => o.id !== a.id && o.date_limite && TEMPS.includes(o.indicateur ?? "") && trimestreDe(o.date_limite) === tri && !prenant.includes(o));
        if (autre) {
          alertes.push({ cle: `conflit-${id}-${a.id}`, collaborateurId: id, niveau: "orange", texte: `conflit de temps : deux objectifs pro (n°${a.numero} et n°${autre.numero}) demandent du temps au même trimestre` });
          break;
        }
      }
    }
  }

  const total = suivis.length + decroches.length + echeances.length + alertes.length;
  if (total === 0) return null;

  const ids = [...new Set([...suivis.map((s) => s.objectifs.collaborateur_id), ...decroches.map((o) => o.collaborateur_id), ...echeances.map((o) => o.collaborateur_id), ...alertes.map((a) => a.collaborateurId)])];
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
        {alertes.map((a) => (
          <Link key={a.cle} href={`/objectifs/route?de=${a.collaborateurId}`} className={a.niveau === "rouge" ? "font-bold text-red" : "text-[#e08a3a]"}>
            {a.niveau === "rouge" ? "🔴" : "🟠"} {nom(a.collaborateurId)} : {a.texte}
          </Link>
        ))}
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
