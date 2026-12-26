/** La señal entre planetas. El HTML escribe y el cielo 3D lee en cada cuadro. */
export const senal = {
  /** De 0 a 1 mientras se mantiene presionado el planeta. */
  carga: 0,
  /** De 0 a 1: el planeta propio se llena como una luna. */
  recarga: 1,
  /** Estrella en camino: 1 va hacia la otra persona, -1 llega de ella. */
  vuelo: null as { inicio: number; sentido: 1 | -1 } | null,
  /** Los dos pensaron en el otro a la vez: los planetas se funden en un corazón. "fin" es cuando empiezan a separarse. */
  fusion: null as { inicio: number; fin: number } | null,
};

/** Milisegundos que tarda la estrella en cruzar. */
export const VUELO = 2600;

/** Segundos: cuándo queda formado el corazón, cada cuánto late y cuánto tarda en separarse. */
export const FORMADO = 4.3;
export const LATIDO = 1.6;
const SEPARA = 1.9;

export interface Fusion {
  /** Avance de la fusión en segundos, de 0 a FORMADO. */
  avance: number;
  /** Fuerza del latido, de 0 a 1. */
  latido: number;
  /** Segundos desde cada una de las tres últimas ondas; negativo si no hubo. */
  ondas: [number, number, number];
}

export function leerFusion(ahora: number, quieto: boolean): Fusion {
  const { fusion } = senal;
  const nada: Fusion = { avance: 0, latido: 0, ondas: [-1, -1, -1] };
  if (!fusion) return nada;
  if (quieto) return { ...nada, avance: fusion.fin ? 0 : FORMADO };
  const t = (ahora - fusion.inicio) / 1000;
  const separa = fusion.fin ? (ahora - fusion.fin) / 1000 : 0;
  const avance = Math.max(0, Math.min(t, FORMADO) * (1 - separa / SEPARA));
  const late = t - FORMADO;
  if (late < 0) return { ...nada, avance };
  // Dos golpes, como un corazón de verdad. La onda sale con el primero.
  const f = late % LATIDO;
  const golpe = (en: number, ancho: number) => Math.exp(-(((f - en) / ancho) ** 2));
  const onda = (n: number) => {
    const edad = f + n * LATIDO;
    const salio = late - edad;
    return salio < -0.01 || (fusion.fin && salio > (fusion.fin - fusion.inicio) / 1000 - FORMADO) ? -1 : edad;
  };
  return { avance, latido: fusion.fin ? 0 : golpe(0.1, 0.09) + 0.55 * golpe(0.42, 0.11), ondas: [onda(0), onda(1), onda(2)] };
}

export function cambiarSenal(cambios: Partial<typeof senal>) {
  Object.assign(senal, cambios);
}
