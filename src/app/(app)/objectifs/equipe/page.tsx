import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, toISO } from "@/lib/pilotage";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { dateCourte, joursEntre } from "@/lib/objectifs";
import {
  TRIMESTRES,
  calculRebours,
  couleurAvecSeuil,
  debutFenetre,
  debutPeriode,
  etatJalon,
  finTrimestre,
  libelleTrimestre,
  nombre,
  parametresPour,
  periodeDe,
  ratioRythme,
  trimestreDe,
  unitesMoisVisees,
  type Couleur,
  type Entonnoir,
  type Jalon,
  type ObjectifLite,
} from "@/lib/route12";
import { chargerActivite, chargerDirects, chargerPeriodes, chargerProduction, chargerReglages, contextePerso, sommeDepuis } from "@/lib/route12-data";
import { OngletsObjectifs } from "../onglets";

const COLONNES = "id, collaborateur_id, numero, texte, date_limite, recurrence, categorie, est_principal, indicateur, cible, statut";

const POINT: Record<Couleur, string> = { vert: "bg-green", orange: "bg-[#e08a3a]", rouge: "bg-red", inconnu: "bg-line" };
const MOT: Record<Couleur, string> = { vert: "à l'heure", orange: "rythme en retard", rouge: "jalon dépassé", inconnu: "pas de rythme mesurable" };

function Aval({ valide }: { valide: boolean }) {
  if (valide) return null;
  return <span className="ml-1.5 rounded-full border border-gold px-1.5 py-0.5 text-[10px] font-bold text-gold-light">à valider</span>;
}

