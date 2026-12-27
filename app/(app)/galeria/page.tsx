import { USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { Galeria } from '@/modules/galeria/components/Galeria';
import { consultarElementos, consultarMeses } from '@/modules/galeria/consulta';

export default async function GaleriaPage() {
  const supabase = await createClient();
  const [{ data: { user } }, meses] = await Promise.all([supabase.auth.getUser(), consultarMeses(supabase)]);
  const primeros = meses.length ? await consultarElementos(supabase, meses[0].mes, 0) : [];
  return (
    <div id="page-galeria" className="page active">
      <Galeria inicial={{ meses, primeros }} yo={{ id: user?.id ?? '', nombre: USER_EMAIL_MAP[user?.email ?? ''] ?? '' }} />
    </div>
  );
}
