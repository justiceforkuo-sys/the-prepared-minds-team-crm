-- ============================================================================
-- Bâtisseur — migration : suivi des objectifs (Bloc 11) + tables du Bloc 12
-- Devoir « Mes 10 objectifs à 12 mois » : objectif principal, plan d'action, « Fait aujourd'hui »,
-- suivis J+1 / J+7 / J+30, et (pour le Bloc 12) jalons, paramètres de l'entonnoir, revues.
--
-- Confidentialité (trois niveaux) :
--   pro   : le collaborateur, son mentor (explicite ou hiérarchique) et les administrateurs ;
--   perso : le collaborateur et son mentor ;
--   prive : le collaborateur SEUL. Le mentor ne voit que « objectif privé, avancé oui/non »
--           (fonction objectifs_prives_resume), jamais le texte ni les montants.
-- Aucune donnée personnelle dans cette migration : les données de départ sont chargées à part.
-- ============================================================================

-- Mentor d'un collaborateur pour les objectifs (la hiérarchie du CRM ne suffit pas : certains
-- collaborateurs sont suivis par Justice sans être dans sa cascade).
create table if not exists public.objectif_mentors (
  collaborateur_id uuid primary key references public.people (id) on delete cascade,
  mentor_id uuid not null references public.people (id) on delete cascade
);

