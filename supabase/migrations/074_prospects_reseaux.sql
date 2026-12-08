-- ============================================================================
-- Bâtisseur — migration 074 : contacts venus d'Instagram et de Facebook (section Prospects)
-- Le pseudo ou le lien du profil ; le CRM en tire le lien du profil et celui de la messagerie.
-- ============================================================================

alter table public.prospects add column if not exists instagram text check (char_length(instagram) <= 200);
alter table public.prospects add column if not exists facebook text check (char_length(facebook) <= 200);
