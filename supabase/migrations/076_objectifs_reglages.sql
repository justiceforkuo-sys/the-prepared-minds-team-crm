-- ============================================================================
-- Bâtisseur — migration 076 : réglages du Bloc 12 (route sur 12 mois)
-- Rien n'est figé dans le code : les cibles d'équipe, les paramètres du calcul à l'envers et les seuils
-- d'alerte se modifient dans une page réservée à Justice. Chaque bloc porte une marque « validé »
-- (faux par défaut : l'écran affiche « à valider » tant que Justice n'a pas confirmé).
-- Les jalons peuvent être marqués « manuels » (jamais cochés automatiquement) : c'est le cas des critères FA et FT2.
-- Aucune donnée personnelle ici.
-- ============================================================================

alter table public.objectif_jalons add column if not exists manuel boolean not null default false;

-- Justice seule peut modifier les réglages.
create or replace function public.est_justice()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select slug = 'justice' from public.people where auth_user_id = auth.uid()), false)
$$;
grant execute on function public.est_justice() to authenticated;

create table if not exists public.objectifs_reglages (
  cle text primary key check (cle in ('entonnoir', 'alertes', 'cibles_equipe')),
  valeur jsonb not null,
  valide boolean not null default false,
  maj_le timestamptz not null default now()
);

alter table public.objectifs_reglages enable row level security;
drop policy if exists "objectifs_reglages_lecture" on public.objectifs_reglages;
create policy "objectifs_reglages_lecture" on public.objectifs_reglages for select to authenticated using (true);
drop policy if exists "objectifs_reglages_ecriture" on public.objectifs_reglages;
create policy "objectifs_reglages_ecriture" on public.objectifs_reglages for all to authenticated
  using (public.est_justice()) with check (public.est_justice());
grant select, insert, update, delete on public.objectifs_reglages to authenticated;

-- Un jalon peut être coché par celui qui voit l'objectif (le mentor valide les jalons manuels, FA et FT2 compris).
drop policy if exists "objectif_jalons_maj_suivi" on public.objectif_jalons;
create policy "objectif_jalons_maj_suivi" on public.objectif_jalons
  for update using (exists (select 1 from public.objectifs o where o.id = objectif_jalons.objectif_id))
  with check (exists (select 1 from public.objectifs o where o.id = objectif_jalons.objectif_id));

-- Valeurs de départ (hypothèses du Bloc 12, à valider par Justice).
insert into public.objectifs_reglages (cle, valeur, valide) values
  ('entonnoir', '{
    "unites_par_contrat": 77,
    "dv1_par_contrat": 2,
    "taux_annulation": 0.33,
    "appels_par_dv1": 4,
    "jours_appels_semaine": 5,
    "semaines_par_mois": 4.3,
    "min_contrats_perso": 5
  }'::jsonb, false),
  ('alertes', '{
    "seuil_orange": 0.7,
    "fenetre_orange_semaines": 2,
    "ecart_alerte": 0.5,
    "fenetre_ecart_semaines": 4,
    "jours_sans_production": 30,
    "mots_temps": ["job", "salarié", "emploi", "mi-temps", "temps plein"]
  }'::jsonb, false),
  ('cibles_equipe', '[
    {"trimestre": "T4-2026", "texte": "Revenir à ≥ 1 000 U en décembre", "unites_mois": 1000, "agrements_fsma": null, "recrues": null},
    {"trimestre": "T1-2027", "texte": "3 agréments FSMA de plus · ≥ 2 000 U / mois en mars", "unites_mois": 2000, "agrements_fsma": 3, "recrues": null},
    {"trimestre": "T2-2027", "texte": "≥ 3 000 U / mois · 5 recrues actives de plus", "unites_mois": 3000, "agrements_fsma": null, "recrues": 5},
    {"trimestre": "T3-2027", "texte": "Rythme tenu, rétention ≥ 95 %", "unites_mois": null, "agrements_fsma": null, "recrues": null},
    {"trimestre": "T4-2027", "texte": "Chaque membre de la team directe sur la route des 100 000 €/an (vision 5 ans)", "unites_mois": null, "agrements_fsma": null, "recrues": null}
  ]'::jsonb, false)
on conflict (cle) do nothing;
