-- Galería por meses: fecha real, autor, miniatura y portada de cada álbum.
-- Todo es adicional: la galería anterior sigue leyendo y escribiendo como antes.
alter table public.photos
  -- Día en que se tomó la foto. Las que ya estaban toman el día en que se subieron.
  add column tomada_en date,
  add column subida_por uuid default auth.uid() references auth.users (id) on delete set null,
  add column miniatura text,
  -- Imagen diminuta (data:) con los colores de la foto, para dibujarla mientras carga.
  add column muestra text check (char_length(muestra) <= 4000),
  add column ancho integer check (ancho > 0),
  add column alto integer check (alto > 0);

update public.photos set tomada_en = (coalesce(created_at, now()) at time zone 'America/Santiago')::date;
-- El autor se recupera del archivo, que sí guardó quién lo subió.
update public.photos p set subida_por = o.owner from storage.objects o
  where o.bucket_id = 'photos' and p.url like '%/photos/' || o.name and o.owner in (select id from auth.users);
alter table public.photos
  alter column tomada_en set default (now() at time zone 'America/Santiago')::date,
  alter column tomada_en set not null;
create index photos_por_fecha on public.photos (tomada_en desc, created_at desc);
create index photos_por_album on public.photos (album_id);

-- Sin clave foránea a propósito: una segunda relación entre las dos tablas vuelve ambigua
-- la consulta albums(photos) de la galería anterior. Si la portada ya no existe, se usa la primera foto.
alter table public.albums add column portada_id uuid;

-- Una fila por foto y una por álbum. Respeta los permisos de quien consulta.
create view public.galeria with (security_invoker = on) as
  select 'foto' as tipo, p.id, p.tomada_en as fecha, p.created_at as creada, p.title as titulo, p.caption as descripcion,
    p.url, p.miniatura, p.muestra, p.ancho, p.alto, p.is_special as especial, p.subida_por, p.album_id, a.title as album_titulo, 1 as cantidad
  from public.photos p left join public.albums a on a.id = p.album_id
  where p.url is not null
  union all
  select 'album', a.id, t.hasta, a.created_at, a.title, coalesce(a.caption, ''),
    c.url, c.miniatura, c.muestra, c.ancho, c.alto, false, c.subida_por, a.id, a.title, t.cantidad
  from public.albums a
  join lateral (select count(*)::int as cantidad, max(tomada_en) as hasta from public.photos where album_id = a.id and url is not null) t on t.cantidad > 0
  join lateral (
    select * from public.photos p where p.album_id = a.id and p.url is not null
    order by coalesce(p.id = a.portada_id, false) desc, p.tomada_en, p.created_at limit 1
  ) c on true;

-- Filtros: todo (fotos sueltas y álbumes), fotos, albumes o especiales. La búsqueda ignora tildes y también mira dentro de los álbumes.
create function public.galeria_filtrar(p_filtro text, p_busca text) returns setof public.galeria
language sql stable security invoker set search_path = '' as $$
  select g.* from public.galeria g,
    (select translate(lower(btrim(coalesce(p_busca, ''))), 'áéíóúüñ', 'aeiouun') as texto) b
  where case p_filtro
      when 'fotos' then g.tipo = 'foto'
      when 'albumes' then g.tipo = 'album'
      when 'especiales' then g.especial
      else g.tipo = 'album' or g.album_id is null or b.texto <> ''
    end
    and (b.texto = '' or strpos(translate(lower(g.titulo || ' ' || g.descripcion), 'áéíóúüñ', 'aeiouun'), b.texto) > 0)
$$;

create function public.galeria_meses(p_filtro text default 'todo', p_busca text default '')
returns table (mes text, fotos integer, albumes integer)
language sql stable security invoker set search_path = '' as $$
  select to_char(fecha, 'YYYY-MM'), (count(*) filter (where tipo = 'foto'))::int, (count(*) filter (where tipo = 'album'))::int
  from public.galeria_filtrar(p_filtro, p_busca) group by 1 order by 1 desc
$$;

create function public.galeria_elementos(p_mes text, p_filtro text default 'todo', p_busca text default '', p_desde integer default 0, p_cuantos integer default 24)
returns setof public.galeria
language sql stable security invoker set search_path = '' as $$
  select * from public.galeria_filtrar(p_filtro, p_busca)
  where fecha >= to_date(p_mes, 'YYYY-MM') and fecha < to_date(p_mes, 'YYYY-MM') + interval '1 month'
  order by fecha desc, creada desc, id offset greatest(p_desde, 0) limit least(p_cuantos, 100)
$$;

revoke all on public.galeria from anon, public;
grant select on public.galeria to authenticated;
revoke execute on function public.galeria_filtrar(text, text), public.galeria_meses(text, text), public.galeria_elementos(text, text, text, integer, integer) from anon, public;
grant execute on function public.galeria_filtrar(text, text), public.galeria_meses(text, text), public.galeria_elementos(text, text, text, integer, integer) to authenticated;