export default async function EquipeObjectifsPage() {
  const me = await getCurrentPerson();
  if (!me) return null;
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const aujourdhui = toISO(brusselsNow());
  const trimestreCourant = trimestreDe(aujourdhui);

  const [reglages, periodes] = await Promise.all([chargerReglages(supabase), chargerPeriodes(supabase)]);

  // Uniquement les objectifs pro : la RLS écarte déjà les privés, et on filtre aussi les perso.
  const { data: objData } = await supabase.from("objectifs").select(COLONNES).eq("categorie", "pro").eq("a_saisir", false).neq("statut", "abandonne").limit(1000);
  const objectifs = (objData as ObjectifLite[] | null) ?? [];
  const ids = [...new Set(objectifs.map((o) => o.collaborateur_id))];

  const entete = (
    <>
      <OngletsObjectifs me={me} actif="equipe" />
      <h2 className="font-serif text-xl font-semibold text-ink">Vue d&apos;équipe 12 mois</h2>
      <p className="mb-4 mt-1 text-xs text-muted">Uniquement les objectifs pro : les objectifs perso et privés n&apos;apparaissent jamais ici.</p>
    </>
  );
  if (ids.length === 0) {
    return (
      <div>
        {entete}
        <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">Aucun objectif pro à afficher pour l&apos;instant.</p>
      </div>
    );
  }

  const objIds = objectifs.map((o) => o.id);
  const [jalonsRes, suivisRes, manuelsRes, production, directs, noms] = await Promise.all([
    supabase.from("objectif_jalons").select("id, objectif_id, trimestre, date_jalon, libelle, cible, atteint_le, manuel").in("objectif_id", objIds).order("date_jalon").limit(2000),
    supabase.from("objectif_suivis").select("objectif_id, etape, date_prevue, date_faite").in("objectif_id", objIds).is("date_faite", null).order("date_prevue").limit(500),
    supabase.from("entonnoir_parametres").select("*").in("collaborateur_id", ids),
    chargerProduction(me.is_admin ? "tous" : ids, periodes, aujourdhui),
    chargerDirects(),
    (createServiceClient() as unknown as SupabaseClient).from("people").select("id, name").in("id", ids),
  ]);
  const jalons = (jalonsRes.data as Jalon[] | null) ?? [];
  const suivis = (suivisRes.data as { objectif_id: string; etape: string; date_prevue: string }[] | null) ?? [];
  const manuels = new Map(((manuelsRes.data as ({ collaborateur_id: string } & Partial<Entonnoir> & { source?: string })[] | null) ?? []).map((m) => [m.collaborateur_id, m]));
  const nomDe = new Map(((noms.data as { id: string; name: string }[] | null) ?? []).map((p) => [p.id, p.name.replace(/^([^,]+), (.+)$/, "$2 $1")]));

  const fenetre = Math.max(reglages.alertes.fenetre_ecart_semaines, reglages.alertes.fenetre_orange_semaines);
  const activites = new Map(await Promise.all(ids.map(async (id) => [id, await chargerActivite(id, debutFenetre(aujourdhui, fenetre))] as const)));
  const periodeCourante = periodeDe(periodes, aujourdhui);

  const lignes = ids
    .map((id) => {
      const objs = objectifs.filter((o) => o.collaborateur_id === id);
      const prod = production.get(id);
      const ctx = contextePerso(prod, directs.get(id) ?? 0);
      const jalonsPerso = jalons.filter((j) => objs.some((o) => o.id === j.objectif_id));
      const etats = jalonsPerso.map((j) => ({ j, o: objs.find((o) => o.id === j.objectif_id) as ObjectifLite, e: etatJalon(j, objs.find((o) => o.id === j.objectif_id) as ObjectifLite, ctx, periodes, aujourdhui) }));
      const depasse = etats.some((x) => x.e.depasse);

      // Jalon du trimestre : le prochain non atteint, sinon le suivant à venir.
      const nonAtteints = etats.filter((x) => !x.e.atteint);
      const duTrimestre = nonAtteints.find((x) => trimestreDe(x.j.date_jalon) === trimestreCourant) ?? null;
      const prochain = duTrimestre ?? nonAtteints.find((x) => x.j.date_jalon >= aujourdhui) ?? null;

      // Rythme : DV planifiés réels par semaine contre ce que demande le calcul à l'envers.
      let ratioLong: number | null = null;
      let ratioCourt: number | null = null;
      const vise = unitesMoisVisees(objs, prod?.parPeriode[periodeCourante] ?? 0, aujourdhui);
      if (vise) {
        const { parametres } = parametresPour(reglages.entonnoir, manuels.get(id) ?? null, prod?.contrats90 ?? 0, prod?.unites90 ?? 0);
        const requis = calculRebours(vise.unites, parametres).dv1PlanifiesSemaine;
        const a = activites.get(id);
        if (a && requis > 0) {
          const f = (sem: number) => ratioRythme(sommeDepuis(a.dvPlanifies, debutFenetre(aujourdhui, sem), aujourdhui), sem, requis).ratio;
          ratioLong = f(reglages.alertes.fenetre_ecart_semaines);
          ratioCourt = f(reglages.alertes.fenetre_orange_semaines);
        }
      }
      const couleur = couleurAvecSeuil(depasse, ratioCourt, reglages.alertes.seuil_orange);
      const principal = objs.find((o) => o.est_principal) ?? null;
      const suivi = suivis.filter((s) => principal && s.objectif_id === principal.id)[0] ?? null;
      return { id, nom: nomDe.get(id) ?? "Collaborateur", principal, duTrimestre, prochain, ratioLong, couleur, suivi };
    })
    .sort((a, b) => a.nom.localeCompare(b.nom));

  const dansLeVert = lignes.filter((l) => l.couleur === "vert").length;

  // Totaux par trimestre
  const toutes = me.is_admin ? [...production.values()] : ids.map((id) => production.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
  const jalonsTri = (t: string, indicateur?: string) =>
    jalons
      .filter((j) => j.trimestre === t)
      .map((j) => ({ j, o: objectifs.find((o) => o.id === j.objectif_id) as ObjectifLite }))
      .filter((x) => x.o && (!indicateur || x.o.indicateur === indicateur))
      .map((x) => ({ ...x, e: etatJalon(x.j, x.o, contextePerso(production.get(x.o.collaborateur_id), directs.get(x.o.collaborateur_id) ?? 0), periodes, aujourdhui) }));

  const totaux = TRIMESTRES.map((t) => {
    const cible = reglages.cibles.find((c) => c.trimestre === t) ?? null;
    const tous = jalonsTri(t);
    const fsma = jalonsTri(t, "fsma");
    const collabs = jalonsTri(t, "collabs");
    // Unités du dernier mois OVB du trimestre s'il a commencé, sinon (trimestre en cours) le mois OVB en cours.
    const cleFin = periodeDe(periodes, finTrimestre(t));
    const cle = debutPeriode(periodes, cleFin) <= aujourdhui ? cleFin : t === trimestreCourant ? periodeCourante : null;
    const unites = cle ? toutes.reduce((s, p) => s + (p.parPeriode[cle] ?? 0), 0) : null;
    return { t, cible, tous, fsma, collabs, unites, cle };
  });

  return (
    <div>
      {entete}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-card p-3.5 text-sm">
        <span className="text-ink">
          <strong>{dansLeVert}</strong> personne{dansLeVert > 1 ? "s" : ""} dans le vert sur <strong>{lignes.length}</strong>
        </span>
        <span className="text-xs text-muted">
          Cibles d&apos;équipe<Aval valide={reglages.valide.cibles} /> · calcul à l&apos;envers<Aval valide={reglages.valide.entonnoir} /> · seuils<Aval valide={reglages.valide.alertes} />
        </span>
        {me.slug === "justice" && (
          <Link href="/objectifs/reglages" className="ml-auto text-xs text-gold-light underline">
            Modifier les réglages
          </Link>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="text-muted">
            <tr>
              <th className="p-2.5 font-bold">Personne</th>
              <th className="p-2.5 font-bold">Objectif principal (pro)</th>
              <th className="p-2.5 font-bold">Date</th>
              <th className="p-2.5 font-bold">Jalon du trimestre</th>
              <th className="p-2.5 font-bold">Rythme sur {reglages.alertes.fenetre_ecart_semaines} sem.</th>
              <th className="p-2.5 font-bold">Prochain suivi</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id} className="border-t border-line align-top text-ink">
                <td className="p-2.5 font-bold">
                  <span title={MOT[l.couleur]} className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle ${POINT[l.couleur]}`} />
                  <Link href={`/objectifs/route?de=${l.id}`} className="underline">
                    {l.nom}
                  </Link>
                </td>
                <td className="p-2.5">{l.principal ? l.principal.texte : <span className="text-muted">Pas d&apos;objectif principal pro</span>}</td>
                <td className="whitespace-nowrap p-2.5">{l.principal?.date_limite ? dateCourte(l.principal.date_limite) : "—"}</td>
                <td className="p-2.5">
                  {l.prochain ? (
                    <>
                      {l.prochain.j.libelle}
                      <span className="block text-[11px] text-muted">
                        {dateCourte(l.prochain.j.date_jalon)}
                        {l.prochain.e.depasse ? " · dépassé" : ""}
                        {!l.prochain.e.capable ? " · manuel" : ""}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted">Aucun jalon à venir</span>
                  )}
                </td>
                <td className="whitespace-nowrap p-2.5">
                  {l.ratioLong === null ? <span className="text-muted">—</span> : `${nombre(l.ratioLong * 100)} %`}
                </td>
                <td className="whitespace-nowrap p-2.5">
                  {l.suivi ? (
                    <>
                      {l.suivi.etape} · {dateCourte(l.suivi.date_prevue)}
                      {l.suivi.date_prevue < aujourdhui && <span className="block text-[11px] font-bold text-red">en retard de {joursEntre(l.suivi.date_prevue, aujourdhui)} j</span>}
                    </>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[11px] text-muted">
        Rythme = DV planifiés réels par semaine ÷ ce que demande le calcul à l&apos;envers pour l&apos;objectif en unités. « — » : pas d&apos;objectif pro en unités. Vert : à l&apos;heure · orange : sous {nombre(reglages.alertes.seuil_orange * 100)} % sur {reglages.alertes.fenetre_orange_semaines} semaines · rouge : un jalon dépassé et non atteint.
      </p>

      <h3 className="mb-2 mt-6 text-sm font-bold text-ink">Totaux par trimestre</h3>
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="text-muted">
            <tr>
              <th className="p-2.5 font-bold">Trimestre</th>
              <th className="p-2.5 font-bold">Cible d&apos;équipe<Aval valide={reglages.valide.cibles} /></th>
              <th className="p-2.5 font-bold">Unités {me.is_admin ? "de l'équipe" : "de tes filleuls"}</th>
              <th className="p-2.5 font-bold">Jalons pro atteints</th>
              <th className="p-2.5 font-bold">Agréments FSMA</th>
              <th className="p-2.5 font-bold">Collaborateurs en direct</th>
            </tr>
          </thead>
          <tbody>
            {totaux.map((x) => {
              const atteints = (l: typeof x.tous) => l.filter((y) => y.e.atteint).length;
              return (
                <tr key={x.t} className={`border-t border-line align-top text-ink ${x.t === trimestreCourant ? "bg-card-alt" : ""}`}>
                  <td className="p-2.5 font-bold">
                    {libelleTrimestre(x.t)}
                    {x.t === trimestreCourant && <span className="block text-[10px] font-normal text-gold-light">en cours</span>}
                  </td>
                  <td className="p-2.5">{x.cible?.texte ?? <span className="text-muted">—</span>}</td>
                  <td className="p-2.5">
                    {x.unites === null ? (
                      <span className="text-muted">à venir</span>
                    ) : (
                      <>
                        {nombre(x.unites)} U
                        {x.cible?.unites_mois ? <span className="block text-[11px] text-muted">cible {nombre(x.cible.unites_mois)} U / mois</span> : null}
                      </>
                    )}
                  </td>
                  <td className="p-2.5">{x.tous.length ? `${atteints(x.tous)} / ${x.tous.length}` : <span className="text-muted">—</span>}</td>
                  <td className="p-2.5">
                    {x.fsma.length ? `${atteints(x.fsma)} / ${x.fsma.length} jalons` : <span className="text-muted">—</span>}
                    {x.cible?.agrements_fsma ? <span className="block text-[11px] text-muted">cible {x.cible.agrements_fsma} agrément(s)</span> : null}
                  </td>
                  <td className="p-2.5">
                    {x.collabs.length ? `${atteints(x.collabs)} / ${x.collabs.length} jalons` : <span className="text-muted">—</span>}
                    {x.cible?.recrues ? <span className="block text-[11px] text-muted">cible {x.cible.recrues} recrue(s)</span> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-1.5 text-[11px] text-muted">
        Jalons FA et FT2 : toujours manuels (critères pas encore vérifiés), le CRM ne les coche jamais tout seul.
      </p>
    </div>
  );
}
