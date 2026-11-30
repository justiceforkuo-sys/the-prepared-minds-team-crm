-- ============================================================================
-- Bâtisseur — migration 072 : activité principale et volet « Impôts » (section « Finances »)
--   - financial_settings.activite_principale : l'emploi salarié d'une personne indépendante complémentaire ;
--   - financial_settings.impots_actif : affiche le volet « Impôts » (activé personne par personne) ;
--   - finance_impots : les données préparées pour la déclaration, une ligne par année de revenus.
-- Données strictement personnelles (aucun accès hiérarchie ni administrateur via l'application).
-- ============================================================================

alter table public.financial_settings add column if not exists activite_principale text;
alter table public.financial_settings add column if not exists impots_actif boolean not null default false;

create table if not exists public.finance_impots (
  person_id uuid not null references public.people (id) on delete cascade,
  annee integer not null check (annee between 2020 and 2100),
  donnees jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (person_id, annee)
);

alter table public.finance_impots enable row level security;
drop policy if exists finance_impots_own on public.finance_impots;
create policy finance_impots_own on public.finance_impots for all to authenticated
  using (person_id = public.current_person_id()) with check (person_id = public.current_person_id());
grant select, insert, update, delete on public.finance_impots to authenticated;
