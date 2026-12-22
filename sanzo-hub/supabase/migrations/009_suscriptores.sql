-- Mails de "¡No te lo pierdas!" (inicio de la web). Los guarda el servidor de la web (/api/suscribir) con la clave secreta;
-- desde el Hub solo los puede ver un socio con sesión. Correr después de 008_cerrar_base.sql (usa public.es_socio()).
-- Pegá TODO este archivo en Supabase → SQL Editor → New query → Run. Se puede correr varias veces.
create table if not exists public.sanzo_suscriptores (
  email text primary key,
  origen text not null default 'inicio',
  created_at timestamptz not null default now()
);
alter table public.sanzo_suscriptores enable row level security;
revoke all on public.sanzo_suscriptores from anon;
drop policy if exists "socios" on public.sanzo_suscriptores;
create policy "socios" on public.sanzo_suscriptores for all to authenticated using (public.es_socio()) with check (public.es_socio());
