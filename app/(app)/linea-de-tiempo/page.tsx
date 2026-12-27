import { createClient } from '@/lib/supabase/server';
import { LineaDeTiempo } from '@/modules/timeline/components/LineaDeTiempo';
import { consultarMomentos } from '@/modules/timeline/datos';

export default async function LineaDeTiempoPage() {
  const momentos = await consultarMomentos(await createClient());
  return (
    <div id="page-momentos" className="page active">
      <LineaDeTiempo inicial={momentos} />
    </div>
  );
}
