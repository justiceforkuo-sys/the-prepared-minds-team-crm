"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Edit3, ListChecks, Plus, Trash2, X, Zap } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { FOLLOW_UP_MAX, FOLLOW_UP_MIN, isSaneFollowUpDate } from "@/lib/follow-ups";
import { fmtDate } from "@/lib/format";
import { brusselsDate } from "@/lib/linkedin/fetch";
import { FollowUpBanner } from "./follow-up-banner";
import { CallButton } from "@/components/call-button";
import { liensReseau, pseudoDe } from "@/lib/reseaux";
import { RdvReportButton } from "@/components/rdv-report";
import type {
  ConnectionStatus,
  ExistingContactMatch,
  Priority,
  Prospect,
  ProspectCategory,
  ProspectStage,
} from "@/types/database";

const STAGES: ProspectStage[] = ["À contacter", "Contacté", "Répondu", "RDV pris", "Entretien / Dossier", "Perdu"];
const PRESCRIPTEUR_STAGES: ProspectStage[] = [
  "Contacté",
  "Répondu",
  "Échange qualifié",
  "Mise en relation obtenue",
  "Nouveau lead client généré",
  "Sans suite",
];
// Dégradé navy → or à mesure qu'un prospect avance dans le cycle, vert pour
// l'état positif terminal, rouge pour Perdu — palette de marque (logo PMT).
// "var(--color-gold-light)" plutôt qu'un navy figé : cette couleur sert de
// texte (select de statut) sur un fond de carte qui devient sombre en mode
// nuit — un navy fixe y serait illisible, le token s'adapte automatiquement.
const STAGE_COLOR: Record<ProspectStage, string> = {
  "À contacter": "#8a97b0",
  Contact: "#5a6b85",
  Invité: "var(--color-gold-light)",
  "Présentation faite": "var(--color-gold-light)",
  Suivi: "#1f8158",
  Partenaire: "#1f8158",
  Perdu: "#b3543a",
  Contacté: "#5a6b85",
  Répondu: "var(--color-gold-light)",
  "RDV pris": "#f5cd54",
  "Entretien / Dossier": "#1f8158",
  "Échange qualifié": "var(--color-gold-light)",
  "Mise en relation obtenue": "#f5cd54",
  "Nouveau lead client généré": "#1f8158",
  "Sans suite": "#b3543a",
};
const stagesFor = (category: ProspectCategory) => (category === "prescripteur" ? PRESCRIPTEUR_STAGES : STAGES);

const PRIORITIES: Priority[] = ["A", "B", "C"];
const PRIORITY_COLOR: Record<Priority, string> = { A: "#1e3a6d", B: "#5a6b85", C: "#8a97ab" };
const PRIORITY_LABEL: Record<Priority, string> = { A: "A — Prioritaire", B: "B — Normal", C: "C — À nourrir" };
const CATEGORIES: ProspectCategory[] = ["client", "recrutement", "prescripteur"];
const CATEGORY_LABEL: Record<ProspectCategory, string> = {
  client: "Client",
  recrutement: "Recrutement",
  prescripteur: "Prescripteur",
};
const CATEGORY_COLOR: Record<ProspectCategory, string> = {
  client: "#172047",
  recrutement: "#1f8158",
  prescripteur: "#b8923f",
};
const CONNECTION_STATUSES: ConnectionStatus[] = ["En attente", "Oui", "Non"];

// Liste des 100 (parcours du nouveau) : classement de chaque personne de l'entourage
type Classement = "travailleur" | "non_travailleur" | "potentiel_recrutement";
const CLASSEMENTS: Classement[] = ["travailleur", "non_travailleur", "potentiel_recrutement"];
const CLASSEMENT_LABEL: Record<Classement, string> = {
  travailleur: "Travailleur",
  non_travailleur: "Non travailleur",
  potentiel_recrutement: "Potentiel recrutement",
};
type ProspectRow = Prospect & { classement_liste?: Classement | null };

