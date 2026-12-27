export type Categoria = 'primer-vez' | 'viaje' | 'celebracion' | 'cotidiano' | 'hito';
export type Intensidad = 'normal' | 'high' | 'vhigh';

export interface Momento {
  id: string;
  title: string;
  description: string | null;
  private_note: string | null;
  /** Día en que ocurrió, como 2026-12-19. */
  date: string;
  intensity: Intensidad;
  category: Categoria;
  emoji: string;
  created_at: string | null;
}

/** Lo que se completa en el formulario. */
export interface Borrador {
  titulo: string;
  fecha: string;
  texto: string;
  nota: string;
  categoria: Categoria;
  intensidad: Intensidad;
  simbolo: string;
}

export type Filtro = 'todos' | 'destacados' | Categoria;

/** "color" tiñe su estrella y su dibujo. "figura" es lo que dibuja en el cielo (ver figuras.ts). */
export const CATEGORIAS: { valor: Categoria; nombre: string; varios: string; figura: string; color: string }[] = [
  { valor: 'primer-vez', nombre: 'Primera vez', varios: 'Primeras veces', figura: 'un brote', color: '#f0a596' },
  { valor: 'viaje', nombre: 'Viaje', varios: 'Viajes', figura: 'un velero', color: '#8cc9d2' },
  { valor: 'celebracion', nombre: 'Celebración', varios: 'Celebraciones', figura: 'una corona', color: '#f0cb8e' },
  { valor: 'cotidiano', nombre: 'Cotidiano', varios: 'Cotidianos', figura: 'una casa', color: '#c9b8e0' },
  { valor: 'hito', nombre: 'Hito', varios: 'Hitos', figura: 'un corazón', color: '#f28f8a' },
];
export const categoriaDe = (valor: Categoria) => CATEGORIAS.find(c => c.valor === valor) ?? CATEGORIAS[3];

export const INTENSIDADES: { valor: Intensidad; nombre: string }[] = [
  { valor: 'normal', nombre: 'Normal' },
  { valor: 'high', nombre: 'Especial' },
  { valor: 'vhigh', nombre: 'Muy especial' },
];

export const SIMBOLOS = ['🌟', '💫', '🌙', '☀️', '🌸', '🌊', '🔥', '🍃', '🎵', '✨'];
