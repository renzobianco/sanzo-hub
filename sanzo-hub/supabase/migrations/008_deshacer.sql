-- Vuelve la base a como estaba antes de 008_cerrar_base.sql (abierta). Para usar solo si algo deja de andar.
do $$
declare t text;
begin
  foreach t in array array['sanzo_state','sanzo_products','sanzo_sales','sanzo_expenses','sanzo_orders','sanzo_goals','sanzo_followers','sanzo_clients','sanzo_phases','sanzo_stock_log','sanzo_content_posts','sanzo_notes','sanzo_web_orders'] loop
    execute format('drop policy if exists "socios" on public.%I', t);
    execute format('drop policy if exists "anon all" on public.%I', t);
    execute format('create policy "anon all" on public.%I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;
drop policy if exists "socios fotos" on storage.objects;
drop policy if exists "anon all sanzo-content-media" on storage.objects;
create policy "anon all sanzo-content-media" on storage.objects for all to anon, authenticated using (bucket_id = 'sanzo-content-media') with check (bucket_id = 'sanzo-content-media');
drop policy if exists "anon subir sanzo-pedidos" on storage.objects;
create policy "anon subir sanzo-pedidos" on storage.objects for insert to anon, authenticated with check (bucket_id = 'sanzo-pedidos');
drop policy if exists "anon ver sanzo-pedidos" on storage.objects;
create policy "anon ver sanzo-pedidos" on storage.objects for select to anon, authenticated using (bucket_id = 'sanzo-pedidos');
alter function public.adjust_product_stock(text, integer, integer) security definer;
alter function public.aplicar_pedido_web(text, jsonb) security definer;
alter function public.estado_pedido_web(text, text, jsonb) security definer;
grant execute on function public.adjust_product_stock(text, integer, integer), public.aplicar_pedido_web(text, jsonb), public.estado_pedido_web(text, text, jsonb) to anon;