-- Qui a le droit de voir les objectifs non privés de « collab » ?
-- Soi-même, son mentor désigné, quelqu'un plus haut dans la hiérarchie, ou un administrateur.
create or replace function public.voit_objectifs_de(collab uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    collab = public.current_person_id()
    or exists (
      select 1 from public.objectif_mentors m
      where m.collaborateur_id = collab and m.mentor_id = public.current_person_id()
    )
    or public.is_downline_of(collab, public.current_person_id())
    or public.is_admin()
$$;
grant execute on function public.voit_objectifs_de(uuid) to authenticated;

create table if not exists public.objectifs (
  id uuid primary key default gen_random_uuid(),
  collaborateur_id uuid not null references public.people (id) on delete cascade,
  numero int not null check (numero between 1 and 12),
  texte text not null check (char_length(texte) <= 1500),
  date_limite date,
  recurrence text check (recurrence in ('jour', 'semaine', 'mois', 'trimestre')),
  categorie text not null default 'pro' check (categorie in ('pro', 'perso', 'prive')),
  est_principal boolean not null default false,
  pourquoi text check (char_length(pourquoi) <= 1500),
  premiere_action text check (char_length(premiere_action) <= 1000),
  action_du_jour text check (char_length(action_du_jour) <= 1000),
  obstacles text check (char_length(obstacles) <= 1500),
  indicateur text check (indicateur in ('unites', 'rdv', 'recos', 'fsma', 'collabs', 'revenus')),
  cible numeric,
  statut text not null default 'en_cours' check (statut in ('en_cours', 'atteint', 'abandonne', 'revu')),
  -- Ligne vide créée pour un objectif privé : la personne doit la remplir elle-même.
  a_saisir boolean not null default false,
  created_at timestamptz not null default now(),
  unique (collaborateur_id, numero)
);

-- Un seul objectif principal (« baguette magique ») par collaborateur.
create unique index if not exists objectifs_un_principal on public.objectifs (collaborateur_id) where est_principal;
create index if not exists objectifs_collab_idx on public.objectifs (collaborateur_id);

create table if not exists public.objectif_actions (
  id uuid primary key default gen_random_uuid(),
  objectif_id uuid not null references public.objectifs (id) on delete cascade,
  ordre int,
  action text not null check (char_length(action) <= 600),
  pour_quand text check (char_length(pour_quand) <= 200),
  fait boolean not null default false
);
create index if not exists objectif_actions_obj_idx on public.objectif_actions (objectif_id);

create table if not exists public.objectif_jours (
  objectif_id uuid not null references public.objectifs (id) on delete cascade,
  jour date not null,
  primary key (objectif_id, jour)
);

-- « Avancé ce mois-ci » : la case mensuelle des objectifs sans indicateur automatique.
create table if not exists public.objectif_mois (
  objectif_id uuid not null references public.objectifs (id) on delete cascade,
  mois text not null check (mois ~ '^\d{4}-\d{2}$'),
  primary key (objectif_id, mois)
);

create table if not exists public.objectif_suivis (
  id uuid primary key default gen_random_uuid(),
  objectif_id uuid not null references public.objectifs (id) on delete cascade,
  etape text not null check (etape in ('J+1', 'J+7', 'J+30')),
  date_prevue date not null,
  date_faite date,
  note text check (char_length(note) <= 3000),
  changement_plan text check (char_length(changement_plan) <= 3000),
  unique (objectif_id, etape)
);
create index if not exists objectif_suivis_obj_idx on public.objectif_suivis (objectif_id);

-- ---- Bloc 12 : la route sur 12 mois (tables seulement, les écrans viennent après) ----

create table if not exists public.objectif_jalons (
  id uuid primary key default gen_random_uuid(),
  objectif_id uuid not null references public.objectifs (id) on delete cascade,
  trimestre text not null check (trimestre ~ '^T[1-4]-\d{4}$'),
  date_jalon date not null,
  libelle text not null check (char_length(libelle) <= 300),
  cible numeric,
  atteint_le date
);
create index if not exists objectif_jalons_obj_idx on public.objectif_jalons (objectif_id);

create table if not exists public.entonnoir_parametres (
  collaborateur_id uuid primary key references public.people (id) on delete cascade,
  unites_par_contrat numeric not null default 77,
  dv1_par_contrat numeric not null default 2,
  taux_annulation numeric not null default 0.33,
  appels_par_dv1 numeric not null default 4,
  source text not null default 'equipe' check (source in ('equipe', 'perso_90j', 'manuel')),
  maj_le date not null default current_date
);

create table if not exists public.revues (
  id uuid primary key default gen_random_uuid(),
  collaborateur_id uuid not null references public.people (id) on delete cascade,
  type text not null check (type in ('mensuel', 'trimestriel')),
  date_prevue date not null,
  date_faite date,
  note text check (char_length(note) <= 3000),
  decisions text check (char_length(decisions) <= 3000)
);
create index if not exists revues_collab_idx on public.revues (collaborateur_id);

-- ---- Sécurité (RLS) ----

alter table public.objectif_mentors enable row level security;
alter table public.objectifs enable row level security;
alter table public.objectif_actions enable row level security;
alter table public.objectif_jours enable row level security;
alter table public.objectif_mois enable row level security;
alter table public.objectif_suivis enable row level security;
alter table public.objectif_jalons enable row level security;
alter table public.entonnoir_parametres enable row level security;
alter table public.revues enable row level security;

drop policy if exists "objectif_mentors_lecture" on public.objectif_mentors;
create policy "objectif_mentors_lecture" on public.objectif_mentors
  for select using (collaborateur_id = public.current_person_id() or mentor_id = public.current_person_id() or public.is_admin());
drop policy if exists "objectif_mentors_admin" on public.objectif_mentors;
create policy "objectif_mentors_admin" on public.objectif_mentors
  for all using (public.is_admin()) with check (public.is_admin());

-- Objectifs : le propriétaire voit tout ; les autres ne voient jamais un objectif privé.
drop policy if exists "objectifs_lecture" on public.objectifs;
create policy "objectifs_lecture" on public.objectifs
  for select using (
    collaborateur_id = public.current_person_id()
    or (categorie <> 'prive' and public.voit_objectifs_de(collaborateur_id))
  );
drop policy if exists "objectifs_ecriture" on public.objectifs;
create policy "objectifs_ecriture" on public.objectifs
  for all using (collaborateur_id = public.current_person_id())
  with check (collaborateur_id = public.current_person_id());

-- Tables filles : lisibles si l'objectif parent est lisible (donc jamais pour un objectif privé d'un autre),
-- modifiables par le propriétaire de l'objectif.
do $$
declare t text;
begin
  foreach t in array array['objectif_actions', 'objectif_jours', 'objectif_mois', 'objectif_jalons'] loop
    execute format('drop policy if exists %I on public.%I', t || '_lecture', t);
    execute format(
      'create policy %I on public.%I for select using (exists (select 1 from public.objectifs o where o.id = %I.objectif_id))',
      t || '_lecture', t, t);
    execute format('drop policy if exists %I on public.%I', t || '_ecriture', t);
    execute format(
      'create policy %I on public.%I for all using (exists (select 1 from public.objectifs o where o.id = %I.objectif_id and o.collaborateur_id = public.current_person_id())) with check (exists (select 1 from public.objectifs o where o.id = %I.objectif_id and o.collaborateur_id = public.current_person_id()))',
      t || '_ecriture', t, t, t);
  end loop;
