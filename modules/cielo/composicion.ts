/**
 * Dónde va cada cosa en Inicio. La usan el cielo 3D y el HTML, así los nombres
 * siempre caen sobre sus planetas. Se diseña sobre un lienzo de 1440x810 (o de
 * 412x860 en vertical) y se escala; todo se devuelve en píxeles de pantalla.
 */
export interface Circulo { x: number; y: number; r: number }

export interface Composicion {
  ancho: number;
  alto: number;
  vertical: boolean;
  /** Píxeles por unidad del diseño, y esquina del diseño en pantalla. */
  u: number;
  ox: number;
  oy: number;
  orbita: { x: number; y: number; a: number; ky: number; giro: number };
  corazon: Circulo;
  planetas: [Circulo, Circulo];
  /** Los planetas cuando se encuentran. */
  juntos: [Circulo, Circulo];
  /** Aquí "r" es el tamaño de letra. */
  nombres: [Circulo, Circulo];
  nombresJuntos: [Circulo, Circulo];
  constelacion: Circulo;
  galeria: Circulo & { giro: number; inclinacion: number };
  rosa: Circulo;
  eclipse: Circulo;
}

type Trio = [number, number, number];

/** Debe coincidir con la consulta de medios de app/globals.css. */
export const esVertical = (ancho: number, alto: number) => ancho / alto < 0.95;

export function componer(ancho: number, alto: number): Composicion {
  const vertical = esVertical(ancho, alto);
  const [w, h] = vertical ? [412, 860] : [1440, 810];
  const u = Math.min(ancho / w, alto / h);
  const ox = (ancho - w * u) / 2;
  const oy = (alto - h * u) * 0.45;
  const c = ([x, y, r]: Trio): Circulo => ({ x: ox + x * u, y: oy + y * u, r: r * u });
  const par = (a: Trio, b: Trio): [Circulo, Circulo] => [c(a), c(b)];
  const base = { ancho, alto, vertical, u, ox, oy };

  if (vertical) {
    return {
      ...base,
      orbita: { x: ox + 206 * u, y: oy + 318 * u, a: 268 * u, ky: 1.12, giro: 1 },
      corazon: c([206, 312, 160]),
      planetas: par([134, 216, 82], [280, 412, 70]),
      juntos: par([142, 286, 64], [268, 286, 58]),
      nombres: par([150, 272, 104], [250, 468, 100]),
      nombresJuntos: par([112, 398, 78], [290, 414, 74]),
      constelacion: c([206, 352, 140]),
      galeria: { ...c([206, 366, 96]), giro: 0.3, inclinacion: 0.36 },
      rosa: c([206, 300, 172]),
      eclipse: c([206, 318, 112]),
    };
  }
  return {
    ...base,
    orbita: { x: ox + 720 * u, y: oy + 300 * u, a: 520 * u, ky: 1.12, giro: -0.07 },
    corazon: c([720, 278, 212]),
    planetas: par([352, 318, 132], [1078, 278, 112]),
    juntos: par([628, 276, 92], [812, 276, 80]),
    nombres: par([372, 372, 168], [1068, 336, 160]),
    nombresJuntos: par([400, 372, 128], [1044, 372, 122]),
    constelacion: c([1000, 392, 240]),
    galeria: { ...c([720, 366, 150]), giro: 0.16, inclinacion: 0.27 },
    rosa: c([1020, 398, 292]),
    eclipse: c([720, 318, 168]),
  };
}

/** Punto del corazón para t entre 0 y 1; el radio es la mitad de su ancho. */
export function puntoCorazon({ x, y, r }: Circulo, t: number): [number, number] {
  const s = t * Math.PI * 2;
  return [
    x + Math.sin(s) ** 3 * r,
    y - ((13 * Math.cos(s) - 5 * Math.cos(2 * s) - 2 * Math.cos(3 * s) - Math.cos(4 * s)) / 16) * r,
  ];
}
