import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { USER_EMAIL_MAP } from '@/lib/constants';
import { plantilla, sinFormato, type Contenido } from './plantilla';

/** Gmail ignora los puntos y lo que sigue a «+»: así se reconoce una dirección escrita de otra forma. */
const normalizar = (correo: string) => {
  const [usuario, dominio] = correo.trim().toLowerCase().split('@');
  return `${usuario.split('+')[0].replaceAll('.', '')}@${dominio}`;
};
const DE_SARAI = Object.entries(USER_EMAIL_MAP).filter(([, nombre]) => nombre === 'Sarai').map(([correo]) => normalizar(correo));

/** Marca el asunto de las secciones que todavía se prueban. Señal ya no la lleva. */
export const enPrueba = (asunto: string) => `[Prueba] ${asunto}`;

/** Quien recibe todos los correos mientras sean pruebas. */
export const RECIBE_PRUEBAS = 'Ricardo';

/**
 * ETAPA DE PRUEBAS: todos los correos van a CORREO_PRUEBAS (Ricardo), sin importar para quién sean.
 * El sitio publicado no envía ninguno. No cambiar sin que ricardo lo pida.
 */
function destinoDePruebas() {
  const destino = process.env.CORREO_PRUEBAS?.trim();
  if (process.env.VERCEL_ENV === 'production' || !destino) return null;
  return DE_SARAI.includes(normalizar(destino)) ? null : destino;
}

const adjunta = async (nombre: string) => ({
  filename: `${nombre}.jpg`,
  content: (await readFile(path.join(process.cwd(), 'modules/correo/imagenes', `${nombre}.jpg`))).toString('base64'),
  content_type: 'image/jpeg',
  content_id: nombre,
});

/**
 * Envía un correo con el diseño de Nuestro Espacio. Nunca lanza un error: si falla, lo registra.
 * @param cuando Si se indica, Resend lo guarda y lo envía en ese momento: 30 días como máximo.
 * @param clave Identifica el correo, por ejemplo `senal/<id>`: Resend no lo envía dos veces.
 */
export async function enviarCorreo(clave: string, asunto: string, contenido: Contenido, cuando?: Date): Promise<boolean> {
  const destino = destinoDePruebas();
  const llave = process.env.RESEND_API_KEY;
  if (!destino || !llave) return false;
  try {
    const respuesta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${llave}`, 'Content-Type': 'application/json', 'Idempotency-Key': clave },
      body: JSON.stringify({
        from: 'Nuestro Espacio <onboarding@resend.dev>',
        to: [destino],
        subject: asunto,
        html: plantilla(contenido),
        text: sinFormato(contenido),
        scheduled_at: cuando?.toISOString(),
        attachments: await Promise.all([adjunta(contenido.imagen), adjunta('pie')]),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!respuesta.ok) console.error('Correo no enviado:', respuesta.status, await respuesta.text());
    return respuesta.ok;
  } catch (error) {
    console.error('Correo no enviado:', error);
    return false;
  }
}
