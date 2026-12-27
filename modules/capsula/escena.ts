import { Camera, Mesh, type Object3D, Points, Scene, Vector2, Vector3, Vector4 } from 'three';
import { COUPLE } from '@/lib/constants';
import { ESTALLIDO_VERT } from '@/modules/cartas/sombreadores';
import { PLANO, cuerpo, geometria, luz } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { PANTALLA_VERT } from '@/modules/cielo/sombreadores';
import { mezclar, suave } from '@/modules/galeria/disposicion';
import { ANILLO_VERT, PUNTO_FRAG } from '@/modules/galeria/sombreadores';
import { luzDe, otraPersona, puedeAbrir } from './estado';
import { diaCorto } from './fechas';
import { mando } from './mando';
import { ECLIPSE_FRAG, ECLIPSE_VERT, ENTRA_VERT } from './sombreadores';
import type { Capsula, Para } from './types';

/** Segundos que tarda en formarse la órbita. */
const LLEGADA = 2.2;
/** Vecinas que se ven a cada lado. */
const ALCANCE = 4;
const ROSA = [1, 0.62, 0.55] as const;
const ORO = [1, 0.8, 0.5] as const;
const MALVA = [0.86, 0.68, 0.96] as const;
const CREMA = [1, 0.93, 0.8] as const;
const al = Math.random;

type Color = readonly [number, number, number];

interface Pose {
  /** Centro del eclipse del frente. */
  x: number; y: number;
  /** Radios de la órbita, que queda detrás y arriba del frente. */
  rx: number; ry: number;
  r: number;
  brillo: number;
}
interface Eclipse {
  malla: Mesh;
  u: Record<string, { value: number }> & { uLugar: { value: Vector3 }; uTono: { value: Vector3 } };
  /** De 0 a 1: está en el taller, se ve por dentro, se deshace y presencia. */
  taller: number;
  abierta: number;
  deshace: number;
  presencia: number;
  vista: number;
  x: number; y: number; r: number; alfa: number; indice: number; d: number;
}

/** Dónde va la órbita en cada vista. app/globals.css repite estas medidas. */
function disponer({ ancho, alto, vertical, u, ox, oy, eclipse }: Composicion) {
  const en = (x: number, y: number, rx: number, ry: number, r: number, brillo = 1): Pose => ({ x: ox + x * u, y: oy + y * u, rx: rx * u, ry: ry * u, r: r * u, brillo });
  return {
    orbita: vertical ? en(206, 352, 172, 78, 92) : en(1010, 440, 350, 118, 150),
    lista: vertical ? en(372, 190, 120, 60, 50, 0.14) : en(1270, 430, 210, 120, 88, 0.7),
    /** De donde viene desde Inicio. */
    inicio: { x: eclipse.x, y: eclipse.y, r: eclipse.r, rx: 350 * u, ry: 118 * u, brillo: 1 },
    /** Por dentro: la luz queda arriba o a un lado de la lectura. */
    leer: vertical ? { x: ancho * 0.5, y: 84 + alto * 0.062, r: Math.min(alto * 0.055, 46) } : { x: ancho * 0.25, y: alto * 0.47, r: 150 * u },
    taller: vertical ? { x: ancho * 0.5, y: 76 + Math.min(alto * 0.07, 60), r: Math.min(alto * 0.052, 42) } : { x: ox + 1090 * u, y: oy + 410 * u, r: 158 * u },
    /** Desde aquí hacia la izquierda hay texto. */
    texto: vertical ? -400 : ox + 610 * u,
  };
}

/** Rosado si la guardó Sarai, dorado si fue Ricardo; las que son para los dos o para sí llevan un tono malva o crema. */
function tonoDe(para: Para, autor: string): Color {
  if (para === 'ambos') return MALVA;
  if (para === 'mi') return CREMA;
  return autor === COUPLE.name1 ? ROSA : ORO;
}
const suerteDe = (id: string) => (parseInt(id.slice(0, 6), 16) % 997) / 997 || 0.37;

