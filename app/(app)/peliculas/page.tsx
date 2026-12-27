import { COUPLE, USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { Peliculas } from '@/modules/peliculas/components/Peliculas';
import { consultarCine } from '@/modules/peliculas/datos';

export default async function PeliculasPage() {
  const supabase = await createClient();
  const [{ data: { user } }, cine] = await Promise.all([supabase.auth.getUser(), consultarCine(supabase)]);
  return (
    <div id="page-cine" className="page active">
      <Peliculas inicial={cine} yo={{ id: user?.id ?? '', nombre: USER_EMAIL_MAP[user?.email ?? ''] ?? COUPLE.name2 }} />
    </div>
  );
}
