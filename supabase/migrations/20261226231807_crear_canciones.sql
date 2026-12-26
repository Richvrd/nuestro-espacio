-- Nuestra música: archivos en un depósito privado y una fila por canción.
-- Solo las dos cuentas de la pareja pueden escuchar, agregar o quitar.
create table public.canciones (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  artista text not null default '' check (char_length(artista) <= 120),
  -- Nombre del archivo en el depósito «canciones».
  archivo text not null unique,
  segundos integer not null check (segundos > 0),
  subida_por uuid default auth.uid() references auth.users (id) on delete set null,
  creada_en timestamptz not null default now()
);

alter table public.canciones enable row level security;
revoke all on public.canciones from anon, authenticated;
grant select, delete on public.canciones to authenticated;
grant insert (titulo, artista, archivo, segundos) on public.canciones to authenticated;

create policy "la pareja ve las canciones" on public.canciones for select to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "la pareja agrega canciones" on public.canciones for insert to authenticated
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "la pareja quita canciones" on public.canciones for delete to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('canciones', 'canciones', false, 52428800, array['audio/*']);

create policy "la pareja escucha canciones" on storage.objects for select to authenticated
  using (bucket_id = 'canciones' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "la pareja sube canciones" on storage.objects for insert to authenticated
  with check (bucket_id = 'canciones' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "la pareja borra canciones" on storage.objects for delete to authenticated
  using (bucket_id = 'canciones' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
