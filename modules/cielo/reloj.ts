import { Euler, Group, LineSegments, Mesh, Points, Quaternion, Vector2, Vector3 } from 'three';
import { calcularTiempo } from '@/hooks/useCounter';
import { VUELTA, geometria, luz, rgb } from './base';
import {
  AGUJA_FRAG, AGUJA_VERT, BANDA_FRAG, BANDA_VERT, ENJAMBRE_VERT, MARCAS_FRAG, MARCAS_VERT, PUNTO_FRAG,
} from './sombreadores';

/* De afuera hacia adentro: segundos, minutos, horas, días y meses. Los colores
   van de la estrella más caliente a la más fría. */
const ANILLOS = [
  { radio: 1, marcas: 60, sub: 4, largo: 0.05, color: 0xdce8ff },
  { radio: 0.915, marcas: 60, sub: 1, largo: 0.035, color: 0x8fc7ff },
  { radio: 0.85, marcas: 24, sub: 4, largo: 0.045, color: 0x6fe0d2 },
  { radio: 0.78, marcas: 31, sub: 1, largo: 0.05, color: 0xffc48a },
  { radio: 0.705, marcas: 12, sub: 5, largo: 0.05, color: 0xff8193 },
];
const TONOS = [0xdce8ff, 0x8fc7ff, 0x6fe0d2, 0xffc48a, 0xff8193].map(rgb);
export const ESCENAS = 5;

type Trio = [number, number, number];
interface PoseAnillo { pos: Trio; rot: Trio; escala: number }
interface Pose { lugar: [number, number]; rot: Trio; escala: number; anillos: PoseAnillo[]; giro: number; alfa: number }

const quieto = (): PoseAnillo => ({ pos: [0, 0, 0], rot: [0, 0, 0], escala: 1 });

/* Una pose por escena. "lugar" va en fracciones de media pantalla; las
   posiciones de los anillos, en radios del reloj. */
function crearPoses(vertical: boolean): Pose[] {
  const lado = (x: number): [number, number] => (vertical ? [0, 0.44] : [x, 0]);
  return [
    // El reloj, de frente.
    { lugar: [0, 0], rot: [0, 0, 0], escala: 1, giro: 0, alfa: 1, anillos: ANILLOS.map(quieto) },
    // Desarmado a lo largo de su eje.
    {
      lugar: lado(0.44), rot: [0.42, -0.95, 0.12], escala: vertical ? 0.72 : 0.92, giro: 0, alfa: 0.9,
      anillos: ANILLOS.map((_, i) => ({ pos: [0, 0, (i - 2) * -0.62], rot: [0, 0, 0], escala: 1 - Math.abs(i - 2) * 0.05 })),
    },
    // Un túnel que atraviesa la pantalla.
    {
      lugar: [0, 0], rot: [0, 0, 0], escala: 1, giro: 0, alfa: 0.5,
      anillos: ANILLOS.map((_, i) => ({ pos: [0, 0, 1.1 - i * 1.25], rot: [0, 0, 0], escala: (vertical ? 1.5 : 1.75) + i * 0.32 })),
    },
    // Esfera armilar.
    {
      lugar: lado(-0.44), rot: [0.35, 0.3, -0.2], escala: vertical ? 0.78 : 0.95, giro: 1, alfa: 0.9,
      anillos: ([[0, 0, 0], [1.35, 0, 0], [0.2, 1.3, 0], [0.8, 0.7, 0], [-0.8, 0.6, 0]] as Trio[])
        .map(rot => ({ pos: [0, 0, 0], rot, escala: 1 })),
    },
    // Reloj de arena.
    {
      lugar: lado(0.44), rot: [0.18, 0, -0.14], escala: vertical ? 0.68 : 0.88, giro: 0, alfa: 0.9,
      anillos: [0.86, 0.5, 0.12, 0.6, 1.2].map((escala, i) => ({ pos: [0, (2 - i) * 0.52, 0], rot: [-1.25, 0, 0], escala })),
    },
  ];
}

const suave = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const mezclar = (a: number, b: number, f: number) => a + (b - a) * f;

