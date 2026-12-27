-- Cápsulas completas y «Ábrela cuando…». Tablas nuevas: la tabla anterior, «capsules»,
-- queda igual porque el sitio publicado todavía la usa.
-- El sello lo cuida la base de datos: nadie puede leer el contenido antes de que se abra.
create table public.capsulas (
  id uuid primary key default gen_random_uuid(),
  de uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Respecto de quien la creó: la otra persona, los dos o solo quien la creó.
  para text not null check (para in ('otra', 'ambos', 'mi')),
  titulo text not null default '' check (char_length(titulo) <= 120),
  -- Se abre en una fecha o en un momento: «Ábrela cuando» + momento.
  abre_en timestamptz,
  momento text not null default '' check (char_length(momento) <= 80),
  -- Lo que se puede saber sin abrirla.
  con_carta boolean not null default false,
  fotos smallint not null default 0 check (fotos between 0 and 12),
  con_voz boolean not null default false,
  con_cancion boolean not null default false,
  creada_en timestamptz not null default now(),
  abierta_en timestamptz,
  abierta_por uuid references auth.users (id) on delete set null,
  check ((abre_en is null) = (btrim(momento) <> '')),
  check (abre_en is null or btrim(titulo) <> ''),
  check (con_carta or fotos > 0 or con_voz or con_cancion)
);

create table public.capsulas_contenido (
  capsula_id uuid primary key references public.capsulas (id) on delete cascade,
  carta text not null default '' check (char_length(carta) <= 20000),
  -- Cada una es {"galeria": id} o {"archivo", "muestra", "ancho", "alto"} del depósito «capsulas».
  fotos jsonb not null default '[]' check (jsonb_typeof(fotos) = 'array' and jsonb_array_length(fotos) <= 12),
  voz text,
  voz_segundos integer check (voz_segundos > 0),
  cancion_id uuid references public.canciones (id) on delete set null
);

alter table public.capsulas enable row level security;
alter table public.capsulas_contenido enable row level security;
revoke all on public.capsulas, public.capsulas_contenido from anon, authenticated;
grant select, delete on public.capsulas to authenticated;
grant insert (id, para, titulo, abre_en, momento, con_carta, fotos, con_voz, con_cancion) on public.capsulas to authenticated;
grant update (abierta_en) on public.capsulas to authenticated;
grant select, insert on public.capsulas_contenido to authenticated;

-- Las que alguien guarda para sí solo las ve esa persona.
create policy "la pareja ve las cápsulas" on public.capsulas for select to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16')
    and (para <> 'mi' or de = (select auth.uid())));
create policy "la pareja sella cápsulas" on public.capsulas for insert to authenticated
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16')
    and de = (select auth.uid()));
-- Abrirla: una sola vez, solo quien la recibe y nunca antes de su fecha.
create policy "quien la recibe abre la cápsula" on public.capsulas for update to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16')
    and abierta_en is null and (abre_en is null or abre_en <= now())
    and case para when 'otra' then de <> (select auth.uid()) when 'mi' then de = (select auth.uid()) else true end)
  with check (abierta_en is not null);
create policy "quien la creó borra la cápsula" on public.capsulas for delete to authenticated
  using (de = (select auth.uid()));

create policy "lo de una cápsula se ve al abrirla" on public.capsulas_contenido for select to authenticated
  using (exists (select 1 from public.capsulas c where c.id = capsula_id and c.abierta_en is not null));
create policy "quien la crea la llena" on public.capsulas_contenido for insert to authenticated
  with check (exists (select 1 from public.capsulas c where c.id = capsula_id and c.de = (select auth.uid()) and c.abierta_en is null));

-- La hora de apertura la pone la base de datos, no el dispositivo.
create function public.cuidar_capsula() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.abre_en <= now() then raise exception 'FECHA_PASADA' using errcode = 'P0001'; end if;
  else
    new.abierta_en := now();
    new.abierta_por := auth.uid();
  end if;
  return new;
end;
$$;
create trigger cuidar_capsula before insert or update on public.capsulas for each row execute function public.cuidar_capsula();
revoke execute on function public.cuidar_capsula() from anon, authenticated, public;

-- Guarda la cápsula con su contenido, o nada.
create function public.sellar_capsula(
  p_id uuid, p_para text, p_titulo text, p_abre_en timestamptz, p_momento text,
  p_carta text, p_fotos jsonb, p_voz text, p_voz_segundos integer, p_cancion uuid
) returns setof public.capsulas language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.capsulas (id, para, titulo, abre_en, momento, con_carta, fotos, con_voz, con_cancion)
    values (p_id, p_para, btrim(p_titulo), p_abre_en, btrim(p_momento), btrim(p_carta) <> '', jsonb_array_length(p_fotos), p_voz is not null, p_cancion is not null);
  insert into public.capsulas_contenido (capsula_id, carta, fotos, voz, voz_segundos, cancion_id)
    values (p_id, btrim(p_carta), p_fotos, p_voz, p_voz_segundos, p_cancion);
  return query select * from public.capsulas where id = p_id;
end;
$$;
revoke execute on function public.sellar_capsula(uuid, text, text, timestamptz, text, text, jsonb, text, integer, uuid) from anon, public;
grant execute on function public.sellar_capsula(uuid, text, text, timestamptz, text, text, jsonb, text, integer, uuid) to authenticated;

-- Fotos y notas de voz, en un depósito privado con una carpeta por cápsula.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('capsulas', 'capsulas', false, 10485760, array['image/*', 'audio/*']);

create policy "los archivos se ven al abrir la cápsula" on storage.objects for select to authenticated
  using (bucket_id = 'capsulas' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16')
    and (owner_id = (select auth.uid())::text
      or exists (select 1 from public.capsulas c where c.id::text = split_part(objects.name, '/', 1) and c.abierta_en is not null)));
create policy "la pareja guarda archivos en cápsulas" on storage.objects for insert to authenticated
  with check (bucket_id = 'capsulas' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "quien los subió borra los archivos" on storage.objects for delete to authenticated
  using (bucket_id = 'capsulas' and owner_id = (select auth.uid())::text);
