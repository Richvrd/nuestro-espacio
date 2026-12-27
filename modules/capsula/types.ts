import type { Elemento } from '@/modules/galeria/types';

/** Respecto de quien la creó: la otra persona, los dos o solo quien la creó. */
export type Para = 'otra' | 'ambos' | 'mi';

/** Lo que se sabe de una cápsula sin abrirla. Lo demás no sale de la base de datos hasta que se abre. */
export interface Capsula {
  id: string;
  /** Identificador de quien la creó. */
  de: string;
  para: Para;
  titulo: string;
  /** Se abre en una fecha o, si es null, en un momento: «Ábrela cuando» + momento. */
  abre_en: string | null;
  momento: string;
  con_carta: boolean;
  fotos: number;
  con_voz: boolean;
  con_cancion: boolean;
  creada_en: string;
  abierta_en: string | null;
  abierta_por: string | null;
}

/** Una foto dentro de una cápsula: una de la galería o un archivo del depósito «capsulas». */
export type FotoGuardada = { galeria: string } | { archivo: string; muestra: string; ancho: number; alto: number };

export interface FotoAbierta { clave: string; url: string; muestra: string | null; forma: number }
export interface Contenido {
  carta: string;
  fotos: FotoAbierta[];
  /** Fotos de la galería que después se eliminaron. */
  faltan: number;
  voz: { url: string; segundos: number } | null;
  cancion: { titulo: string; artista: string; url: string } | null;
}

export interface Grabacion { datos: Blob; segundos: number; url: string }
/** Foto elegida en el taller. */
export type FotoElegida =
  | { tipo: 'galeria'; clave: string; elemento: Elemento }
  | { tipo: 'nueva'; clave: string; vista: string; datos: Blob; muestra: string; ancho: number; alto: number };

/** Lo que se escribe en el taller y queda como borrador en el dispositivo. */
export interface Borrador {
  para: Para;
  modo: 'fecha' | 'momento';
  titulo: string;
  fecha: string;
  hora: string;
  momento: string;
  carta: string;
  cancion: string;
}

export type Filtro = 'todas' | 'fecha' | 'momento' | 'abiertas';
export interface Persona { id: string; nombre: string }

/** Fotos por cápsula y caracteres del momento; la base de datos exige lo mismo. */
export const MAX_FOTOS = 12;
export const LARGO_MOMENTO = 80;

/** Completan «Ábrela cuando…». */
export const MOMENTOS = [
  'me extrañes', 'tengas un mal día', 'discutamos', 'no puedas dormir', 'necesites reír', 'dudes de lo mucho que te amo', 'logres algo grande', 'necesites un abrazo',
];