end $$;

-- Suivis : le mentor (ou le propriétaire) les lit et les remplit ; seul le propriétaire les supprime.
drop policy if exists "objectif_suivis_lecture" on public.objectif_suivis;
create policy "objectif_suivis_lecture" on public.objectif_suivis
  for select using (exists (select 1 from public.objectifs o where o.id = objectif_suivis.objectif_id));
drop policy if exists "objectif_suivis_ajout" on public.objectif_suivis;
create policy "objectif_suivis_ajout" on public.objectif_suivis
  for insert with check (exists (select 1 from public.objectifs o where o.id = objectif_suivis.objectif_id));
drop policy if exists "objectif_suivis_maj" on public.objectif_suivis;
create policy "objectif_suivis_maj" on public.objectif_suivis
  for update using (exists (select 1 from public.objectifs o where o.id = objectif_suivis.objectif_id))
  with check (exists (select 1 from public.objectifs o where o.id = objectif_suivis.objectif_id));
drop policy if exists "objectif_suivis_suppression" on public.objectif_suivis;
create policy "objectif_suivis_suppression" on public.objectif_suivis
  for delete using (exists (select 1 from public.objectifs o where o.id = objectif_suivis.objectif_id and o.collaborateur_id = public.current_person_id()));

-- Paramètres de l'entonnoir et revues : visibles par ceux qui suivent la personne.
drop policy if exists "entonnoir_lecture" on public.entonnoir_parametres;
create policy "entonnoir_lecture" on public.entonnoir_parametres
  for select using (public.voit_objectifs_de(collaborateur_id));
drop policy if exists "entonnoir_ecriture" on public.entonnoir_parametres;
create policy "entonnoir_ecriture" on public.entonnoir_parametres
  for all using (collaborateur_id = public.current_person_id() or public.is_admin())
  with check (collaborateur_id = public.current_person_id() or public.is_admin());

drop policy if exists "revues_lecture" on public.revues;
create policy "revues_lecture" on public.revues
  for select using (public.voit_objectifs_de(collaborateur_id));
drop policy if exists "revues_ecriture" on public.revues;
create policy "revues_ecriture" on public.revues
  for all using (public.voit_objectifs_de(collaborateur_id))
  with check (public.voit_objectifs_de(collaborateur_id));

grant select, insert, update, delete on
  public.objectif_mentors, public.objectifs, public.objectif_actions, public.objectif_jours, public.objectif_mois,
  public.objectif_suivis, public.objectif_jalons, public.entonnoir_parametres, public.revues
  to authenticated;

-- Ce que le mentor a le droit de voir d'un objectif privé : son numéro et « avancé ce mois-ci : oui / non ».
create or replace function public.objectifs_prives_resume()
returns table (objectif_id uuid, collaborateur_id uuid, numero int, a_saisir boolean, avance boolean)
language sql
stable
security definer
set search_path = public
as $$
  select o.id, o.collaborateur_id, o.numero, o.a_saisir,
         exists (
           select 1 from public.objectif_mois m
           where m.objectif_id = o.id and m.mois = to_char(now() at time zone 'Europe/Brussels', 'YYYY-MM')
         )
  from public.objectifs o
  where o.categorie = 'prive'
    and o.collaborateur_id <> public.current_person_id()
    and public.voit_objectifs_de(o.collaborateur_id)
  order by o.collaborateur_id, o.numero
$$;
grant execute on function public.objectifs_prives_resume() to authenticated;
