import { createClient } from '@/lib/supabase/server';
import { avisarCapsula } from '@/modules/capsula/correo';
import { avisarCarta } from '@/modules/cartas/correo';
import type { Aviso } from '@/modules/correo/avisar';

const AVISOS: Record<Aviso, typeof avisarCarta> = { carta: avisarCarta, capsula: avisarCapsula };

/** El navegador avisa que guardó algo; aquí se comprueba que exista y sea de quien lo pide antes de enviar el correo. */
export async function POST(request: Request) {
  const { tipo, id } = await request.json().catch(() => ({}));
  if (!Object.hasOwn(AVISOS, tipo) || typeof id !== 'string') return new Response(null, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });
  await AVISOS[tipo as Aviso](supabase, user, id);
  return new Response(null, { status: 204 });
}
