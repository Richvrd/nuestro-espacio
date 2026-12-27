import { Camera, Mesh, type Object3D, Points, Scene, type ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { COUPLE } from '@/lib/constants';
import { PLANO, cuerpo, geometria, luz, rgb } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { FLOR_FRAG, FLOR_VERT, LUCERO_FRAG, LUCERO_VERT, PANTALLA_VERT } from '@/modules/cielo/sombreadores';
import { mezclar, suave } from '@/modules/galeria/disposicion';
import { PUNTO_FRAG } from '@/modules/galeria/sombreadores';
import { PETALOS, daLaVuelta, indiceDe, mando } from './mando';
import { ESTALLIDO_VERT, PETALO_FRAG, PETALO_VERT, POLEN_VERT } from './sombreadores';
import { type Carta, animoDe } from './types';

/** Segundos que tarda la rosa en abrirse. */
const LLEGADA = 2.4;
const PASO = (Math.PI * 2) / PETALOS;

const ROSA = [1, 0.62, 0.55] as const;
const ORO = [1, 0.8, 0.5] as const;
const CREMA = [1, 0.93, 0.8] as const;
const al = Math.random;

interface Pose { x: number; y: number; r: number; brillo: number }
interface Petalo {
  u: ShaderMaterial['uniforms'];
  malla: Mesh;
  carta?: Carta;
  /** Dónde está en el recorrido; el entero más cercano a la posición es el frente. */
  lugar: number;
  /** De 0 a 1: capullo, volando para abrirse, deshecho y a la vista. */
  cierra: number;
  abre: number;
  deshace: number;
  presencia: number;
  vista: number;
}

/** Dónde va la rosa en cada vista. En la rosa coincide con la escena Cartas de Inicio; app/globals.css repite estas medidas. */
function disponer({ ancho, alto, vertical, u, ox, oy }: Composicion) {
  const en = (x: number, y: number, r: number, brillo = 1): Pose => ({ x: ox + x * u, y: oy + y * u, r: r * u, brillo });
  return {
    /** Hacia dónde apunta el pétalo del frente: a la izquierda, junto al texto, o hacia abajo en vertical. */
    frente: vertical ? Math.PI / 2 : Math.PI,
    rosa: vertical ? en(206, 306, 104) : en(1010, 424, 190),
    escribir: vertical ? { x: ancho * 0.5, y: 92, r: 46 * u, brillo: 0.9 } : en(1120, 424, 176),
    lista: vertical ? { x: ancho * 0.95, y: alto * 0.1, r: 96 * u, brillo: 0.35 } : { x: ancho * 0.96, y: alto * 0.62, r: 230 * u, brillo: 0.6 },
    leer: vertical ? { x: ancho * 0.5, y: alto * 0.16, r: 130 * u, brillo: 0.6 } : { x: ancho * 0.94, y: alto * 0.62, r: 240 * u, brillo: 0.7 },
  };
}

/** Las cartas dentro del cielo: la rosa nebular, con una carta en cada pétalo. */
export function crearRosa() {
  return ({ renderer, movil, rosa: mapaRosa, desdeInicio }: Prestado): Celebracion => {
    const escena = new Scene();
    const camara = new Camera();
    const uTamano = { value: new Vector2(1, 1) }, uPixel = { value: 1 }, uU = { value: 1 }, uTiempo = { value: 0 };
    const uAnimo = { value: new Vector3(...ROSA) };
    const agregar = <T extends Object3D>(o: T, orden: number) => { o.frustumCulled = false; o.renderOrder = orden; escena.add(o); return o; };
    let comp: Composicion | null = null;
    let sitio: ReturnType<typeof disponer> | null = null;
    let pose: Pose | null = null;
    let t = 0, cuadro = 0, llegada = 0, velo = 0;

    /* ── Rosa ── */
    const uRosa = { uTamano, uTiempo, uPuntero: { value: new Vector2() }, uMapa: { value: mapaRosa }, uLugar: { value: new Vector3() }, uAbre: { value: 0 } };
    const flor = agregar(new Mesh(PLANO(), cuerpo(FLOR_VERT, FLOR_FRAG, uRosa)), 40);

    /* ── Polen y estallido ── */
    const nube = (cantidad: number, punto: () => [number, number, number], alfa: () => number) => {
      const puntos: number[] = [], tonos: number[] = [];
      for (let i = 0; i < cantidad; i++) { puntos.push(...punto()); tonos.push(...(al() < 0.4 ? ROSA : al() < 0.6 ? ORO : CREMA), alfa()); }
      return geometria({ position: [new Float32Array(puntos), 3], tono: [new Float32Array(tonos), 4] });
    };
    const uPolen = { uTamano, uPixel, uU, uTiempo, uRosa: uRosa.uLugar, uAnimo, uVuelta: { value: 0 }, uAlfa: { value: 0 } };
    agregar(new Points(nube(movil ? 480 : 1300, () => [al() * 6.283, al(), 1 + al() ** 6 * 9], () => 0.15 + al() * 0.6), luz(POLEN_VERT, PUNTO_FRAG, uPolen)), 41);
    const uEstallido = { uTamano, uPixel, uU, uOrigen: { value: new Vector2() }, uEdad: { value: 9 }, uAlcance: { value: 1 } };
    const estallido = agregar(new Points(nube(movil ? 260 : 620, () => [al() * 6.283, al() ** 0.7, 1.4 + al() ** 5 * 11], () => 0.4 + al() * 0.6), luz(ESTALLIDO_VERT, PUNTO_FRAG, uEstallido)), 260);

    /* ── Lucero en la punta de lo que espera: un capullo sin leer o el pétalo que se escribe ── */
    const uLucero = { uTamano, uLugar: { value: new Vector3() }, uAlfa: { value: 0 } };
    const lucero = agregar(new Mesh(PLANO(), luz(LUCERO_VERT, LUCERO_FRAG, uLucero)), 45);

    const uVelo = { uAlfa: { value: 0 } };
    const telon = agregar(new Mesh(PLANO(), cuerpo(PANTALLA_VERT, 'uniform float uAlfa; void main() { gl_FragColor = vec4(vec3(0.02, 0.014, 0.028) * uAlfa, uAlfa); }', uVelo)), 240);

    /* ── Pétalos ── */
    const geoPetalo = PLANO();
    const petalos = new Map<string, Petalo>();
    const esCapullo = (c?: Carta) => !!c?.unread && c.to_name === mando.yo;

    function crearPetalo(clave: string, carta: Carta | undefined): Petalo {
      let suma = 0;
      for (const letra of clave) suma = (suma * 31 + letra.charCodeAt(0)) % 997;
      const u = {
        uTamano, uLugar: { value: new Vector4() }, uTono: { value: new Vector3() }, uAnimo: { value: new Vector3() }, uSuerte: { value: suma / 997 },
        uCierra: { value: 0 }, uVacio: { value: 0 }, uAbre: { value: 0 }, uLuz: { value: 1 }, uHalo: { value: 0 }, uAlfa: { value: 0 }, uDeshace: { value: 0 },
      };
      const p: Petalo = {
        u, malla: agregar(new Mesh(geoPetalo, cuerpo(PETALO_VERT, PETALO_FRAG, u)), 0), carta, lugar: 0,
        cierra: esCapullo(carta) ? 1 : 0, abre: 0, deshace: 0, presencia: llegada < 1 || !carta ? 1 : 0, vista: 0,
      };
      petalos.set(clave, p);
      return p;
    }
    function quitarPetalo(clave: string, p: Petalo) {
      escena.remove(p.malla);
      (p.malla.material as ShaderMaterial).dispose();
      petalos.delete(clave);
    }

    mando.tocar = (x, y) => {
      let mejor: Petalo | null = null;
      for (const p of petalos.values()) {
        if (p.vista !== cuadro || !p.carta || p.u.uAlfa.value < 0.3) continue;
        const { x: bx, y: by, z: a, w: largo } = p.u.uLugar.value as Vector4;
        const dx = (x - bx) / largo, dy = (y - by) / largo;
        const s = dx * Math.cos(a) + dy * Math.sin(a), lado = dy * Math.cos(a) - dx * Math.sin(a);
        if (s < 0.3 || s > 1.12 || Math.abs(lado) > 0.4) continue;
        if (!mejor || p.malla.renderOrder > mejor.malla.renderOrder) mejor = p;
      }
      return mejor && mejor.lugar;
    };

    const rosa: Celebracion = {
      fuerza: 0.5,
      conPlanetas: false,
      avance: 3,
      desvio: [0, 0],
      ajustar(c, densidad) {
        comp = c;
        sitio = disponer(c);
        uTamano.value.set(c.ancho, c.alto);
        uPixel.value = densidad;
        uU.value = Math.max(c.u, 0.75);
        // Desde Inicio la rosa ya está abierta; si no, se abre al llegar.
        pose ??= desdeInicio ? { ...c.rosa, brillo: 1 } : { ...sitio.rosa, r: sitio.rosa.r * 0.8 };
      },
      dibujar(dtReal, pintarCielo) {
        if (!comp || !sitio || !pose) return;
        const dt = Math.min(dtReal, 0.05);
        const hacia = (ritmo: number) => 1 - Math.exp(-dt * ritmo);
        t += dt;
        cuadro++;
        uTiempo.value = t;
        llegada = Math.min(1, llegada + dt / LLEGADA);
        const { vista, cartas, pos, abierta, escribe } = mando;
        const n = cartas.length;

        const fin = vista === 'escribir' ? sitio.escribir : abierta ? sitio.leer : sitio[vista];
        for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] += (fin[k] - pose[k]) * hacia(2.8);
        uRosa.uLugar.value.set(pose.x, pose.y, pose.r * 1.04);
        uRosa.uAbre.value = desdeInicio ? 1 : suave(llegada, 0, 0.85);
        uPolen.uAlfa.value = pose.brillo * suave(llegada, 0.2, 1);
        uPolen.uVuelta.value = -pos * PASO * 0.5;

        const delFrente = cartas[indiceDe(pos)];
        const animo = animoDe(delFrente?.mood ?? null);
        uAnimo.value.lerp(animo ? rgb(parseInt(animo.color.slice(1), 16)) : new Vector3(...ORO), hacia(2.5));

        /* Cada lugar de la corona lleva una carta o un pétalo que la espera */
        const nueva = escribe >= 0;
        uLucero.uAlfa.value = 0;
        const desde = Math.ceil(pos - PETALOS / 2 + 1e-4), hasta = Math.floor(pos + PETALOS / 2);
        for (let lugar = desde; lugar <= hasta; lugar++) {
          const escribiendo = nueva && lugar === -1;
          const i = escribiendo ? -1 : indiceDe(lugar);
          const carta = cartas[i];
          const clave = escribiendo ? 'nueva' : carta ? carta.id : `vacio${((lugar % PETALOS) + PETALOS) % PETALOS}`;
          const p = petalos.get(clave) ?? crearPetalo(clave, carta);
          p.carta = carta;
          p.lugar = lugar;
          p.vista = cuadro;
          const d = lugar - pos, cerca = Math.abs(d), foco = 1 - suave(cerca);
          const { u } = p;

          p.presencia = Math.min(1, p.presencia + dt * 2.5);
          p.cierra += ((esCapullo(carta) ? 1 : 0) - p.cierra) * hacia(2.4);
          // Un capullo primero florece y después vuela.
          const vuela = !!carta && abierta === carta.id && p.cierra < 0.14;
          p.abre = Math.max(0, Math.min(1, p.abre + (vuela ? dt / 0.75 : -dt / 0.6)));
          if (carta && carta.id === mando.borrada) p.deshace = Math.min(1, p.deshace + dt / 1.3);

          // La corona se despliega desde el frente.
          const crece = suave(llegada, 0.25 + cerca * 0.055, 0.68 + cerca * 0.055);
          const respira = 1 + 0.014 * Math.sin(t * 0.8 + lugar * 1.9);
          let largo = pose.r * mezclar(1.16, 1.4, foco) * crece * respira;
          if (escribiendo) largo *= 0.55 + 0.45 * suave(escribe);
          const angulo = sitio.frente - d * PASO + Math.sin(t * 0.5 + lugar) * 0.012;
          const arranque = pose.r * mezclar(0.44, 0.52, foco);
          const a = suave(p.abre);
          const x = pose.x + Math.cos(angulo) * arranque, y = pose.y + Math.sin(angulo) * arranque;
          // Vuela al centro de la pantalla y queda de pie; ahí la hoja toma su lugar.
          const grande = Math.min(comp.ancho * 0.6, comp.alto * 0.42);
          const arriba = -Math.PI / 2 + (angulo > 0 ? Math.PI * 2 : 0);
          (u.uLugar.value as Vector4).set(
            mezclar(x, comp.ancho / 2, a), mezclar(y, comp.alto / 2 + grande * 0.5, a) - Math.sin(Math.PI * a) * comp.alto * 0.06,
            mezclar(angulo, arriba, a), mezclar(largo, grande, a),
          );

          const deSarai = carta ? carta.from_name === COUPLE.name1 : mando.yo === COUPLE.name1;
          (u.uTono.value as Vector3).fromArray(deSarai ? ROSA : ORO);
          const suAnimo = animoDe(carta?.mood ?? null);
          if (suAnimo) (u.uAnimo.value as Vector3).copy(rgb(parseInt(suAnimo.color.slice(1), 16)));
          else (u.uAnimo.value as Vector3).copy(u.uTono.value as Vector3).multiplyScalar(0.7);
          const latido = 0.5 + 0.5 * Math.sin(t * 2.2);
          u.uCierra.value = escribiendo ? 0.75 * (1 - suave(escribe)) : p.cierra;
          u.uVacio.value = carta || escribiendo ? 0 : 1;
          u.uAbre.value = a;
          u.uLuz.value = mezclar(0.78, 1.25, foco) * mezclar(pose.brillo, 1, a);
          u.uHalo.value = Math.max(foco * 0.75 * pose.brillo, p.cierra * (0.5 + 0.7 * latido), a) * (carta || escribiendo ? 1 : 0.12);
          u.uDeshace.value = p.deshace;
          // Con muchas cartas, las de atrás se relevan sin que se note.
          const atras = daLaVuelta() ? 1 - suave(cerca, PETALOS / 2 - 1, PETALOS / 2) : 1;
          u.uAlfa.value = atras * suave(p.presencia) * suave(crece, 0, 0.3) * mezclar(Math.min(1, pose.brillo * 1.3), 1, a) * (1 - suave(p.abre, 0.86, 1));
          p.malla.visible = u.uAlfa.value > 0.004 && p.deshace < 1 && largo > 1;
          p.malla.renderOrder = p.abre > 0.02 ? 250 : 30 - cerca;

          const punta = (parte: number) => { const { x: bx, y: by, z: g, w: l } = u.uLugar.value as Vector4; return [bx + Math.cos(g) * l * parte, by + Math.sin(g) * l * parte] as const; };
          // Un solo lucero: el pétalo que se escribe o el capullo más cercano al frente.
          const brilla = escribiendo ? 0.75 : p.cierra * (1 - a) * (0.6 + 0.4 * latido) * pose.brillo * crece;
          if (brilla > 0.05 && (escribiendo || uLucero.uAlfa.value === 0 || foco > 0.5)) {
            const [lx, ly] = punta(0.98);
            uLucero.uLugar.value.set(lx, ly, (54 + 14 * latido) * uU.value);
            uLucero.uAlfa.value = brilla;
          }
          if (carta && mando.destello.id === carta.id) {
            const edad = (performance.now() - mando.destello.inicio) / 1000;
            // Sale de donde estaba el pétalo y no lo sigue.
            if (edad < 0.1) uEstallido.uOrigen.value.set(...punta(0.62));
            uEstallido.uAlcance.value = comp.vertical ? comp.ancho * 0.6 : comp.alto * 0.5;
          }
        }
        petalos.forEach((p, clave) => {
          if (p.vista === cuadro) return;
          p.presencia -= dt * 4;
          p.u.uAlfa.value = Math.min(p.u.uAlfa.value as number, Math.max(0, p.presencia));
          if (p.presencia <= 0) quitarPetalo(clave, p);
        });
        lucero.visible = uLucero.uAlfa.value > 0.01;
        uEstallido.uEdad.value = mando.destello.id ? (performance.now() - mando.destello.inicio) / 1000 : 9;
        estallido.visible = uEstallido.uEdad.value < 2.6;
        flor.visible = uRosa.uAbre.value > 0.005;

        velo += ((abierta ? 0.62 : vista === 'lista' ? 0.45 : vista === 'escribir' ? 0.25 : 0) - velo) * hacia(3);
        uVelo.uAlfa.value = velo;
        telon.visible = velo > 0.01;

        rosa.fuerza = abierta || vista === 'lista' ? 0.36 : vista === 'escribir' ? 0.46 : n ? 0.56 : 0.66;
        rosa.desvio = [0, -pos * 0.03];

        pintarCielo();
        renderer.render(escena, camara);
      },
      destruir() {
        mando.tocar = null;
        [...petalos].forEach(([clave, p]) => quitarPetalo(clave, p));
        escena.traverse(o => {
          if (o instanceof Mesh || o instanceof Points) { o.geometry.dispose(); o.material.dispose(); }
        });
        geoPetalo.dispose();
      },
    };
    return rosa;
  };
}
