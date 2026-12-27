import 'server-only';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { USER_EMAIL_MAP } from '@/lib/constants';
import { enPrueba, enviarCorreo } from '@/modules/correo/enviar';
import { diaYHora, enlace, reciente } from '@/modules/correo/textos';

/** Avisa que hay una carta nueva. Lleva solo el asunto: la carta se lee en su lugar. */
export async function avisarCarta(supabase: SupabaseClient, autor: User, id: string) {
  const nombre = USER_EMAIL_MAP[autor.email?.toLowerCase() ?? ''];
  if (!nombre) return;
  const { data: carta } = await supabase.from('letters').select('subject, created_at').eq('id', id).eq('from_name', nombre).maybeSingle();
  if (!carta || !reciente(carta.created_at)) return;
  const titulo = `${nombre} te escribió una carta`;
  await enviarCorreo(`carta/${id}`, enPrueba(titulo), {
    imagen: nombre === 'Sarai' ? 'carta-sarai' : 'carta-ricardo',
    titulo,
    resumen: 'Hay un pétalo nuevo esperándote.',
    texto: `«${carta.subject}»`,
    fecha: diaYHora(carta.created_at),
    boton: { texto: 'Leer la carta', url: enlace('/cartas') },
  });
}
