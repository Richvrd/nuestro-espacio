export type Filtro = 'todo' | 'fotos' | 'albumes' | 'especiales';

/** Una foto o un álbum, tal como lo entrega la vista «galeria» de la base de datos. */
export interface Elemento {
  tipo: 'foto' | 'album';
  id: string;
  /** Día en que se tomó, como 2026-12-19. En un álbum, el de su foto más reciente. */
  fecha: string;
  creada: string;
  titulo: string;
  descripcion: string;
  /** En un álbum, la imagen es la de su portada. */
  url: string;
  miniatura: string | null;
  /** Imagen diminuta (data:) con los colores de la foto. */
  muestra: string | null;
  ancho: number | null;
  alto: number | null;
  especial: boolean;
  subida_por: string | null;
  album_id: string | null;
  album_titulo: string | null;
  /** Fotos que contiene. */
  cantidad: number;
}

export interface Mes {
  /** 2026-12 */
  mes: string;
  fotos: number;
  albumes: number;
}

export interface Album { id: string; title: string }

/** Lo que se necesita para mostrar la galería de entrada. */
export interface GaleriaInicial {
  meses: Mes[];
  /** Primeros elementos del mes más reciente. */
  primeros: Elemento[];
}

/** Quien inició sesión. */
export interface Persona { id: string; nombre: string }
