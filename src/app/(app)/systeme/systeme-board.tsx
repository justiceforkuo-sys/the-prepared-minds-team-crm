"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { VoiceTextarea } from "@/components/voice-textarea";
import {
  CHAMPS_NOMBRE,
  JALONS,
  JOURS_SEMAINE,
  LIRE_AGENDA,
  OBJECTIFS,
  OBJECTIF_APPELS_SEMAINE,
  OBJECTIF_FSMA_SEMAINE,
  REGLES,
  RITUELS,
  SEMAINES,
  SEMAINE_TYPE,
  totalSemaine,
  type ChampNombre,
  type LigneSysteme,
} from "@/lib/systeme";
import { cocherJalon, enregistrerJour, type PatchJour } from "./actions";

type Onglet = "suivi" | "semaine" | "rituels" | "jalons" | "regles";
const ONGLETS: { id: Onglet; label: string }[] = [
  { id: "suivi", label: "Mon suivi" },
  { id: "semaine", label: "Ma semaine type" },
  { id: "rituels", label: "Mes rituels" },
  { id: "jalons", label: "Mes jalons" },
  { id: "regles", label: "Mes règles d'or" },
];

const carte = "rounded-2xl border border-line bg-card p-3.5";
const JOURS_COURTS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven."];
const mois = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const dateCourte = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  const j = (d.getUTCDay() + 6) % 7;
  return `${JOURS_COURTS[j] ?? ""} ${d.getUTCDate()} ${mois[d.getUTCMonth()]}`;
};

