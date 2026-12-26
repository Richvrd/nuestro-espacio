-- Señales entre planetas («¿Estás pensando en mí?»).
-- Solo las dos cuentas de la pareja pueden verlas. La recarga se controla aquí:
-- la página no puede saltársela.
create table public.senales (
  id uuid primary key default gen_random_uuid(),
  de uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mensaje text not null check (char_length(btrim(mensaje)) > 0 and char_length(mensaje) <= 400),
  creada_en timestamptz not null default now(),
  -- Momento en que el planeta de quien envió vuelve a estar listo.
  recarga_en timestamptz not null default now() + interval '6 hours',
  leida_en timestamptz,
  -- Enviadas desde una vista previa: el sitio publicado no las muestra.
  prueba boolean not null default false
);

create index senales_de_idx on public.senales (de, creada_en desc);
create index senales_creada_idx on public.senales (creada_en desc);

create function public.cuidar_senal() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Mantenimiento desde el panel, sin sesión de usuario.
  if auth.uid() is null then return new; end if;

  if tg_op = 'INSERT' then
    new.de := auth.uid();
    new.creada_en := now();
    new.recarga_en := now() + interval '6 hours';
    new.leida_en := null;
    -- Dos envíos a la vez de la misma persona: el segundo espera al primero.
    perform pg_advisory_xact_lock(hashtext('senales'), hashtext(new.de::text));
    if exists (
      select 1 from public.senales s
      where s.de = new.de and s.prueba = new.prueba and s.recarga_en > now()
    ) then
      raise exception 'RECARGANDO' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if old.de = auth.uid() then
    -- Quien envió solo puede adelantar la recarga de una señal de prueba.
    new.leida_en := old.leida_en;
    if not old.prueba then new.recarga_en := old.recarga_en; end if;
  else
    -- Quien recibe solo puede marcarla como leída, una vez.
    new.recarga_en := old.recarga_en;
    new.leida_en := coalesce(old.leida_en, now());
  end if;
  return new;
end;
$$;

revoke execute on function public.cuidar_senal() from public, anon, authenticated;

create trigger cuidar_senal before insert or update on public.senales
for each row execute function public.cuidar_senal();

alter table public.senales enable row level security;
revoke all on public.senales from anon, authenticated;
grant select on public.senales to authenticated;
grant insert (mensaje, prueba) on public.senales to authenticated;
grant update (leida_en, recarga_en) on public.senales to authenticated;

create policy "la pareja ve las señales" on public.senales for select to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
create policy "la pareja envía señales" on public.senales for insert to authenticated
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16') and de = (select auth.uid()));
create policy "la pareja actualiza señales" on public.senales for update to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check (true);
