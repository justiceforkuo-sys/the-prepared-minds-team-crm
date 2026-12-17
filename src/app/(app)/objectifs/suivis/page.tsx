import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, toISO } from "@/lib/pilotage";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { dateCourte, echeanceSuivi, QUESTIONS_SUIVI, type Objectif, type Suivi } from "@/lib/objectifs";
import { SuiviForm } from "./suivi-form";

type Ligne = Suivi & { objectifs: Pick<Objectif, "id" | "collaborateur_id" | "numero" | "texte" | "premiere_action" | "action_du_jour" | "obstacles" | "date_limite"> };

export default async function SuivisObjectifsPage() {
  const me = await getCurrentPerson();
  if (!me) return null;
  const aujourdhui = toISO(brusselsNow());
  const supabase = (await createClient()) as unknown as SupabaseClient;

  // La RLS ne laisse remonter que les suivis d'objectifs que tu as le droit de voir (jamais un objectif privé d'un autre).
  const { data } = await supabase
    .from("objectif_suivis")
    .select("id, objectif_id, etape, date_prevue, date_faite, note, changement_plan, objectifs!inner(id, collaborateur_id, numero, texte, premiere_action, action_du_jour, obstacles, date_limite)")
    .order("date_prevue")
    .limit(500);
  const lignes = ((data as unknown as Ligne[] | null) ?? []).filter((l) => l.objectifs);

  const ids = [...new Set(lignes.map((l) => l.objectifs.collaborateur_id))];
  const noms = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await (createServiceClient() as unknown as SupabaseClient).from("people").select("id, name").in("id", ids);
    for (const p of (ps as { id: string; name: string }[] | null) ?? []) noms.set(p.id, p.name);
  }

  const aFaire = lignes.filter((l) => !l.date_faite);
  const faits = lignes.filter((l) => l.date_faite).sort((a, b) => (b.date_faite ?? "").localeCompare(a.date_faite ?? "")).slice(0, 12);

  return (
    <div>
      <Link href="/objectifs/mes" className="mb-3 flex items-center gap-1.5 text-sm text-muted">
        ← Mes objectifs
      </Link>
      <h2 className="font-serif text-xl font-semibold text-ink">Suivis des objectifs</h2>
      <p className="mb-4 mt-1 text-xs text-muted">
        Trois temps après le devoir : J+1, J+7 et J+30. Pour chacun : les trois questions, une note, et « Que change-t-on au plan ? ». Seuls les objectifs pro et perso apparaissent ici.
      </p>

      <h3 className="mb-2 text-sm font-bold text-ink">À faire ({aFaire.length})</h3>
      <div className="mb-6 flex flex-col gap-3">
        {aFaire.map((l) => (
          <SuiviForm
            key={l.id}
            suiviId={l.id}
            nom={l.objectifs.collaborateur_id === me.id ? "Moi" : (noms.get(l.objectifs.collaborateur_id) ?? "Collaborateur")}
            lien={l.objectifs.collaborateur_id === me.id ? "/objectifs/mes" : `/objectifs/mes?de=${l.objectifs.collaborateur_id}`}
            etape={l.etape}
            prevu={dateCourte(l.date_prevue)}
            echeance={echeanceSuivi(l.date_prevue, aujourdhui)}
            objectif={`n°${l.objectifs.numero} · ${l.objectifs.texte}`}
            contexte={[
              { question: QUESTIONS_SUIVI[0], reponse: l.objectifs.premiere_action },
              { question: QUESTIONS_SUIVI[1], reponse: l.objectifs.action_du_jour },
              { question: QUESTIONS_SUIVI[2], reponse: l.objectifs.obstacles },
            ]}
            note={l.note ?? ""}
            changement={l.changement_plan ?? ""}
          />
        ))}
        {aFaire.length === 0 && <p className="text-xs text-muted">Aucun suivi en attente.</p>}
      </div>

      {faits.length > 0 && (
        <>
          <h3 className="mb-2 text-sm font-bold text-ink">Faits récemment</h3>
          <div className="flex flex-col gap-2">
            {faits.map((l) => (
              <div key={l.id} className="rounded-2xl border border-line bg-card p-3 text-xs text-muted">
                <strong className="text-ink">{l.objectifs.collaborateur_id === me.id ? "Moi" : (noms.get(l.objectifs.collaborateur_id) ?? "Collaborateur")}</strong> · {l.etape} · fait le {dateCourte(l.date_faite as string)}
                {l.note && <p className="mt-1 text-ink">{l.note}</p>}
                {l.changement_plan && (
                  <p className="mt-1">
                    <strong className="text-ink">Changement au plan.</strong> {l.changement_plan}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
