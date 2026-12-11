import { redirect } from "next/navigation";

// La section « Appels aux partenaires » vit maintenant dans Mon plan : on garde l'ancienne adresse pour les liens et favoris.
export default async function AncienneAdressePartenaires({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  redirect(type ? `/plan/partenaires?type=${encodeURIComponent(type)}` : "/plan/partenaires");
}
