// Contacts venus d'Instagram ou de Facebook : on garde le pseudo (ou le lien du profil) et on en tire
// le lien du profil et celui de la messagerie. Aucune connexion aux comptes : le collaborateur écrit lui-même.

export type Reseau = "instagram" | "facebook";

/** Pseudo nettoyé à partir de « @pseudo », « pseudo » ou d'un lien de profil. Vide si rien d'exploitable. */
export function pseudoDe(reseau: Reseau, brut: string | null | undefined): string {
  let v = (brut ?? "").trim();
  if (!v) return "";
  const m = v.match(reseau === "instagram" ? /instagram\.com\/([^/?#\s]+)/i : /(?:facebook|fb)\.com\/(?:profile\.php\?id=(\d+)|([^/?#\s]+))/i);
  if (m) v = (m[1] ?? m[2] ?? "").trim();
  v = v.replace(/^@/, "").replace(/\/+$/, "");
  return /^[A-Za-z0-9._-]{1,100}$/.test(v) ? v : "";
}

/** Lien du profil et lien pour écrire un message (Instagram Direct ou Messenger). */
export function liensReseau(reseau: Reseau, brut: string | null | undefined): { profil: string; message: string } | null {
  const p = pseudoDe(reseau, brut);
  if (!p) return null;
  if (reseau === "instagram") return { profil: `https://www.instagram.com/${p}/`, message: `https://ig.me/m/${p}` };
  const numerique = /^\d+$/.test(p);
  return {
    profil: numerique ? `https://www.facebook.com/profile.php?id=${p}` : `https://www.facebook.com/${p}`,
    message: `https://m.me/${p}`,
  };
}
