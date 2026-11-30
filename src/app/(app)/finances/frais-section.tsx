"use client";

import { Fragment, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

// Frais professionnels déductibles : une ligne par dépense (table finance_frais), un % d'usage pro par catégorie ET par année
// (table finance_frais_pct). Le montant déductible est toujours recalculé (total × %), jamais saisi à la main.

export interface Frais {
  id: string;
  person_id: string;
  spent_on: string;
  compte: string;
  categorie: string;
  fournisseur: string;
  montant: number;
}
export interface FraisPct {
  annee: number;
  categorie: string;
  pct: number;
  justification: string | null;
}

export const CATEGORIES_FRAIS = [
  "FSMA",
  "Matériel",
  "Logiciels / outils pro",
  "Frais bancaires - compte pro BE95",
  "Formation / événements",
  "Séminaire Marbella",
  "Séminaire Marbella - repas",
  "Voiture - carburant",
  "Voiture - entretien/assurance",
  "Voiture - parking",
  "Télécom",
  "Frais bancaires - comptes privés",
  "Basic-Fit (prospection + forme)",
  "À vérifier",
  "Privé (exclu)",
];
const COMPTES = ["BNP pro BE95", "BNP privé BE23", "Revolut", "Autre"];
const A_VERIFIER = "À vérifier";

const inputCls = "rounded-md border border-line bg-card-alt px-2 py-1.5 text-xs text-ink outline-none focus:border-gold";
const goldBtn = "rounded-md bg-gold px-3 py-1.5 text-xs font-bold text-night disabled:opacity-50";

const eur = (n: number) =>
  n.toLocaleString("fr-BE", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));
const round2 = (n: number) => Math.round(n * 100) / 100;
const todayBrussels = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
const dateFr = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-BE", { day: "numeric", month: "short", year: "numeric" });

