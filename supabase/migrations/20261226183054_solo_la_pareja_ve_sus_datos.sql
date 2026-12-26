-- Cartas, fotos, álbumes, momentos y cápsulas: solo para las dos cuentas de la pareja.
-- El depósito de fotos sigue sirviendo cada imagen por su dirección, como lo necesita la página.
alter policy "acceso_total" on public.letters to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
alter policy "acceso_total" on public.photos to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
alter policy "acceso_total" on public.albums to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
alter policy "all users can do everything" on public.moments to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
alter policy "all users can do everything" on public.capsules to authenticated
  using ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check ((select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
alter policy "acceso_total_storage" on storage.objects to authenticated
  using (bucket_id = 'photos' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'))
  with check (bucket_id = 'photos' and (select auth.uid()) in ('c54ac23e-d0ec-4bb7-ada8-6c1367ee21aa', '92b62d16-270b-47ff-b147-b085f4789b16'));
