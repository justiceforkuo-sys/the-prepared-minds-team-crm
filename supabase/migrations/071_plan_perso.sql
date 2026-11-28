-- ============================================================================
-- Bâtisseur — migration : Mon plan personnel (plan d'attaque Jim Rohn)
-- Journal, rituels, raisons, objectifs : données intimes, lisibles et modifiables
-- par leur seul propriétaire (ni la hiérarchie ni les administrateurs).
-- ============================================================================

create table if not exists public.plan_perso (
  owner_id uuid not null references public.people (id) on delete cascade,
  cle text not null check (char_length(cle) <= 40),
  valeur jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (owner_id, cle)
);

alter table public.plan_perso enable row level security;

drop policy if exists "plan_perso_owner" on public.plan_perso;
create policy "plan_perso_owner" on public.plan_perso
  for all using (owner_id = current_person_id())
  with check (owner_id = current_person_id());

grant select, insert, update, delete on public.plan_perso to authenticated;