type FormValues = {
  name: string;
  phone: string;
  instagram: string;
  facebook: string;
  source: string;
  notes: string;
  next_follow_up: string;
  priority: Priority;
  category: ProspectCategory;
  network_contact_name: string;
  connection_status: ConnectionStatus | "";
  classement_liste: Classement | "";
};

const emptyForm: FormValues = {
  name: "",
  phone: "",
  instagram: "",
  facebook: "",
  source: "",
  notes: "",
  next_follow_up: "",
  priority: "B",
  category: "client",
  network_contact_name: "",
  connection_status: "",
  classement_liste: "",
};

export function ProspectsBoard({ ownerId, vue }: { ownerId: string; vue?: string }) {
  const supabase = createClient();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [stageFilter, setStageFilter] = useState<ProspectStage | "Tous">("Tous");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "Tous">("Tous");
  const [categoryFilter, setCategoryFilter] = useState<ProspectCategory | "Tous">("Tous");
  const [classementFilter, setClassementFilter] = useState<Classement | "Tous">("Tous");
  const [notice, setNotice] = useState<string | null>(null);
  const [inLists, setInLists] = useState(0);

  const [showQuick, setShowQuick] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickCategory, setQuickCategory] = useState<ProspectCategory>("client");
  const [quickCrossMatch, setQuickCrossMatch] = useState<ExistingContactMatch[] | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Prospect | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [formCrossMatch, setFormCrossMatch] = useState<ExistingContactMatch[] | null>(null);

  useEffect(() => {
    // Les contacts des listes importées (des milliers) se travaillent depuis « Listes » ; ils n'apparaissent ici que
    // lorsqu'ils sont avancés (étape autre que « À contacter ») ou ont une date de relance.
    supabase
      .from("prospects")
      .select("*")
      .or("list_id.is.null,next_follow_up.not.is.null,stage.neq.À contacter")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setProspects((data as Prospect[]) ?? []);
        setLoading(false);
      });
    supabase
      .from("prospects")
      .select("id", { count: "exact", head: true })
      .eq("stage", "À contacter")
      .not("list_id", "is", null)
      .then(({ count }) => setInLists(count ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDuplicate = (name: string, excludeId?: string) =>
    name.trim() &&
    prospects.some((p) => p.id !== excludeId && p.name.trim().toLowerCase() === name.trim().toLowerCase());

  const checkCross = async (name: string, setResult: (m: ExistingContactMatch[] | null) => void) => {
    if (!name.trim()) {
      setResult(null);
      return;
    }
    const { data } = await supabase.rpc("check_existing_contact", { p_name: name.trim() });
    setResult((data as ExistingContactMatch[]) ?? []);
  };

  const quickAdd = async () => {
    if (!quickName.trim()) return;
    const { data } = await supabase
      .from("prospects")
      .insert({
        owner_id: ownerId,
        name: quickName.trim(),
        phone: quickPhone.trim() || null,
        category: quickCategory,
      })
      .select()
      .single();
    if (data) setProspects((prev) => [data as Prospect, ...prev]);
    setQuickName("");
    setQuickPhone("");
    setQuickCategory("client");
    setQuickCrossMatch(null);
    setShowQuick(false);
  };

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormCrossMatch(null);
    setShowForm(true);
  };
  const openEdit = (p: Prospect) => {
    setEditing(p);
    setForm({
      name: p.name,
      phone: p.phone ?? "",
      instagram: p.instagram ?? "",
      facebook: p.facebook ?? "",
      source: p.source ?? "",
      notes: p.notes ?? "",
      next_follow_up: p.next_follow_up ?? "",
      priority: p.priority,
      category: p.category,
      network_contact_name: p.network_contact_name ?? "",
      connection_status: p.connection_status ?? "",
      classement_liste: (p as ProspectRow).classement_liste ?? "",
    });
    setFormCrossMatch(null);
    setShowForm(true);
  };

  const saveForm = async () => {
    if (!form.name.trim()) return;
    if (form.next_follow_up && !isSaneFollowUpDate(form.next_follow_up)) {
      setNotice("Date de prochain suivi invalide : vérifie l'année (4 chiffres).");
      return;
    }
    const payload = {
      name: form.name.trim(),
      phone: form.phone || null,
      instagram: form.instagram.trim().slice(0, 200) || null,
      facebook: form.facebook.trim().slice(0, 200) || null,
      source: form.source || (form.instagram.trim() && !form.phone ? "Instagram" : form.facebook.trim() && !form.phone ? "Facebook" : null),
      notes: form.notes || null,
      next_follow_up: form.next_follow_up || null,
      priority: form.priority,
      category: form.category,
      network_contact_name: form.category === "prescripteur" ? form.network_contact_name.trim() || null : null,
      connection_status: form.category === "prescripteur" ? form.connection_status || null : null,
      classement_liste: form.classement_liste || null,
    };
    if (editing) {
      const { data } = await supabase.from("prospects").update(payload).eq("id", editing.id).select().single();
      if (data) setProspects((prev) => prev.map((p) => (p.id === editing.id ? (data as Prospect) : p)));
    } else {
      const { data } = await supabase
        .from("prospects")
        .insert({ owner_id: ownerId, ...payload })
        .select()
        .single();
      if (data) setProspects((prev) => [data as Prospect, ...prev]);
    }
    setShowForm(false);
    setEditing(null);
  };

  const deleteProspect = async (id: string) => {
    await supabase.from("prospects").delete().eq("id", id);
    setProspects((prev) => prev.filter((p) => p.id !== id));
  };

  const setFollowUp = async (id: string, date: string | null) => {
    setProspects((prev) => prev.map((p) => (p.id === id ? { ...p, next_follow_up: date } : p)));
    await supabase.from("prospects").update({ next_follow_up: date }).eq("id", id);
  };

  const setClassement = async (id: string, value: Classement | "") => {
    setProspects((prev) => prev.map((p) => (p.id === id ? ({ ...p, classement_liste: value || null } as Prospect) : p)));
    await supabase.from("prospects").update({ classement_liste: value || null }).eq("id", id);
  };

  // « Potentiel recrutement » : candidature dans Recrutement (source : liste des 100)
  const createCandidature = async (p: Prospect) => {
    const { data: existing } = await supabase.from("recruitment_applications").select("id").eq("recruiter_id", ownerId).ilike("name", p.name).maybeSingle();
    if (existing) {
      setNotice(`${p.name} est déjà dans Recrutement.`);
      return;
    }
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
    const { error } = await supabase.from("recruitment_applications").insert({
      recruiter_id: ownerId,
      owner_id: ownerId,
      name: p.name,
      phone: p.phone,
      referral_source: "Liste des 100",
      status: "Nouveau",
      next_action: "Premier contact",
      next_action_date: today,
    });
    setNotice(error ? `Création impossible : ${error.message}` : `Candidature créée pour ${p.name} : retrouve-la dans Recrutement.`);
  };

  const setStage = async (id: string, stage: ProspectStage) => {
    setProspects((prev) => prev.map((p) => (p.id === id ? { ...p, stage } : p)));
    await supabase.from("prospects").update({ stage }).eq("id", id);
  };

  const convertToClient = async (p: Prospect) => {
    const clientName = p.network_contact_name?.trim() || p.name;
    const { data: client } = await supabase
      .from("clients")
      .insert({ owner_id: ownerId, name: clientName })
      .select("id")
      .single();
    if (!client) return;
    setProspects((prev) => prev.map((x) => (x.id === p.id ? { ...x, redirected_client_id: client.id } : x)));
    await supabase.from("prospects").update({ redirected_client_id: client.id }).eq("id", p.id);
  };

  const filtered = useMemo(() => {
    let list = prospects;
    if (stageFilter !== "Tous") list = list.filter((p) => p.stage === stageFilter);
    if (priorityFilter !== "Tous") list = list.filter((p) => p.priority === priorityFilter);
    if (categoryFilter !== "Tous") list = list.filter((p) => p.category === categoryFilter);
    if (classementFilter !== "Tous") list = list.filter((p) => (p as ProspectRow).classement_liste === classementFilter);
    const rank: Record<Priority, number> = { A: 0, B: 1, C: 2 };
    return [...list].sort((a, b) => rank[a.priority] - rank[b.priority]);
  }, [prospects, stageFilter, priorityFilter, categoryFilter, classementFilter]);

  return (
    <div>
      <div className="mb-3.5 flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold text-ink">Prospects</h2>
        <div className="flex gap-2">
          <Link href="/prospects/listes" className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-ink">
            <ListChecks size={13} /> Listes
          </Link>
          <button
            onClick={() => setShowQuick((s) => !s)}
            className="flex items-center gap-1 rounded-full border border-gold px-3 py-1.5 text-xs text-gold-light"
          >
            <Zap size={13} /> Rapide
          </button>
          <button
            onClick={openNew}
            className="flex items-center gap-1 rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-night"
          >
            <Plus size={16} /> Ajouter
          </button>
        </div>
      </div>

      {inLists > 0 && (
        <Link href="/prospects/listes" className="mb-3 flex items-center justify-between rounded-2xl border border-gold bg-card px-3.5 py-2.5 text-xs text-ink">
          <span>
            <strong>{inLists}</strong> contacts à appeler sont dans tes listes.
          </span>
          <span className="font-bold text-gold-light">Ouvrir les listes →</span>
        </Link>
      )}

      <FollowUpBanner
        prospects={prospects}
        ownerId={ownerId}
        today={brusselsDate(new Date())}
        highlight={vue === "a-relancer"}
        onSetFollowUp={setFollowUp}
      />

      {showQuick && (
        <div className="mb-3 rounded-2xl border border-line bg-card p-3.5">
          <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wide text-muted">
            Ajout rapide — nom et téléphone
          </div>
          <div className="flex gap-2">
            <input
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              onBlur={(e) => checkCross(e.target.value, setQuickCrossMatch)}
              placeholder="Nom"
              className="flex-1 rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />
            <input
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
              placeholder="Téléphone"
              className="flex-1 rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />
          </div>
          <div className="mt-2 flex gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setQuickCategory(c)}
                className="flex-1 rounded-full border px-2 py-1.5 text-center text-xs"
                style={
                  quickCategory === c
                    ? { borderColor: CATEGORY_COLOR[c], color: CATEGORY_COLOR[c], background: "#eaf0fa" }
                    : { borderColor: "#d7e0ec", color: "#5a6b85" }
                }
              >
                {CATEGORY_LABEL[c]}
              </button>
            ))}
          </div>
          {isDuplicate(quickName) && (
            <div className="mt-2 flex gap-1.5 text-xs text-gold">
              <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
              <span>Un prospect nommé « {quickName.trim()} » existe déjà.</span>
            </div>
          )}
          {quickCrossMatch?.map((m, i) => (
            <div key={i} className="mt-2 flex gap-1.5 text-xs text-gold">
              <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
              <span>
                Déjà {m.source === "client" ? "client" : "prospecté(e)"} chez{" "}
                <b>{m.collaborateur}</b> depuis le {fmtDate(m.since)}.
              </span>
            </div>
          ))}
          <button
            disabled={!quickName.trim()}
            onClick={quickAdd}
            className="mt-2.5 rounded-lg bg-gold px-4 py-2 text-sm font-bold text-night disabled:opacity-50"
          >
            {isDuplicate(quickName) ? "Ajouter quand même" : "Ajouter"}
          </button>
        </div>
      )}

      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-2">
        {(["Tous", ...(categoryFilter === "prescripteur" ? PRESCRIPTEUR_STAGES : STAGES)] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStageFilter(s)}
            className={`flex-shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              stageFilter === s ? "border-gold bg-line text-gold-light" : "border-line bg-card text-muted"
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-2">
        {(["Tous", ...PRIORITIES] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPriorityFilter(p)}
            className={`flex-shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              priorityFilter === p ? "border-gold bg-line text-gold-light" : "border-line bg-card text-muted"
            }`}
          >
            {p === "Tous" ? "Toutes priorités" : p}
          </button>
        ))}
      </div>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-2">
        {(["Tous", ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            onClick={() => setCategoryFilter(c)}
            className={`flex-shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              categoryFilter === c ? "border-gold bg-line text-gold-light" : "border-line bg-card text-muted"
            }`}
          >
            {c === "Tous" ? "Toutes catégories" : CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-2">
        {(["Tous", ...CLASSEMENTS] as const).map((c) => (
          <button
            key={c}
            onClick={() => setClassementFilter(c)}
            className={`flex-shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              classementFilter === c ? "border-gold bg-line text-gold-light" : "border-line bg-card text-muted"
            }`}
          >
            {c === "Tous" ? "Toute la liste" : CLASSEMENT_LABEL[c]}
          </button>
        ))}
      </div>

      {notice && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-line bg-card px-3 py-2 text-xs text-ink">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-muted">
            Fermer
          </button>
        </div>
      )}

      {loading && <div className="text-sm text-muted">Chargement...</div>}
      {!loading && filtered.length === 0 && (
        <div className="rounded-2xl border border-line bg-card p-6 text-center text-sm text-muted">
          Aucun prospect ici. Ajoute ton prochain contact — c&apos;est le début de tout.
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {filtered.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-line bg-card p-3.5"
            style={{ borderLeft: `4px solid ${STAGE_COLOR[p.stage]}` }}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2">
                <span
                  className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-[11px] font-extrabold text-night"
                  style={{ background: PRIORITY_COLOR[p.priority] }}
                >
                  {p.priority}
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-ink">{p.name}</span>
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[9px] font-bold text-night"
                      style={{ background: CATEGORY_COLOR[p.category] }}
                    >
                      {CATEGORY_LABEL[p.category]}
                    </span>
                  </div>
                  {p.phone && <div className="text-xs text-muted">{p.phone}</div>}
                  {(liensReseau("instagram", p.instagram) || liensReseau("facebook", p.facebook)) && (
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[11px]">
                      {liensReseau("instagram", p.instagram) && (
                        <>
                          <a href={liensReseau("instagram", p.instagram)!.profil} target="_blank" rel="noopener noreferrer" className="text-gold-light underline">Instagram @{pseudoDe("instagram", p.instagram)}</a>
                          <a href={liensReseau("instagram", p.instagram)!.message} target="_blank" rel="noopener noreferrer" className="text-gold-light underline">Écrire</a>
                        </>
                      )}
                      {liensReseau("facebook", p.facebook) && (
                        <>
                          <a href={liensReseau("facebook", p.facebook)!.profil} target="_blank" rel="noopener noreferrer" className="text-gold-light underline">Facebook</a>
                          <a href={liensReseau("facebook", p.facebook)!.message} target="_blank" rel="noopener noreferrer" className="text-gold-light underline">Messenger</a>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEdit(p)} className="p-1">
                  <Edit3 size={14} className="text-muted" />
                </button>
                <button onClick={() => deleteProspect(p.id)} className="p-1">
                  <Trash2 size={14} className="text-red" />
                </button>
              </div>
            </div>
            {p.notes && <div className="mt-1.5 text-xs text-muted">{p.notes}</div>}
            {p.category === "prescripteur" && (p.network_contact_name || p.connection_status) && (
              <div className="mt-1.5 text-xs text-muted">
                {p.network_contact_name && (
                  <div>
                    Réseau identifié : <span className="text-ink">{p.network_contact_name}</span>
                  </div>
                )}
                {p.connection_status && <div>Mise en relation : {p.connection_status}</div>}
              </div>
            )}
            <div className="mt-2.5 flex items-center justify-between">
              <select
                value={p.stage}
                onChange={(e) => setStage(p.id, e.target.value as ProspectStage)}
                className="rounded-md border border-line bg-card-alt px-2 py-1 text-xs font-bold"
                style={{ color: STAGE_COLOR[p.stage] }}
              >
                {stagesFor(p.category).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                {p.next_follow_up && <div className="text-xs text-muted">Suivi : {fmtDate(p.next_follow_up)}</div>}
                <CallButton prospectId={p.id} phone={p.phone} onLogged={(stage, nextFollowUp) => setProspects((prev) => prev.map((x) => (x.id === p.id ? { ...x, stage: stage as ProspectStage, next_follow_up: nextFollowUp } : x)))} />
              </div>
            </div>
            <RdvReportButton kind="prospect" contactId={p.id} onApplied={(patch) => setProspects((prev) => prev.map((x) => (x.id === p.id ? ({ ...x, ...patch } as Prospect) : x)))} />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <select
                value={(p as ProspectRow).classement_liste ?? ""}
                onChange={(e) => setClassement(p.id, e.target.value as Classement | "")}
                className="rounded-md border border-line bg-card-alt px-2 py-1 text-xs text-ink"
                title="Liste des 100"
              >
                <option value="">Liste des 100 : non classé</option>
                {CLASSEMENTS.map((c) => (
                  <option key={c} value={c}>
                    {CLASSEMENT_LABEL[c]}
                  </option>
                ))}
              </select>
              {(p as ProspectRow).classement_liste === "potentiel_recrutement" && (
                <button onClick={() => createCandidature(p)} className="rounded-md bg-gold px-2.5 py-1 font-bold text-night">
                  Créer une candidature
                </button>
              )}
            </div>
            {p.category === "prescripteur" && p.stage === "Nouveau lead client généré" && (
              <div className="mt-2 border-t border-line pt-2">
                {p.redirected_client_id ? (
                  <div className="text-xs font-bold text-gold-light">
                    → Fiche client créée : {p.network_contact_name || p.name}
                  </div>
                ) : (
                  <button
                    onClick={() => convertToClient(p)}
                    className="w-full rounded-md bg-gold py-1.5 text-xs font-bold text-night"
                  >
                    Créer la fiche client
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-card p-5 md:rounded-2xl">
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-ink">
                {editing ? "Modifier" : "Nouveau prospect"}
              </h3>
              <button onClick={() => setShowForm(false)}>
                <X size={18} className="text-muted" />
              </button>
            </div>

            <label className="mb-1 block text-xs text-muted">Priorité</label>
            <div className="mb-2.5 flex gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  onClick={() => setForm((f) => ({ ...f, priority: p }))}
                  className="flex-1 rounded-full border px-2 py-1.5 text-center text-xs"
                  style={
                    form.priority === p
                      ? { borderColor: PRIORITY_COLOR[p], color: PRIORITY_COLOR[p], background: "#eaf0fa" }
                      : { borderColor: "#d7e0ec", color: "#5a6b85" }
                  }
                >
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>

            <label className="mb-1 block text-xs text-muted">Catégorie</label>
            <div className="mb-2.5 flex gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setForm((f) => ({ ...f, category: c }))}
                  className="flex-1 rounded-full border px-2 py-1.5 text-center text-xs"
                  style={
                    form.category === c
                      ? { borderColor: CATEGORY_COLOR[c], color: CATEGORY_COLOR[c], background: "#eaf0fa" }
                      : { borderColor: "#d7e0ec", color: "#5a6b85" }
                  }
                >
                  {CATEGORY_LABEL[c]}
                </button>
              ))}
            </div>

            {form.category === "prescripteur" && (
              <>
                <label className="mb-1 block text-xs text-muted">Membre du réseau identifié</label>
                <input
                  value={form.network_contact_name}
                  onChange={(e) => setForm((f) => ({ ...f, network_contact_name: e.target.value }))}
                  placeholder="Nom / poste de la personne mentionnée"
                  className="mb-2.5 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
                />

                <label className="mb-1 block text-xs text-muted">Mise en relation faite ?</label>
                <div className="mb-2.5 flex gap-2">
                  {CONNECTION_STATUSES.map((s) => (
                    <button
                      key={s}
                      onClick={() => setForm((f) => ({ ...f, connection_status: s }))}
                      className="flex-1 rounded-full border px-2 py-1.5 text-center text-xs"
                      style={
                        form.connection_status === s
                          ? { borderColor: CATEGORY_COLOR.prescripteur, color: CATEGORY_COLOR.prescripteur, background: "#eaf0fa" }
                          : { borderColor: "#d7e0ec", color: "#5a6b85" }
                      }
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label className="mb-1 block text-xs text-muted">Nom</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              onBlur={(e) => checkCross(e.target.value, setFormCrossMatch)}
              placeholder="Prénom Nom"
              className="mb-1 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />
            {isDuplicate(form.name, editing?.id) && (
              <div className="mb-2 flex gap-1.5 text-xs text-gold">
                <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
                <span>Un prospect nommé « {form.name.trim()} » existe déjà dans ta liste.</span>
              </div>
            )}
            {formCrossMatch?.map((m, i) => (
              <div key={i} className="mb-2 flex gap-1.5 text-xs text-gold">
                <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
                <span>
                  Déjà {m.source === "client" ? "client" : "prospecté(e)"} chez{" "}
                  <b>{m.collaborateur}</b> depuis le {fmtDate(m.since)}.
                </span>
              </div>
            ))}

            <label className="mb-1 mt-2 block text-xs text-muted">Téléphone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+32 4xx xx xx xx"
              className="mb-2.5 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />

            <div className="mb-2.5 grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-muted">Instagram</label>
                <input
                  value={form.instagram}
                  onChange={(e) => setForm((f) => ({ ...f, instagram: e.target.value }))}
                  placeholder="@pseudo ou lien du profil"
                  className="w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">Facebook</label>
                <input
                  value={form.facebook}
                  onChange={(e) => setForm((f) => ({ ...f, facebook: e.target.value }))}
                  placeholder="Nom d'utilisateur ou lien du profil"
                  className="w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
                />
              </div>
            </div>
            {(form.instagram.trim() && !pseudoDe("instagram", form.instagram)) || (form.facebook.trim() && !pseudoDe("facebook", form.facebook)) ? (
              <div className="-mt-1.5 mb-2.5 text-[11px] text-gold">Pseudo ou lien non reconnu : colle le lien du profil (instagram.com/… ou facebook.com/…).</div>
            ) : null}

            <label className="mb-1 block text-xs text-muted">Source</label>
            <input
              value={form.source}
              onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
              placeholder="Recommandation, réseau, événement..."
              className="mb-1.5 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {["Instagram", "Facebook", "Recommandation", "Réseau", "Événement"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, source: s }))}
                  className={`rounded-full border px-2.5 py-1 text-[11px] ${form.source === s ? "border-gold text-gold-light" : "border-line text-muted"}`}
                >
                  {s}
                </button>
              ))}
            </div>

            <label className="mb-1 block text-xs text-muted">Prochain suivi</label>
            <input
              type="date"
              value={form.next_follow_up}
              min={FOLLOW_UP_MIN}
              max={FOLLOW_UP_MAX}
              onChange={(e) => setForm((f) => ({ ...f, next_follow_up: e.target.value }))}
              className="mb-2.5 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />

            <label className="mb-1 block text-xs text-muted">Liste des 100 (classement)</label>
            <select
              value={form.classement_liste}
              onChange={(e) => setForm((f) => ({ ...f, classement_liste: e.target.value as Classement | "" }))}
              className="mb-2.5 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            >
              <option value="">Non classé</option>
              {CLASSEMENTS.map((c) => (
                <option key={c} value={c}>
                  {CLASSEMENT_LABEL[c]}
                </option>
              ))}
            </select>

            <label className="mb-1 block text-xs text-muted">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Contexte, besoins, objections..."
              className="mb-2.5 h-20 w-full rounded-lg border border-line bg-card-alt px-3 py-2 text-sm text-ink outline-none focus:border-gold"
            />

            <button
              disabled={!form.name.trim()}
              onClick={saveForm}
              className="mt-1 w-full rounded-lg bg-gold py-2.5 text-sm font-bold text-night disabled:opacity-50"
            >
              Enregistrer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
