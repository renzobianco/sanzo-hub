-- Cierra la base al público: solo entra un socio con contraseña y código de Authenticator. El servidor de la web y las
-- funciones del Hub usan la clave secreta, que no pasa por estas reglas. Las fotos siguen abriéndose por su link.
-- ANTES de correrlo: los usuarios creados en Authentication y anotados (la línea del insert los anota a todos).
-- Para volver atrás: 008_deshacer.sql.
create table if not exists public.sanzo_socios (user_id uuid primary key);
alter table public.sanzo_socios enable row level security;
insert into public.sanzo_socios select id from auth.users on conflict do nothing;

create or replace function public.es_socio() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and exists (select 1 from public.sanzo_socios where user_id = auth.uid())
$$;

do $$
declare t text;
begin
  foreach t in array array['sanzo_state','sanzo_products','sanzo_sales','sanzo_expenses','sanzo_orders','sanzo_goals','sanzo_followers','sanzo_clients','sanzo_phases','sanzo_stock_log','sanzo_content_posts','sanzo_notes','sanzo_web_orders'] loop
    execute format('drop policy if exists "anon all" on public.%I', t);
    execute format('drop policy if exists "socios" on public.%I', t);
    execute format('create policy "socios" on public.%I for all to authenticated using (public.es_socio()) with check (public.es_socio())', t);
  end loop;
end $$;

drop policy if exists "anon all sanzo-content-media" on storage.objects;
drop policy if exists "anon subir sanzo-pedidos" on storage.objects;
drop policy if exists "anon ver sanzo-pedidos" on storage.objects;
drop policy if exists "socios fotos" on storage.objects;
create policy "socios fotos" on storage.objects for all to authenticated
  using (bucket_id in ('sanzo-content-media', 'sanzo-pedidos') and public.es_socio())
  with check (bucket_id in ('sanzo-content-media', 'sanzo-pedidos') and public.es_socio());

-- Las funciones pasan a respetar las reglas de quien las llama, y sin sesión no se pueden ejecutar.
alter function public.adjust_product_stock(text, integer, integer) security invoker;
alter function public.aplicar_pedido_web(text, jsonb) security invoker;
alter function public.estado_pedido_web(text, text, jsonb) security invoker;
revoke execute on function public.adjust_product_stock(text, integer, integer), public.aplicar_pedido_web(text, jsonb), public.estado_pedido_web(text, text, jsonb) from public, anon;
grant execute on function public.adjust_product_stock(text, integer, integer), public.aplicar_pedido_web(text, jsonb), public.estado_pedido_web(text, text, jsonb) to authenticated, service_role;
