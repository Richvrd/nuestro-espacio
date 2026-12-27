import { DESTACADAS } from './guion';
import type { FotoMes } from './types';

/** Lugar de una foto o un farol en pantalla: centro y alto en píxeles, y distancia a la cámara. */
export interface Puesto { x: number; y: number; alto: number; z: number }
/** Cantidad, alto mínimo y máximo (en fracción de la pantalla), distancia mínima y máxima. */
export type Capa = readonly [cantidad: number, min: number, max: number, cerca: number, lejos: number];
/** Zona sin fotos: centro y radios en fracción de la pantalla. */
export type Libre = readonly [x: number, y: number, rx: number, ry: number];

/** Azar repetible: al girar el teléfono o cambiar la resolución, cada cosa vuelve a caer en su lugar. */
export function crearAzar(semilla: number) {
  let n = semilla;
  return () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
}

/** Reparte rectángulos por toda la pantalla sin que se tapen ni invadan la zona libre. */
export function repartir(capas: readonly Capa[], ancho: number, alto: number, aspecto: (i: number) => number, azar: () => number, libre?: Libre) {
  const entre = (a: number, b: number) => a + (b - a) * azar();
  const puestos: Puesto[] = [];
  const cajas: { x: number; y: number; w: number; h: number }[] = [];
  for (const [cantidad, min, max, cerca, lejos] of capas) {
    for (let c = 0; c < cantidad; c++) {
      const h = entre(min, max) * alto, w = h * aspecto(puestos.length);
      let mejor = { x: 0, y: 0, tapa: Infinity };
      for (let intento = 0; intento < 260 && mejor.tapa > 0; intento++) {
        const x = entre(-w * 0.2, ancho + w * 0.2), y = entre(-h * 0.18, alto + h * 0.18);
        if (libre) {
          const dx = Math.max(0, Math.abs(x - libre[0] * ancho) - w / 2) / (libre[2] * ancho);
          const dy = Math.max(0, Math.abs(y - libre[1] * alto) - h / 2) / (libre[3] * alto);
          if (dx * dx + dy * dy < 1) continue;
        }
        let tapa = 0;
        for (const o of cajas) {
          const ix = (w + o.w) / 2 - Math.abs(x - o.x) + 8, iy = (h + o.h) / 2 - Math.abs(y - o.y) + 8;
          if (ix > 0 && iy > 0) tapa = Math.max(tapa, (ix * iy) / Math.min(w * h, o.w * o.h));
        }
        if (tapa < mejor.tapa) mejor = { x, y, tapa };
      }
      if (mejor.tapa > 0.06) continue;
      cajas.push({ x: mejor.x, y: mejor.y, w, h });
      puestos.push({ x: mejor.x, y: mejor.y, alto: h, z: entre(cerca, lejos) });
    }
  }
  return puestos;
}

function barajar<T>(lista: readonly T[]) {
  const mezcla = [...lista];
  for (let i = mezcla.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mezcla[i], mezcla[j]] = [mezcla[j], mezcla[i]];
  }
  return mezcla;
}

/** Primero las que se acercan de a una: al azar entre las del mes y, si faltan, de otras fechas. Después, todas las demás. */
export function sortear(fotos: readonly FotoMes[]) {
  const mezcla = barajar(fotos);
  const destacadas = [...mezcla.filter(f => f.delMes), ...mezcla.filter(f => !f.delMes)].slice(0, DESTACADAS);
  return [...destacadas, ...mezcla.filter(f => !destacadas.includes(f))];
}
