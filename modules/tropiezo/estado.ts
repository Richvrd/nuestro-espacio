/** Los dos planetas separados: el HTML escribe y el cielo 3D lee en cada cuadro. */
export const separados = {
  /** Se está volviendo a intentar: el hilo busca unirse. */
  uniendo: false,
  /** Cuánto se unió el hilo, de 0 a 1. Se conserva por si la página de error vuelve a abrirse enseguida. */
  union: 0,
  /** Momento del último intento. */
  intento: -Infinity,
};

/** Hasta cuándo un error cuenta como la continuación del intento anterior. */
export const RECIENTE = 20_000;
