/** La señal entre planetas. El HTML escribe y el cielo 3D lee en cada cuadro. */
export const senal = {
  /** De 0 a 1 mientras se mantiene presionado el planeta. */
  carga: 0,
  /** De 0 a 1: el planeta propio se llena como una luna. */
  recarga: 1,
  /** Estrella en camino: 1 va hacia la otra persona, -1 llega de ella. */
  vuelo: null as { inicio: number; sentido: 1 | -1 } | null,
  /** Los dos pensaron en el otro a la vez. */
  eclipse: false,
};

/** Milisegundos que tarda la estrella en cruzar. */
export const VUELO = 2600;

export function cambiarSenal(cambios: Partial<typeof senal>) {
  Object.assign(senal, cambios);
}
