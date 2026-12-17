import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCurrentPerson } from "@/lib/current-person";
import { brusselsNow, toISO } from "@/lib/pilotage";
import { createClient } from "@/utils/supabase/server";
import { chargerPeriodes, chargerProduction, chargerReglages } from "@/lib/route12-data";
import { OngletsObjectifs } from "../onglets";
import { ReglagesForm } from "./reglages-form";

export default async function ReglagesObjectifsPage() {
  const me = await getCurrentPerson();
  if (!me || me.slug !== "justice") notFound();
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const aujourdhui = toISO(brusselsNow());
  const [reglages, periodes] = await Promise.all([chargerReglages(supabase), chargerPeriodes(supabase)]);

  // Repère pour décider : la moyenne réelle du CRM sur 90 jours, toute l'équipe.
  const prod = await chargerProduction("tous", periodes, aujourdhui);
  let contrats = 0;
  let unites = 0;
  for (const p of prod.values()) {
    contrats += p.contrats90;
    unites += p.unites90;
  }

  return (
    <div>
      <OngletsObjectifs me={me} actif="reglages" />
      <h2 className="font-serif text-xl font-semibold text-ink">Réglages de la route 12 mois</h2>
      <p className="mb-4 mt-1 text-xs text-muted">
        Réservé à Justice. Rien n&apos;est figé dans le code : ces valeurs pilotent la vue d&apos;équipe, le calcul à l&apos;envers et les alertes. Tant qu&apos;un bloc n&apos;est pas validé, il s&apos;affiche partout avec l&apos;étiquette « à valider ».
      </p>
      <ReglagesForm reglages={reglages} moyenneCrm={{ contrats, unites }} />
    </div>
  );
}
