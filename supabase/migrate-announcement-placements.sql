-- Awura Beauty — bandeau d'information : choix des emplacements + date de fin.
-- Idempotent. À exécuter AVANT de déployer le code qui l'utilise.

alter table public.site_announcement
  add column if not exists show_banner boolean not null default true,
  add column if not exists show_entry_card boolean not null default true,
  add column if not exists show_checkout boolean not null default true,
  add column if not exists ends_at timestamptz;

-- Message actuel : plus utile après le 1er janvier 2027 (heure de Paris).
update public.site_announcement
set ends_at = '2027-01-01T00:00:00+01:00'
where id = 'default'
  and ends_at is null
  and message_fr ilike '%1er janvier%';
