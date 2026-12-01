-- Sanzo Hub — bucket para los rótulos de Fácil Uno (Ventas → Rótulos).
-- Pegá TODO este archivo en Supabase → SQL Editor → New query → Run. Se puede correr varias veces.
--
-- Privado: los rótulos tienen nombre, dirección y teléfono de los clientes, así que no hay link público.
-- El Hub los baja con la clave de la app (mismo criterio que el resto: sin login, solo ustedes tienen el link).
-- Carpetas: pendientes/ (subidos, sin imprimir) e impresos/ (ya impresos; se borran solos a los 30 días desde el Hub).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sanzo-rotulos', 'sanzo-rotulos', false, 20971520, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 20971520, allowed_mime_types = array['application/pdf'];

drop policy if exists "anon all sanzo-rotulos" on storage.objects;
create policy "anon all sanzo-rotulos"
  on storage.objects for all
  to anon, authenticated
  using (bucket_id = 'sanzo-rotulos')
  with check (bucket_id = 'sanzo-rotulos');