export function SystemeBoard({
  prenom,
  lectureSeule,
  aujourdhui,
  lignes,
  jalons: jalonsInitiaux,
  crm,
}: {
  prenom: string;
  lectureSeule: boolean;
  aujourdhui: string;
  lignes: LigneSysteme[];
  jalons: Record<string, boolean>;
  crm: Record<string, { appels: number; rdv: number }>;
}) {
  const [onglet, setOnglet] = useState<Onglet>("suivi");
  const [donnees, setDonnees] = useState(() => new Map(lignes.map((l) => [l.jour, l])));
  const [jalons, setJalons] = useState(jalonsInitiaux);
  const [message, setMessage] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const semaineCourante = Math.max(0, SEMAINES.findIndex((s) => s.jours.some((j) => j >= aujourdhui)));
  const [semaine, setSemaine] = useState(aujourdhui > SEMAINES[3].jours[3] ? 3 : semaineCourante);
  const attente = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const courant = useRef(donnees);
  useEffect(() => {
    courant.current = donnees;
  }, [donnees]);

  const ligne = (jour: string): LigneSysteme => courant.current.get(jour) ?? { jour, appels: null, rdv_fixes: null, rdv_faits: null, rdv_annules: null, recos: null, fsma: null, marche: null, ameliorer: null };
  const ecrire = (jour: string, patch: PatchJour) => {
    const m = new Map(courant.current);
    m.set(jour, { ...ligne(jour), ...patch });
    courant.current = m;
    setDonnees(m);
  };
  const envoyer = async (jour: string, patch: PatchJour) => {
    setMessage("Enregistrement…");
    const r = await enregistrerJour(jour, patch);
    setMessage(r.ok ? "Enregistré." : r.error);
  };
  const nombre = (jour: string, champ: ChampNombre, brut: string) => {
    const v = brut.trim() === "" ? null : Math.max(0, Math.min(999, Math.round(Number(brut.replace(",", ".")) || 0)));
    ecrire(jour, { [champ]: v });
    void envoyer(jour, { [champ]: v });
  };
  const texte = (jour: string, champ: "marche" | "ameliorer", v: string) => {
    ecrire(jour, { [champ]: v });
    const cle = `${jour}:${champ}`;
    clearTimeout(attente.current.get(cle));
    setMessage("…");
    attente.current.set(cle, setTimeout(() => void envoyer(jour, { [champ]: courant.current.get(jour)?.[champ] ?? null }), 900));
  };
  useEffect(() => {
    const enAttente = attente.current;
    return () => {
      for (const [cle, t] of enAttente) {
        clearTimeout(t);
        const [jour, champ] = cle.split(":");
        void enregistrerJour(jour, { [champ]: courant.current.get(jour)?.[champ as "marche" | "ameliorer"] ?? null });
      }
    };
  }, []);

  const jalon = async (id: string, fait: boolean) => {
    setJalons((j) => ({ ...j, [id]: fait }));
    setMessage("Enregistrement…");
    const r = await cocherJalon(id, fait);
    setMessage(r.ok ? "Enregistré." : r.error);
  };

  const jours = SEMAINES[semaine].jours;
  const appelsSem = totalSemaine(donnees, jours, "appels");
  const fsmaSem = totalSemaine(donnees, jours, "fsma");
  const recosSem = totalSemaine(donnees, jours, "recos");
  const rdvSem = totalSemaine(donnees, jours, "rdv_faits");
  const faits = Object.values(jalons).filter(Boolean).length;
  const nbJalons = JALONS.reduce((s, p) => s + p.items.length, 0);
  const inputCls = "h-9 w-14 rounded-md border border-line bg-card-alt px-1 text-center text-sm text-ink disabled:opacity-50";

  return (
    <div>
      <h2 className="font-serif text-xl font-semibold text-ink">{lectureSeule ? `Système de ${prenom}` : "Mon système"}</h2>
      <p className="mt-1 text-xs text-muted">
        {lectureSeule ? "Lecture seule : tu relis le suivi de " + prenom + "." : `Ton cap en décembre, ${prenom} : au moins 20 h par semaine pour poser les bases de ton passage à temps plein. Du 7 au 31 décembre, sauf le 25.`}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        {OBJECTIFS.map((o, i) => (
          <div key={o.titre} className={`${carte} !p-3`}>
            <div className="text-[10px] font-bold uppercase tracking-wide text-muted">
              {i + 1}. {o.titre}
            </div>
            <div className="mt-1 text-xs text-ink">{o.texte}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold">
        {ONGLETS.map((o) => (
          <button key={o.id} onClick={() => setOnglet(o.id)} className={`rounded-full border px-3 py-1.5 ${onglet === o.id ? "border-gold bg-gold text-night" : "border-line text-muted"}`}>
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 h-4 text-[11px] text-muted" aria-live="polite">{message}</div>

      {onglet === "suivi" && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5 text-xs font-bold">
            {SEMAINES.map((s, i) => (
              <button key={s.titre} onClick={() => setSemaine(i)} className={`rounded-full border px-3 py-1 ${i === semaine ? "border-gold text-gold-light" : "border-line text-muted"}`}>
                {s.titre}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { l: "Appels", v: `${appelsSem} / ${OBJECTIF_APPELS_SEMAINE}`, ok: appelsSem >= OBJECTIF_APPELS_SEMAINE },
              { l: "FSMA", v: `${fsmaSem} / ${OBJECTIF_FSMA_SEMAINE}`, ok: fsmaSem >= OBJECTIF_FSMA_SEMAINE },
              { l: "RDV faits", v: String(rdvSem), ok: false },
              { l: "Recos prises", v: String(recosSem), ok: false },
            ].map((k) => (
              <div key={k.l} className={`${carte} !p-2.5`}>
                <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{k.l}</div>
                <div className={`text-lg font-bold ${k.ok ? "text-green" : "text-ink"}`}>{k.v}</div>
                <div className="text-[10px] text-muted">{SEMAINES[semaine].titre.toLowerCase()}</div>
              </div>
            ))}
          </div>

          <div className={`${carte} overflow-x-auto !p-2`}>
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="p-1.5 text-left font-bold">Date</th>
                  {CHAMPS_NOMBRE.map((c) => (
                    <th key={c.id} className="p-1.5 font-bold">{c.label}</th>
                  ))}
                  <th className="p-1.5 font-bold" />
                </tr>
              </thead>
              <tbody>
                {jours.map((j) => {
                  const l = donnees.get(j);
                  const futur = j > aujourdhui;
                  const c = crm[j];
                  return (
                    <Fragment key={j}>
                      <tr className={`border-t border-line ${j === aujourdhui ? "bg-card-alt" : ""}`}>
                        <th className="whitespace-nowrap p-1.5 text-left font-bold text-ink">{dateCourte(j)}</th>
                        {CHAMPS_NOMBRE.map((champ) => (
                          <td key={champ.id} className="p-1 text-center">
                            <input
                              type="number"
                              min={0}
                              max={999}
                              inputMode="numeric"
                              aria-label={`${champ.label}, ${dateCourte(j)}`}
                              disabled={futur || lectureSeule}
                              value={l?.[champ.id] ?? ""}
                              onChange={(e) => ecrire(j, { [champ.id]: e.target.value === "" ? null : Number(e.target.value) })}
                              onBlur={(e) => nombre(j, champ.id, e.target.value)}
                              className={inputCls}
                            />
                            {champ.id === "appels" && c && !lectureSeule && (l?.appels ?? null) !== c.appels && (
                              <button type="button" onClick={() => nombre(j, "appels", String(c.appels))} className="block w-full text-[10px] text-gold-light underline">CRM : {c.appels}</button>
                            )}
                            {champ.id === "rdv_fixes" && c && c.rdv > 0 && !lectureSeule && (l?.rdv_fixes ?? null) !== c.rdv && (
                              <button type="button" onClick={() => nombre(j, "rdv_fixes", String(c.rdv))} className="block w-full text-[10px] text-gold-light underline">CRM : {c.rdv}</button>
                            )}
                          </td>
                        ))}
                        <td className="p-1 text-right">
                          <button type="button" disabled={futur} onClick={() => setOuvert(ouvert === j ? null : j)} className="rounded-md border border-line px-2 py-1 text-[11px] font-bold text-ink disabled:opacity-40">
                            {l?.marche || l?.ameliorer ? "Notes ✓" : "Notes"}
                          </button>
                        </td>
                      </tr>
                      {ouvert === j && (
                        <tr className="bg-card-alt">
                          <td colSpan={8} className="p-2">
                            {lectureSeule ? (
                              <div className="grid gap-2 text-xs sm:grid-cols-2">
                                <div><div className="font-bold text-ink">Ce qui a marché</div><div className="whitespace-pre-wrap text-muted">{l?.marche || "—"}</div></div>
                                <div><div className="font-bold text-ink">À améliorer</div><div className="whitespace-pre-wrap text-muted">{l?.ameliorer || "—"}</div></div>
                              </div>
                            ) : (
                              <div className="grid gap-2 sm:grid-cols-2">
                                <div>
                                  <div className="mb-1 text-xs font-bold text-ink">Ce qui a marché</div>
                                  <VoiceTextarea value={l?.marche ?? ""} onChange={(v) => texte(j, "marche", v)} rows={3} placeholder="Écris, ou appuie sur le micro pour dicter." className="!text-sm" />
                                </div>
                                <div>
                                  <div className="mb-1 text-xs font-bold text-ink">À améliorer</div>
                                  <VoiceTextarea value={l?.ameliorer ?? ""} onChange={(v) => texte(j, "ameliorer", v)} rows={3} placeholder="Écris, ou appuie sur le micro pour dicter." className="!text-sm" />
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                <tr className="border-t-2 border-line font-bold text-ink">
                  <th className="p-1.5 text-left">Total {SEMAINES[semaine].titre.toLowerCase()}</th>
                  {CHAMPS_NOMBRE.map((c) => (
                    <td key={c.id} className="p-1.5 text-center">{totalSemaine(donnees, jours, c.id)}</td>
                  ))}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted">
            {lectureSeule
              ? "« CRM : n » apparaît chez la personne quand ses appels notés dans le CRM diffèrent de ce qu'elle a saisi."
              : "Chaque soir, remplis la ligne du jour. Le vendredi, fais le total de la semaine et compare-le aux objectifs : 15 appels minimum, 3 à 4 rendez-vous le lundi, 2 séances FSMA, des recommandations à chaque entretien. « CRM : n » reprend les appels que tu as déjà notés dans le CRM."}
          </p>
        </div>
      )}

      {onglet === "semaine" && (
        <div className="flex flex-col gap-3">
          <div className={`${carte} overflow-x-auto !p-2`}>
            <table className="w-full min-w-[760px] border-collapse text-xs">
              <thead className="text-muted">
                <tr>
                  <th className="p-1.5 text-left font-bold">Heure</th>
                  {JOURS_SEMAINE.map((j) => (
                    <th key={j} className="p-1.5 text-left font-bold">{j}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SEMAINE_TYPE.map((r) => (
                  <tr key={r.heure} className="border-t border-line align-top">
                    <th className="whitespace-nowrap p-1.5 text-left font-bold text-ink">{r.heure}</th>
                    {r.jours.map((c, i) => (
                      <td key={i} className={`p-1.5 ${c ? "text-ink" : "text-muted"} ${/Off|libre/.test(c) ? "font-bold text-green" : ""}`}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink">Le lundi est ton jour fort : c&apos;est ta seule journée entièrement libre, alors c&apos;est là que tu places le plus de rendez-vous.</p>
          <p className="rounded-xl border border-line bg-card p-2.5 text-xs font-bold text-ink">Le vendredi soir est à toi : amis, copine, cinéma. Le travail s&apos;arrête à 16h.</p>
          <div className={carte}>
            <div className="text-sm font-bold text-ink">Comment lire ton agenda</div>
            <ul className="mt-1 list-disc pl-4 text-xs text-ink">
              {LIRE_AGENDA.map((t) => (
                <li key={t} className="mt-1">{t}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {onglet === "rituels" && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">Chaque jour de semaine suit le même fil : tu prépares le matin, tu exécutes dans tes blocs, tu mesures le soir.</p>
          {RITUELS.map((r) => (
            <div key={r.titre} className={carte}>
              <div className="text-sm font-bold text-ink">{r.titre}</div>
              <ul className="mt-1 list-disc pl-4 text-xs text-ink">
                {r.points.map((p) => (
                  <li key={p} className="mt-1">{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {onglet === "jalons" && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted">Coche chaque étape quand elle est faite : tu vois d&apos;un coup d&apos;œil où tu en es. {faits} / {nbJalons} faites.</p>
          {JALONS.map((p) => (
            <div key={p.phase} className={carte}>
              <div className="text-sm font-bold text-ink">{p.phase}</div>
              <table className="mt-1 w-full border-collapse text-xs">
                <tbody>
                  {p.items.map((i) => (
                    <tr key={i.id} className="border-t border-line">
                      <td className="w-9 p-1.5">
                        <input type="checkbox" aria-label={i.texte} checked={jalons[i.id] === true} disabled={lectureSeule} onChange={(e) => void jalon(i.id, e.target.checked)} className="h-6 w-6 cursor-pointer accent-[var(--color-gold)] disabled:opacity-60" />
                      </td>
                      <td className={`p-1.5 font-bold ${jalons[i.id] ? "text-green" : "text-ink"}`}>{i.texte}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {onglet === "regles" && (
        <div className={carte}>
          <ul className="flex flex-col gap-2 text-sm text-ink">
            {REGLES.map((r) => (
              <li key={r} className="rounded-xl border border-line bg-card-alt p-2.5">{r}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Une question sur ton planning ? Parles-en au coaching du lundi ou écris à Justice.</p>
        </div>
      )}
    </div>
  );
}
