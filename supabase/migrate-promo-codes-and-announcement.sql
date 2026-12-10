-- Awura Beauty — bandeau d'information (modifiable en admin) + codes promo par produit.
-- Idempotent. Exécuter dans Supabase SQL Editor.

-- ── Bandeau d'information (ex. délais de livraison) ─────────────────────
create table if not exists public.site_announcement (
  id text primary key default 'default',
  enabled boolean not null default false,
  message_fr text not null default '',
  message_en text not null default '',
  message_es text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.site_announcement (id, enabled, message_fr, message_en, message_es)
values (
  'default',
  true,
  'Information livraison : toute commande passée après le 8 décembre sera expédiée à partir du 1er janvier.',
  'Shipping information: any order placed after December 8 will ship from January 1.',
  'Información de envío: todo pedido realizado después del 8 de diciembre se enviará a partir del 1 de enero.'
)
on conflict (id) do nothing;

alter table public.site_announcement enable row level security;

drop policy if exists "site_announcement_select_public" on public.site_announcement;
create policy "site_announcement_select_public"
  on public.site_announcement
  for select
  to anon, authenticated
  using (true);

-- Écriture via service_role uniquement (admin)

-- ── Codes promo ─────────────────────────────────────────────────────────
create table if not exists public.promo_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and length(code) between 3 and 32),
  percent_off numeric(5, 2) not null check (percent_off > 0 and percent_off <= 100),
  -- Vide = tout le catalogue ; sinon seuls ces produits sont remisés.
  product_ids uuid[] not null default '{}',
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  created_at timestamptz not null default now()
);

-- Pas de lecture publique : la validation passe par l'API serveur.
alter table public.promo_codes enable row level security;

alter table public.orders
  add column if not exists promo_code text;

create index if not exists orders_promo_code_idx
  on public.orders (promo_code)
  where promo_code is not null;

-- ACA10 : −10 % sur les fibres de bananier
insert into public.promo_codes (code, percent_off, product_ids)
select
  'ACA10',
  10,
  coalesce(array_agg(id), '{}')
from public.products
where category = 'fibres-de-bananier'
   or slug ilike '%bananier%'
on conflict (code) do nothing;
