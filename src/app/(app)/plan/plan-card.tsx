import Link from "next/link";
import { Flame } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { QUATRE_QUESTIONS, RITUELS_JOUR, jourDuPlan, rituelsFaits, type Valeur } from "@/lib/plan-perso";
import { createClient } from "@/utils/supabase/server";

/** Rappel du plan sur la page Aujourd'hui (rien tant que la table n'existe pas). */
export async function PlanCard({ personId, aujourdhui }: { personId: string; aujourdhui: string }) {
  const supabase = (await createClient()) as unknown as SupabaseClient;
  const { data, error } = await supabase.from("plan_perso").select("valeur").eq("owner_id", personId).eq("cle", `jour:${aujourdhui}`).maybeSingle();
  if (error) return null;
  const faits = rituelsFaits((data as { valeur: Valeur } | null)?.valeur);
  const jourSemaine = new Date(`${aujourdhui}T12:00:00Z`).getUTCDay();
  const rappel = jourSemaine === 5 ? "Vendredi : chiffres, miroir et autodiagnostic." : jourSemaine === 0 ? "Dimanche : game plan, semence, vision et une page du livre." : QUATRE_QUESTIONS;
  const n = jourDuPlan(aujourdhui);
  return (
    <Link href="/plan" className="mb-4 flex items-center gap-3 rounded-2xl border border-line bg-card p-3.5 hover:border-gold">
      <Flame size={20} className="flex-shrink-0 text-gold-light" />
      <span className="text-xs text-muted">
        <span className="block text-sm font-bold text-ink">
          Mon plan : {faits} / {RITUELS_JOUR.length} rituels aujourd&apos;hui{n > 0 && n <= 90 ? ` · jour ${n} sur 90` : ""}
        </span>
        {rappel}
      </span>
    </Link>
  );
}
