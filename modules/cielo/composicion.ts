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
  /** Radio del anillo que rodea la estrella central cuando hay un cumple mes por ver. */
  anillo: number;
  corazon: Circulo;
  planetas: [Circulo, Circulo];
  /** Los planetas cuando se encuentran. */
  juntos: [Circulo, Circulo];
  /** Aquí "r" es el tamaño de letra. */
  nombres: [Circulo, Circulo];
  nombresJuntos: [Circulo, Circulo];
  constelacion: Circulo;
  /** En vertical, tamaño de letra y altura de los rótulos sobre el corazón de Momentos. */
  rotulos: { letra: number; y: number };
  galeria: Circulo & { giro: number; inclinacion: number };
  rosa: Circulo;
  eclipse: Circulo;
  /** Señal: el planeta propio, el de la otra persona, la curva que los une y el corazón que forman al fundirse. */
  senal: { mia: Circulo; suya: Circulo; curva: { x: number; y: number }; corazon: Circulo };
}

type Trio = [number, number, number];

/** Debe coincidir con la consulta de medios de app/globals.css. */
export const esVertical = (ancho: number, alto: number) => ancho / alto < 0.95;

/* El corazón va de -0.74 a 1.06 veces su radio. */
const CIMA = 0.74;
const PUNTA = 1.06;

/**
 * Momentos en vertical: el corazón ocupa lo que queda entre los rótulos de arriba
 * y los de abajo. Las medidas repiten las de .escena-momentos en app/globals.css.
 */
function repartirMomentos(ancho: number, alto: number, u: number, oy: number) {
  const letra = Math.max(16, 19 * u);
  const titulo = Math.max(oy + 84 * u, 74) + Math.max(36 * u, Math.min(0.088 * ancho, 34)) * 1.1;
  const rotulo = letra * 3.7;
  const pie = 64 + 44 + (alto <= 600 ? 0 : letra * 1.9);
  const arriba = titulo + letra * 1.3 + rotulo + letra * 0.9;
  const abajo = alto - pie - letra * 1.5 - rotulo - letra * 1.5;
  const r = Math.max(40, Math.min((abajo - arriba) / (CIMA + PUNTA), ancho * 0.32));
  const y = (arriba + abajo - r * (CIMA + PUNTA)) / 2 + r * CIMA;
  return { constelacion: { x: ancho / 2, y, r }, rotulos: { letra, y: y - r * CIMA - letra * 0.9 } };
}

/** Señal en vertical: los planetas usan el alto que dejan el título y los textos. Repite las medidas de .senal en app/globals.css. */
function repartirSenal(ancho: number, alto: number, u: number, oy: number): Composicion['senal'] {
  const letra = Math.max(16, 19 * u);
  const arriba = Math.max(oy + 84 * u, 74) + Math.max(36 * u, Math.min(0.088 * ancho, 34)) * 1.1 + letra * 0.8;
  const abajo = alto - 64 - letra * 13.2;
  const r = Math.max(38, Math.min((abajo - arriba) * 0.27, ancho * 0.2));
  const lejos = r * 0.46;
  const mia = { x: ancho * 0.4, y: abajo - r * 1.35, r };
  const suya = { x: ancho * 0.83, y: arriba + lejos + letra * 0.6, r: lejos };
  // El corazón queda entre el título y los dos mensajes.
  const alta = Math.max(oy + 84 * u, 74) + 84;
  const baja = alto - 76 - letra * 11.5;
  const rc = Math.max(46, Math.min((baja - alta) * 0.38, ancho * 0.24));
  return {
    mia, suya,
    curva: { x: ancho * 0.86, y: mia.y + r * 0.2 },
    corazon: { x: ancho / 2, y: (alta + baja) / 2 + rc * 0.08, r: rc },
  };
}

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
      anillo: 37 * u,
      corazon: c([206, 312, 160]),
      planetas: par([134, 216, 82], [280, 412, 70]),
      juntos: par([142, 286, 64], [268, 286, 58]),
      nombres: par([150, 272, 104], [250, 468, 100]),
      nombresJuntos: par([112, 398, 78], [290, 414, 74]),
      ...repartirMomentos(ancho, alto, u, oy),
      galeria: { ...c([206, 366, 96]), giro: 0.3, inclinacion: 0.36 },
      rosa: c([206, 300, 172]),
      eclipse: c([206, 318, 112]),
      senal: repartirSenal(ancho, alto, u, oy),
    };
  }
  return {
    ...base,
    orbita: { x: ox + 720 * u, y: oy + 300 * u, a: 520 * u, ky: 1.12, giro: -0.07 },
    anillo: 66 * u,
    corazon: c([720, 278, 212]),
    planetas: par([352, 318, 132], [1078, 278, 112]),
    juntos: par([628, 276, 92], [812, 276, 80]),
    nombres: par([372, 372, 168], [1068, 336, 160]),
    nombresJuntos: par([400, 372, 128], [1044, 372, 122]),
    constelacion: c([1000, 392, 240]),
    rotulos: { letra: 0, y: 0 },
    galeria: { ...c([720, 366, 150]), giro: 0.16, inclinacion: 0.27 },
    rosa: c([1020, 398, 292]),
    eclipse: c([720, 318, 168]),
    senal: {
      mia: c([420, 470, 122]), suya: c([1140, 226, 58]),
      curva: { x: ox + 900 * u, y: oy + 500 * u }, corazon: c([720, 350, 128]),
    },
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
