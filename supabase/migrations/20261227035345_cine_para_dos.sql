-- Películas y series: por ver, viendo y vistas, con la nota de cada quien por separado.
-- Tabla nueva: «movies» sigue igual porque la usa el sitio publicado, que mostraría
-- como vistas las que solo están por ver.
create table public.cine (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('pelicula', 'serie')),
  tmdb_id integer not null,
  titulo text not null check (btrim(titulo) <> ''),
  anio text,
  -- Ruta del afiche en TMDB, como «/abc.jpg». La imagen no se guarda.
  afiche text,
  sinopsis text not null default '',
  generos text[] not null default '{}',
  -- En las series, lo que dura un capítulo.
  minutos integer check (minutos > 0),
  direccion text not null default '',
  -- Capítulos de cada temporada. Vacío en las películas.
  temporadas integer[] not null default '{}',
  estado text not null default 'pendiente' check (estado in ('pendiente', 'viendo', 'vista')),
  -- Último capítulo que vieron.
  temporada integer not null default 1 check (temporada > 0),
  capitulo integer not null default 0 check (capitulo >= 0),
  -- Una por cada vez que la vieron. Null: no recuerdan qué día.
  vistas date[] not null default '{}',
  frase text not null default '' check (char_length(frase) <= 300),
  propuesta_por uuid default auth.uid() references auth.users (id) on delete set null,
  -- Los cambian solo «querer_ver» y las opiniones.
  quieren uuid[] not null default '{}',
  opinaron uuid[] not null default '{}',
  creada_en timestamptz not null default now(),
  unique (tipo, tmdb_id),
  check ((estado = 'vista') = (cardinality(vistas) > 0)),
  check (tipo = 'serie' or estado <> 'viendo')
);

create table public.cine_opiniones (
  cine_id uuid not null references public.cine (id) on delete cascade,
  de uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nota text not null check (nota in ('SSS', 'S', 'A', 'B', 'C', 'D', 'F')),
  comentario text not null default '' check (char_length(comentario) <= 2000),
  creada_en timestamptz not null default now(),
  primary key (cine_id, de)
);

alter table public.cine enable row level security;
alter table public.cine_opiniones enable row level security;
revoke all on public.cine, public.cine_opiniones from anon, authenticated;
grant select, delete on public.cine to authenticated;
grant insert (tipo, tmdb_id, titulo, anio, afiche, sinopsis, generos, minutos, direccion, temporadas, estado, temporada, capitulo, vistas) on public.cine to authenticated;
grant update (anio, afiche, sinopsis, generos, minutos, direccion, temporadas, estado, temporada, capitulo, vistas, frase) on public.cine to authenticated;
grant select on public.cine_opiniones to authenticated;
grant insert (cine_id, nota, comentario) on public.cine_opiniones to authenticated;
grant update (nota, comentario) on public.cine_opiniones to authenticated;

create policy "la pareja ve y cambia su cine" on public.cine for all to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));

-- La opinión de la otra persona no se puede leer hasta que las dos existan.
create policy "las opiniones se revelan juntas" on public.cine_opiniones for select to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16')
    and (de = (select auth.uid()) or exists (select 1 from public.cine c where c.id = cine_id and cardinality(c.opinaron) = 2)));
create policy "cada quien da su opinión" on public.cine_opiniones for insert to authenticated
  with check (de = (select auth.uid()) and exists (select 1 from public.cine c where c.id = cine_id and c.estado = 'vista'));
create policy "cada quien corrige la suya" on public.cine_opiniones for update to authenticated
  using (de = (select auth.uid())) with check (de = (select auth.uid()));

-- Se sabe quién ya opinó, pero no qué.
create function public.anotar_opinion() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.cine set opinaron = array_append(opinaron, new.de) where id = new.cine_id and not new.de = any (opinaron);
  else
    update public.cine set opinaron = array_remove(opinaron, old.de) where id = old.cine_id;
  end if;
  return null;
end;
$$;
create trigger anotar_opinion after insert or delete on public.cine_opiniones for each row execute function public.anotar_opinion();
revoke execute on function public.anotar_opinion() from anon, authenticated, public;

-- Quien la agrega la quiere ver.
create function public.cuidar_cine() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.estado = 'pendiente' then new.quieren := array[auth.uid()]; end if;
  return new;
end;
$$;
create trigger cuidar_cine before insert on public.cine for each row execute function public.cuidar_cine();
revoke execute on function public.cuidar_cine() from anon, authenticated, public;

create function public.querer_ver(p_id uuid, p_quiere boolean) returns setof public.cine language sql security definer set search_path = '' as $$
  update public.cine
  set quieren = case when p_quiere then array_append(array_remove(quieren, auth.uid()), auth.uid()) else array_remove(quieren, auth.uid()) end
  where id = p_id and auth.uid() in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16')
  returning *;
$$;
revoke execute on function public.querer_ver(uuid, boolean) from anon, public;
grant execute on function public.querer_ver(uuid, boolean) to authenticated;

-- Trae lo registrado en «movies». La nota queda como la de quien agregó la película.
-- Se puede repetir sin duplicar: volver a ejecutarla al fusionar, por si en el sitio publicado agregaron más.
create function public.traer_de_movies() returns integer language plpgsql set search_path = '' as $$
declare
  m record;
  nueva uuid;
  autor uuid;
  cuantas integer := 0;
begin
  for m in select distinct on (tmdb_id) * from public.movies order by tmdb_id, created_at loop
    autor := case m.added_by when 'Ricardo' then 'c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa'::uuid when 'Sarai' then '92b62d16-270b-47ff-b147-b085f4789b16'::uuid end;
    insert into public.cine (tipo, tmdb_id, titulo, anio, afiche, sinopsis, generos, minutos, direccion, estado, vistas, propuesta_por, creada_en)
      values ('pelicula', m.tmdb_id, m.title, m.year, substring(m.poster_url from '/[^/]+$'), coalesce(m.overview, ''), coalesce(m.genres, '{}'), nullif(m.runtime, 0),
        coalesce(m.director, ''), 'vista', array[m.watched_at]::date[], autor, coalesce(m.created_at, now()))
      on conflict (tipo, tmdb_id) do nothing returning id into nueva;
    if nueva is not null then
      cuantas := cuantas + 1;
      if m.rating is not null and autor is not null then
        insert into public.cine_opiniones (cine_id, de, nota, comentario, creada_en)
          values (nueva, autor, m.rating, left(coalesce(m.notes, ''), 2000), coalesce(m.created_at, now()));
      end if;
    end if;
  end loop;
  return cuantas;
end;
$$;
revoke execute on function public.traer_de_movies() from anon, authenticated, public;
select public.traer_de_movies();

-- «movies» admitía a cualquier cuenta con sesión: ahora, como todo lo demás, solo a las dos de la pareja.
alter policy "authenticated access movies" on public.movies
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
