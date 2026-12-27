import type { Lista } from './lista';
import type { Elemento } from './types';

export interface Celda { indice: number; x: number; ancho: number }
export type Franja =
  | { tipo: 'mes'; mes: number; y: number; alto: number }
  | { tipo: 'fila'; mes: number; y: number; alto: number; celdas: Celda[] };

const proporcion = (e: Elemento | undefined) => (e?.ancho && e.alto ? Math.max(0.55, Math.min(2.2, e.ancho / e.alto)) : 4 / 3);

/**
 * Filas del mismo ancho con las fotos completas. Se calcula entero, incluso lo que aún no
 * se ha pedido, para dibujar solo las filas a la vista.
 */
export function repartirEnFilas(listas: Lista[], ancho: number, objetivo: number, separa: number, altoMes: number) {
  const franjas: Franja[] = [];
  let y = 0;
  listas.forEach((lista, mes) => {
    if (altoMes) {
      franjas.push({ tipo: 'mes', mes, y, alto: altoMes });
      y += altoMes;
    }
    let desde = 0, suma = 0;
    const cerrar = (hasta: number, completa: boolean) => {
      const libre = ancho - separa * (hasta - desde - 1);
      const alto = completa ? libre / suma : Math.min(objetivo * 1.1, libre / suma);
      const celdas: Celda[] = [];
      let x = 0;
      for (let i = desde; i < hasta; i++) {
        const w = alto * proporcion(lista.elementos[i]);
        celdas.push({ indice: i, x, ancho: w });
        x += w + separa;
      }
      franjas.push({ tipo: 'fila', mes, y, alto, celdas });
      y += alto + separa;
      desde = hasta;
      suma = 0;
    };
    for (let i = 0; i < lista.total; i++) {
      suma += proporcion(lista.elementos[i]);
      if ((ancho - separa * (i - desde)) / suma <= objetivo) cerrar(i + 1, true);
    }
    if (desde < lista.total) cerrar(lista.total, false);
  });
  return { franjas, alto: y };
}
