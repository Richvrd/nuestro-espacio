import type { Lista } from './lista';

/**
 * Lo que comparten el HTML, los gestos y el cielo de la galería. El HTML y los gestos
 * escriben; la escena 3D lo lee en cada cuadro, sin pasar por React.
 */
export const mando = {
  /** Un anillo por mes, del más reciente al más antiguo. */
  meses: [] as Lista[],
  /** Posición entre los meses: la parte entera es el mes y el resto, el avance al siguiente. */
  mes: 0,
  mesDestino: 0,
  vista: 'anillos' as 'anillos' | 'muro' | 'agregar',
  /** Álbum abierto en constelación. */
  album: null as Lista | null,
  /** Lista de la que hay una foto abierta: siempre es la que está al frente. */
  abierta: null as Lista | null,
  /** Foto que se está volviendo polvo. */
  borrada: '',
  /** Vueltas acumuladas del planeta, en radianes. */
  giro: 0,
  /** Al agregar: centro de la foto elegida, de donde sale la corriente hacia el planeta. */
  origen: null as { x: number; y: number } | null,
  /** Momentos en que salió una estrella hacia el planeta. */
  estrellas: [] as number[],
  /** Nombre de quien subió una foto. */
  autor: (() => '') as (cuenta: string | null) => string,
  /** Lo escribe la escena: si faltan fotos del mes por aparecer. */
  reuniendo: false,
  /** Lo pone la escena: qué hay en un punto de la pantalla. */
  tocar: null as ((x: number, y: number) => { lista: Lista; lugar: number } | null) | null,
};

export function reiniciarMando() {
  Object.assign(mando, {
    meses: [], mes: 0, mesDestino: 0, vista: 'anillos', album: null, abierta: null, borrada: '', giro: 0, origen: null, estrellas: [], reuniendo: false,
  });
}
