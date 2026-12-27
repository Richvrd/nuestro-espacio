import type { Carta } from './types';

/**
 * Lo que comparten el HTML, los gestos y el cielo de las cartas. El HTML y los gestos
 * escriben; la escena 3D lo lee en cada cuadro, sin pasar por React.
 */
const inicial = () => ({
  /** Las que pasan el filtro, de la más reciente a la más antigua: un pétalo cada una. */
  cartas: [] as Carta[],
  /** Carta que está al frente y hacia dónde va. En -1 está el pétalo que se está escribiendo. */
  pos: 0,
  destino: 0,
  vista: 'rosa' as 'rosa' | 'lista' | 'escribir',
  /** Identificador de la carta abierta. */
  abierta: '',
  /** Quien mira: sus cartas sin leer son capullos. */
  yo: '',
  /** Cuánto creció el pétalo de la carta nueva, de 0 a 1. Es -1 si no se escribe una nueva. */
  escribe: -1,
  /** Carta que se está volviendo polvo. */
  borrada: '',
  /** Carta de la que salta polvo de luz, y desde cuándo. */
  destello: { id: '', inicio: 0 },
  /** Lo pone la escena: qué carta hay en un punto de la pantalla. */
  tocar: null as ((x: number, y: number) => number | null) | null,
});

export const mando = inicial();
export function reiniciarMando() { Object.assign(mando, inicial()); }

/** Pétalos de la rosa. Los que no tienen carta se ven apenas, a la espera de una. */
export const PETALOS = 11;
/** Con suficientes cartas la rosa da la vuelta completa. */
export const daLaVuelta = () => mando.cartas.length >= PETALOS;

/** Índice de la carta de un lugar del recorrido, que puede dar vueltas; -1 si ahí no hay ninguna. */
export function indiceDe(lugar: number) {
  const n = mando.cartas.length, vuelta = Math.max(n, PETALOS);
  const i = ((Math.round(lugar) % vuelta) + vuelta) % vuelta;
  return i < n ? i : -1;
}

/** Lleva una carta al frente por el camino más corto. */
export function irA(indice: number, deInmediato = false) {
  const n = mando.cartas.length;
  if (daLaVuelta()) {
    const base = Math.round(mando.destino);
    let d = (((indice - base) % n) + n) % n;
    if (d > n / 2) d -= n;
    mando.destino = base + d;
  } else mando.destino = Math.max(0, Math.min(n - 1, indice));
  if (deInmediato) mando.pos = mando.destino;
}
/** Avanza sin salirse de las cartas que hay. */
export function pasar(sentido: number) { irA(daLaVuelta() ? indiceDe(mando.destino + sentido) : Math.round(mando.destino) + sentido); }
