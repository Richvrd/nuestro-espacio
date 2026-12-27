/** Momentos del evento, en segundos. La duración del vuelo depende de cuántas fotos se acercan. */
/** Lo que dura la onda de la estrella antes de que empiece la animación. La pista de sonido la incluye. */
export const PREVIA = 1.6;
export const ESTALLA = 6.4;
export const GALAXIA = ESTALLA + 2.6;
export const ZAMBULLE = 16.5;
export const VUELO = 20.5;
/** Lo que ocupa cada foto que se acerca: tres compases de la música, para alcanzar a leer su texto. */
export const CADA_FOTO = 8.4;
export const DESTACADAS = 3;

export function crearGuion(fotos: number) {
  const destacadas = Math.min(DESTACADAS, fotos);
  const mensaje = VUELO + Math.max(6, 2.5 + destacadas * CADA_FOTO);
  const faroles = mensaje + 10.5;
  return { destacadas, mensaje, faroles, fin: faroles + 17 };
}
export type Guion = ReturnType<typeof crearGuion>;

export type Etapa =
  | { nombre: 'cielo' | 'mensaje' | 'faroles' | 'fin' }
  /** "pie" es la altura en píxeles donde empieza el texto de la foto. */
  | { nombre: 'foto'; foto: number; pie: number };
