"use server";

import { Resend } from "resend";
import { getCurrentPerson } from "@/lib/current-person";
import { createServiceClient } from "@/utils/supabase/service";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://the-prepared-minds-team-crm.vercel.app";

export type MotDePasseResult = { ok: true; message: string } | { ok: false; error: string };

/**
 * Envoie à un collaborateur un lien à usage unique pour choisir un nouveau mot de passe.
 * Le lien part à l'adresse de CONNEXION du compte ; l'administrateur ne voit ni le lien ni le mot de passe.
 */
export async function envoyerNouveauMotDePasse(personId: string): Promise<MotDePasseResult> {
  const me = await getCurrentPerson();
  if (!me?.is_admin) return { ok: false, error: "Non autorisé." };

  const service = createServiceClient();
  const { data: cible } = await service.from("people").select("name, email, active, auth_user_id").eq("id", personId).maybeSingle();
  if (!cible) return { ok: false, error: "Fiche introuvable." };
  if (!cible.active) return { ok: false, error: "Cette fiche est désactivée." };
  if (!cible.auth_user_id) return { ok: false, error: "Cette fiche n'a pas encore de compte de connexion." };

  const { data: compte, error: compteErreur } = await service.auth.admin.getUserById(cible.auth_user_id);
  const email = compte?.user?.email;
  if (compteErreur || !email) return { ok: false, error: "Compte de connexion introuvable." };

  const { data: lien, error: lienErreur } = await service.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo: `${SITE_URL}/reset-password` },
  });
  if (lienErreur || !lien.properties?.action_link) return { ok: false, error: `Lien impossible à créer : ${lienErreur?.message ?? "erreur inconnue"}` };

  const prenom = cible.name.trim().split(/\s+/)[0];
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "Prepared Minds Team <onboarding@resend.dev>",
    to: email,
    subject: "Choisis ton nouveau mot de passe CRM",
    text: [
      `Bonjour ${prenom},`,
      "",
      "Voici ton lien pour choisir un nouveau mot de passe pour le CRM :",
      `${SITE_URL}/activer?to=${encodeURIComponent(lien.properties.action_link)}`,
      "",
      "Le lien ne sert qu'une fois et expire. Si tu n'as rien demandé, ignore ce message.",
      "",
      "Prepared Minds Team",
    ].join("\n"),
  });
  if (error) return { ok: false, error: `L'e-mail n'est pas parti : ${error.message}` };

  const autre = cible.email && cible.email.toLowerCase() !== email.toLowerCase();
  return { ok: true, message: `Lien envoyé à ${email}.${autre ? ` Attention : la fiche indique ${cible.email}, mais la connexion se fait avec ${email}.` : ""}` };
}
