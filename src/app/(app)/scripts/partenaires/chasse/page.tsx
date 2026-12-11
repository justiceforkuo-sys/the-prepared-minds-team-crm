import { redirect } from "next/navigation";

// La chasse aux partenaires vit maintenant dans Mon plan : on garde l'ancienne adresse pour les liens et favoris.
export default function AncienneAdresseChasse() {
  redirect("/plan/partenaires/chasse");
}
