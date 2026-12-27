export type Tipo = 'pelicula' | 'serie';
export type Estado = 'pendiente' | 'viendo' | 'vista';
export type Nota = 'SSS' | 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

/** Lo que se sabe de un título y se guarda para no volver a pedirlo. */
export interface Datos {
  tipo: Tipo;
  tmdb_id: number;
  titulo: string;
  anio: string | null;
  /** Ruta en TMDB, como «/abc.jpg» (ver afiche.ts). */
  afiche: string | null;
  sinopsis: string;
  generos: string[];
  /** En las series, lo que dura un capítulo. */
  minutos: number | null;
  direccion: string;
  /** Capítulos de cada temporada; vacío en las películas. */
  temporadas: number[];
}

export interface Titulo extends Datos {
  id: string;
  estado: Estado;
  /** Último capítulo que vieron. */
  temporada: number;
  capitulo: number;
  /** Una por cada vez que la vieron, como 2026-12-19; null si no recuerdan el día. */
  vistas: (string | null)[];
  frase: string;
  propuesta_por: string | null;
  /** Identificadores de quienes la quieren ver y de quienes ya opinaron. */
  quieren: string[];
  opinaron: string[];
  creada_en: string;
}

/** La de la otra persona no llega de la base de datos hasta que están las dos. */
export interface Opinion { cine_id: string; de: string; nota: Nota; comentario: string }

export type Resultado = Pick<Datos, 'tipo' | 'tmdb_id' | 'titulo' | 'anio' | 'afiche' | 'sinopsis'>;

export interface Plataforma { nombre: string; logo: string }
/** Lo que cambia con el tiempo: se pide cada vez que se abre un título. */
export interface Ficha {
  datos: Datos;
  /** Identificador del video en YouTube. */
  trailer: string | null;
  /** En Chile. */
  donde: { incluida: Plataforma[]; pagando: Plataforma[]; enlace: string | null };
}

export interface Persona { id: string; nombre: string }
export type Filtro = 'pendientes' | 'viendo' | 'vistas';

export const NOTAS: { valor: Nota; dice: string; color: string }[] = [
  { valor: 'SSS', dice: 'Una obra maestra', color: '#ffe2a6' },
  { valor: 'S', dice: 'Me encantó', color: '#f7cf8e' },
  { valor: 'A', dice: 'Muy buena', color: '#f3b99b' },
  { valor: 'B', dice: 'Me gustó', color: '#e79a92' },
  { valor: 'C', dice: 'Regular', color: '#c9a3c4' },
  { valor: 'D', dice: 'Floja', color: '#93a9c2' },
  { valor: 'F', dice: 'No la vuelvo a ver', color: '#7f95a3' },
];
export const LARGO_COMENTARIO = 2000;
export const LARGO_FRASE = 300;
