import type { Opinion, Titulo } from './types';

/**
 * Lo que comparten el HTML, los gestos y el cielo de las películas. El HTML y los gestos
 * escriben; la escena 3D lo lee en cada cuadro, sin pasar por React.
 */
const inicial = () => ({
  /** null mientras no llegan. */
  titulos: null as Titulo[] | null,
  opiniones: [] as Opinion[],
  /** Cometa que está al frente y hacia dónde va el recorrido. */
  pos: 0,
  destino: 0,
  vista: 'cometas' as 'cometas' | 'lista',
  /** Identificador del que se está viendo de cerca. */
  abierta: '',
  /** Hay un panel sobre el cielo: buscar, sortear o la historia. */
  panel: false,
  /** Sorteo en curso: los cometas van y vienen hasta que uno queda al frente. */
  giro: null as { desde: number; hasta: number; inicio: number; dura: number } | null,
  borrada: '',
  /** Cometa del que salta polvo de luz, y desde cuándo. */
  destello: { id: '', inicio: 0 },
  /** Lo pone la escena: qué cometa hay en un punto de la pantalla. */
  tocar: null as ((x: number, y: number) => number | null) | null,
});

export const mando = inicial();
export function reiniciarMando() { Object.assign(mando, inicial()); }

export const cuantos = () => mando.titulos?.length ?? 0;
export function irA(indice: number, deInmediato = false) {
  mando.destino = Math.max(0, Math.min(cuantos() - 1, indice));
  if (deInmediato) mando.pos = mando.destino;
}
/** De vuelta al primero, sin recorrido. */
export function alPrincipio() { mando.pos = mando.destino = 0; }
/** Cambia de lista y pone uno al frente, antes de que React vuelva a dibujar. */
export function mostrar(titulos: Titulo[], id: string) {
  mando.titulos = titulos;
  irA(titulos.findIndex(t => t.id === id), true);
}
export function pasar(sentido: number) { irA(Math.round(mando.destino) + sentido); }
/** Va y vuelve por el recorrido, sin saltar de una punta a la otra, hasta detenerse en el elegido. */
export function girarHasta(titulos: Titulo[], id: string) {
  // En otra lista empieza desde el principio.
  if (!titulos.some(t => t.id === mando.titulos?.[0]?.id)) alPrincipio();
  mando.titulos = titulos;
  const indice = titulos.findIndex(t => t.id === id);
  const ida = Math.max(1, cuantos() - 1), desde = Math.max(0, Math.min(ida, mando.pos)), vuelta = 2 * ida;
  let hasta = indice;
  // Los lugares donde el vaivén pasa por "indice" son k·vuelta ± indice.
  for (let k = 0; hasta < desde + 14; k++) hasta = [k * vuelta - indice, k * vuelta + indice].find(v => v >= desde + 14) ?? hasta;
  mando.giro = { desde, hasta, inicio: performance.now(), dura: 3400 };
}
export function vaiven(fase: number) {
  const ida = Math.max(1, cuantos() - 1), r = fase % (2 * ida);
  return r > ida ? 2 * ida - r : r;
}
/** Salta polvo de luz de un cometa. */
export function estallar(id: string, demora = 0) { mando.destello = { id, inicio: performance.now() + demora }; }
/** Se elimina: su luz se apaga y se vuelve polvo. */
export function apagar(id: string) { mando.borrada = id; estallar(id, 150); }
