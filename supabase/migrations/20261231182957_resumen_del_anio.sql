-- Resumen del año para el aniversario: cuántas veces suena cada canción y las cifras de un período.
-- Se anota una fila cuando alguien escucha de verdad una canción (modules/musica/escucha.ts).
create table public.reproducciones (
  id bigint generated always as identity primary key,
  -- Si se quita la canción, sus reproducciones también se van.
  cancion_id uuid not null references public.canciones (id) on delete cascade,
  quien uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creada_en timestamptz not null default now()
);
create index reproducciones_cancion_id_idx on public.reproducciones (cancion_id);
create index reproducciones_quien_idx on public.reproducciones (quien);

alter table public.reproducciones enable row level security;
revoke all on public.reproducciones from anon, authenticated;
grant select on public.reproducciones to authenticated;
-- La base pone quién y cuándo.
grant insert (cancion_id) on public.reproducciones to authenticated;

create policy "la pareja ve las reproducciones" on public.reproducciones for select to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "la pareja anota lo que escucha" on public.reproducciones for insert to authenticated
  with check (quien = (select auth.uid()) and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));

-- Cifras desde un día hasta antes de otro, en hora de Chile. Se ejecuta con los permisos de quien
-- pregunta: solo cuenta lo que esa cuenta puede ver, y nunca lee la nota privada de un momento
-- ni lo que hay dentro de una cápsula.
create function public.resumen_del_anio(p_desde date, p_hasta date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with
  limites as (
    select p_desde::timestamp at time zone 'America/Santiago' as desde, p_hasta::timestamp at time zone 'America/Santiago' as hasta
  ),
  cartas as (
    select c.id, c.from_name as de, c.subject as asunto,
      coalesce(array_length(regexp_split_to_array(nullif(btrim(c.body), ''), '\s+'), 1), 0) as palabras
    from public.letters c, limites l where c.created_at >= l.desde and c.created_at < l.hasta
  ),
  fotos as (
    select to_char(f.tomada_en, 'YYYY-MM') as mes from public.photos f where f.tomada_en >= p_desde and f.tomada_en < p_hasta
  ),
  senales as (
    select s.de, s.creada_en from public.senales s, limites l where not s.prueba and s.creada_en >= l.desde and s.creada_en < l.hasta
  ),
  -- Una fila por cada vez que la vieron. Si no recuerdan el día, cuenta cuándo la anotaron.
  vistas as (
    select c.id, c.titulo, c.tipo, c.minutos, v.dia
    from public.cine c
    cross join lateral (select coalesce(d, (c.creada_en at time zone 'America/Santiago')::date) as dia from unnest(c.vistas) d) v
    where v.dia >= p_desde and v.dia < p_hasta
  ),
  notas as (
    select o.cine_id, sum(array_position(array['F', 'D', 'C', 'B', 'A', 'S', 'SSS'], o.nota)) as puntos, count(distinct o.nota) = 1 as iguales
    from public.cine_opiniones o where o.cine_id in (select id from vistas) group by o.cine_id having count(*) = 2
  ),
  oidas as (
    select r.cancion_id, r.creada_en, c.titulo, c.artista, c.segundos
    from public.reproducciones r join public.canciones c on c.id = r.cancion_id, limites l where r.creada_en >= l.desde and r.creada_en < l.hasta
  )
  select jsonb_build_object(
    'cartas', jsonb_build_object(
      'total', (select count(*) from cartas),
      'palabras', (select coalesce(sum(palabras), 0) from cartas),
      'por', (select coalesce(jsonb_object_agg(de, n), '{}') from (select de, count(*) as n from cartas group by de) t),
      'larga', (select jsonb_build_object('id', id, 'de', de, 'asunto', asunto, 'palabras', palabras) from cartas order by palabras desc, id limit 1)
    ),
    'fotos', jsonb_build_object(
      'total', (select count(*) from fotos),
      'mes', (select jsonb_build_object('mes', mes, 'fotos', count(*)) from fotos group by mes order by count(*) desc, mes desc limit 1)
    ),
    'momentos', (select count(*) from public.moments m where m.date >= p_desde and m.date < p_hasta),
    'senales', jsonb_build_object(
      'total', (select count(*) from senales),
      -- Las que respondieron a otra en menos de 30 minutos: los planetas se fundieron.
      'a_la_vez', (select count(*) from senales b where exists (
        select 1 from senales a where a.de <> b.de and a.creada_en < b.creada_en and a.creada_en > b.creada_en - interval '30 minutes'))
    ),
    'capsulas', jsonb_build_object(
      'selladas', (select count(*) from public.capsulas c, limites l where c.creada_en >= l.desde and c.creada_en < l.hasta),
      'abiertas', (select count(*) from public.capsulas c, limites l where c.abierta_en >= l.desde and c.abierta_en < l.hasta)
    ),
    'cine', jsonb_build_object(
      'peliculas', (select count(distinct id) from vistas where tipo = 'pelicula'),
      'series', (select count(distinct id) from vistas where tipo = 'serie'),
      'minutos', (select coalesce(sum(minutos), 0) from vistas where tipo = 'pelicula'),
      'mejor', (select jsonb_build_object('id', v.id, 'titulo', v.titulo) from notas n join vistas v on v.id = n.cine_id order by n.puntos desc, v.dia desc, v.id limit 1),
      'coincidieron', (select count(*) from notas where iguales)
    ),
    'canciones', jsonb_build_object(
      'veces', (select count(*) from oidas),
      'minutos', (select coalesce(round(sum(segundos) / 60.0), 0) from oidas),
      'favorita', (select jsonb_build_object('id', cancion_id, 'titulo', titulo, 'artista', artista, 'veces', count(*))
        from oidas group by cancion_id, titulo, artista order by count(*) desc, max(creada_en) desc limit 1),
      -- Primer día con registro: sirve para no decir «del año» si se empezó a contar después.
      'desde', (select min((creada_en at time zone 'America/Santiago')::date) from public.reproducciones)
    )
  );
$$;
revoke execute on function public.resumen_del_anio(date, date) from anon, public;
grant execute on function public.resumen_del_anio(date, date) to authenticated;
