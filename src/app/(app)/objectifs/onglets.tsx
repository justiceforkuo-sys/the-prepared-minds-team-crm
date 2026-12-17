import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import type { Person } from "@/types/database";

export type OngletObjectifs = "mes" | "route" | "suivis" | "equipe" | "reglages";

// Barre d'onglets de « Mes objectifs ». La vue d'équipe est proposée aux administrateurs et à ceux qui suivent quelqu'un ;
// les réglages sont réservés à Justice.
export async function OngletsObjectifs({ me, actif }: { me: Person; actif: OngletObjectifs }) {
  let suit = me.is_admin;
  if (!suit) {
    const supabase = (await createClient()) as unknown as SupabaseClient;
    const [{ count: mentores }, { count: directs }] = await Promise.all([
      supabase.from("objectif_mentors").select("collaborateur_id", { count: "exact", head: true }).eq("mentor_id", me.id),
      supabase.from("people").select("id", { count: "exact", head: true }).eq("reports_to", me.id),
    ]);
    suit = (mentores ?? 0) > 0 || (directs ?? 0) > 0;
  }
  const onglets: { id: OngletObjectifs; label: string; href: string; visible: boolean }[] = [
    { id: "mes", label: "Mes objectifs", href: "/objectifs/mes", visible: true },
    { id: "route", label: "Ma route 12 mois", href: "/objectifs/route", visible: true },
    { id: "suivis", label: "Suivis", href: "/objectifs/suivis", visible: true },
    { id: "equipe", label: "Vue d'équipe 12 mois", href: "/objectifs/equipe", visible: suit },
    { id: "reglages", label: "Réglages", href: "/objectifs/reglages", visible: me.slug === "justice" },
  ];
  return (
    <div className="mb-4 flex flex-wrap gap-1.5 text-xs font-bold">
      {onglets
        .filter((o) => o.visible)
        .map((o) => (
          <Link key={o.id} href={o.href} className={`rounded-full border px-3 py-1.5 ${actif === o.id ? "border-gold bg-gold text-night" : "border-line text-muted"}`}>
            {o.label}
          </Link>
        ))}
    </div>
  );
}
