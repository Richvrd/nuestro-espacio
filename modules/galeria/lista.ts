import { PAGINA } from './consulta';
import type { Elemento } from './types';

/**
 * Fotos de un mes o de un álbum. Se conoce el total desde el principio y se piden
 * de a 24, solo las que hacen falta. La posición también vive aquí: cada anillo
 * recuerda dónde quedó.
 */
export class Lista {
  readonly elementos: (Elemento | undefined)[];
  /** Lugar que está al frente, y hacia dónde va. */
  pos = 0;
  destino = 0;
  fallo = false;
  private pedidas = new Set<number>();

  constructor(
    readonly clave: string,
    readonly total: number,
    private traer: (desde: number) => Promise<Elemento[]>,
    private avisar: () => void,
    primeros: Elemento[] = [],
  ) {
    this.elementos = Array.from({ length: total }, (_, i) => primeros[i]);
    if (primeros.length) this.pedidas.add(0);
  }

  /** Los álbumes van en hilera, y los anillos con pocas fotos se abren como un abanico: ninguno da la vuelta. */
  get circular() { return this.clave.startsWith('mes:') && this.total > 4; }

  /** Índice real de un lugar del recorrido, que puede dar vueltas. */
  indice(lugar: number) {
    return ((Math.round(lugar) % this.total) + this.total) % this.total;
  }
  get frente() { return this.total ? this.indice(this.circular ? this.pos : Math.max(0, Math.min(this.total - 1, this.pos))) : 0; }

  /** Lleva un elemento al frente por el camino más corto. */
  irA(indice: number, deInmediato = false) {
    if (this.circular) {
      const base = Math.round(this.destino);
      let d = (indice - this.indice(base)) % this.total;
      if (d > this.total / 2) d -= this.total;
      if (d < -this.total / 2) d += this.total;
      this.destino = base + d;
    } else this.destino = indice;
    if (deInmediato) this.pos = this.destino;
  }

  /** Pide la página de un elemento si todavía no está. */
  async pedir(indice: number): Promise<void> {
    if (indice < 0 || indice >= this.total) return;
    const pagina = Math.floor(indice / PAGINA);
    if (this.pedidas.has(pagina)) return;
    this.pedidas.add(pagina);
    try {
      const nuevos = await this.traer(pagina * PAGINA);
      nuevos.forEach((e, i) => { if (pagina * PAGINA + i < this.total) this.elementos[pagina * PAGINA + i] = e; });
      this.fallo = false;
    } catch {
      this.fallo = true;
      // Se vuelve a intentar en un momento, no en cada cuadro.
      setTimeout(() => { this.pedidas.delete(pagina); this.avisar(); }, 4000);
    }
    this.avisar();
  }

  /** Cambia los datos de una foto sin volver a pedirla. */
  corregir(id: string, cambios: Partial<Elemento>) {
    this.elementos.forEach((e, i) => { if (e?.id === id) this.elementos[i] = { ...e, ...cambios }; });
  }
}
