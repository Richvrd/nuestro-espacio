import { Camera, Mesh, type Object3D, Points, Scene, type Texture, Vector2, Vector3, Vector4 } from 'three';
import { ESTALLIDO_VERT } from '@/modules/cartas/sombreadores';
import { PLANO, cuerpo, geometria, luz } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { PANTALLA_VERT } from '@/modules/cielo/sombreadores';
import { mezclar, suave } from '@/modules/galeria/disposicion';
import { FOTO_FRAG, FOTO_VERT, PUNTO_FRAG } from '@/modules/galeria/sombreadores';
import { crearAfiches } from './afiches';
import { brilloDe } from './estado';
import { mando } from './mando';
import { COLA_FRAG, COLA_VERT, GRANOS_VERT } from './sombreadores';
import type { Titulo } from './types';

/** Segundos que tardan en llegar. */
const LLEGADA = 2.4;
/** Vecinos que se ven a cada lado. */
const ALCANCE = 4;
const PROPORCION = 2 / 3;
const ORO = [1, 0.8, 0.5], CREMA = [1, 0.93, 0.8], ROSA = [1, 0.62, 0.55];
const al = Math.random;

interface Pose { x: number; y: number; h: number; dx: number; dy: number; brillo: number }
interface Cometa {
  afiche: Mesh;
  cola: Mesh;
  ua: Record<string, { value: number }> & { uFoto: { value: Texture | null }; uLugar: { value: Vector3 }; uTono: { value: Vector3 } };
  uc: Record<string, { value: number }> & { uCometa: { value: Vector4 }; uTono: { value: Vector3 } };
  presencia: number; abierta: number; deshace: number;
  vista: number; indice: number; x: number; y: number; h: number; alfa: number;
}

/** Dónde va cada cosa en cada vista. app/globals.css repite estas medidas. */
function disponer({ ancho, alto, vertical, u, ox, oy }: Composicion) {
  const en = (x: number, y: number, h: number, dx: number, dy: number, brillo = 1): Pose => ({ x: ox + x * u, y: oy + y * u, h: h * u, dx: dx * u, dy: dy * u, brillo });
  return {
    /* "dx" y "dy" son hasta dónde se alejan los que no están al frente. */
    cometas: vertical ? en(206, 326, 262, 310, -110) : en(872, 420, 410, 690, 350),
    lista: vertical ? en(372, 200, 120, 200, -80, 0.12) : en(1275, 440, 270, 260, 300, 0.75),
    panel: vertical ? en(206, 170, 120, 300, -60, 0.2) : en(1110, 420, 330, 400, 330, 0.8),
    /** De cerca: queda a un lado de la ficha. */
    leer: vertical ? { x: ancho * 0.5, y: 82 + alto * 0.12, h: alto * 0.22 } : { x: ancho * 0.25, y: alto * 0.5, h: Math.min(480 * u, alto * 0.62) },
    /** La cola se aleja siempre de este punto, como la de un cometa se aleja del sol. */
    sol: vertical ? { x: ox + 206 * u, y: oy + 820 * u } : { x: ox + 330 * u, y: oy + 440 * u },
    texto: vertical ? -400 : ox + 600 * u,
    lejos: 620 * u,
  };
}
const suerteDe = (id: string) => (parseInt(id.slice(0, 6), 16) % 997) / 997 || 0.37;

