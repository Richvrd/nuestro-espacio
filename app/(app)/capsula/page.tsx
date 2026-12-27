import { COUPLE, USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { Capsulas } from '@/modules/capsula/components/Capsulas';
import { consultarCapsulas } from '@/modules/capsula/datos';

async function traer() {
  const supabase = await createClient();
  const [{ data: { user } }, capsulas] = await Promise.all([supabase.auth.getUser(), consultarCapsulas(supabase)]);
  // La hora viaja con los datos para que el servidor y el navegador dibujen lo mismo.
  return { yo: { id: user?.id ?? '', nombre: USER_EMAIL_MAP[user?.email ?? ''] ?? COUPLE.name2 }, capsulas, ahora: Date.now() };
}

export default async function CapsulaPage() {
  const { yo, capsulas, ahora } = await traer();
  return (
    <div id="page-capsulas" className="page active">
      <Capsulas inicial={capsulas} yo={yo} ahora={ahora} />
    </div>
  );
}
