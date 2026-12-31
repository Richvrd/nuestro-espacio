/** Punto de la foto que queda a la vista, de 0 a 100, y acercamiento desde 1. */
export interface Encuadre { x: number; y: number; zoom: number }

/** Una fila de `public.aniversarios`. El número 1 es el del 7 de febrero de 2027. */
export interface Aniversario {
  numero: number;
  listo: boolean;
  cancion: string | null;
  cancion_titulo: string;
  cancion_segundos: number | null;
  cancion_onda: number[] | null;
  desde: number | null;
  hasta: number | null;
  explota: number | null;
  final_foto: string | null;
  final_archivo: string | null;
  encuadre_pc: Encuadre;
  encuadre_celular: Encuadre;
  apertura: string;
  antes: string;
  principal: string;
  firma: string;
  despedida: string;
  frases: string[];
  voz: string | null;
  voz_segundos: number | null;
  momentos: string[];
  video: string | null;
  video_segundos: number | null;
  volumen_cancion: number;
  volumen_efectos: number;
}

export type Papel = 'imprescindible' | 'oculta' | null;
/** Una fila de `public.aniversario_fotos`: solo las que se apartan de la selección automática. */
export interface Marca { foto_id: string; papel: Papel; texto: string }

/** Los mismos límites que tiene la base de datos. */
export const LIMITES = { apertura: 90, antes: 90, principal: 240, firma: 40, despedida: 90, texto: 90, titulo: 120, frase: 140 } as const;
export const MAX_FRASES = 4;
export const MAX_MOMENTOS = 3;
/** Los segundos de la nota de voz: la escena dura lo que ella. */
export const MAX_VOZ = 30;
export const MAX_VIDEO = 50 * 1024 * 1024;

const CENTRO: Encuadre = { x: 50, y: 50, zoom: 1 };
export const vacio = (numero: number): Aniversario => ({
  numero, listo: false, cancion: null, cancion_titulo: '', cancion_segundos: null, cancion_onda: null, desde: null, hasta: null, explota: null,
  final_foto: null, final_archivo: null, encuadre_pc: CENTRO, encuadre_celular: CENTRO,
  apertura: '', antes: '', principal: '', firma: 'Ricardo', despedida: '', frases: [], voz: null, voz_segundos: null, momentos: [],
  video: null, video_segundos: null, volumen_cancion: 80, volumen_efectos: 45,
});

/** Lo que no puede faltar para celebrarlo. */
export const obligatorio = (a: Aniversario) => ({ cancion: !!a.cancion, foto: !!(a.final_foto || a.final_archivo), mensaje: !!a.principal.trim() });
export const completo = (a: Aniversario) => Object.values(obligatorio(a)).every(Boolean);
