-- Panel privado de ricardo: preparación de cada aniversario, resumen y mantenimiento.
-- c54ac23e… es la cuenta de ricardo. La otra cuenta no lee nada de un aniversario hasta que
-- esté listo y llegue su fecha en Chile; ni siquiera sabe que existe.
create table public.aniversarios (
  -- 1 es el del 7 de febrero de 2027.
  numero smallint primary key check (numero between 1 and 99),
  listo boolean not null default false,
  -- Archivos en el depósito «aniversarios», dentro de la carpeta del número.
  cancion text,
  cancion_titulo text not null default '' check (char_length(cancion_titulo) <= 120),
  cancion_segundos real check (cancion_segundos > 0),
  -- Volumen de la canción a lo largo del tiempo, de 0 a 100.
  cancion_onda smallint[],
  -- Segundos del archivo. Null: desde el principio, hasta el final y explosión automática.
  desde real check (desde >= 0),
  hasta real check (hasta > 0),
  explota real check (explota > 0),
  -- La foto final es de la galería o un archivo propio, no las dos.
  final_foto uuid references public.photos (id) on delete set null,
  final_archivo text,
  -- Punto que queda a la vista, de 0 a 100, y acercamiento: {"x":50,"y":50,"zoom":1}.
  encuadre_pc jsonb not null default '{"x":50,"y":50,"zoom":1}',
  encuadre_celular jsonb not null default '{"x":50,"y":50,"zoom":1}',
  apertura text not null default '' check (char_length(apertura) <= 90),
  antes text not null default '' check (char_length(antes) <= 90),
  principal text not null default '' check (char_length(principal) <= 240),
  firma text not null default '' check (char_length(firma) <= 40),
  despedida text not null default '' check (char_length(despedida) <= 90),
  -- Lluvia de estrellas: frases de sus cartas y una nota de voz.
  frases text[] not null default '{}' check (cardinality(frases) <= 4),
  voz text,
  voz_segundos real check (voz_segundos > 0),
  -- Momentos de la línea de tiempo que aparecen como planetas.
  momentos uuid[] not null default '{}' check (cardinality(momentos) <= 3),
  video text,
  video_segundos real check (video_segundos > 0),
  volumen_cancion smallint not null default 80 check (volumen_cancion between 0 and 100),
  volumen_efectos smallint not null default 45 check (volumen_efectos between 0 and 100),
  check (final_foto is null or final_archivo is null),
  check (hasta is null or hasta > coalesce(desde, 0))
);
create index aniversarios_final_foto_idx on public.aniversarios (final_foto);

-- Solo lo que se aparta de la selección automática.
create table public.aniversario_fotos (
  numero smallint not null references public.aniversarios (numero) on delete cascade,
  foto_id uuid not null references public.photos (id) on delete cascade,
  papel text check (papel in ('imprescindible', 'oculta')),
  texto text not null default '' check (char_length(texto) <= 90),
  primary key (numero, foto_id)
);
create index aniversario_fotos_foto_id_idx on public.aniversario_fotos (foto_id);

alter table public.aniversarios enable row level security;
alter table public.aniversario_fotos enable row level security;
revoke all on public.aniversarios, public.aniversario_fotos from anon, authenticated;
grant select, insert, update on public.aniversarios to authenticated;
grant select, insert, update, delete on public.aniversario_fotos to authenticated;

create policy "ricardo prepara los aniversarios" on public.aniversarios for all to authenticated
  using ((select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa')
  with check ((select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa');
create policy "el aniversario se ve cuando llega" on public.aniversarios for select to authenticated
  using ((select auth.uid()) = '92b62d16-270b-47ff-b147-b085f4789b16' and listo
    and now() >= make_timestamptz(2026 + numero, 2, 7, 0, 0, 0, 'America/Santiago'));
create policy "ricardo elige las fotos" on public.aniversario_fotos for all to authenticated
  using ((select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa')
  with check ((select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa');
-- Se ven si se puede ver su aniversario: la subconsulta respeta los permisos de arriba.
create policy "las fotos elegidas se ven cuando llega" on public.aniversario_fotos for select to authenticated
  using (exists (select 1 from public.aniversarios a where a.numero = aniversario_fotos.numero));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aniversarios', 'aniversarios', false, 52428800, array['audio/*', 'video/*', 'image/*']);

create policy "ricardo guarda archivos de aniversarios" on storage.objects for all to authenticated
  using (bucket_id = 'aniversarios' and (select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa')
  with check (bucket_id = 'aniversarios' and (select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa');
create policy "los archivos del aniversario se ven cuando llega" on storage.objects for select to authenticated
  using (bucket_id = 'aniversarios' and exists (select 1 from public.aniversarios a where a.numero::text = split_part(name, '/', 1)));

-- El registro de accesos guarda direcciones IP: solo lo lee ricardo.
alter policy "select_autenticados" on public.accesos using ((select auth.uid()) = 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa');

-- Archivos que ya no pertenecen a nada. Deja fuera los de menos de un día, que pueden estar
-- subiendo, y los de la otra cuenta en las cápsulas, que solo ella puede borrar.
create function public.archivos_sin_uso() returns table (deposito text, archivo text, bytes bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa' then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return query
  select o.bucket_id, o.name, coalesce((o.metadata ->> 'size')::bigint, 0)
  from storage.objects o
  where o.created_at < now() - interval '1 day' and o.name ~ '^[A-Za-z0-9._/-]+$' and case o.bucket_id
    when 'photos' then not exists (select 1 from public.photos f where '/' || o.name in (right(f.url, length(o.name) + 1), right(f.miniatura, length(o.name) + 1)))
    when 'canciones' then not exists (select 1 from public.canciones c where c.archivo = o.name)
    when 'capsulas' then o.owner_id = auth.uid()::text and not exists (select 1 from public.capsulas c where c.id::text = split_part(o.name, '/', 1))
    when 'aniversarios' then not exists (select 1 from public.aniversarios a where o.name in (a.cancion, a.final_archivo, a.voz, a.video))
    else false end;
end;
$$;

create function public.resumen_del_panel() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa' then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'archivos', (select coalesce(jsonb_object_agg(bucket_id, bytes), '{}') from
      (select bucket_id, sum((metadata ->> 'size')::bigint) as bytes from storage.objects group by bucket_id) t),
    'base', pg_database_size(current_database()),
    'contenido', jsonb_build_object(
      'fotos', (select count(*) from public.photos), 'cartas', (select count(*) from public.letters),
      'momentos', (select count(*) from public.moments), 'capsulas', (select count(*) from public.capsulas),
      'titulos', (select count(*) from public.cine), 'canciones', (select count(*) from public.canciones)),
    'visitas', (select count(*) from public.accesos where exito is null and created_at < now() - interval '30 days'),
    'fallidos', (select count(*) from public.accesos where exito = false and created_at >= now() - interval '30 days')
  );
end;
$$;

-- Las visitas a la pantalla de inicio de sesión de hace más de 30 días. Los intentos de entrar se conservan.
create function public.limpiar_visitas() returns integer
language plpgsql security definer set search_path = '' as $$
declare cuantas integer;
begin
  if auth.uid() is distinct from 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa' then raise exception 'Sin permiso' using errcode = '42501'; end if;
  delete from public.accesos where exito is null and created_at < now() - interval '30 days';
  get diagnostics cuantas = row_count;
  return cuantas;
end;
$$;
revoke execute on function public.archivos_sin_uso(), public.resumen_del_panel(), public.limpiar_visitas() from anon, public;
grant execute on function public.archivos_sin_uso(), public.resumen_del_panel(), public.limpiar_visitas() to authenticated;