/** Las cápsulas dentro del cielo: una órbita de eclipses que guardan su luz hasta el momento de abrirse. */
export function crearOrbita() {
  return ({ renderer, movil, desdeInicio }: Prestado): Celebracion => {
    const escena = new Scene();
    const camara = new Camera();
    const uTamano = { value: new Vector2(1, 1) }, uPixel = { value: 1 }, uU = { value: 1 }, uTiempo = { value: 0 };
    const agregar = <T extends Object3D>(o: T, orden: number) => { o.frustumCulled = false; o.renderOrder = orden; escena.add(o); return o; };
    let sitio: ReturnType<typeof disponer> | null = null;
    let comp: Composicion | null = null;
    let pose: Pose | null = null;
    let t = 0, cuadro = 0, llegada = 0, velo = 0, atenua = 1, espera = 0, nacidaEn = 0;

    /* ── Polvo de la órbita ── */
    const cantidad = movil ? 420 : 1000;
    const lugares = new Float32Array(cantidad * 3), tonos = new Float32Array(cantidad * 4);
    for (let i = 0; i < cantidad; i++) {
      const cerca = al() < 0.72;
      lugares.set([al() * 6.283, 1 + (al() - 0.5) * (cerca ? 0.025 : 0.24), 1.1 + al() ** 6 * 6], i * 3);
      tonos.set([...(al() < 0.45 ? ROSA : al() < 0.6 ? ORO : CREMA), (cerca ? 0.35 : 0.12) + al() * 0.35], i * 4);
    }
    const uPolvo = { uTamano, uPixel, uU, uAnillo: { value: new Vector4() }, uInclina: { value: 0 }, uVuelta: { value: 0 }, uAbre: { value: 1 }, uAlfa: { value: 0 }, uCara: { value: 0 }, uAvance: { value: -1 } };
    agregar(new Points(geometria({ position: [lugares, 3], tono: [tonos, 4] }), luz(ANILLO_VERT, PUNTO_FRAG, uPolvo)), 5);

    const uVelo = { uAlfa: { value: 0 } };
    const telon = agregar(new Mesh(PLANO(), cuerpo(PANTALLA_VERT, 'uniform float uAlfa; void main() { gl_FragColor = vec4(vec3(0.02, 0.014, 0.028) * uAlfa, uAlfa); }', uVelo)), 200);

    /* ── Estallido y lo que entra ── */
    const chispas = movil ? 320 : 760;
    const puntosE = new Float32Array(chispas * 3), tonosE = new Float32Array(chispas * 4);
    for (let i = 0; i < chispas; i++) {
      puntosE.set([al() * 6.283, al() ** 0.7, 1.4 + al() ** 5 * 11], i * 3);
      tonosE.set([...(al() < 0.35 ? ROSA : al() < 0.6 ? ORO : CREMA), 0.4 + al() * 0.6], i * 4);
    }
    const uEstallido = { uTamano, uPixel, uU, uOrigen: { value: new Vector2() }, uEdad: { value: 9 }, uAlcance: { value: 1 } };
    const estallido = agregar(new Points(geometria({ position: [puntosE, 3], tono: [tonosE, 4] }), luz(ESTALLIDO_VERT, PUNTO_FRAG, uEstallido)), 260);
    const gotas = 130;
    const puntosG = new Float32Array(gotas * 3), tonosG = new Float32Array(gotas * 4);
    for (let i = 0; i < gotas; i++) {
      puntosG.set([al() * 6.283, al(), 1.6 + al() ** 4 * 7], i * 3);
      tonosG.set([...(al() < 0.4 ? ROSA : CREMA), al()], i * 4);
    }
    const uEntra = { uTamano, uPixel, uU, uLugar: { value: new Vector3() }, uEdad: { value: 9 } };
    const entra = agregar(new Points(geometria({ position: [puntosG, 3], tono: [tonosG, 4] }), luz(ENTRA_VERT, PUNTO_FRAG, uEntra)), 261);

    /* ── Eclipses ── */
    const eclipses = new Map<string, Eclipse>();
    const plano = PLANO();
    function crearEclipse(clave: string, abre: number): Eclipse {
      const u = {
        uTamano, uTiempo, uLugar: { value: new Vector3() }, uTono: { value: new Vector3(...ORO) }, uAlfa: { value: 0 }, uSuerte: { value: clave.includes('-') ? suerteDe(clave) : 0.37 },
        uLuz: { value: 0.15 }, uAnular: { value: 0 }, uAbre: { value: abre }, uCarga: { value: 0 },
      };
      const e: Eclipse = {
        malla: agregar(new Mesh(plano, cuerpo(ECLIPSE_VERT, ECLIPSE_FRAG, u)), 50), u: u as unknown as Eclipse['u'],
        taller: 0, abierta: 0, deshace: 0, presencia: 0, vista: 0, x: 0, y: 0, r: 0, alfa: 0, indice: -1, d: 9,
      };
      eclipses.set(clave, e);
      return e;
    }
    function quitar(clave: string, e: Eclipse) {
      escena.remove(e.malla);
      (e.malla.material as { dispose(): void }).dispose();
      eclipses.delete(clave);
    }

    mando.tocar = (x, y) => {
      let mejor: Eclipse | null = null, menor = Infinity;
      for (const e of eclipses.values()) {
        if (e.vista !== cuadro || e.indice < 0 || e.alfa < 0.25) continue;
        const d = Math.hypot(x - e.x, y - e.y);
        if (d < Math.max(e.r * 1.2, 30) && d < menor) { mejor = e; menor = d; }
      }
      return mejor && mejor.indice;
    };

    const orbita: Celebracion = {
      fuerza: 0.5,
      conPlanetas: false,
      avance: 5,
      desvio: [0, 0],
      ajustar(c, densidad) {
        comp = c;
        sitio = disponer(c);
        uTamano.value.set(c.ancho, c.alto);
        uPixel.value = densidad;
        uU.value = Math.max(c.u, 0.75);
        pose ??= { ...(desdeInicio ? sitio.inicio : sitio.orbita) };
      },
      dibujar(dtReal, pintarCielo) {
        if (!comp || !sitio || !pose) return;
        const dt = Math.min(dtReal, 0.05);
        const hacia = (ritmo: number) => 1 - Math.exp(-dt * ritmo);
        t += dt;
        cuadro++;
        uTiempo.value = t;
        const s = sitio, { yo, vista, pos, abierta, taller, carga } = mando, ahora = Date.now();
        const lista = mando.capsulas ?? [], n = lista.length;
        llegada = Math.min(1, llegada + dt / LLEGADA);
        const formado = suave(llegada, 0.1, 0.9);

        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] += (s[vista][k] - pose[k]) * hacia(desdeInicio && llegada < 1 ? 1.9 : 3);
        // Lo demás se apaga para leer o preparar.
        atenua += ((abierta || taller ? 0 : 1) - atenua) * hacia(3.4);
        const fondo = pose.brillo * mezclar(0.12, 1, atenua);
        const paso = comp.vertical ? 0.86 : 0.72;
        const despejado = (x: number) => (vista === 'orbita' ? suave(x, s.texto - 60, s.texto + 90) : 1);

        uPolvo.uAnillo.value.set(pose.x, pose.y - pose.ry, pose.rx, pose.ry);
        uPolvo.uVuelta.value = pos * paso + t * 0.012;
        uPolvo.uAbre.value = mezclar(0.4, 1, formado);
        uPolvo.uAlfa.value = 0.6 * fondo * formado;

        if (mando.nacida) {
          const nueva = eclipses.get('nueva');
          if (nueva) { eclipses.delete('nueva'); eclipses.set(mando.nacida, nueva); nacidaEn = t; }
          mando.nacida = '';
        }

        function dibujarEclipse(clave: string, c: Capsula | null, indice: number) {
          const enTaller = clave === 'nueva' && !!taller;
          const fija = clave === 'fija';
          const abierto = !!c?.abierta_en;
          const e = eclipses.get(clave) ?? crearEclipse(clave, abierto ? 1 : enTaller ? 0.4 : 0);
          const { u } = e;
          e.vista = cuadro;
          e.indice = indice;
          const d = (e.d = c ? indice - pos : 0);
          const porDentro = !!c && abierta === c.id;
          const seVa = (clave === 'nueva' && !taller) || (fija && (mando.capsulas !== null && n > 0 || !!taller));
          e.presencia = Math.max(0, Math.min(1, e.presencia + dt * (seVa ? -2.4 : fija ? 0.9 : 1.5)));
          e.taller = clave === 'nueva' ? 1 : Math.max(0, e.taller - (t - nacidaEn > 0.9 ? dt / 1.2 : 0));
          e.abierta = Math.max(0, Math.min(1, e.abierta + (porDentro ? dt / 1.1 : -dt / 0.8)));
          if (c && mando.borrada === c.id) e.deshace = Math.min(1, e.deshace + dt / 1.1);

          /* Lugar en la órbita */
          const angulo = Math.max(-2.9, Math.min(2.9, d * paso)), cerca = (Math.cos(angulo) + 1) / 2, foco = 1 - suave(Math.abs(d), 0, 1);
          const flota = Math.sin(t * 0.5 + indice * 2.1) * 3 * uU.value;
          let x = pose!.x + Math.sin(angulo) * pose!.rx * mezclar(0.5, 1, formado);
          let y = pose!.y - (1 - Math.cos(angulo)) * pose!.ry + flota;
          let r = pose!.r * (mezclar(0.13, 0.4, cerca) + 0.6 * foco) * (c ? mezclar(foco > 0.5 ? 1 : 0.3, 1, formado) : 1);
          let alfa = (1 - suave(Math.abs(d), ALCANCE - 0.9, ALCANCE)) * mezclar(despejado(x), 1, foco) * mezclar(0.75, 1, cerca) * (porDentro ? pose!.brillo : fondo);
          if (c && foco < 0.5) alfa *= suave(formado, 0.3, 1);

          /* En el taller y por dentro tiene otro sitio */
          const aTaller = suave(e.taller), aLeer = suave(e.abierta);
          x = mezclar(mezclar(x, s.taller.x, aTaller), s.leer.x, aLeer);
          y = mezclar(mezclar(y, s.taller.y, aTaller), s.leer.y, aLeer);
          r = mezclar(mezclar(r, s.taller.r, aTaller), s.leer.r, aLeer);
          alfa = mezclar(alfa, 1, Math.max(aTaller, aLeer)) * suave(e.presencia) * (1 - suave(e.deshace, 0.1, 0.9));

          /* Su luz */
          const suya = c && c.de !== yo.id ? otraPersona(yo.nombre) : yo.nombre;
          const para = enTaller ? taller!.para : c?.para ?? 'otra';
          const tono = clave === 'fija' ? ORO : tonoDe(para, suya);
          const color = u.uTono.value, ct = hacia(4);
          if (e.presencia < 0.1) color.set(...tono);
          else color.set(color.x + (tono[0] - color.x) * ct, color.y + (tono[1] - color.y) * ct, color.z + (tono[2] - color.z) * ct);
          const lista1 = !!c && puedeAbrir(c, yo.id, ahora);
          const late = lista1 ? 0.12 * Math.sin(t * 2.1 + indice) : 0;
          const meta = enTaller ? 0.25 + 0.7 * taller!.lleno : c ? luzDe(c, ahora) + late : 0.4;
          u.uLuz.value += (meta - u.uLuz.value) * hacia(3);
          u.uAnular.value += ((enTaller ? (taller!.momento ? 1 : 0) : c && !c.abre_en ? 1 : 0) - u.uAnular.value) * hacia(4);
          // En el taller el disco está corrido a medias: todavía se puede guardar algo adentro. Al sellarla, la cubre.
          const abre = abierto ? 1 : enTaller ? 0.4 : 0;
          u.uAbre.value += Math.sign(abre - u.uAbre.value) * Math.min(Math.abs(abre - u.uAbre.value), dt * (abierto ? 0.62 : 0.55));
          const suCarga = c && lista1 && Math.abs(d) < 0.5 ? carga : enTaller ? mando.voz * 0.55 : 0;
          u.uCarga.value += (suCarga - u.uCarga.value) * hacia(9);
          r *= 1 + 0.05 * u.uCarga.value + 0.012 * Math.sin(t * 1.4 + indice);
          const { uCarga: { value: tiembla } } = u;
          x += Math.sin(t * 61) * tiembla ** 3 * 2.4 * uU.value;

          Object.assign(e, { x, y, r, alfa });
          u.uLugar.value.set(x, y, Math.max(r, 1));
          u.uAlfa.value = alfa;
          e.malla.visible = alfa > 0.004 && r > 1;
          e.malla.renderOrder = aTaller > 0.02 || aLeer > 0.02 ? 240 : 50 + cerca * 50;

          if (c && mando.destello.id === c.id) {
            const edad = (performance.now() - mando.destello.inicio) / 1000;
            if (edad < 0.15) uEstallido.uOrigen.value.set(x, y);
            uEstallido.uAlcance.value = comp!.vertical ? comp!.ancho * 0.8 : comp!.alto * 0.75;
          }
          if (enTaller) uEntra.uLugar.value.set(x, y, r);
        }
        lista.forEach((c, i) => {
          if (Math.abs(i - pos) < ALCANCE || eclipses.get(c.id)?.taller || abierta === c.id) dibujarEclipse(c.id, c, i);
        });
        // Mientras llegan, o si todavía no hay ninguna, queda un eclipse solo.
        espera += dt;
        if (!n ? (mando.capsulas !== null || espera > 0.2 || desdeInicio) : eclipses.has('fija')) dibujarEclipse('fija', null, -1);
        if (taller || (eclipses.get('nueva')?.presencia ?? 0) > 0) dibujarEclipse('nueva', null, -1);
        eclipses.forEach((e, clave) => {
          if (e.vista === cuadro && (e.presencia > 0 || clave !== 'fija')) return;
          e.malla.visible = false;
          if (e.vista < cuadro - 30 || clave === 'fija') quitar(clave, e);
        });

        /* Nombres junto a las vecinas inmediatas */
        const puestos: [number, number][] = [];
        const vecinas = [...eclipses.values()].filter(e => e.vista === cuadro && e.indice >= 0 && lista[e.indice]).sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
        let k = 0;
        for (const e of vecinas) {
          if (k >= mando.rotulos.length || vista !== 'orbita' || abierta || taller || llegada < 1) break;
          const lejos = Math.abs(e.d);
          if (lejos < 0.55 || lejos > 1.5) continue;
          const y = e.y + e.r * 1.3 + 6;
          const libre = e.x > s.texto + 70 && e.x < comp.ancho - 44 && e.x > 44 && puestos.every(([px, py]) => Math.abs(px - e.x) > 120 || Math.abs(py - y) > 26)
            && Math.hypot(e.x - pose.x, y + 8 - pose.y) > pose.r * 1.32;
          if (!libre) continue;
          puestos.push([e.x, y]);
          const c = lista[e.indice], texto = c.abre_en ? (c.abierta_en ? c.titulo : diaCorto(c.abre_en)) : `Cuando ${c.momento}`;
          const el = mando.rotulos[k++];
          if (el.textContent !== texto) el.textContent = texto;
          // Un poco hacia afuera, lejos del resplandor del frente.
          const x = e.x + Math.sign(e.d) * e.r * 0.3;
          el.style.transform = `translate(${Math.max(52, Math.min(comp.ancho - 52, x)).toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
          el.style.opacity = String(Math.max(0, Math.min(1, e.alfa * 1.2 * suave(lejos, 0.55, 0.95) * (1 - suave(lejos, 1.05, 1.5)))));
        }
        for (; k < mando.rotulos.length; k++) mando.rotulos[k].style.opacity = '0';

        uEstallido.uEdad.value = mando.destello.id ? (performance.now() - mando.destello.inicio) / 1000 : 9;
        estallido.visible = uEstallido.uEdad.value > 0 && uEstallido.uEdad.value < 2.6;
        uEntra.uEdad.value = mando.entra ? (performance.now() - mando.entra) / 1000 : 9;
        entra.visible = !!taller && uEntra.uEdad.value < 2;

        velo += ((abierta ? 0.42 : vista === 'lista' && !taller ? 0.35 : taller ? (comp.vertical ? 0.5 : 0.15) : 0) - velo) * hacia(3);
        uVelo.uAlfa.value = velo;
        telon.visible = velo > 0.01;

        // La nebulosa se enciende con el sello a punto de romperse y con el estallido.
        const golpe = uEstallido.uEdad.value > 0 ? Math.exp(-uEstallido.uEdad.value * 1.6) : 0;
        orbita.fuerza = (abierta ? 0.42 : vista === 'lista' ? 0.36 : taller ? 0.44 : 0.52) + carga * 0.22 + golpe * 0.4;
        orbita.desvio = [pos * 0.03, 0];

        pintarCielo();
        renderer.render(escena, camara);
      },
      destruir() {
        mando.tocar = null;
        escena.traverse(o => {
          if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); o.material.dispose(); }
        });
        plano.dispose();
      },
    };
    return orbita;
  };
}
