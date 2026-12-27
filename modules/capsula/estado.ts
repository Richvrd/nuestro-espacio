import { COUPLE } from '@/lib/constants';
import type { Capsula, Persona } from './types';

export const otraPersona = (nombre: string) => (nombre === COUPLE.name1 ? COUPLE.name2 : COUPLE.name1);

/** Si esta persona es quien puede abrirla. */
export const esPara = (c: Capsula, yo: string) => c.para === 'ambos' || (c.para === 'mi') === (c.de === yo);
/** Llegó su fecha, o es de las que se abren en un momento. */
export const llego = (c: Capsula, ahora: number) => !c.abre_en || Date.parse(c.abre_en) <= ahora;
export const puedeAbrir = (c: Capsula, yo: string, ahora: number) => !c.abierta_en && esPara(c, yo) && llego(c, ahora);

export const nombreDe = (c: Capsula) => c.titulo || `Ábrela cuando ${c.momento}`;

/** «De Ricardo para ti» */
export function quienes(c: Capsula, yo: Persona) {
  const mia = c.de === yo.id;
  if (c.para === 'mi') return 'Solo para ti';
  if (c.para === 'ambos') return mia ? 'Tuya, para los dos' : `De ${otraPersona(yo.nombre)} para los dos`;
  return mia ? `Para ${otraPersona(yo.nombre)}` : `De ${otraPersona(yo.nombre)} para ti`;
}

/** «una carta, 3 fotos y una nota de voz» */
export function adentro(c: Pick<Capsula, 'con_carta' | 'fotos' | 'con_voz' | 'con_cancion'>) {
  const cosas = [c.con_carta && 'una carta', c.fotos > 0 && (c.fotos === 1 ? 'una foto' : `${c.fotos} fotos`), c.con_voz && 'una nota de voz', c.con_cancion && 'una canción'].filter(Boolean);
  const ultima = cosas.pop();
  return cosas.length ? `${cosas.join(', ')} y ${ultima}` : String(ultima);
}

/** Cuánta luz asoma, de 0 a 1: crece a medida que se acerca su fecha. */
export function luzDe(c: Capsula, ahora: number) {
  if (!c.abre_en) return 0.6;
  const desde = Date.parse(c.creada_en), hasta = Date.parse(c.abre_en);
  if (ahora >= hasta) return 1;
  return 0.12 + 0.62 * Math.max(0, (ahora - desde) / Math.max(1, hasta - desde)) ** 1.6;
}

/** Primero las que ya se pueden abrir, luego las próximas, las de un momento y, al final, las abiertas. */
export function ordenar(capsulas: Capsula[], yo: string, ahora: number) {
  const grupo = (c: Capsula) => (c.abierta_en ? 4 : c.abre_en ? (puedeAbrir(c, yo, ahora) ? 0 : 1) : esPara(c, yo) ? 2 : 3);
  return [...capsulas].sort((a, b) => grupo(a) - grupo(b)
    || (a.abierta_en ? b.abierta_en!.localeCompare(a.abierta_en) : a.abre_en ? Date.parse(a.abre_en) - Date.parse(b.abre_en!) : b.creada_en.localeCompare(a.creada_en))
    || a.id.localeCompare(b.id));
}
