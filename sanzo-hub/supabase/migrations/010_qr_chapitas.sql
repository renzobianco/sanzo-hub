-- Datos de las chapitas con QR: lo que ve quien la escanea (sanzo-web, /Q/<código>). Los guarda y los lee el servidor de la web
-- con la clave secreta; desde el búnker solo los puede ver un socio con sesión.
-- `clave` es la del link con el que el dueño cambia sus datos.
-- Correr después de 008_cerrar_base.sql (usa public.es_socio()).
-- Pegá TODO este archivo en Supabase → SQL Editor → New query → Run. Se puede correr varias veces.
create table if not exists public.sanzo_qr (
  codigo text primary key,
  clave text not null,
  mascota text not null,
  dueno text not null,
  telefono text not null,
  telefono2 text not null default '',
  donde text not null default '',
  nota text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sanzo_qr enable row level security;
revoke all on public.sanzo_qr from anon;
drop policy if exists "socios" on public.sanzo_qr;
create policy "socios" on public.sanzo_qr for all to authenticated using (public.es_socio()) with check (public.es_socio());