export function FraisSection({ personId, initialFrais, initialPct, anneePrecedente = false }: { personId: string; initialFrais: Frais[]; initialPct: FraisPct[]; anneePrecedente?: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [today] = useState(todayBrussels);
  const [frais, setFrais] = useState(initialFrais);
  const [pcts, setPcts] = useState(initialPct);
  const currentYear = Number(today.slice(0, 4));
  const years = useMemo(() => {
    const ys = new Set<number>([currentYear, ...(anneePrecedente ? [currentYear - 1] : []), ...frais.map((f) => Number(f.spent_on.slice(0, 4)))]);
    return [...ys].sort((a, b) => b - a);
  }, [frais, currentYear, anneePrecedente]);
  const [year, setYear] = useState(currentYear);
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ date: today, compte: COMPTES[0], categorie: CATEGORIES_FRAIS[2], fournisseur: "", montant: "" });
  const [msg, setMsg] = useState<string | null>(null);

  const pctOf = (cat: string) => pcts.find((p) => p.annee === year && p.categorie === cat);

  const rows = useMemo(() => {
    const ofYear = frais.filter((f) => f.spent_on.startsWith(String(year)));
    const cats = [...CATEGORIES_FRAIS, ...[...new Set(ofYear.map((f) => f.categorie))].filter((c) => !CATEGORIES_FRAIS.includes(c))];
    return cats
      .map((cat) => {
        const lines = ofYear.filter((f) => f.categorie === cat).sort((a, b) => a.spent_on.localeCompare(b.spent_on));
        const total = round2(lines.reduce((s, f) => s + f.montant, 0));
        const p = pcts.find((x) => x.annee === year && x.categorie === cat);
        const pct = p?.pct ?? 0;
        return { cat, lines, total, pct, exact: total * pct, deductible: round2(total * pct), justification: p?.justification ?? null };
      })
      .filter((r) => r.lines.length > 0 || r.pct > 0);
  }, [frais, pcts, year]);

  const totals = useMemo(() => {
    const paid = rows.reduce((s, r) => s + r.total, 0);
    // Somme des montants exacts, arrondie une seule fois (arrondir ligne par ligne fait dériver le total d'un centime)
    const deductible = round2(rows.reduce((s, r) => s + r.exact, 0));
    // Projection sur 12 mois pour l'année en cours : le déductible de la période écoulée ramené à l'année entière
    let projection: number | null = null;
    if (year === currentYear) {
      const month = Number(today.slice(5, 7));
      const dim = new Date(currentYear, month, 0).getDate();
      const elapsed = month - 1 + Number(today.slice(8, 10)) / dim;
      if (elapsed >= 1) projection = (deductible * 12) / elapsed;
    }
    return { paid, deductible, projection };
  }, [rows, year, currentYear, today]);

  const toVerify = rows.find((r) => r.cat === A_VERIFIER);

  const savePct = async (cat: string, raw: string) => {
    const value = num(raw);
    if (!(value >= 0 && value <= 100)) return setMsg("Le pourcentage doit être entre 0 et 100.");
    const pct = round2(value) / 100;
    const justification = pctOf(cat)?.justification ?? null;
    setPcts((cur) => [...cur.filter((p) => !(p.annee === year && p.categorie === cat)), { annee: year, categorie: cat, pct, justification }]);
    const { error } = await supabase
      .from("finance_frais_pct")
      .upsert({ person_id: personId, annee: year, categorie: cat, pct, justification, updated_at: new Date().toISOString() }, { onConflict: "person_id,annee,categorie" });
    setMsg(error ? error.message : null);
  };

  const recategorize = async (f: Frais, categorie: string) => {
    setFrais((cur) => cur.map((x) => (x.id === f.id ? { ...x, categorie } : x)));
    const { error } = await supabase.from("finance_frais").update({ categorie }).eq("id", f.id);
    if (error) {
      setFrais((cur) => cur.map((x) => (x.id === f.id ? f : x)));
      setMsg(error.message);
    }
  };

  const remove = async (f: Frais) => {
    if (!confirm(`Supprimer cette ligne (${f.fournisseur || f.categorie}, ${eur(f.montant)}) ?`)) return;
    const { error } = await supabase.from("finance_frais").delete().eq("id", f.id);
    if (error) return setMsg(error.message);
    setFrais((cur) => cur.filter((x) => x.id !== f.id));
  };

  const add = async () => {
    const montant = num(form.montant);
    if (!form.date || !(montant > 0)) return setMsg("Entre une date et un montant.");
    const { data, error } = await supabase
      .from("finance_frais")
      .insert({ person_id: personId, spent_on: form.date, compte: form.compte, categorie: form.categorie, fournisseur: form.fournisseur.trim(), montant })
      .select()
      .single();
    if (error || !data) return setMsg(error?.message ?? "Enregistrement impossible.");
    setFrais((cur) => [...cur, { ...(data as Frais), montant: Number((data as Frais).montant) }]);
    setYear(Number(form.date.slice(0, 4)));
    setForm((f) => ({ ...f, fournisseur: "", montant: "" }));
    setMsg("Ligne ajoutée.");
  };

  return (
    <div className="mt-4 rounded-2xl border border-line bg-card p-3.5">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between text-left">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Frais professionnels déductibles</span>
        {open ? <ChevronUp size={16} className="text-muted" /> : <ChevronDown size={16} className="text-muted" />}
      </button>

      {open && (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {years.map((y) => (
              <button
                key={y}
                onClick={() => {
                  setYear(y);
                  setExpanded(null);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-bold ${y === year ? "border-gold text-gold-light" : "border-line text-muted"}`}
              >
                {y}
              </button>
            ))}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-card-alt p-2.5">
              <div className="text-[10px] font-bold uppercase text-muted">Total payé</div>
              <div className="font-serif text-lg font-semibold text-ink">{eur(totals.paid)}</div>
            </div>
            <div className="rounded-xl bg-card-alt p-2.5">
              <div className="text-[10px] font-bold uppercase text-muted">Déductible {year}</div>
              <div className="font-serif text-lg font-semibold text-gold-light">{eur(totals.deductible)}</div>
              {totals.projection !== null && <div className="text-[10px] text-muted">≈ {eur(totals.projection)} sur 12 mois</div>}
            </div>
          </div>

          {toVerify && toVerify.total > 0 && (
            <div className="mt-2 flex gap-2 rounded-xl border border-line bg-card-alt p-2.5 text-xs text-muted">
              <AlertTriangle size={14} className="mt-0.5 flex-shrink-0 text-gold-light" />
              <span>
                {eur(toVerify.total)} en « À vérifier » ({toVerify.lines.length} ligne{toVerify.lines.length > 1 ? "s" : ""}) ne comptent pas encore. Ouvre la catégorie et range chaque ligne dans la bonne catégorie.
              </span>
            </div>
          )}

          <div className="mt-3 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead>
                <tr className="bg-card-alt text-left text-[10px] font-bold uppercase tracking-wide text-muted">
                  <th className="px-2.5 py-1.5">Catégorie</th>
                  <th className="px-2.5 py-1.5 text-right">Lignes</th>
                  <th className="px-2.5 py-1.5 text-right">Total payé</th>
                  <th className="px-2.5 py-1.5 text-right">% pro</th>
                  <th className="px-2.5 py-1.5 text-right">Déductible</th>
                  <th className="px-2.5 py-1.5">Justificatif</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-2.5 py-2 text-muted">
                      Aucun frais enregistré pour {year}.
                    </td>
                  </tr>
                )}
                {rows.map((r) => (
                  <Fragment key={r.cat}>
                    <tr className="border-t border-line align-top">
                      <td className="px-2.5 py-1.5">
                        <button onClick={() => setExpanded(expanded === r.cat ? null : r.cat)} className="flex items-center gap-1 text-left font-bold text-ink" aria-expanded={expanded === r.cat}>
                          {expanded === r.cat ? <ChevronUp size={12} className="flex-shrink-0 text-muted" /> : <ChevronDown size={12} className="flex-shrink-0 text-muted" />}
                          {r.cat}
                        </button>
                      </td>
                      <td className="px-2.5 py-1.5 text-right text-muted">{r.lines.length}</td>
                      <td className="whitespace-nowrap px-2.5 py-1.5 text-right text-ink">{eur(r.total)}</td>
                      <td className="px-2.5 py-1.5 text-right">
                        <label className="inline-flex items-center gap-1 text-muted">
                          <input
                            key={`${year}-${r.cat}-${r.pct}`}
                            defaultValue={String(round2(r.pct * 100)).replace(".", ",")}
                            inputMode="decimal"
                            onBlur={(e) => {
                              if (num(e.target.value) !== round2(r.pct * 100)) void savePct(r.cat, e.target.value);
                            }}
                            className={`${inputCls} w-14 text-right`}
                            aria-label={`% d'usage pro, ${r.cat}`}
                          />
                          %
                        </label>
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-1.5 text-right font-bold text-gold-light">{eur(r.deductible)}</td>
                      <td className="px-2.5 py-1.5 text-muted">{r.justification}</td>
                    </tr>
                    {expanded === r.cat && (
                      <tr className="bg-card-alt">
                        <td colSpan={6} className="px-2.5 py-2">
                          <table className="w-full border-collapse text-xs">
                            <tbody>
                              {r.lines.map((f) => (
                                <tr key={f.id} className="border-t border-line first:border-t-0">
                                  <td className="whitespace-nowrap py-1 pr-2 text-muted">{dateFr(f.spent_on)}</td>
                                  <td className="py-1 pr-2 text-ink">{f.fournisseur || "—"}</td>
                                  <td className="py-1 pr-2 text-muted">{f.compte}</td>
                                  <td className="whitespace-nowrap py-1 pr-2 text-right font-bold text-ink">{eur(f.montant)}</td>
                                  <td className="py-1 pr-2">
                                    <select value={f.categorie} onChange={(e) => recategorize(f, e.target.value)} className={`${inputCls} max-w-[170px]`} aria-label="Changer de catégorie">
                                      {[...CATEGORIES_FRAIS, ...(CATEGORIES_FRAIS.includes(f.categorie) ? [] : [f.categorie])].map((c) => (
                                        <option key={c}>{c}</option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="py-1">
                                    <button onClick={() => remove(f)} className="text-muted hover:text-red" aria-label="Supprimer la ligne">
                                      <Trash2 size={13} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="border-t border-line bg-card-alt font-bold">
                    <td className="px-2.5 py-1.5 text-ink">Total {year}</td>
                    <td className="px-2.5 py-1.5 text-right text-muted">{rows.reduce((n, r) => n + r.lines.length, 0)}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5 text-right text-ink">{eur(totals.paid)}</td>
                    <td />
                    <td className="whitespace-nowrap px-2.5 py-1.5 text-right text-gold-light">{eur(totals.deductible)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <button onClick={() => setShowForm((s) => !s)} className="mt-3 flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs text-ink">
            <Plus size={13} /> Ajouter une dépense
          </button>
          {showForm && (
            <div className="mt-2 grid gap-2 rounded-xl border border-line bg-card-alt p-2.5 text-xs sm:grid-cols-2">
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
              <select value={form.compte} onChange={(e) => setForm({ ...form, compte: e.target.value })} className={inputCls}>
                {COMPTES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })} className={inputCls}>
                {CATEGORIES_FRAIS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input value={form.montant} inputMode="decimal" onChange={(e) => setForm({ ...form, montant: e.target.value })} placeholder="Montant (€)" className={inputCls} />
              <input value={form.fournisseur} onChange={(e) => setForm({ ...form, fournisseur: e.target.value })} placeholder="Fournisseur" className={`${inputCls} sm:col-span-2`} />
              <button onClick={add} className={`${goldBtn} sm:col-span-2`}>
                Ajouter
              </button>
            </div>
          )}

          <div className="mt-3 text-[11px] text-muted">
            Le % d&apos;usage pro se règle par catégorie et par année ; le déductible se recalcule tout seul. Garde la preuve de chaque frais (facture, extrait). Outil de suivi personnel : il ne remplace pas l&apos;avis d&apos;un comptable.
          </div>
          {msg && <div className="mt-1 text-[11px] text-ink">{msg}</div>}
        </>
      )}
    </div>
  );
}
