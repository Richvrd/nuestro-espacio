import type { Texture, WebGLRenderer } from 'three';
import type { Composicion } from './composicion';

/** Lo que el cielo presta para que una celebración dibuje en el mismo lienzo. */
export interface Prestado {
  renderer: WebGLRenderer;
  movil: boolean;
  /** Formas de la nebulosa: nube, polvo, filamentos y zonas oscuras. */
  nebulosa: Texture;
  /** Superficies del planeta rosa y del dorado. */
  planetas: [Texture, Texture];
}

export interface Celebracion {
  /** Fuerza de la nebulosa de fondo, de 0 a 1. */
  fuerza: number;
  /** Si todavía se ven los planetas de Inicio. */
  conPlanetas: boolean;
  ajustar(comp: Composicion, densidad: number): void;
  /** "pintarCielo" dibuja el fondo en el destino que esté puesto. */
  dibujar(dt: number, pintarCielo: () => void): void;
  destruir(): void;
}

/** El HTML pone aquí cómo crear la celebración; el cielo la dibuja mientras exista. */
export const celebracion = { crear: null as ((p: Prestado) => Celebracion) | null };