export function crearReloj(movil: boolean, reducido: boolean) {
  const grupo = new Group();
  const uTiempo = { value: 0 };
  const uPixel = { value: 1 };
  const uEscala = { value: 10 };
  const uAlfa = { value: 1 };
  const uPulso = { value: 1 };

  const anillos = ANILLOS.map(({ radio, marcas, sub, largo, color }, i) => {
    const uniformes = {
      uRadio: { value: radio }, uFraccion: { value: 0 }, uEntrada: { value: reducido ? 1 : 0 },
      uColor: { value: rgb(color) }, uAlfa, uPulso, uPixel, uEscala,
    };
    const lineas: number[] = [];
    const total = marcas * sub;
    for (let k = 0; k < total; k++) {
      const a = (k / total) * VUELTA;
      const l = largo * (k % sub ? 0.4 : k % (sub * 5) ? 0.75 : 1.15);
      lineas.push(a, 0, l, a, 1, l);
    }
    const cinta: number[] = [];
    const indices: number[] = [];
    const tramos = 180;
    for (let k = 0; k <= tramos; k++) cinta.push(k / tramos, 0, 0, k / tramos, 1, 0);
    for (let k = 0; k < tramos; k++) indices.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);

    const nodo = new Group();
    const material = luz(BANDA_VERT, BANDA_FRAG, uniformes);
    material.side = 2; // visible por ambas caras
    nodo.add(
      new LineSegments(geometria({ position: [new Float32Array(lineas), 3] }), luz(MARCAS_VERT, MARCAS_FRAG, uniformes)),
      new Mesh(geometria({ position: [new Float32Array(cinta), 3] }, indices), material),
      new Points(geometria({ position: [new Float32Array(3), 3] }), luz(AGUJA_VERT, AGUJA_FRAG, uniformes)),
    );
    nodo.children.forEach(o => { o.frustumCulled = false; o.renderOrder = 10 + i; });
    grupo.add(nodo);
    return { nodo, uniformes };
  });

  /* ── Estrellas del número ── */
  const cantidad = movil ? 2600 : 5200;
  const suerte = new Float32Array(cantidad * 4).map(() => Math.random());
  const corazon = new Float32Array(cantidad * 2);
  for (let i = 0; i < cantidad; i++) {
    const t = Math.random() * VUELTA;
    const s = (0.74 / 16) * (0.97 + Math.random() * 0.06);
    corazon[i * 2] = 16 * Math.sin(t) ** 3 * s;
    corazon[i * 2 + 1] = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) * s;
  }
  const geoEnjambre = geometria({
    position: [new Float32Array(cantidad * 3), 3],
    cifra: [new Float32Array(cantidad * 2), 2],
    corazon: [corazon, 2],
    suerte: [suerte, 4],
  });
  const u = {
    uDesde: { value: 0 }, uHacia: { value: 1 }, uMezcla: { value: 0 }, uRadio: { value: 1 }, uTiempo, uPixel, uEscala,
    uCorazon: { value: 0 }, uLatido: { value: 1 }, uPulso, uEntrada: { value: reducido ? 1 : 0 },
    uPuntero: { value: new Vector2(9, 9) }, uTonos: { value: TONOS },
  };
  const enjambre = new Points(geoEnjambre, luz(ENJAMBRE_VERT, PUNTO_FRAG, u));
  enjambre.frustumCulled = false;
  enjambre.renderOrder = 20;
  grupo.add(enjambre);

  /** Reparte las estrellas sobre los trazos del número. */
  function escribir(texto: string) {
    const familia = getComputedStyle(document.documentElement).getPropertyValue('--fuente-tiempo').trim() || 'sans-serif';
    const lienzo = document.createElement('canvas');
    const ancho = (lienzo.width = 720);
    const alto = (lienzo.height = 320);
    const ctx = lienzo.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.font = `600 260px ${familia}`;
    const medida = ctx.measureText(texto).width;
    const encaje = Math.min(1, (ancho - 20) / medida);
    ctx.font = `600 ${260 * encaje}px ${familia}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(texto);
    const altoLetra = m.actualBoundingBoxAscent;
    ctx.fillText(texto, ancho / 2, alto / 2 + altoLetra / 2);
    const { data } = ctx.getImageData(0, 0, ancho, alto);
    const llenos: number[] = [];
    for (let k = 3; k < data.length; k += 4) if (data[k] > 140) llenos.push((k - 3) / 4);
    if (!llenos.length) return;
    // El número ocupa hasta 1,08 radios de ancho y queda algo sobre el centro.
    const escala = 1.08 / Math.max(m.width, altoLetra * 2);
    const cifra = geoEnjambre.getAttribute('cifra');
    for (let i = 0; i < cantidad; i++) {
      const k = llenos[Math.floor(((i + Math.random()) / cantidad) * llenos.length)];
      cifra.setXY(i, ((k % ancho) + Math.random() - ancho / 2) * escala, (alto / 2 - Math.floor(k / ancho) - Math.random()) * escala + 0.12);
    }
    cifra.needsUpdate = true;
  }

  let poses = crearPoses(false);
  let radio = 1;
  let medioAncho = 1;
  let medioAlto = 1;
  let segundo = -1;
  let dias = -1;
  const metas = ANILLOS.map(() => 0);
  const qa = new Quaternion();
  const qb = new Quaternion();
  const ea = new Euler();
  const va = new Vector3();

  return {
    grupo, uTiempo, uPixel, uEscala, uPuntero: u.uPuntero, uCorazon: u.uCorazon,
    radio: () => radio,
    reescribir() { dias = -1; segundo = -1; },
    ajustar(ancho: number, alto: number) {
      medioAncho = ancho;
      medioAlto = alto;
      // Igual que --radio en Inicio: 45vw o 36dvh, lo que sea menor.
      radio = Math.min(medioAncho * 0.9, medioAlto * 0.72);
      u.uRadio.value = radio;
      ANILLOS.forEach((a, i) => { anillos[i].uniformes.uRadio.value = a.radio * radio; });
      poses = crearPoses(ancho < alto);
    },
    /** posicion: recorrido de Inicio; giro: rotación por arrastre; entrada: 0 a 1 al aparecer. */
    actualizar(posicion: number, giro: number, entrada: number, dt: number) {
      const ahora = new Date();
      const actual = Math.floor(ahora.getTime() / 1000);
      if (actual !== segundo) {
        segundo = actual;
        const t = calcularTiempo(ahora);
        const s = t.seconds, m = t.minutes + s / 60, h = t.hours + m / 60, d = t.days + h / 24;
        [s / 60, m / 60, h / 24, d / t.daysInMonth, (t.months + d / t.daysInMonth) / 12]
          .forEach((v, i) => { metas[i] = v; });
        if (t.totalDays !== dias) { dias = t.totalDays; escribir(String(dias)); }
      }
      // El segundero avanza con un salto elástico, como un reloj mecánico.
      const ms = (ahora.getTime() % 1000) / 1000;
      const salto = reducido ? 0 : (1 - suave(ms * 5)) / 60;
      uPulso.value = reducido ? 1 : ms;
      const latido = Math.max(0, Math.sin(uTiempo.value * 7));
      u.uLatido.value = reducido ? 1 : 1 + 0.05 * latido ** 8;

      const base = Math.floor(posicion);
      const a = ((base % ESCENAS) + ESCENAS) % ESCENAS;
      const b = (a + 1) % ESCENAS;
      const f = suave((posicion - base - 0.08) / 0.84);
      const pa = poses[a], pb = poses[b];
      u.uDesde.value = a;
      u.uHacia.value = b;
      u.uMezcla.value = suave((posicion - base) / 1);
      u.uEntrada.value = suave(entrada);

      grupo.position.set(mezclar(pa.lugar[0], pb.lugar[0], f) * medioAncho, mezclar(pa.lugar[1], pb.lugar[1], f) * medioAlto, 0);
      grupo.scale.setScalar(mezclar(pa.escala, pb.escala, f));
      qa.setFromEuler(ea.set(...pa.rot));
      qb.setFromEuler(ea.set(...pb.rot));
      grupo.quaternion.slerpQuaternions(qa, qb, f);
      grupo.quaternion.premultiply(qa.setFromAxisAngle(va.set(0, 1, 0), giro));
      uAlfa.value = mezclar(pa.alfa, pb.alfa, f);
      const vueltas = mezclar(pa.giro, pb.giro, f);

      anillos.forEach(({ nodo, uniformes }, i) => {
        const x = pa.anillos[i], y = pb.anillos[i];
        // Los anillos salen uno tras otro.
        const g = suave((posicion - base - 0.04 - i * 0.05) / 0.72);
        nodo.position.set(
          mezclar(x.pos[0], y.pos[0], g) * radio, mezclar(x.pos[1], y.pos[1], g) * radio, mezclar(x.pos[2], y.pos[2], g) * radio,
        );
        nodo.scale.setScalar(mezclar(x.escala, y.escala, g));
        qa.setFromEuler(ea.set(...x.rot));
        qb.setFromEuler(ea.set(...y.rot));
        nodo.quaternion.slerpQuaternions(qa, qb, g);
        if (vueltas > 0 && !reducido) {
          nodo.quaternion.multiply(qa.setFromAxisAngle(va.set(1, i % 2, 0).normalize(), Math.sin(uTiempo.value * (0.16 + i * 0.05)) * 0.7 * vueltas));
        }
        let meta = metas[i];
        if (i === 0) meta = (((meta - salto) % 1) + 1) % 1;
        uniformes.uFraccion.value = meta * Math.min(1, 0.02 + suave(entrada * 1.4 - i * 0.08));
        uniformes.uEntrada.value += (Math.max(0, Math.min(1, entrada * 2 - i * 0.18)) - uniformes.uEntrada.value) * (reducido ? 1 : Math.min(1, dt * 12));
      });
    },
  };
}
