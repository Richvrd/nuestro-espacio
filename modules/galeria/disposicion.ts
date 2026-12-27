import type { Composicion } from '@/modules/cielo/composicion';

/**
 * Dónde va cada cosa en la galería, en píxeles de pantalla. Usa las mismas unidades
 * que Inicio (1440x810, o 412x860 en vertical); app/globals.css repite estas medidas.
 */
export interface Pose {
  x: number;
  y: number;
  /** Alto de la foto. */
  h: number;
  giro: number;
  /** Cuánto se vuelve hacia un lado, como si rodeara al planeta. */
  perfil: number;
  luz: number;
  halo: number;
  borroso: number;
  alfa: number;
  /** Las que quedan detrás del planeta son negativas. */
  orden: number;
}
export interface PosePlaneta { x: number; y: number; r: number; giro: number; plano: number; brillo: number; alfa: number }

const RAD = Math.PI / 180;
export const mezclar = (a: number, b: number, f: number) => a + (b - a) * f;
export const suave = (x: number, desde = 0, hasta = 1) => {
  const t = Math.max(0, Math.min(1, (x - desde) / (hasta - desde)));
  return t * t * (3 - 2 * t);
};

export function disponer({ ancho, alto, vertical, u, ox, oy }: Composicion) {
  const en = (x: number, y: number) => ({ x: ox + x * u, y: oy + y * u });
  const anillo = vertical ? { ...en(206, 372), rx: 196 * u, ry: 140 * u, giro: 0.1 } : { ...en(720, 362), rx: 440 * u, ry: 150 * u, giro: 0.05 };
  const [chica, grande] = vertical ? [52, 232] : [58, 240];
  const hilera = vertical ? { paso: ancho * 0.46, y: alto * 0.52, onda: alto * 0.13, h: alto * 0.27, apaisada: 0.72 }
    : { paso: ancho * 0.175, y: alto * 0.565, onda: alto * 0.095, h: alto * 0.3, apaisada: 0.78 };
  // El espacio de la foto abierta: arriba en vertical, a la izquierda en horizontal.
  const marco = vertical ? { x: ancho * 0.5, y: (112 + alto * 0.55) / 2, w: ancho * 0.88, h: alto * 0.55 - 112 }
    : { x: ancho * 0.36, y: 84 + (alto - 84 - 84) / 2, w: ancho * 0.54, h: alto - 84 - 100 };

  /** Separación entre fotos vecinas, en grados. */
  const paso = (total: number, circular: boolean) => {
    const base = vertical ? 48 : 33;
    return circular ? Math.max(base, 360 / total) : vertical ? 50 : 40;
  };

  return {
    anillo, marco, hilera,
    planeta: {
      anillos: { ...en(vertical ? 206 : 720, vertical ? 292 : 300), r: (vertical ? 74 : 128) * u, giro: 0.1, plano: vertical ? 0.42 : 0.27, brillo: 1, alfa: 1 },
      album: { x: ancho * (vertical ? 1.06 : 0.93), y: alto * (vertical ? 0.86 : 1.04), r: (vertical ? 58 : 150) * u, giro: 0.3, plano: 0.27, brillo: 0.85, alfa: 1 },
      agregar: { x: ancho * (vertical ? 0.78 : 0.86), y: vertical ? 148 : alto * 0.27, r: (vertical ? 33 : 82) * u, giro: 0.2, plano: 0.3, brillo: 0.95, alfa: 1 },
      muro: { x: ancho * 0.9, y: -alto * 0.2, r: 60 * u, giro: 0.1, plano: 0.27, brillo: 0.6, alfa: 0 },
    } satisfies Record<string, PosePlaneta>,

    /** Cuántos lugares se ven a cada lado del frente. */
    alcance(total: number, circular: boolean) {
      return circular ? Math.min(total / 2, 180 / paso(total, circular)) : 180 / paso(total, circular);
    },
    vuelta: (lugares: number, total: number, circular: boolean) => lugares * paso(total, circular) * RAD,

    /** "d": distancia al frente. "v": distancia al mes visible, positiva si viene y negativa si se va. */
    enAnillo(d: number, v: number, total: number, circular: boolean, aspecto: number): Pose {
      const abre = v > 0 ? mezclar(1, 0.22, v) : 1 - v * 1.5;
      const a = (90 - d * paso(total, circular)) * RAD;
      const c = Math.cos(a), s = Math.sin(a);
      const cerca = (s + 1) / 2;
      let h = mezclar(chica, grande, cerca ** 2.6) * (aspecto > 1 ? 0.8 : 1);
      // Con pocas fotos, más grandes.
      if (total <= 4) h = Math.min(h * (total <= 2 ? 1.25 : 1.12), 252);
      const alcance = this.alcance(total, circular);
      const borde = suave(alcance - Math.abs(d), 0, Math.min(0.8, alcance * 0.4));
      return {
        x: anillo.x + c * anillo.rx * abre, y: anillo.y + (s * anillo.ry + c * anillo.giro * anillo.rx) * abre,
        h: h * u * (v > 0 ? mezclar(1, 0.3, v) : 1 - v * 0.7),
        giro: -c * 0.1, perfil: -c * 0.35,
        luz: mezclar(0.55, 1.08, cerca), halo: 0.55, borroso: s < -0.2 ? 0.012 : 0,
        alfa: (total > 1 ? borde : 1) * (v > 0 ? 1 - suave(v, 0.3, 0.95) : 1 - suave(-v, 0.35, 0.95)),
        orden: s < 0 ? -90 + s * 5 : 100 + s * 50,
      };
    },

    /** Las fotos de un álbum, unidas por un hilo de luz que sube y baja. */
    enHilera(d: number, lugar: number, aspecto: number): Pose {
      const { paso: ancho1, y, onda, h, apaisada } = hilera;
      const lado = lugar % 2 ? -1 : 1;
      const centro = Math.exp(-d * d * 1.2);
      return {
        x: ancho / 2 + d * ancho1, y: y + lado * onda, h: h * (aspecto > 1 ? apaisada : 1) * (1 + centro * 0.08),
        giro: lado * 0.045, perfil: 0, luz: 0.96 + centro * 0.1, halo: 0.6, borroso: 0, alfa: 1, orden: 100 + centro * 20 + lado,
      };
    },

    abierta(aspecto: number): Pose {
      const h = Math.min(marco.h, marco.w / aspecto);
      return { x: marco.x, y: marco.y, h, giro: 0, perfil: 0, luz: 1.1, halo: 0.55, borroso: 0, alfa: 1, orden: 250 };
    },
  };
}
export type Disposicion = ReturnType<typeof disponer>;