/** Las películas dentro del cielo: cada una es un cometa con su afiche, y su cola toma los colores de la imagen. */
export function crearCometas() {
  return ({ renderer, movil }: Prestado): Celebracion => {
    const escena = new Scene();
    const camara = new Camera();
    const uTamano = { value: new Vector2(1, 1) }, uPixel = { value: 1 }, uU = { value: 1 }, uTiempo = { value: 0 };
    const agregar = <T extends Object3D>(o: T, orden: number) => { o.frustumCulled = false; o.renderOrder = orden; escena.add(o); return o; };
    const afiches = crearAfiches(movil ? 342 : 500, movil ? 14 : 24);
    const plano = PLANO();
    let sitio: ReturnType<typeof disponer> | null = null;
    let comp: Composicion | null = null;
    let pose: Pose | null = null;
    let t = 0, cuadro = 0, llegada = 0, velo = 0, atenua = 1;

    const uVelo = { uAlfa: { value: 0 } };
    const telon = agregar(new Mesh(PLANO(), cuerpo(PANTALLA_VERT, 'uniform float uAlfa; void main() { gl_FragColor = vec4(vec3(0.02, 0.014, 0.028) * uAlfa, uAlfa); }', uVelo)), 200);

    /* ── Polvo: el que suelta el cometa del frente y el que salta de uno ── */
    const polvo = (cantidad: number, lugar: () => number[]) => {
      const p = new Float32Array(cantidad * 3), c = new Float32Array(cantidad * 4);
      for (let i = 0; i < cantidad; i++) {
        p.set(lugar(), i * 3);
        c.set([...(al() < 0.3 ? ROSA : al() < 0.55 ? ORO : CREMA), 0.3 + al() * 0.7], i * 4);
      }
      return geometria({ position: [p, 3], tono: [c, 4] });
    };
    const uGranos = { uTamano, uPixel, uU, uTiempo, uCometa: { value: new Vector4() }, uAncho: { value: 1 }, uAlfa: { value: 0 }, uTono: { value: new Vector3(1, 0.8, 0.6) } };
    const granos = agregar(new Points(polvo(movil ? 170 : 420, () => [al(), (al() + al() + al() - 1.5) * 1.1, 1.1 + al() ** 6 * 6]), luz(GRANOS_VERT, PUNTO_FRAG, uGranos)), 60);
    const uEstallido = { uTamano, uPixel, uU, uOrigen: { value: new Vector2() }, uEdad: { value: 9 }, uAlcance: { value: 1 } };
    const estallido = agregar(new Points(polvo(movil ? 320 : 760, () => [al() * 6.283, al() ** 0.7, 1.4 + al() ** 5 * 11]), luz(ESTALLIDO_VERT, PUNTO_FRAG, uEstallido)), 260);

    /* ── Cometas ── */
    const cometas = new Map<string, Cometa>();
    function crearCometa(clave: string): Cometa {
      const ua = {
        uTamano, uLugar: { value: new Vector3() }, uFoto: { value: null }, uRecorte: { value: new Vector2(1, 1) }, uTono: { value: new Vector3(...ORO) },
        uAspecto: { value: PROPORCION }, uGiro: { value: 0 }, uPerfil: { value: 0 }, uBorroso: { value: 0 }, uLuz: { value: 0.5 }, uHalo: { value: 0 }, uAlfa: { value: 0 }, uLuna: { value: 0 },
      };
      const uc = {
        uTamano, uTiempo, uCometa: { value: new Vector4() }, uAncho: { value: 1 }, uAlto: { value: 1 }, uAlfa: { value: 0 }, uSuerte: { value: suerteDe(clave) }, uTono: { value: new Vector3(...ORO) },
      };
      const c: Cometa = {
        cola: agregar(new Mesh(plano, luz(COLA_VERT, COLA_FRAG, uc)), 20), afiche: agregar(new Mesh(plano, cuerpo(FOTO_VERT, FOTO_FRAG, ua)), 100),
        ua: ua as unknown as Cometa['ua'], uc: uc as unknown as Cometa['uc'],
        presencia: 0, abierta: 0, deshace: 0, vista: 0, indice: -1, x: 0, y: 0, h: 0, alfa: 0,
      };
      cometas.set(clave, c);
      return c;
    }
    function quitar(clave: string, c: Cometa) {
      for (const m of [c.afiche, c.cola]) { escena.remove(m); (m.material as { dispose(): void }).dispose(); }
      cometas.delete(clave);
    }

    mando.tocar = (x, y) => {
      let mejor: Cometa | null = null;
      for (const c of cometas.values()) {
        if (c.vista !== cuadro || c.indice < 0 || c.alfa < 0.2) continue;
        const cabe = Math.abs(x - c.x) < Math.max(c.h * PROPORCION * 0.5, 24) && Math.abs(y - c.y) < Math.max(c.h * 0.5, 24);
        if (cabe && (!mejor || c.h > mejor.h)) mejor = c;
      }
      return mejor && mejor.indice;
    };

    const fiesta: Celebracion = {
      fuerza: 0.5,
      conPlanetas: false,
      avance: 2,
      desvio: [0, 0],
      ajustar(c, densidad) {
        comp = c;
        sitio = disponer(c);
        uTamano.value.set(c.ancho, c.alto);
        uPixel.value = densidad;
        uU.value = Math.max(c.u, 0.75);
        pose ??= { ...sitio.cometas };
      },
      dibujar(dtReal, pintarCielo) {
        if (!comp || !sitio || !pose) return;
        const dt = Math.min(dtReal, 0.05);
        const hacia = (ritmo: number) => 1 - Math.exp(-dt * ritmo);
        t += dt;
        cuadro++;
        uTiempo.value = t;
        const s = sitio, p = pose, { vista, pos, abierta, panel } = mando;
        const lista = mando.titulos ?? [], n = lista.length;
        if (n) llegada = Math.min(1, llegada + dt / LLEGADA);

        const meta = panel ? s.panel : s[vista];
        for (const k of Object.keys(p) as (keyof Pose)[]) p[k] += (meta[k] - p[k]) * hacia(3);
        atenua += ((abierta ? 0 : 1) - atenua) * hacia(3.4);
        const fondo = p.brillo * atenua;
        granos.visible = false;

        function dibujarCometa(tt: Titulo, i: number) {
          const c = cometas.get(tt.id) ?? crearCometa(tt.id);
          const { ua, uc } = c;
          c.vista = cuadro;
          c.indice = i;
          const porDentro = abierta === tt.id;
          c.presencia = Math.min(1, c.presencia + dt / 1.5);
          c.abierta = Math.max(0, Math.min(1, c.abierta + (porDentro ? dt / 1.1 : -dt / 0.8)));
          if (mando.borrada === tt.id) c.deshace = Math.min(1, c.deshace + dt / 1.1);

          /* Lugar en el recorrido */
          const d = i - pos;
          const lejos = Math.abs(d), va = 1 - 1 / (1 + lejos * 0.9), foco = 1 - suave(lejos, 0, 1);
          const flota = Math.sin(t * 0.55 + uc.uSuerte.value * 40) * 4 * uU.value;
          const lado = Math.sign(d);
          let x = p.x + (comp!.vertical ? lado : 1) * p.dx * va;
          let y = p.y + (comp!.vertical ? 1 : -lado) * p.dy * va + flota;
          let h = p.h / (1 + lejos * 0.95);
          let alfa = (1 - suave(lejos, ALCANCE - 0.9, ALCANCE)) * (porDentro ? p.brillo : fondo);
          if (vista === 'cometas' && !comp!.vertical && !panel) alfa *= mezclar(suave(x, s.texto - 60, s.texto + 90), 1, foco);
          const alX = x - s.sol.x, alY = y - s.sol.y;
          let angulo = Math.atan2(alY, alX);
          if (!comp!.vertical) angulo -= 0.14 * foco;

          /* Llega volando por su propia cola */
          const f = suave(c.presencia) * suave(llegada, Math.min(0.35, lejos * 0.1), Math.min(1, 0.7 + lejos * 0.1));
          x += Math.cos(angulo) * (1 - f) * s.lejos;
          y += Math.sin(angulo) * (1 - f) * s.lejos;
          h *= mezclar(0.35, 1, f);
          alfa *= suave(f, 0, 0.7) * (1 - suave(c.deshace, 0.1, 0.9));

          /* De cerca, a un lado de la ficha */
          const cerca = suave(c.abierta);
          x = mezclar(x, s.leer.x, cerca);
          y = mezclar(y, s.leer.y + flota * 0.6, cerca);
          h = mezclar(h, s.leer.h, cerca);
          alfa = mezclar(alfa, 1 - suave(c.deshace, 0.1, 0.9), cerca);
          angulo = mezclar(angulo, comp!.vertical ? -0.42 : -0.95, cerca);

          /* Luz */
          const a = afiches.pedir(tt);
          a.lista = Math.min(1, a.lista + (a.propia ? dt / 0.9 : 0));
          const brillo = mezclar(brilloDe(tt, mando.opiniones), 1, cerca * 0.6);
          ua.uFoto.value = a.textura;
          const ct = hacia(3), tono = uc.uTono.value;
          tono.set(tono.x + (a.tono[0] - tono.x) * ct, tono.y + (a.tono[1] - tono.y) * ct, tono.z + (a.tono[2] - tono.z) * ct);
          ua.uTono.value.copy(tono);
          // El del frente siempre se distingue, aunque esté por verse.
          const luzMeta = mezclar(0.3 + 0.6 * brillo, 0.72 + 0.28 * brillo, Math.max(foco, cerca)) * mezclar(0.75, 1, foco);
          ua.uLuz.value += (luzMeta - ua.uLuz.value) * hacia(4);
          ua.uBorroso.value = 0.05 * (1 - a.lista) * (tt.afiche ? 1 : 0) + 0.012 * suave(lejos, 1, 3.4) * (1 - cerca);
          ua.uHalo.value = mezclar(0.35, 1, brillo) * mezclar(0.6, 1, foco);
          ua.uGiro.value = Math.sin(t * 0.4 + uc.uSuerte.value * 20) * 0.02 + (comp!.vertical ? lado * va * 0.2 : -lado * va * 0.16) * (1 - cerca);
          ua.uPerfil.value = mezclar((comp!.vertical ? lado : -1) * va * 0.75, 0, cerca);
          ua.uLugar.value.set(x, y, Math.max(h, 1));
          ua.uAlfa.value = alfa;
          Object.assign(c, { x, y, h, alfa });
          c.afiche.visible = alfa > 0.004;
          c.afiche.renderOrder = cerca > 0.02 ? 242 : 100 - lejos * 8;

          const largo = h * mezclar(1.5, 3.3, brillo) * mezclar(1, comp!.vertical ? 1.1 : 1.25, Math.max(foco, cerca));
          uc.uCometa.value.set(x, y, angulo, largo);
          uc.uAncho.value = h * mezclar(0.5, 0.72, brillo);
          uc.uAlto.value = h;
          uc.uAlfa.value = alfa * mezclar(0.32, 1, brillo) * mezclar(0.8, 1, foco) * mezclar(1, 0.8, cerca);
          c.cola.visible = uc.uAlfa.value > 0.004;
          c.cola.renderOrder = cerca > 0.02 ? 240 : 20 - lejos;

          if (cerca > 0.02 || (foco > 0.5 && !abierta)) {
            granos.visible = true;
            granos.renderOrder = cerca > 0.02 ? 241 : 60;
            uGranos.uCometa.value.copy(uc.uCometa.value);
            uGranos.uAncho.value = uc.uAncho.value;
            uGranos.uTono.value.copy(tono);
            uGranos.uAlfa.value = uc.uAlfa.value * mezclar(suave(foco, 0.5, 0.9), 1, cerca);
          }
          if (mando.destello.id === tt.id) {
            const edad = (performance.now() - mando.destello.inicio) / 1000;
            if (edad < 0.15) uEstallido.uOrigen.value.set(x, y);
            uEstallido.uAlcance.value = comp!.vertical ? comp!.ancho * 0.8 : comp!.alto * 0.75;
          }
        }
        lista.forEach((x, i) => {
          if (Math.abs(i - pos) < ALCANCE || abierta === x.id) dibujarCometa(x, i);
        });
        cometas.forEach((c, clave) => {
          if (c.vista === cuadro) return;
          c.afiche.visible = c.cola.visible = false;
          c.indice = -1;
          if (c.vista < cuadro - 90) quitar(clave, c);
        });
        afiches.ordenar();

        uEstallido.uEdad.value = mando.destello.id ? (performance.now() - mando.destello.inicio) / 1000 : 9;
        estallido.visible = uEstallido.uEdad.value > 0 && uEstallido.uEdad.value < 2.6;
        velo += ((abierta ? 0.5 : panel ? (comp.vertical ? 0.6 : 0.2) : vista === 'lista' ? 0.35 : 0) - velo) * hacia(3);
        uVelo.uAlfa.value = velo;
        telon.visible = velo > 0.01;

        const golpe = uEstallido.uEdad.value > 0 ? Math.exp(-uEstallido.uEdad.value * 1.6) : 0;
        fiesta.fuerza = (abierta ? 0.4 : panel || vista === 'lista' ? 0.36 : 0.46) + golpe * 0.4;
        fiesta.desvio = [Math.min(pos, 60) * 0.02, 0];

        pintarCielo();
        renderer.render(escena, camara);
      },
      destruir() {
        mando.tocar = null;
        escena.traverse(o => {
          if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); o.material.dispose(); }
        });
        plano.dispose();
        afiches.destruir();
      },
    };
    return fiesta;
  };
}
