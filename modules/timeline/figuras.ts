import type { Categoria } from './types';

type Punto = readonly [number, number];
interface Figura {
  /** La primera es la estrella del momento: de ella cuelga el dibujo. De -1 a 1, con la altura hacia abajo. */
  puntos: readonly Punto[];
  lineas: readonly Punto[];
}

/** La constelación que dibuja cada categoría. La usan el cielo y los íconos. */
export const FIGURAS: Record<Categoria, Figura> = {
  'primer-vez': {
    puntos: [[0, -0.95], [0.04, -0.42], [0, 0.18], [-0.04, 0.95], [-0.52, -0.42], [-0.78, -0.02], [-0.42, 0.14], [0.58, -0.2], [0.8, 0.24], [0.4, 0.4]],
    lineas: [[0, 1], [1, 2], [2, 3], [2, 6], [6, 5], [5, 4], [4, 2], [2, 7], [7, 8], [8, 9], [9, 2]],
  },
  viaje: {
    puntos: [[0, -0.95], [0.02, 0.36], [0.68, 0.24], [-0.5, 0.24], [-0.86, 0.5], [0.88, 0.5], [0.5, 0.92], [-0.48, 0.92]],
    lineas: [[0, 1], [0, 2], [2, 1], [0, 3], [3, 1], [4, 5], [5, 6], [6, 7], [7, 4]],
  },
  celebracion: {
    puntos: [[0, -0.85], [-0.36, 0.08], [-0.9, -0.42], [-0.68, 0.7], [0.68, 0.7], [0.9, -0.42], [0.36, 0.08], [0, 0.78]],
    lineas: [[0, 1], [1, 2], [2, 3], [3, 7], [7, 4], [4, 5], [5, 6], [6, 0]],
  },
  cotidiano: {
    puntos: [[0, -0.9], [-0.86, -0.12], [-0.6, -0.12], [-0.6, 0.82], [0.6, 0.82], [0.6, -0.12], [0.86, -0.12], [-0.17, 0.82], [-0.17, 0.3], [0.17, 0.3]],
    lineas: [[0, 1], [1, 2], [2, 3], [3, 7], [7, 4], [4, 5], [5, 6], [6, 0], [7, 8], [8, 9]],
  },
  hito: {
    puntos: [[0, -0.42], [0.42, -0.84], [0.86, -0.62], [0.88, -0.12], [0.5, 0.42], [0, 0.95], [-0.5, 0.42], [-0.88, -0.12], [-0.86, -0.62], [-0.42, -0.84]],
    lineas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0]],
  },
};
/** Estrellas de la figura más grande. */
export const PUNTOS = 10;
