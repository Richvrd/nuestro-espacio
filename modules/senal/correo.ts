import 'server-only';
import { USER_EMAIL_MAP } from '@/lib/constants';
import { enviarCorreo } from '@/modules/correo/enviar';
import type { Senal } from './types';

const FECHA = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'America/Santiago' });
const HORA = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Santiago' });

/** Avisa por correo que llegó una señal. */
export async function avisarSenal(senal: Senal, correoDeQuienEnvia = '') {
  const nombre = USER_EMAIL_MAP[correoDeQuienEnvia.toLowerCase()];
  if (!nombre) return false;
  const creada = new Date(senal.creada_en);
  const titulo = `${nombre} está pensando en ti`;
  // En la vista previa, el botón vuelve a la misma vista previa.
  const sitio = process.env.VERCEL_BRANCH_URL ?? 'nuestro-espacio.space';
  return enviarCorreo(`senal/${senal.id}`, titulo, {
    imagen: nombre === 'Sarai' ? 'sarai' : 'ricardo',
    titulo,
    resumen: 'Te envió una señal desde su planeta.',
    texto: senal.mensaje,
    fecha: `${FECHA.format(creada)} a las ${HORA.format(creada)}`,
    boton: { texto: 'Abrir Nuestro Espacio', url: `https://${sitio}/inicio` },
  });
}
