/** Lo que entrega `public.resumen_del_anio` en la base de datos. */
export interface Resumen {
  cartas: { total: number; palabras: number; por: Record<string, number>; larga: { id: string; de: string; asunto: string; palabras: number } | null };
  /** "mes" es como 2026-08. */
  fotos: { total: number; mes: { mes: string; fotos: number } | null };
  momentos: number;
  senales: { total: number; a_la_vez: number };
  capsulas: { selladas: number; abiertas: number };
  cine: { peliculas: number; series: number; minutos: number; mejor: { id: string; titulo: string } | null; coincidieron: number };
  /** "desde" es el primer día en que se contaron reproducciones, sin importar el período. */
  canciones: { veces: number; minutos: number; favorita: { id: string; titulo: string; artista: string; veces: number } | null; desde: string | null };
}

export type Clase = 'cartas' | 'cancion' | 'senales' | 'mes' | 'momentos' | 'cine' | 'capsulas';

/** Un dato listo para mostrar. Cada clase tiene su propia animación. */
export interface Dato { clase: Clase; destacado: string; frase: string; detalle: string }
