-- ============================================================================
-- Bâtisseur — migration 073 : « Mon système » (plan de travail personnel d'un collaborateur)
--   - systeme_suivi  : la ligne du jour (appels, rendez-vous, recommandations, séances FSMA, ce qui a marché) ;
--   - systeme_jalons : les étapes cochées.
-- Lecture : le propriétaire, sa hiérarchie et l'administrateur (c'est un suivi de travail, relu au coaching du lundi).
-- Écriture : le propriétaire seulement.
-- ============================================================================

create table if not exists public.systeme_suivi (
  person_id uuid not null references public.people (id) on delete cascade,
  jour date not null,
  appels integer check (appels between 0 and 999),
  rdv_fixes integer check (rdv_fixes between 0 and 999),
  rdv_faits integer check (rdv_faits between 0 and 999),
  rdv_annules integer check (rdv_annules between 0 and 999),
  recos integer check (recos between 0 and 999),
  fsma integer check (fsma between 0 and 999),
  marche text check (char_length(marche) <= 2000),
  ameliorer text check (char_length(ameliorer) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (person_id, jour)
);

create table if not exists public.systeme_jalons (
  person_id uuid not null references public.people (id) on delete cascade,
  jalon text not null check (char_length(jalon) <= 40),
  fait boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (person_id, jalon)
);

alter table public.systeme_suivi enable row level security;
alter table public.systeme_jalons enable row level security;

drop policy if exists systeme_suivi_lecture on public.systeme_suivi;
create policy systeme_suivi_lecture on public.systeme_suivi for select to authenticated
  using (person_id = public.current_person_id() or public.is_admin() or public.is_downline_of(person_id, public.current_person_id()));
drop policy if exists systeme_suivi_ecriture on public.systeme_suivi;
create policy systeme_suivi_ecriture on public.systeme_suivi for all to authenticated
  using (person_id = public.current_person_id()) with check (person_id = public.current_person_id());

drop policy if exists systeme_jalons_lecture on public.systeme_jalons;
create policy systeme_jalons_lecture on public.systeme_jalons for select to authenticated
  using (person_id = public.current_person_id() or public.is_admin() or public.is_downline_of(person_id, public.current_person_id()));
drop policy if exists systeme_jalons_ecriture on public.systeme_jalons;
create policy systeme_jalons_ecriture on public.systeme_jalons for all to authenticated
  using (person_id = public.current_person_id()) with check (person_id = public.current_person_id());

grant select, insert, update, delete on public.systeme_suivi to authenticated;
grant select, insert, update, delete on public.systeme_jalons to authenticated;
