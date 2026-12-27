import type { Categoria, Intensidad, Momento } from './types';

/**
 * Lo que comparten el HTML, los gestos y el cielo de la línea de tiempo. El HTML y los
 * gestos escriben; la escena 3D lo lee en cada cuadro, sin pasar por React.
 */
const inicial = () => ({
  /** Todos, del más reciente al más antiguo: cuanto más lejos en el hilo, más atrás en el tiempo. */
  momentos: [] as Momento[],
  /** Momento que está al frente y hacia dónde se viaja. */
  pos: 0,
  destino: 0,
  vista: 'viaje' as 'viaje' | 'lista',
  /** Identificador del momento abierto. */
  abierto: '',
  /** La estrella que se está creando o corrigiendo. Sin "id", es nueva; "crece" va de 0 a 1. */
  taller: null as { id?: string; categoria: Categoria; intensidad: Intensidad; crece: number } | null,
  /** Momento recién guardado: la estrella nueva vuela a su lugar del hilo. */
  nacido: '',
  /** Momento que se está volviendo polvo. */
  borrado: '',
  /** Momento del que salta polvo de luz, y desde cuándo. */
  destello: { id: '', inicio: 0 },
  /** Fechas que acompañan a las próximas estrellas: el HTML las crea y la escena las ubica. */
  rotulos: [] as HTMLElement[],
  /** Lo pone la escena: qué momento hay en un punto de la pantalla. */
  tocar: null as ((x: number, y: number) => number | null) | null,
});

export const mando = inicial();
export function reiniciarMando() { Object.assign(mando, inicial()); }

export function irA(indice: number, deInmediato = false) {
  mando.destino = Math.max(0, Math.min(mando.momentos.length - 1, indice));
  if (deInmediato) mando.pos = mando.destino;
}
/** 1 viaja al pasado; -1 vuelve hacia el presente. */
export function pasar(sentido: number) { irA(Math.round(mando.destino) + sentido); }
