import type { Capsula, Para, Persona } from './types';

/**
 * Lo que comparten el HTML, los gestos y el cielo de las cápsulas. El HTML y los gestos
 * escriben; la escena 3D lo lee en cada cuadro, sin pasar por React.
 */
const inicial = () => ({
  /** null mientras no llegan. */
  capsulas: null as Capsula[] | null,
  yo: { id: '', nombre: '' } as Persona,
  /** Cápsula que está al frente y hacia dónde gira la órbita. */
  pos: 0,
  destino: 0,
  vista: 'orbita' as 'orbita' | 'lista',
  /** Identificador de la que se está viendo por dentro. */
  abierta: '',
  /** La que se prepara. "lleno" va de 0 a 1. */
  taller: null as { para: Para; momento: boolean; lleno: number } | null,
  /** Recién sellada: el disco cubre la luz y toma su lugar en la órbita. */
  nacida: '',
  borrada: '',
  /** Fuerza con que se rompe el sello, de 0 a 1. */
  carga: 0,
  /** Volumen de la voz mientras se graba, de 0 a 1. */
  voz: 0,
  /** Cápsula de la que salta polvo de luz, y desde cuándo. */
  destello: { id: '', inicio: 0 },
  /** Cuándo entró lo último que se guardó en el taller: el polvo corre hacia la luz. */
  entra: 0,
  /** Nombres que acompañan a las vecinas: el HTML los crea y la escena los ubica. */
  rotulos: [] as HTMLElement[],
  /** Lo pone la escena: qué cápsula hay en un punto de la pantalla. */
  tocar: null as ((x: number, y: number) => number | null) | null,
  /** Lo pone el botón de abrir: mantener presionado el eclipse hace lo mismo. */
  sello: null as { presionar: () => void; soltar: () => void } | null,
});

export const mando = inicial();
export function reiniciarMando() { Object.assign(mando, inicial()); }

export const cuantas = () => mando.capsulas?.length ?? 0;
export function irA(indice: number, deInmediato = false) {
  mando.destino = Math.max(0, Math.min(cuantas() - 1, indice));
  if (deInmediato) mando.pos = mando.destino;
}
export function pasar(sentido: number) { irA(Math.round(mando.destino) + sentido); }
/** De vuelta a la primera, sin recorrido. */
export function alPrincipio() { mando.pos = mando.destino = 0; }
/** Salta polvo de luz de una cápsula. */
export function estallar(id: string, demora: number) { mando.destello = { id, inicio: performance.now() + demora }; }
