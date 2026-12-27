import {
  BufferAttribute, BufferGeometry, Camera, CanvasTexture, DynamicDrawUsage, Mesh, type Object3D, Points, Scene, type ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { PLANO, cuerpo, geometria, luz, rgb } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { PANTALLA_VERT } from '@/modules/cielo/sombreadores';
import { ESTALLIDO_VERT } from '@/modules/cartas/sombreadores';
import { mezclar, suave } from '@/modules/galeria/disposicion';
import { PUNTO_FRAG } from '@/modules/galeria/sombreadores';
import { diasEntre, diaYMes } from './fechas';
import { FIGURAS, PUNTOS } from './figuras';
import { mando } from './mando';
import { ANIO_FRAG, ANIO_VERT, HONDO, LUCES_FRAG, LUCES_VERT, RIO_VERT } from './sombreadores';
import { type Categoria, type Intensidad, type Momento, categoriaDe } from './types';

/** Segundos que tarda el corazón de Inicio en volverse hilo. */
const LLEGADA = 2.8;
const ROSA = [1, 0.62, 0.55] as const;
const ORO = [1, 0.8, 0.5] as const;
const CREMA = [1, 0.93, 0.8] as const;
const TAMANO: Record<Intensidad, number> = { normal: 118, high: 158, vhigh: 205 };
/** Trazos del hilo y figuras que caben en la malla de luces. */
const TRAMOS = 140, LUCES = 700;
/** Cuánto hilo ya recorrido sigue a la vista. */
const ATRAS = 3.2;
const enum Clase { Estrella, Brillo, Aro, Trazo }
const al = Math.random;

type Color = readonly [number, number, number];
const TONOS = {} as Record<Categoria, Color>;
const tonoDe = (c: Categoria) => (TONOS[c] ??= rgb(parseInt(categoriaDe(c).color.slice(1), 16)).toArray() as unknown as Color);

/** Curva del hilo. Debe coincidir con CURVA en sombreadores.ts. */
const curva = (s: number) => [
  Math.sin(s * 0.8) * 0.75 + Math.sin(s * 0.31 + 1.1) * 0.6, Math.sin(s * 0.55 + 2) * 0.6 + Math.sin(s * 1.07) * 0.25,
] as const;

interface Pose {
  /** Dónde queda la estrella del frente y el punto al que se aleja el hilo. */
  x: number; y: number; fx: number; fy: number;
  /** Medio alto de su dibujo. */
  r: number;
  /** Cuánto serpentea el hilo. */
  onda: number;
  brillo: number;
}
interface Estrella {
  /** Lugares de su figura, que cambian de a poco al elegir otra categoría. */
  puntos: Float32Array;
  categoria: Categoria;
  tono: [number, number, number];
  tam: number;
  aro: number;
  /** De 0 a 1: figura desplegada, trazos a la vista, en el taller, deshecha y presencia. */
  forma: number;
  trazos: number;
  taller: number;
  deshace: number;
  presencia: number;
  vista: number;
  /** Último lugar en pantalla. */
  x: number; y: number; alfa: number; cerca: number; indice: number;
}

/** Dónde va el hilo en cada vista. app/globals.css repite estas medidas. */
function disponer({ ancho, alto, vertical, u, ox, oy }: Composicion) {
  const en = (x: number, y: number, fx: number, fy: number, r: number, onda: number, brillo = 1): Pose =>
    ({ x: ox + x * u, y: oy + y * u, fx: ox + fx * u, fy: oy + fy * u, r: r * u, onda: onda * u, brillo });
  return {
    viaje: vertical ? en(206, 336, 232, 204, 74, 150) : en(1000, 372, 1010, 168, 132, 330),
    lista: vertical ? en(380, 330, 330, 150, 60, 90, 0.1) : en(1255, 420, 1240, 190, 84, 130, 0.75),
    leer: vertical ? { x: ancho * 0.5, y: 92 + alto * 0.045, fx: ancho * 0.62, fy: 60, r: Math.min(74 * u, alto * 0.095), onda: 150 * u, brillo: 0.3 }
      : { x: ancho * 0.28, y: alto * 0.5 - 170 * u, fx: ancho * 0.36, fy: alto * 0.08, r: 176 * u, onda: 330 * u, brillo: 0.34 },
    /** Aquí "x" e "y" son el centro del dibujo que se crea. */
    taller: vertical ? { x: ancho * 0.5, y: 74 + Math.min(alto * 0.075, 62), r: Math.min(alto * 0.065, 52) } : { x: ox + 1075 * u, y: oy + 420 * u, r: 168 * u },
    /** Desde aquí hacia la izquierda hay texto. */
    texto: vertical ? 0 : ox + 640 * u,
  };
}

/** Los momentos dentro del cielo: un hilo de estrellas que se aleja hacia el pasado. */
export function crearHilo() {
  return ({ renderer, movil, desdeInicio }: Prestado): Celebracion => {
    const escena = new Scene();
    const camara = new Camera();
    const uTamano = { value: new Vector2(1, 1) }, uPixel = { value: 1 }, uU = { value: 1 }, uTiempo = { value: 0 };
    const agregar = <T extends Object3D>(o: T, orden: number) => { o.frustumCulled = false; o.renderOrder = orden; escena.add(o); return o; };
    let comp: Composicion | null = null;
    let sitio: ReturnType<typeof disponer> | null = null;
    let pose: Pose | null = null;
    let t = 0, cuadro = 0, llegada = 0, velo = 0, atenua = 1, orilla = -400;

    /* ── Polvo del hilo ── */
    const cantidad = movil ? 1500 : 3600;
    const lugar = new Float32Array(cantidad * 3), tonos = new Float32Array(cantidad * 4), lejos = new Float32Array(cantidad);
    for (let i = 0; i < cantidad; i++) {
      lugar.set([al(), al() * 6.283, 1.1 + al() ** 7 * 9], i * 3);
      tonos.set([...(al() < 0.42 ? ROSA : al() < 0.6 ? ORO : CREMA), 0.14 + al() * 0.6], i * 4);
      // La mayoría va pegada al hilo; el resto forma una bruma alrededor.
      lejos[i] = al() < 0.6 ? al() ** 2 * 0.28 : 0.2 + al() ** 1.5 * 1.6;
    }
    const uRio = {
      uTamano, uPixel, uU, uTiempo, uFrente: { value: new Vector2() }, uFuga: { value: new Vector2() }, uOnda: { value: new Vector2() }, uCorazon: { value: new Vector3() },
      uCamara: { value: 0 }, uFin: { value: 0 }, uAlfa: { value: 0 }, uForma: { value: 0 }, uRadio: { value: 1 }, uTexto: { value: -999 },
    };
    agregar(new Points(geometria({ position: [lugar, 3], tono: [tonos, 4], lejos: [lejos, 1] }), luz(RIO_VERT, PUNTO_FRAG, uRio)), 10);

    /* ── Luces ── */
    const crearLuces = (orden: number) => {
      const geo = new BufferGeometry();
      const atributo = (nombre: string, paso: number) => {
        const a = new BufferAttribute(new Float32Array(LUCES * 6 * paso), paso).setUsage(DynamicDrawUsage);
        geo.setAttribute(nombre, a);
        return a;
      };
      const sitioDe = atributo('position', 3), rasgos = atributo('rasgos', 4), tono = atributo('tono', 4);
      agregar(new Mesh(geo, luz(LUCES_VERT, LUCES_FRAG, { uTamano })), orden);
      let n = 0;
      const ESQUINAS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
      /** Un cuadro con centro (x, y), medio eje (ax, ay) y otro medio eje perpendicular de largo "b". */
      const cuadro4 = (x: number, y: number, ax: number, ay: number, b: number, clase: Clase, suerte: number, c: Color, alfa: number) => {
        if (n + 6 > LUCES * 6 || alfa < 0.004) return;
        const largo = Math.hypot(ax, ay) || 1, bx = (-ay / largo) * b, by = (ax / largo) * b;
        for (const [i, j] of ESQUINAS) {
          sitioDe.setXY(n, x + ax * i + bx * j, y + ay * i + by * j);
          rasgos.setXYZW(n, i, j, clase, suerte);
          tono.setXYZW(n, c[0], c[1], c[2], alfa);
          n++;
        }
      };
      return {
        empezar() { n = 0; },
        punto: (x: number, y: number, r: number, clase: Clase, c: Color, alfa: number, suerte = 0) => cuadro4(x, y, r, 0, r, clase, suerte, c, alfa),
        trazo: (x1: number, y1: number, x2: number, y2: number, grueso: number, c: Color, alfa: number) =>
          cuadro4((x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2, grueso, Clase.Trazo, 0, c, alfa),
        terminar() {
          geo.setDrawRange(0, n);
          for (const a of [sitioDe, rasgos, tono]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
        },
      };
    };
    /** El hilo va detrás del velo; la estrella que se lee o se crea, delante. */
    const fondo = crearLuces(20), frente = crearLuces(250);

    const uVelo = { uAlfa: { value: 0 } };
    const telon = agregar(new Mesh(PLANO(), cuerpo(PANTALLA_VERT, 'uniform float uAlfa; void main() { gl_FragColor = vec4(vec3(0.02, 0.014, 0.028) * uAlfa, uAlfa); }', uVelo)), 240);

    /* ── Estallido ── */
    const chispas = movil ? 260 : 620;
    const puntosE = new Float32Array(chispas * 3), tonosE = new Float32Array(chispas * 4);
    for (let i = 0; i < chispas; i++) {
      puntosE.set([al() * 6.283, al() ** 0.7, 1.4 + al() ** 5 * 11], i * 3);
      tonosE.set([...(al() < 0.4 ? ROSA : al() < 0.6 ? ORO : CREMA), 0.4 + al() * 0.6], i * 4);
    }
    const uEstallido = { uTamano, uPixel, uU, uOrigen: { value: new Vector2() }, uEdad: { value: 9 }, uAlcance: { value: 1 } };
    const estallido = agregar(new Points(geometria({ position: [puntosE, 3], tono: [tonosE, 4] }), luz(ESTALLIDO_VERT, PUNTO_FRAG, uEstallido)), 260);

    /* ── Años: un aro de luz que se cruza al pasar de uno a otro ── */
    const geoAnio = PLANO();
    const anios = new Map<string, { malla: Mesh; u: ShaderMaterial['uniforms']; textura: CanvasTexture }>();
    let destruido = false;
    function numeroDe(anio: string) {
      let a = anios.get(anio);
      if (a) return a;
      const lienzo = document.createElement('canvas');
      lienzo.width = 512; lienzo.height = 256;
      const textura = new CanvasTexture(lienzo);
      const letra = `400 190px ${getComputedStyle(document.documentElement).getPropertyValue('--fuente-titulo').trim() || 'serif'}`;
      document.fonts.load(letra, anio).catch(() => {}).then(() => {
        const g = lienzo.getContext('2d');
        if (destruido || !g) return;
        g.font = letra; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
        g.fontVariantCaps = 'normal';
        g.fillText(anio, 256, 134);
        textura.needsUpdate = true;
      });
      const u = { uTamano, uTexto: { value: textura }, uLugar: { value: new Vector4() }, uAlfa: { value: 0 } };
      a = { malla: agregar(new Mesh(geoAnio, luz(ANIO_VERT, ANIO_FRAG, u)), 21), u, textura };
      anios.set(anio, a);
      return a;
    }

    /* ── Lugar de cada momento en el hilo ── el más antiguo está en 0; hacia el presente, negativo. */
    let deQuien: Momento[] | null = null;
    let lugares: number[] = [];
    let cruces: { s: number; anio: string }[] = [];
    function repartir(momentos: Momento[]) {
      deQuien = momentos;
      lugares = new Array(momentos.length).fill(0);
      cruces = [];
      for (let i = momentos.length - 2; i >= 0; i--) {
        const nuevo = momentos[i].date, viejo = momentos[i + 1].date, dias = diasEntre(viejo, nuevo);
        // El tiempo que pasó se nota en la distancia, sin dejar vacíos enormes.
        lugares[i] = lugares[i + 1] - 1.5 - 0.34 * Math.log2(1 + dias / 7);
        const anio = viejo.slice(0, 4);
        if (anio !== nuevo.slice(0, 4)) {
          const parte = Math.max(0.35, Math.min(0.65, diasEntre(viejo, `${nuevo.slice(0, 4)}-01-01`) / dias));
          cruces.push({ s: mezclar(lugares[i + 1], lugares[i], parte), anio });
        }
      }
    }
    const lugarDe = (pos: number) => {
      const n = lugares.length;
      if (!n) return 0;
      if (pos <= 0) return lugares[0] + pos * 1.5;
      if (pos >= n - 1) return lugares[n - 1] + (pos - n + 1) * 1.5;
      const i = Math.floor(pos);
      return mezclar(lugares[i], lugares[i + 1], pos - i);
    };

    /* ── Estrellas ── */
    const estrellas = new Map<string, Estrella>();
    function crearEstrella(clave: string, categoria: Categoria, intensidad: Intensidad): Estrella {
      const puntos = new Float32Array(PUNTOS * 2);
      const e: Estrella = {
        puntos, categoria, tono: [...tonoDe(categoria)], tam: TAMANO[intensidad], aro: intensidad === 'vhigh' ? 1 : 0,
        forma: 0, trazos: 0, taller: 0, deshace: 0, presencia: 0, vista: 0, x: 0, y: 0, alfa: 0, cerca: 9, indice: -1,
      };
      for (let i = 0; i < PUNTOS; i++) puntos.set(meta(categoria, i), i * 2);
      estrellas.set(clave, e);
      return e;
    }
    /** Las figuras con menos estrellas repiten la última. */
    const meta = (c: Categoria, i: number) => { const p = FIGURAS[c].puntos; return p[Math.min(i, p.length - 1)]; };

    mando.tocar = (x, y) => {
      let mejor: Estrella | null = null, menor = Infinity;
      for (const e of estrellas.values()) {
        if (e.vista !== cuadro || e.indice < 0 || e.alfa < 0.25 || !pose) continue;
        // La del frente se toca en todo su dibujo.
        const d = e.cerca < 0.5 ? Math.max(0, Math.hypot(x - e.x, y - e.y - pose.r) - pose.r * 1.1) : Math.hypot(x - e.x, y - e.y);
        if (d < 34 && d < menor) { mejor = e; menor = d; }
      }
      return mejor && mejor.indice;
    };

    const hilo: Celebracion = {
      fuerza: 0.5,
      conPlanetas: false,
      avance: 1,
      desvio: [0, 0],
      ajustar(c, densidad) {
        comp = c;
        sitio = disponer(c);
        uTamano.value.set(c.ancho, c.alto);
        uPixel.value = densidad;
        uU.value = Math.max(c.u, 0.75);
        // Todo empieza en el corazón de estrellas de Inicio.
        uRio.uCorazon.value.set(c.constelacion.x, c.constelacion.y, c.constelacion.r);
        pose ??= { ...sitio.viaje };
      },
      dibujar(dtReal, pintarCielo) {
        if (!comp || !sitio || !pose) return;
        const dt = Math.min(dtReal, 0.05);
        const hacia = (ritmo: number) => 1 - Math.exp(-dt * ritmo);
        t += dt;
        cuadro++;
        uTiempo.value = t;
        const { vista, momentos, pos, abierto, taller } = mando;
        if (momentos !== deQuien) repartir(momentos);
        const n = momentos.length, { u } = comp;
        // El corazón espera a que lleguen los momentos para volverse hilo.
        llegada = Math.min(1, llegada + dt / LLEGADA * (n || llegada > 0.12 || t > 2.5 ? 1 : 0.2));
        const formado = desdeInicio ? suave(llegada, 0.02, 0.8) : suave(llegada, 0.2, 0.9);

        const fin = abierto || taller?.id ? sitio.leer : sitio[vista];
        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] += (fin[k] - pose[k]) * hacia(2.8);
        atenua += ((taller ? 0.22 : 1) - atenua) * hacia(3);
        const camaraEn = lugarDe(pos), [cx, cy] = curva(camaraEn);
        const ondaY = pose.onda * 0.42;
        const profundidad = (s: number) => 1 + (s - camaraEn) * HONDO;
        const ubicar = (s: number) => {
          const z = Math.max(profundidad(s), 0.05), [wx, wy] = curva(s);
          return [pose!.fx + (pose!.x - pose!.fx + (wx - cx) * pose!.onda) / z, pose!.fy + (pose!.y - pose!.fy + (wy - cy) * ondaY) / z, z] as const;
        };
        const luzHilo = pose.brillo * atenua;
        // El hilo se apaga donde hay texto. Se mueve de a poco al cambiar de vista.
        const conTexto = sitio.texto && vista === 'viaje' && !abierto ? sitio.texto : -400;
        orilla += (conTexto - orilla) * hacia(4);
        const despejado = (x: number) => suave(x, orilla - 140, orilla + 40);
        uRio.uTexto.value = orilla;

        uRio.uFrente.value.set(pose.x, pose.y);
        uRio.uFuga.value.set(pose.fx, pose.fy);
        uRio.uOnda.value.set(pose.onda, ondaY);
        uRio.uRadio.value = pose.onda * 0.62;
        uRio.uCamara.value = camaraEn;
        uRio.uAlfa.value = luzHilo * (desdeInicio ? 1 : suave(llegada, 0, 0.25));
        uRio.uForma.value = formado;

        fondo.empezar();
        frente.empezar();

        /* El hilo, más allá del primer momento, se apaga. */
        if (n && formado > 0.5) {
          let antes = ubicar(camaraEn - ATRAS);
          for (let i = 1; i <= TRAMOS; i++) {
            const s = camaraEn - ATRAS + (i / TRAMOS) ** 1.6 * 34;
            const p = ubicar(s), z = p[2];
            const alfa = 0.42 * luzHilo * suave(formado, 0.5, 1) * suave(z, 0.3, 1.1) * (1 - suave(z, 4.5, 9)) * (1 - suave(s, 0.05, 1.4)) * despejado(p[0]);
            fondo.trazo(antes[0], antes[1], p[0], p[1], Math.max(1.6, (3.4 * uU.value) / Math.sqrt(z)), [1, 0.78, 0.62], alfa);
            antes = p;
          }
        }

        /* Años */
        const usados = new Set<string>();
        for (const { s, anio } of cruces) {
          const [x, y, z] = ubicar(s);
          const alfa = luzHilo * suave(formado, 0.6, 1) * suave(z, 0.25, 0.9) * (1 - suave(z, 4.5, 8));
          if (alfa < 0.01) continue;
          usados.add(anio);
          const r = (comp.vertical ? 118 : 215) * u / z;
          fondo.punto(x, y, r / 0.92, Clase.Aro, [1, 0.8, 0.62], alfa * 0.75, t * 0.3 + s);
          const a = numeroDe(anio), medio = Math.max(r * 0.42, 24);
          const alto = y - r - medio * 0.42;
          a.u.uLugar.value.set(x, alto, medio, medio / 2);
          // No pasa por encima de la barra superior.
          a.u.uAlfa.value = alfa * 0.95 * suave(alto, 66, 104);
        }
        anios.forEach((a, clave) => { a.malla.visible = usados.has(clave); });

        /* La estrella nueva deja el taller y toma su lugar en el hilo. */
        if (mando.nacido) {
          const nueva = estrellas.get('nueva');
          if (nueva) { estrellas.delete('nueva'); estrellas.set(mando.nacido, nueva); }
          mando.nacido = '';
        }

        function dibujarEstrella(clave: string, m: Momento | null, indice: number) {
          const suTaller = taller && (m ? taller.id === m.id : !taller.id) ? taller : null;
          const previa = estrellas.get(clave);
          const categoria = suTaller?.categoria ?? m?.category ?? previa!.categoria, intensidad = suTaller?.intensidad ?? m?.intensity ?? 'normal';
          const e = previa ?? crearEstrella(clave, categoria, intensidad);
          e.vista = cuadro;
          e.indice = indice;
          const cerca = m ? Math.abs(indice - pos) : 9;
          e.cerca = cerca;
          const abierta = !!m && abierto === m.id;
          // La que se creaba y no se guardó se apaga donde estaba.
          const abandonada = !m && !suTaller;
          e.presencia = Math.max(0, Math.min(1, e.presencia + dt * (abandonada ? -2.6 : 1.6)));
          e.taller = !m ? 1 : Math.max(0, Math.min(1, e.taller + (suTaller ? dt / 0.8 : -dt / 1.3)));
          if (m && mando.borrado === m.id) e.deshace = Math.min(1, e.deshace + dt / 1.3);
          if (e.categoria !== categoria) { e.categoria = categoria; e.trazos = 0; }
          const cambia = hacia(4);
          for (let i = 0; i < PUNTOS; i++) {
            const [x, y] = meta(categoria, i);
            e.puntos[i * 2] += (x - e.puntos[i * 2]) * cambia;
            e.puntos[i * 2 + 1] += (y - e.puntos[i * 2 + 1]) * cambia;
          }
          tonoDe(categoria).forEach((c, i) => { e.tono[i] += (c - e.tono[i]) * cambia; });
          e.tam += (TAMANO[intensidad] - e.tam) * cambia;
          e.aro += ((intensidad === 'vhigh' ? 1 : 0) - e.aro) * cambia;
          const despliega = !!suTaller || abierta || (cerca < 0.42 && !taller && vista === 'viaje' && formado > 0.85);
          e.forma = Math.max(0, Math.min(1, e.forma + (despliega ? dt / 0.9 : -dt / 0.45)));
          e.trazos = Math.max(0, Math.min(1, e.trazos + (despliega && e.forma > 0.6 ? dt / 1.1 : -dt / 0.3)));

          /* En el hilo la estrella queda sobre él y su dibujo cuelga de ella. En el taller manda el centro del dibujo. */
          const forma = suave(e.forma), enTaller = suave(e.taller);
          let x = 0, y = 0, z = 1, alfa = 0;
          if (m) {
            const foco0 = 1 - suave(cerca, 0.3, 0.9);
            [x, y, z] = ubicar(lugares[indice]);
            alfa = suave(z, 0.4, 0.86) * (1 - suave(z, 6, 10)) * suave(formado, 0.45, 0.95) * mezclar(despejado(x), 1, foco0);
          }
          if (enTaller >= 1 || !m) z = 1;
          let r = pose!.r / z;
          const crece = suTaller && !m ? 0.62 + 0.38 * suave(suTaller.crece) : 1;
          const { taller: st } = sitio!;
          r = mezclar(r, st.r * crece, enTaller);
          const giro = Math.sin(t * 0.35 + indice) * 0.035 * forma, co = Math.cos(giro), se = Math.sin(giro);
          const px = e.puntos[0], py = e.puntos[1];
          if (enTaller) { x = mezclar(x, st.x + px * r, enTaller); y = mezclar(y, st.y + py * r, enTaller); }
          const suyo = Math.max(enTaller, abierta ? 1 : 0);
          alfa = mezclar(alfa * mezclar(luzHilo, 1, abierta ? 1 : 0), 1, enTaller) * suave(e.presencia) * (1 - suave(e.deshace, 0.25, 1));
          e.x = x; e.y = y; e.alfa = alfa;
          if (alfa < 0.004) return;

          const capa = suyo > 0.5 || (m && mando.borrado === m.id) ? frente : fondo;
          const foco = Math.max(forma, 1 - suave(cerca, 0, 1.2));
          const late = 1 + 0.05 * Math.sin(t * 1.5 + indice * 1.7);
          const escala = mezclar(1 / z ** 0.75, enTaller || abierta ? r / (sitio!.viaje.r || 1) : 1, suyo);
          const tam = Math.max(e.tam * u * escala * mezclar(0.72, 1, foco) * late, 20 * uU.value * (e.tam / 118));
          const lugarPunto = (i: number) => {
            // Al borrarlo, cada estrella se va por su lado.
            const huye = e.deshace ** 1.5 * (0.6 + ((i * 37) % 10) / 8), rumbo = i * 2.4;
            const dx = (e.puntos[i * 2] - px) * forma + Math.cos(rumbo) * huye, dy = (e.puntos[i * 2 + 1] - py) * forma + Math.sin(rumbo) * huye;
            return [x + (dx * co - dy * se) * r, y + (dx * se + dy * co) * r] as const;
          };
          if (foco > 0.02) capa.punto(x - px * r * 0.6, y + (0.1 - py) * r * 0.8 * forma, r * 2.3, Clase.Brillo, e.tono, alfa * 0.17 * foco * (1 + e.aro * 0.4));
          const { puntos, lineas } = FIGURAS[e.categoria];
          if (e.trazos > 0.001) {
            lineas.forEach(([a, b], k) => {
              // Los trazos se dibujan uno tras otro.
              const va = suave(e.trazos * (lineas.length + 3) - k, 0, 4);
              if (va <= 0) return;
              const [x1, y1] = lugarPunto(a), [x2, y2] = lugarPunto(b);
              capa.trazo(x1, y1, mezclar(x1, x2, va), mezclar(y1, y2, va), Math.max(1.5, 2.5 * uU.value), e.tono, alfa * 0.62 * va * (1 - suave(e.deshace, 0, 0.3)));
            });
          }
          if (forma > 0.02) {
            for (let i = 1; i < puntos.length; i++) {
              const [sx, sy] = lugarPunto(i);
              capa.punto(sx, sy, Math.max(24, (30 + ((i * 7) % 5) * 5) * Math.max(u * escala, 0.7)) * (0.9 + 0.12 * Math.sin(t * 1.9 + i * 2.1)), Clase.Estrella, e.tono, alfa * forma * 0.95);
            }
          }
          const [mx, my] = lugarPunto(0);
          capa.punto(mx, my, tam, Clase.Estrella, e.tono, alfa);
          if (e.aro > 0.02) {
            // Los muy especiales llevan un aro que respira.
            const latido = (t * 0.32 + indice * 0.17) % 1;
            capa.punto(mx, my, tam * 0.19, Clase.Aro, e.tono, alfa * 0.7 * e.aro, t * 0.5);
            capa.punto(mx, my, tam * mezclar(0.19, 0.42, latido), Clase.Aro, e.tono, alfa * 0.4 * e.aro * foco * (1 - latido), 1);
          }
          if (mando.destello.id && mando.destello.id === m?.id) {
            const edad = (performance.now() - mando.destello.inicio) / 1000;
            if (edad < 0.1) uEstallido.uOrigen.value.set(x - px * r * forma, y - py * r * forma);
            uEstallido.uAlcance.value = comp!.vertical ? comp!.ancho * 0.6 : comp!.alto * 0.5;
          }
        }
        // De lejos a cerca, y solo las que alcanzan a verse.
        for (let i = n - 1; i >= 0; i--) {
          const z = profundidad(lugares[i]);
          if ((z > 0.3 && z < 10) || estrellas.get(momentos[i].id)?.taller || taller?.id === momentos[i].id) dibujarEstrella(momentos[i].id, momentos[i], i);
        }
        if ((taller && !taller.id) || (estrellas.get('nueva')?.presencia ?? 0) > 0) dibujarEstrella('nueva', null, -1);
        estrellas.forEach((e, clave) => { if (e.vista < cuadro - 30) estrellas.delete(clave); });
        fondo.terminar();
        frente.terminar();

        /* Fechas junto a las próximas estrellas */
        const puestos: [number, number][] = [];
        let k = 0;
        const conRotulos = vista === 'viaje' && !abierto && !taller && llegada >= 1;
        for (let i = Math.max(0, Math.round(pos)) + 1; conRotulos && i < n && k < mando.rotulos.length; i++) {
          const e = estrellas.get(momentos[i].id);
          if (!e || e.vista !== cuadro) break;
          const z = profundidad(lugares[i]), y = e.y + 14 + (e.tam * u * (0.1 + e.aro * 0.13)) / z ** 0.75;
          if (z > 4.5) break;
          const libre = e.x > sitio.texto + 40 && e.x < comp.ancho - 40 && Math.abs(i - pos) > 0.6
            && puestos.every(([px, py]) => Math.abs(px - e.x) > 78 || Math.abs(py - y) > 26) && Math.hypot(e.x - pose.x, (y + 8 - pose.y) * 1.6) > 74 && !(Math.abs(e.x - pose.x) < pose.r + 40 && y > pose.y - 26);
          if (!libre) continue;
          puestos.push([e.x, y]);
          const el = mando.rotulos[k++], texto = diaYMes(momentos[i].date);
          if (el.textContent !== texto) el.textContent = texto;
          el.style.transform = `translate(${e.x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
          el.style.opacity = String(Math.min(1, Math.max(0, e.alfa * 1.3 * (1 - suave(z, 3, 4.5)) * suave(Math.abs(i - pos), 0.6, 0.95))));
        }
        for (; k < mando.rotulos.length; k++) mando.rotulos[k].style.opacity = '0';

        uEstallido.uEdad.value = mando.destello.id ? (performance.now() - mando.destello.inicio) / 1000 : 9;
        estallido.visible = uEstallido.uEdad.value > 0 && uEstallido.uEdad.value < 2.6;

        velo += ((abierto || taller?.id ? 0.5 : vista === 'lista' ? 0.35 : taller ? (comp.vertical ? 0.6 : 0.2) : 0) - velo) * hacia(3);
        uVelo.uAlfa.value = velo;
        telon.visible = velo > 0.01;

        hilo.fuerza = abierto || vista === 'lista' ? 0.36 : taller ? 0.42 : 0.56;
        hilo.desvio = [curva(camaraEn)[0] * 0.05, camaraEn * 0.012];

        pintarCielo();
        renderer.render(escena, camara);
      },
      destruir() {
        destruido = true;
        mando.tocar = null;
        anios.forEach(a => a.textura.dispose());
        escena.traverse(o => {
          if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); o.material.dispose(); }
        });
        geoAnio.dispose();
      },
    };
    return hilo;
  };
}
