import { Group, LineSegments, Mesh, Object3D, Points, Texture, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import { PLANO, cuerpo, geometria, hornear, luz } from './base';
import { llamado } from './celebracion';
import { type Circulo, type Composicion } from './composicion';
import { leerOnda } from './fondo';
import { puntosDeLetras } from './letras';
import { pareja } from './pareja';
import { ESCENAS, SENAL, distancia, recorrido } from './recorrido';
import { FORMADO, VUELO, leerFusion, senal } from './senal';
import {
  COMETA_FRAG, COMETA_VERT, CORONA_FRAG, CORONA_VERT, FLOR_FRAG, FLOR_VERT, FUSION_FRAG, FUSION_VERT, HILO_FRAG, HILO_VERT, LUCERO_FRAG, LUCERO_VERT,
  PLANETA_FRAG, PLANETA_VERT, POLVO_FRAG, POLVO_VERT, ROSA_FRAG, SUPERFICIE_FRAG,
} from './sombreadores';


/** Reparto de la entrada: los nombres se escriben entre estos dos momentos (de 0 a 1). */
const ESCRIBE = [0.18, 0.62];
const TRAMOS = 48;
/** Segundos que tarda la órbita en recogerse alrededor de la estrella. */
const RECOGE = 3.4;

type Trio = [number, number, number];
interface Pose extends Circulo { luz: Trio; brillo: number; giro: number; anillo: number }

const mezclar = (a: number, b: number, f: number) => a + (b - a) * f;
export const suave = (x: number, desde = 0, hasta = 1) => {
  const t = Math.max(0, Math.min(1, (x - desde) / (hasta - desde)));
  return t * t * (3 - 2 * t);
};

/* Los dos planetas acompañan todo el recorrido: el rosa se acerca en Momentos,
   deja su lugar a la rosa en Cartas y tapa la luz en Cápsulas; el dorado estrena
   anillos en Galería y queda detrás del rosa durante el eclipse. En Señal su lugar
   depende de quién mira y se calcula en cada cuadro. */
function crearPoses(c: Composicion): [Pose[], Pose[]] {
  const { vertical: v, u, ox, oy, eclipse, rosa, galeria, constelacion: k } = c;
  const en = (x: number, y: number, r: number) => ({ x: ox + x * u, y: oy + y * u, r: r * u });
  const base = { luz: [0.8, -0.12, 0.5] as Trio, brillo: 1, giro: 0.35, anillo: 0 };
  const dorado = { luz: [-0.8, 0.12, 0.5] as Trio, brillo: 1, giro: -0.3, anillo: 0 };
  return [
    [
      { ...base, ...c.planetas[0], ...(v ? { luz: [0.62, 0.7, 0.45] as Trio } : {}) },
      { ...base, ...(v ? { ...en(520, 775, 160), luz: [-0.8, -0.6, 0.1] as Trio } : { ...en(20, 1010, 320), luz: [0.35, -0.9, 0.12] as Trio }) },
      { ...base, ...(v ? en(-160, 900, 90) : en(-260, 900, 160)) },
      { ...base, x: rosa.x, y: rosa.y, r: 0 },
      { ...base, ...c.senal.mia },
      { ...base, ...eclipse, luz: [0.6, -0.6, -0.75], brillo: 0 },
    ],
    [
      { ...dorado, ...c.planetas[1], ...(v ? { luz: [-0.62, -0.7, 0.45] as Trio } : {}) },
      { ...dorado, ...(v ? { x: k.x - k.r * 1.12, y: k.y + k.r * 0.78, r: 11 * u } : en(1330, 130, 20)), brillo: 0.9 },
      { ...dorado, x: galeria.x, y: galeria.y, r: galeria.r, luz: [-0.62, -0.5, 0.6], giro: galeria.giro, anillo: 1 },
      { ...dorado, ...(v ? en(-60, 560, 9) : en(1386, 690, 16)), brillo: 0.8 },
      { ...dorado, ...c.senal.suya },
      { ...dorado, x: eclipse.x, y: eclipse.y, r: eclipse.r * 0.5, brillo: 0.4 },
    ],
  ];
}

/** Planetas, órbita, rosa, eclipse y el polvo de estrellas que los une. */
export function crearAstros(renderer: WebGLRenderer, uTamano: { value: Vector2 }, movil: boolean, reducido: boolean) {
  const grupo = new Group();
  const uTiempo = { value: 0 };
  const uPixel = { value: 1 };
  const uPuntero = { value: new Vector2() };
  const agregar = <T extends Object3D>(objeto: T, orden: number) => {
    objeto.frustumCulled = false;
    objeto.renderOrder = orden;
    grupo.add(objeto);
    return objeto;
  };

  /* ── Planetas ── */
  const anchoMapa = movil ? 1024 : 2048;
  const mapas = [0, 1].map(tipo => hornear(renderer, SUPERFICIE_FRAG, anchoMapa, anchoMapa / 2, { uTipo: { value: tipo } }));
  const planetas = [new Vector3(1, 0.66, 0.58), new Vector3(1, 0.86, 0.58)].map((aire, i) => {
    const u = {
      uTamano, uMapa: { value: mapas[i].texture }, uLugar: { value: new Vector3() }, uLuz: { value: new Vector3(0, 0, 1) },
      uAire: { value: aire }, uBrillo: { value: 1 }, uInclinacion: { value: 0 }, uGiro: { value: 0 }, uAnillo: { value: 0 },
      uPlano: { value: 0.3 }, uAlfa: { value: 1 },
    };
    // El dorado va primero para que el rosa lo tape en el eclipse.
    const malla = agregar(new Mesh(PLANO(), cuerpo(PLANETA_VERT, PLANETA_FRAG, u)), i ? 11 : 13);
    return { u, malla, corrido: new Vector2(), luz: 1 };
  });

  /* ── Rosa y eclipse ── */
  const mapaRosa = hornear(renderer, ROSA_FRAG, movil ? 768 : 1152, movil ? 768 : 1152);
  const uRosa = { uTamano, uTiempo, uPuntero, uMapa: { value: mapaRosa.texture }, uLugar: { value: new Vector3() }, uAbre: { value: 0 } };
  const rosa = agregar(new Mesh(PLANO(), cuerpo(FLOR_VERT, FLOR_FRAG, uRosa)), 12);
  const uCorona = { uTamano, uTiempo, uLugar: { value: new Vector3() }, uAlfa: { value: 0 } };
  const corona = agregar(new Mesh(PLANO(), luz(CORONA_VERT, CORONA_FRAG, uCorona)), 14);

  /* ── Luceros: el cruce de la órbita y las dos puntas que escriben ── */
  const luceros = [0, 1, 2, 3].map(() => {
    const u = { uTamano, uLugar: { value: new Vector3() }, uAlfa: { value: 0 } };
    return { u, malla: agregar(new Mesh(PLANO(), luz(LUCERO_VERT, LUCERO_FRAG, u)), 17) };
  });

  /* ── Fusión: los dos planetas se vuelven un solo cuerpo con forma de corazón ── */
  const uFusion = {
    uTamano, uLugar: { value: new Vector3() }, uA: { value: new Vector3() }, uB: { value: new Vector3() },
    uMapaA: { value: mapas[0].texture }, uMapaB: { value: mapas[1].texture }, uTiempo,
    uForma: { value: 0 }, uAlfa: { value: 0 }, uLatido: { value: 0 },
  };
  const fundido = agregar(new Mesh(PLANO(), cuerpo(FUSION_VERT, FUSION_FRAG, uFusion)), 14);

  /* ── Cometa de la señal ── */
  const uCometa = {
    uTamano, uDesde: { value: new Vector2() }, uCurva: { value: new Vector2() }, uHasta: { value: new Vector2() },
    uCabeza: { value: 0 }, uAncho: { value: 8 },
  };
  const cinta: number[] = [];
  for (let i = 0; i < 60; i++) for (const [x, y] of [[i, -1], [i + 1, -1], [i + 1, 1], [i, -1], [i + 1, 1], [i, 1]]) cinta.push(x / 60, y, 0);
  const cometa = agregar(new Mesh(geometria({ position: [new Float32Array(cinta), 3] }), luz(COMETA_VERT, COMETA_FRAG, uCometa)), 17);

  /* ── Polvo e hilo ── */
  const cantidad = movil ? 1700 : 3400;
  const campana = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.2;
  const lugar = new Float32Array(cantidad).map(() => Math.random());
  const letra = new Float32Array(cantidad * 3).fill(0.4);
  const geoPolvo = geometria({
    position: [new Float32Array(cantidad * 3), 3],
    lugar: [lugar, 1],
    dispersion: [new Float32Array(cantidad * 2).map(campana), 2],
    suerte: [new Float32Array(cantidad * 4).map(() => Math.random()), 4],
    letra: [letra, 3],
  });
  const pasos = 420;
  const hilo = new Float32Array(pasos * 6);
  for (let i = 0; i < pasos; i++) { hilo[i * 6] = i / pasos; hilo[i * 6 + 3] = (i + 1) / pasos; }
  const geoHilo = geometria({ position: [hilo, 3] });
  const uPolvo = {
    uTamano, uTiempo, uPixel, uPuntero,
    uDesde: { value: 0 }, uHacia: { value: 1 }, uMezcla: { value: 0 }, uU: { value: 1 }, uCorazon: { value: 0 },
    uEntrada: { value: 0 }, uGiro: { value: 0 }, uLatido: { value: 1 }, uOrbita: { value: new Vector4() },
    uGiroOrbita: { value: 0 }, uCor: { value: new Vector3() }, uConstelacion: { value: new Vector3() },
    uRosa: { value: new Vector3() }, uEclipse: { value: new Vector3() }, uAnillos: { value: new Vector4() },
    uGiroAnillos: { value: 0 }, uHilo: { value: 1 },
    uMia: { value: new Vector3() }, uSuya: { value: new Vector3() }, uCurva: uCometa.uCurva, uSenal: { value: new Vector2() }, uFundido: { value: new Vector3() },
    uRonda: { value: new Vector4(1, 0, 1, 0) },
  };
  // Una pasada detrás de los planetas y otra delante.
  for (const cara of [-1, 1]) {
    const u = { ...uPolvo, uCara: { value: cara } };
    agregar(new LineSegments(geoHilo, luz(HILO_VERT, HILO_FRAG, u)), cara < 0 ? 9 : 15);
    agregar(new Points(geoPolvo, luz(POLVO_VERT, POLVO_FRAG, u)), cara < 0 ? 10 : 16);
  }

  let comp: Composicion | null = null;
  let poses: [Pose[], Pose[]] | null = null;
  /** Recorrido de la luz que escribe: x y altura media de cada tramo. */
  let puntas: [number, number][][] = [[], []];
  let union = 0;
  let ronda = 0, vueltas = 0;
  let recarga = senal.recarga;
  const trio = (v: { value: Vector3 }, c: Circulo) => v.value.set(c.x, c.y, c.r);

  return {
    grupo, uTiempo, uPixel, uPuntero,
    mapas: [mapas[0].texture, mapas[1].texture] as [Texture, Texture],
    mapaRosa: mapaRosa.texture as Texture,
    ajustar(c: Composicion) {
      comp = c;
      poses = crearPoses(c);
      uPolvo.uU.value = c.u;
      uPolvo.uOrbita.value.set(c.orbita.x, c.orbita.y, c.orbita.a, c.orbita.ky);
      uPolvo.uGiroOrbita.value = c.orbita.giro;
      trio(uPolvo.uCor, c.corazon);
      trio(uPolvo.uConstelacion, c.constelacion);
      trio(uPolvo.uRosa, c.rosa);
      trio(uPolvo.uEclipse, c.eclipse);
      trio(uPolvo.uMia, c.senal.mia);
      trio(uPolvo.uSuya, c.senal.suya);
      uCometa.uCurva.value.set(c.senal.curva.x, c.senal.curva.y);
      uCometa.uAncho.value = 9 * Math.max(c.u, 0.8);
      trio(uPolvo.uFundido, c.senal.corazon);
      trio(uRosa.uLugar, c.rosa);
      trio(uCorona.uLugar, c.eclipse);
      uPolvo.uAnillos.value.set(c.galeria.x, c.galeria.y, c.galeria.r, c.galeria.inclinacion);
      uPolvo.uGiroAnillos.value = -c.galeria.giro;
      planetas[1].u.uPlano.value = c.galeria.inclinacion;
    },
    /** Reparte el polvo sobre los nombres para la entrada. */
    escribir(textos: readonly [string, string], familia: string) {
      if (!comp) return;
      const { nombres, u } = comp;
      puntas = textos.map((texto, n) => {
        const puntos = puntosDeLetras(texto, nombres[n].r, familia, u > 0.9 ? 2 : 1);
        if (!puntos.length) return [];
        let min = Infinity, max = -Infinity;
        for (const [x] of puntos) { min = Math.min(min, x); max = Math.max(max, x); }
        for (let i = n; i < cantidad; i += 2) {
          const [x, y] = puntos[Math.floor(Math.random() * puntos.length)];
          letra.set([nombres[n].x + x, nombres[n].y + y, mezclar(ESCRIBE[0], ESCRIBE[1], (x - min) / (max - min))], i * 3);
        }
        const suma = Array.from({ length: TRAMOS }, () => [0, 0]);
        for (const [x, y] of puntos) {
          const s = suma[Math.min(TRAMOS - 1, Math.floor(((x - min) / (max - min)) * TRAMOS))];
          s[0] += y; s[1]++;
        }
        let y = 0;
        return suma.map(([total, veces], i): [number, number] => {
          if (veces) y = total / veces;
          return [nombres[n].x + mezclar(min, max, i / (TRAMOS - 1)), nombres[n].y + y];
        });
      });
      geoPolvo.getAttribute('letra').needsUpdate = true;
    },
    /** entrada: de 0 a 1 al aparecer. */
    actualizar(entrada: number, dt: number) {
      if (!comp || !poses) return;
      const hacia = (ritmo: number) => (reducido ? 1 : 1 - Math.exp(-dt * ritmo));
      const t = uTiempo.value;
      const { posicion, giro } = recorrido;
      const base = Math.floor(posicion);
      const a = ((base % ESCENAS) + ESCENAS) % ESCENAS;
      const b = (a + 1) % ESCENAS;
      const avance = posicion - base;
      const f = suave(avance, 0.06, 0.94);
      const peso = (k: number) => 1 - suave(Math.abs(distancia(posicion, k, ESCENAS)), 0.05, 0.75);
      const enInicio = peso(0);

      union += ((pareja.juntos ? 1 : 0) - union) * hacia(2.6);
      const latido = reducido ? 0 : Math.max(0, Math.sin(t * 4.2)) ** 10;
      const enciende = suave(entrada, 0.5, 0.92);

      /* Llamado: la órbita se recoge en un anillo que late alrededor de la estrella y, al tocarla, se abre con la onda. */
      const { orbita: cruce, anillo } = comp;
      const tocada = llamado.toque ? (performance.now() - llamado.toque) / 1000 : -1;
      if (entrada < 0.5 && !llamado.toque) ronda = vueltas = 0;
      else ronda = Math.max(0, Math.min(1, ronda + (llamado.activo || tocada >= 0 ? 1 : -1) * (reducido ? 1 : dt / RECOGE)));
      const recogida = suave(ronda) * (1 - suave(union));
      vueltas += dt * 0.22 * recogida;
      // Un pulso doble y suave, como un corazón tranquilo.
      const compas = (t % 2.8) / 2.8;
      const llama = reducido || tocada >= 0 ? 0 : suave(ronda, 0.85, 1) * (Math.exp(-(((compas - 0.2) * 13) ** 2)) + 0.6 * Math.exp(-(((compas - 0.38) * 13) ** 2)));
      const [radioOnda, fuerzaOnda] = leerOnda(cruce.x, cruce.y, comp.ancho, comp.alto, tocada);
      uPolvo.uRonda.value.set(
        Math.max(anillo * (1 + llama * 0.09), radioOnda), recogida,
        tocada < 0 ? 1 + recogida * 0.35 + llama * 0.8 : 1.6 * fuerzaOnda, suave(ronda) * Math.PI + vueltas,
      );

      /* Señal: el planeta propio se carga, se vacía al enviar y se llena como una luna. */
      const enSenal = peso(SENAL);
      const { mia, suya, curva: codo, corazon } = comp.senal;
      recarga += (senal.recarga - recarga) * hacia(2.2);
      const fusion = leerFusion(performance.now(), reducido);
      const acerca = suave(fusion.avance, 0.2, 2.7);
      const funde = suave(fusion.avance, 2.3, 2.7);
      const forma = suave(fusion.avance, 2.6, FORMADO);
      const vuelo = senal.vuelo ? (performance.now() - senal.vuelo.inicio) / VUELO : 9;
      const ida = senal.vuelo?.sentido !== -1;
      const llegada = Math.exp(-(((vuelo - 1.08) * 5) ** 2));
      const poseSenal = (i: number): Pose => {
        const propio = i === pareja.yo;
        const c = propio ? mia : suya;
        // De espaldas a la luz recién enviada la señal; de frente cuando está lista o se funde.
        const fase = propio ? mezclar(2.3, 0.5, Math.max(recarga, acerca)) : 0.6;
        const lado = propio ? 1 : -1;
        const temblor = propio && !reducido ? Math.sin(t * 46) * senal.carga * 1.4 : 0;
        const pulso = llegada * (propio === ida ? 0 : 1);
        // Se acercan girando: el rosa termina a la izquierda y el dorado a la derecha.
        const dx = c.x - corazon.x, dy = c.y - corazon.y;
        const desde = Math.atan2(dy, dx);
        const vuelta = ((((i ? 0 : Math.PI) - desde) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) + Math.PI * 2;
        const angulo = desde + vuelta * acerca;
        const lejos = mezclar(Math.hypot(dx, dy), corazon.r * 0.5, acerca);
        return {
          x: corazon.x + Math.cos(angulo) * lejos + temblor, y: corazon.y + Math.sin(angulo) * lejos,
          r: mezclar(c.r * (1 + (propio ? senal.carga : 0) * 0.06 + pulso * 0.12), corazon.r * 0.62, acerca),
          luz: [mezclar(Math.sin(fase) * lado, 0.45, acerca), mezclar(-0.2, -0.5, acerca), mezclar(Math.cos(fase), 0.74, acerca)],
          brillo: 1 + (propio ? senal.carga * 0.55 : 0) + pulso * 0.9 + acerca * 0.15, giro: i ? -0.3 : 0.35, anillo: 0,
        };
      };
      const pose = (i: number, k: number) => (k === SENAL ? poseSenal(i) : poses![i][k]);

      planetas.forEach((p, i) => {
        const x = pose(i, a), y = pose(i, b);
        const junto = comp!.juntos[i];
        const cerca = union * enInicio;
        const vaiven = reducido ? 0 : enInicio * comp!.u * 6;
        // Sigue al dedo; al soltarlo vuelve a su lugar.
        const sigue = pareja.arrastre?.cual === i ? pareja.arrastre : null;
        p.corrido.x += ((sigue ? sigue.x - x.x : 0) - p.corrido.x) * hacia(sigue ? 14 : 3.4);
        p.corrido.y += ((sigue ? sigue.y - x.y : 0) - p.corrido.y) * hacia(sigue ? 14 : 3.4);
        const px = mezclar(mezclar(x.x, y.x, f) + p.corrido.x * (1 - cerca), junto.x, cerca) + Math.sin(t * 0.43 + i * 2.4) * vaiven;
        const py = mezclar(mezclar(x.y, y.y, f) + p.corrido.y * (1 - cerca), junto.y, cerca) + Math.cos(t * 0.37 + i * 1.7) * vaiven;
        const hondo = 10 * comp!.u;
        const r = mezclar(mezclar(x.r, y.r, f), junto.r, cerca) * (1 + latido * 0.03 * cerca);
        p.u.uLugar.value.set(px - uPuntero.value.x * hondo, py - uPuntero.value.y * hondo, Math.max(r, 0.5));

        const otro = pareja.encendido >= 0 && pareja.encendido !== i;
        const meta = pareja.encendido === i ? 1.22 : otro ? 0.5 : 1;
        p.luz += (mezclar(1, meta, enInicio) - p.luz) * hacia(4);
        // La onda los ilumina al pasar.
        const roce = fuerzaOnda * Math.exp(-(((radioOnda - Math.hypot(px - cruce.x, py - cruce.y)) / (r + 1)) ** 2));
        p.u.uBrillo.value = mezclar(x.brillo, y.brillo, f) * p.luz * (0.12 * suave(entrada, 0.2, 0.5) + 0.88 * enciende) * (1 + roce * 0.9);
        p.u.uAlfa.value = suave(entrada, 0.2, 0.55);
        p.u.uLuz.value.set(mezclar(x.luz[0], y.luz[0], f), mezclar(x.luz[1], y.luz[1], f), mezclar(x.luz[2], y.luz[2], f));
        p.u.uInclinacion.value = mezclar(x.giro, y.giro, f);
        p.u.uAnillo.value = suave(mezclar(x.anillo, y.anillo, f), 0.35, 1);
        p.u.uGiro.value = -giro * 0.8 - t * (i ? 0.045 : 0.06) + (i ? 1.2 : 0.4);
        p.malla.visible = p.u.uAlfa.value > 0.01 && r > 1 && funde < 1;
      });

      uRosa.uAbre.value = suave(1 - Math.abs(distancia(posicion, 3, ESCENAS)), 0.25, 0.95);
      rosa.visible = uRosa.uAbre.value > 0.005;
      uCorona.uAlfa.value = suave(1 - Math.abs(distancia(posicion, 5, ESCENAS)), 0.6, 0.98);
      corona.visible = uCorona.uAlfa.value > 0.005;

      fundido.visible = funde > 0 && enSenal > 0.01;
      if (fundido.visible) {
        uFusion.uLugar.value.set(corazon.x, corazon.y, corazon.r * (1 + fusion.latido * 0.055));
        planetas.forEach(({ u: { uLugar: { value } } }, i) => {
          (i ? uFusion.uB : uFusion.uA).value.set((value.x - corazon.x) / corazon.r, (corazon.y - value.y) / corazon.r, value.z / corazon.r);
        });
        uFusion.uForma.value = forma;
        uFusion.uAlfa.value = funde * enSenal;
        uFusion.uLatido.value = fusion.latido;
      }

      uPolvo.uDesde.value = a;
      uPolvo.uHacia.value = b;
      uPolvo.uMezcla.value = avance;
      uPolvo.uCorazon.value = suave(union);
      uPolvo.uLatido.value = 1 + latido * 0.035;
      uPolvo.uGiro.value = -giro;
      uPolvo.uEntrada.value = entrada;
      uPolvo.uHilo.value = suave(enInicio, 0.6, 1);
      uPolvo.uSenal.value.set(senal.carga, forma);
      uPolvo.uFundido.value.z = corazon.r * (1 + fusion.latido * 0.05);

      // El lucero del cruce pasa al punto donde se tocan los planetas.
      const { orbita, juntos, u } = comp;
      const beso = juntos[0].x + juntos[0].r + (juntos[1].x - juntos[1].r - juntos[0].x - juntos[0].r) / 2;
      const [centro, guia, ...escriben] = luceros;
      centro.u.uLugar.value.set(mezclar(orbita.x, beso, suave(union)), mezclar(orbita.y, juntos[0].y, suave(union)), (comp.vertical ? 105 : 170) * u * (1 + latido * 0.12 + llama * 0.35 + Math.exp(-(((tocada - 0.12) * 5) ** 2)) * 1.4));
      centro.u.uAlfa.value = enInicio * suave(entrada, 0.6, 0.85);
      centro.malla.visible = centro.u.uAlfa.value > 0.01;
      // La estrella sale de un planeta, cruza por la curva y estalla al llegar.
      const [sale, llega] = ida ? [mia, suya] : [suya, mia];
      cometa.visible = vuelo < 1.5 && enSenal > 0.01;
      guia.malla.visible = cometa.visible && vuelo < 1.35;
      if (cometa.visible) {
        const s = suave(vuelo, 0, 1);
        uCometa.uDesde.value.set(sale.x, sale.y);
        uCometa.uHasta.value.set(llega.x, llega.y);
        uCometa.uCabeza.value = s + Math.max(0, vuelo - 1) * 1.2;
        const q = 1 - s;
        guia.u.uLugar.value.set(
          q * q * sale.x + 2 * q * s * codo.x + s * s * llega.x, q * q * sale.y + 2 * q * s * codo.y + s * s * llega.y,
          (70 + 190 * llegada) * Math.max(u, 0.7),
        );
        guia.u.uAlfa.value = suave(vuelo, 0, 0.1) * (1 - suave(vuelo, 1.08, 1.35)) * enSenal;
      }
      // Un destello cuando se tocan.
      const choque = funde > 0 && funde + forma < 2 ? Math.exp(-(((fusion.avance - 2.65) * 2.4) ** 2)) : 0;
      if (choque > 0.01) {
        guia.malla.visible = true;
        guia.u.uLugar.value.set(corazon.x, corazon.y, corazon.r * (2 + 2.6 * choque));
        guia.u.uAlfa.value = choque * enSenal;
      }
      const linea = (entrada - ESCRIBE[0]) / (ESCRIBE[1] - ESCRIBE[0]);
      escriben.forEach(({ u: e, malla }, n) => {
        const camino = puntas[n];
        malla.visible = linea > 0 && linea < 1.08 && camino.length > 0;
        if (!malla.visible) return;
        const s = Math.min(linea, 1) * (TRAMOS - 1);
        const i = Math.floor(s);
        const p = camino[i], q = camino[Math.min(i + 1, TRAMOS - 1)];
        e.uLugar.value.set(mezclar(p[0], q[0], s - i), mezclar(p[1], q[1], s - i), 85 * Math.max(u, 0.7));
        e.uAlfa.value = suave(linea, 0, 0.06) * (1 - suave(linea, 0.98, 1.08));
      });
    },
    destruir() { [...mapas, mapaRosa].forEach(m => m.dispose()); },
  };
}
