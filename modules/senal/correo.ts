import 'server-only';
import { USER_EMAIL_MAP } from '@/lib/constants';
import { enviarCorreo } from '@/modules/correo/enviar';
import { diaYHora, enlace } from '@/modules/correo/textos';
import type { Senal } from './types';

/** Avisa por correo que llegó una señal. */
export async function avisarSenal(senal: Senal, correoDeQuienEnvia = '') {
  const nombre = USER_EMAIL_MAP[correoDeQuienEnvia.toLowerCase()];
  if (!nombre) return false;
  const titulo = `${nombre} está pensando en ti`;
  return enviarCorreo(`senal/${senal.id}`, titulo, {
    imagen: nombre === 'Sarai' ? 'senal-sarai' : 'senal-ricardo',
    titulo,
    resumen: 'Te envió una señal desde su planeta.',
    texto: senal.mensaje,
    fecha: diaYHora(senal.creada_en),
    boton: { texto: 'Abrir Nuestro Espacio', url: enlace('/inicio') },
  });
}
