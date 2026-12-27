import type { Texture, WebGLRenderer } from 'three';
import type { Composicion } from './composicion';

/** Lo que el cielo presta para que una celebración dibuje en el mismo lienzo. */
export interface Prestado {
  renderer: WebGLRenderer;
  movil: boolean;
  /** Formas de la nebulosa: nube, polvo, filamentos y zonas oscuras. */
  nebulosa: Texture;
  /** Se llega desde la escena de Inicio que lleva a la página, con su planeta o su rosa a la vista. */
  desdeInicio: boolean;
  /** Superficies del planeta rosa y del dorado. */
  planetas: [Texture, Texture];
  /** La rosa de la escena Cartas. */
  rosa: Texture;
}

export interface Celebracion {
  /** Fuerza de la nebulosa de fondo, de 0 a 1. */
  fuerza: number;
  /** Si todavía se ven los planetas de Inicio. */
  conPlanetas: boolean;
  /** Fuera de Inicio: escena cuyas nubes acompañan, y cuánto se corre el cielo. */
  avance?: number;
  desvio?: [number, number];
  ajustar(comp: Composicion, densidad: number): void;
  /** "pintarCielo" dibuja el fondo en el destino que esté puesto. */
  dibujar(dt: number, pintarCielo: () => void): void;
  destruir(): void;
}

/**
 * Invitación a empezar: la órbita se recoge en un anillo alrededor de la estrella central.
 * Al tocarla, "toque" guarda el momento y el anillo se abre en una onda. El HTML escribe y el cielo lee.
 */
export const llamado = { activo: false, toque: 0 };

/** El HTML pone aquí cómo crear la celebración; el cielo la dibuja mientras exista. */
export const celebracion = { crear: null as ((p: Prestado) => Celebracion) | null };
