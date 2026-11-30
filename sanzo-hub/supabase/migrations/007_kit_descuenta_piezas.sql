-- El kit son las 6 piezas juntas: vender un kit por la web descuenta 1 de cada pieza
-- (arnés, correa, collar, moño, bandana, portabolsa), no un "kit" aparte.
-- Pegá TODO este archivo en Supabase → SQL Editor → New query → Run. Se puede correr varias veces.

create or replace function aplicar_pedido_web(p_id text, p_pago jsonb default '{}'::jsonb)
returns text
language plpgsql
security definer
as $$
declare
  o jsonb;
  v jsonb;
  pieza text;
  hoy text := to_char(now() at time zone 'America/Argentina/Buenos_Aires', 'YYYY-MM-DD');
  ahora text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  select payload into o from sanzo_web_orders where id = p_id for update;
  if o is null then return 'no_existe'; end if;
  if coalesce((o->>'aplicado')::boolean, false) then return 'ya_aplicado'; end if;

  if p_pago ? 'monto' and (p_pago->>'monto')::numeric + 1 < coalesce((o->>'total')::numeric, 0) then
    update sanzo_web_orders
    set payload = jsonb_set(jsonb_set(o, '{estado}', '"revisar"'), '{pago}', p_pago), updated_at = now()
    where id = p_id;
    return 'monto_distinto';
  end if;

  for v in select * from jsonb_array_elements(coalesce(o->'ventas', '[]'::jsonb)) loop
    insert into sanzo_sales (id, payload)
    values (v->>'id', v || jsonb_build_object('date', hoy, 'createdAt', ahora, 'webOrderId', p_id))
    on conflict (id) do nothing;
    if v->>'productId' = 'kit' then
      foreach pieza in array array['arnes', 'correa', 'collar', 'mono', 'bandana', 'portabolsa'] loop
        perform adjust_product_stock(pieza, -coalesce((v->>'qty')::int, 0), 0);
      end loop;
    else
      perform adjust_product_stock(v->>'productId', -coalesce((v->>'qty')::int, 0), 0);
    end if;
  end loop;

  o := o || jsonb_build_object('estado', 'pagado', 'aplicado', true, 'aplicadoAt', ahora, 'pago', p_pago);
  update sanzo_web_orders set payload = o, updated_at = now() where id = p_id;
  return 'ok';
end;
$$;

grant execute on function aplicar_pedido_web(text, jsonb) to anon, authenticated;
