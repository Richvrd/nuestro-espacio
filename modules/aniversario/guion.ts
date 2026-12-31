import type { Aniversario, Marca } from './types';

/* La canción manda: unas partes duran siempre lo mismo y el viaje ocupa lo que queda.
   Funciones puras, compartidas por el panel y el evento. Todo en segundos. */

export const INICIO = 14;
export const CORAZON = 12;
export const FINAL = 32; // 6 de explosión y 26 de «Feliz aniversario»
export const POR_DATO = 4;
/** Lo que se frena ante una foto protagonista: si hay pocas fotos, hasta 9. */
const PAUSA = 6, PAUSA_MAXIMA = 9;
/** Fotos de paso por segundo, y la parte del tiempo que es para las protagonistas. */
const RITMO = 0.8, PARTE = 0.65;
/** Menos que esto no alcanza para un viaje. */
export const VIAJE_MINIMO = 30;

export type Escena = 'constelacion' | 'lluvia' | 'hitos';
export interface Guion {
  /** Todos cuentan desde que empieza a sonar la canción. */
  duracion: number;
  explota: number;
  viaje: number;
  final: number;
  escenas: Escena[];
  /** Las que tienen contenido pero no caben en esta canción. */
  noCaben: Escena[];
  /** Cuántos datos del año se muestran en la mitad del viaje. */
  datos: number;
  protagonistas: number;
  dePaso: number;
  /** Cuánto se frena ante cada protagonista. */
  pausa: number;
  /** La cantidad justa para esta canción. */
  ideal: number;
  /** Con menos que esto quedan tramos sin fotos. */
  minimo: number;
}

type Entrada = Pick<Aniversario, 'cancion_segundos' | 'desde' | 'hasta' | 'explota' | 'frases' | 'voz_segundos' | 'momentos'>;

/** Null si la canción es demasiado corta para el evento. */
export function crearGuion(a: Entrada, datos: number, fotos: number): Guion | null {
  if (!a.cancion_segundos) return null;
  const desde = a.desde ?? 0;
  const duracion = Math.min(a.hasta ?? a.cancion_segundos, a.cancion_segundos) - desde;
  const explota = a.explota === null ? duracion - FINAL : a.explota - desde;
  const viaje = explota - INICIO - CORAZON;
  if (viaje < VIAJE_MINIMO || explota >= duracion) return null;

  const posibles: [Escena, number][] = [['constelacion', 14]];
  if (a.frases.some(f => f.trim()) || a.voz_segundos) posibles.push(['lluvia', Math.max(14, (a.voz_segundos ?? 0) + 3)]);
  if (a.momentos.length) posibles.push(['hitos', 12]);
  const escenas: Escena[] = [], noCaben: Escena[] = [];
  let ocupado = 0;
  for (const [escena, dura] of posibles) {
    if (ocupado + dura <= viaje / 3) { escenas.push(escena); ocupado += dura; } else noCaben.push(escena);
  }
  // Los datos también ceden si el viaje es muy corto.
  const mostrados = viaje - ocupado - datos * POR_DATO >= VIAJE_MINIMO ? datos : 0;
  const libre = viaje - ocupado - mostrados * POR_DATO;

  let protagonistas = Math.floor((libre * PARTE) / PAUSA);
  let dePaso = Math.round((libre - protagonistas * PAUSA) * RITMO);
  let pausa = PAUSA;
  const ideal = protagonistas + dePaso, minimo = Math.ceil(libre / PAUSA_MAXIMA);
  if (fotos < ideal) {
    // Con menos fotos, más protagonistas y más tiempo para cada una, sin que falten de paso.
    const cuantas = (p: number) => Math.min(fotos, Math.max(0, Math.round((libre - fotos / RITMO) / (p - 1 / RITMO))));
    while (pausa < PAUSA_MAXIMA && cuantas(pausa) >= fotos) pausa += 0.5;
    protagonistas = cuantas(pausa);
    dePaso = fotos - protagonistas;
  }
  return { duracion, explota, viaje, final: duracion - explota, escenas, noCaben, datos: mostrados, protagonistas, dePaso, pausa, ideal, minimo };
}

export interface Candidata { id: string; fecha: string; especial: boolean; titulo: string; descripcion: string }

/** Un número entre 0 y 1 que siempre es el mismo para la misma foto. */
function azar(id: string) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 2 ** 32;
}

/** Reparte los lugares entre los meses: siempre recibe el que menos tiene. Dentro del mes, primero la de más valor. */
function repartir<T extends Candidata>(fotos: T[], lugares: number, valor: (f: T) => number, llevan = new Map<string, number>()): T[] {
  const meses = new Map<string, T[]>();
  for (const f of [...fotos].sort((a, b) => valor(b) - valor(a) || azar(a.id) - azar(b.id))) {
    const mes = f.fecha.slice(0, 7);
    meses.set(mes, [...(meses.get(mes) ?? []), f]);
  }
  const orden = [...meses.keys()].sort();
  const elegidas: T[] = [];
  while (elegidas.length < lugares) {
    const quedan = orden.filter(m => meses.get(m)!.length);
    if (!quedan.length) break;
    const mes = quedan.reduce((a, b) => ((llevan.get(b) ?? 0) < (llevan.get(a) ?? 0) ? b : a));
    elegidas.push(meses.get(mes)!.shift()!);
    llevan.set(mes, (llevan.get(mes) ?? 0) + 1);
  }
  return elegidas;
}

/** Las fotos del viaje, en orden de fecha. Con las mismas fotos y marcas, el resultado es siempre el mismo. */
export function escoger<T extends Candidata>(fotos: T[], marcas: Map<string, Marca>, guion: Pick<Guion, 'protagonistas' | 'dePaso'>): { foto: T; protagonista: boolean; texto: string }[] {
  const papel = (f: T) => marcas.get(f.id)?.papel ?? null;
  const texto = (f: T) => marcas.get(f.id)?.texto.trim() ?? '';
  const valor = (f: T) => (papel(f) === 'imprescindible' ? 8 : 0) + (texto(f) ? 4 : 0) + (f.especial ? 2 : 0) + (f.titulo.trim() || f.descripcion.trim() ? 1 : 0);
  const total = guion.protagonistas + guion.dePaso;
  const llevan = new Map<string, number>();
  const fijas = repartir(fotos.filter(f => papel(f) === 'imprescindible'), total, valor, llevan);
  const resto = repartir(fotos.filter(f => papel(f) === null), total - fijas.length, valor, llevan);
  const elegidas = [...fijas, ...resto];
  // Las imprescindibles se miran de cerca; las demás protagonistas se reparten entre los meses.
  const cerca = new Map<string, number>();
  const primeras = repartir(fijas, guion.protagonistas, valor, cerca);
  const protagonistas = new Set([...primeras, ...repartir(resto, guion.protagonistas - primeras.length, valor, cerca)].map(f => f.id));
  return elegidas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id))
    .map(foto => ({ foto, protagonista: protagonistas.has(foto.id), texto: texto(foto) }));
}
