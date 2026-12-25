-- Los datos que se ven al escanear el QR de una chapita. Los guarda y los lee el servidor de la web (/api/qr y /Q/...) con la clave
-- secreta; desde el Hub solo los puede ver un socio con sesión. Correr después de 008_cerrar_base.sql (usa public.es_socio()).
-- Pegá TODO este archivo en Supabase → SQL Editor → New query → Run. Se puede correr varias veces.
create table if not exists public.sanzo_qr (
  codigo text primary key,
  datos jsonb not null,
  clave text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sanzo_qr enable row level security;
revoke all on public.sanzo_qr from anon;
drop policy if exists "socios" on public.sanzo_qr;
create policy "socios" on public.sanzo_qr for all to authenticated using (public.es_socio()) with check (public.es_socio());
