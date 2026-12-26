export interface Cancion {
  id: string;
  titulo: string;
  artista: string;
  /** Nombre del archivo en el depósito privado «canciones». */
  archivo: string;
  segundos: number;
}
