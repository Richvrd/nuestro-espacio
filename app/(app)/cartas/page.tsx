import { COUPLE, USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { Cartas } from '@/modules/cartas/components/Cartas';
import { consultarCartas } from '@/modules/cartas/datos';

export default async function CartasPage() {
  const supabase = await createClient();
  const [{ data: { user } }, cartas] = await Promise.all([supabase.auth.getUser(), consultarCartas(supabase)]);
  return (
    <div id="page-cartas" className="page active">
      <Cartas inicial={cartas} yo={USER_EMAIL_MAP[user?.email ?? ''] ?? COUPLE.name2} />
    </div>
  );
}
