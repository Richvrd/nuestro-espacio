import 'server-only';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { USER_EMAIL_MAP } from '@/lib/constants';
import { enPrueba, enviarCorreo, RECIBE_PRUEBAS } from '@/modules/correo/enviar';
import { enlace, reciente } from '@/modules/correo/textos';
import { adentro, nombreDe } from './estado';
import { cuando } from './fechas';
import type { Capsula } from './types';

/** Lo máximo que Resend guarda un correo programado. */
const PLAZO = 30 * 86_400_000;

/** Avisa que hay una cápsula nueva y deja programado el correo del día en que se abre. */
export async function avisarCapsula(supabase: SupabaseClient, autor: User, id: string) {
  const nombre = USER_EMAIL_MAP[autor.email?.toLowerCase() ?? ''];
  if (!nombre) return;
  const { data } = await supabase.from('capsulas')
    .select('id, de, para, titulo, abre_en, momento, con_carta, fotos, con_voz, con_cancion, creada_en').eq('id', id).eq('de', autor.id).maybeSingle();
  const capsula = data as Capsula | null;
  if (!capsula || !reciente(capsula.creada_en)) return;
  // Una cápsula propia es privada: en las pruebas no se le cuenta a nadie más.
  if (capsula.para === 'mi' && nombre !== RECIBE_PRUEBAS) return;

  const { para, abre_en } = capsula;
  const lleva = adentro(capsula), boton = { texto: 'Ver la cápsula', url: enlace('/capsula') };
  const envios: Promise<boolean>[] = [];
  if (para !== 'mi') {
    const paraQuien = para === 'ambos' ? 'para los dos' : 'para ti';
    envios.push(enviarCorreo(`capsula/${id}`, enPrueba(`${nombre} preparó una cápsula ${paraQuien}`), {
      imagen: nombre === 'Sarai' ? 'capsula-sarai' : 'capsula-ricardo',
      titulo: `${nombre} preparó una cápsula`,
      resumen: `Guarda ${lleva}.`,
      texto: `«${nombreDe(capsula)}»\nGuarda ${paraQuien} ${lleva}.`,
      fecha: abre_en ? `Se abre el ${cuando(abre_en)}` : 'Te espera hasta que llegue ese momento',
      boton,
    }));
  }
  if (abre_en && Date.parse(abre_en) - Date.now() < PLAZO) {
    const titulo = 'Llegó el día: tu cápsula ya se puede abrir';
    const guardo = para === 'mi' ? 'Lo que guardaste para ti' : `Lo que ${nombre} guardó ${para === 'ambos' ? 'para los dos' : 'para ti'}`;
    envios.push(enviarCorreo(`capsula-lista/${id}`, enPrueba(titulo), {
      imagen: 'capsula-lista',
      titulo,
      resumen: `${guardo} ya te espera.`,
      texto: `«${nombreDe(capsula)}»\n${guardo} ya te espera: ${lleva}.`,
      fecha: `Sellada el ${cuando(capsula.creada_en)}`,
      boton: { ...boton, texto: 'Abrir la cápsula' },
    }, new Date(abre_en)));
  }
  await Promise.all(envios);
}
