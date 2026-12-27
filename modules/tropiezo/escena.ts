import { Camera, LineSegments, Mesh, type Object3D, Points, Scene, Vector2, Vector3 } from 'three';
import { PLANO, cuerpo, geometria, luz } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { LUCERO_FRAG, LUCERO_VERT, PLANETA_FRAG, PLANETA_VERT } from '@/modules/cielo/sombreadores';
import { mezclar, suave } from '@/modules/galeria/disposicion';
import { PUNTO_FRAG } from '@/modules/galeria/sombreadores';
import { RECIENTE, separados } from './estado';
import { POLVO_VERT, TRAZO_FRAG, TRAZO_VERT } from './sombreadores';

/** Mitad del hueco del hilo cuando está cortado. */
const CORTE = 0.13;
const TONOS = [[1, 0.62, 0.55], [1, 0.8, 0.5], [1, 0.93, 0.8]] as const;
const al = Math.random;

/** Los planetas, la curva que los une y cuánto se acercan al unirse. app/globals.css y PlanetasQuietos repiten estas medidas. */
function disponer({ vertical, u, ox, oy }: Composicion) {
  const en = (x: number, y: number, r = 0) => ({ x: ox + x * u, y: oy + y * u, r: r * u });
  return vertical
    ? { a: en(118, 226, 78), b: en(300, 388, 62), curva: en(152, 432) }
    : { a: en(430, 262, 112), b: en(1010, 236, 90), curva: en(720, 420) };
}

/** Los dos planetas separados, con el hilo de luz cortado entre ellos. */
export function crearSeparados() {
  return ({ renderer, movil, planetas: mapas }: Prestado): Celebracion => {
    const escena = new Scene();
    const camara = new Camera();
    const uTamano = { value: new Vector2(1, 1) };
    const agregar = <T extends Object3D>(o: T, orden: number) => { o.frustumCulled = false; o.renderOrder = orden; escena.add(o); return o; };
    let sitio: ReturnType<typeof disponer> | null = null;
    let u = 1;
    let t = 0;
    let destello = 0;
    // Si se acaba de intentar y volvió a fallar, sigue desde donde estaba.
    const reciente = performance.now() - separados.intento < RECIENTE;
    let llegada = reciente ? 1 : 0;
    if (!reciente) separados.union = 0;

    /* ── Hilo ── */
    const uHilo = {
      uTamano, uA: { value: new Vector2() }, uB: { value: new Vector2() }, uCurva: { value: new Vector2() },
      uCorte: { value: CORTE }, uUnion: { value: 0 }, uTiempo: { value: 0 }, uU: { value: 1 }, uAlfa: { value: 0 }, uPixel: { value: 1 },
    };
    const pasos = 160;
    const trazo = new Float32Array(pasos * 6);
    // Cada mitad termina justo antes del medio: ahí está el corte.
    for (let i = 0; i < pasos; i++) {
      const derecha = i >= pasos / 2;
      [i, i + 1].forEach((n, k) => { trazo[i * 6 + k * 3] = n === pasos / 2 ? 0.5 + (derecha ? 1e-4 : -1e-4) : n / pasos; });
    }
    agregar(new LineSegments(geometria({ position: [trazo, 3] }), luz(TRAZO_VERT, TRAZO_FRAG, uHilo)), 1);

    const cantidad = movil ? 420 : 800;
    const lugares = new Float32Array(cantidad * 3), tonos = new Float32Array(cantidad * 4), suertes = new Float32Array(cantidad * 4);
    for (let i = 0; i < cantidad; i++) {
      lugares.set([al(), (al() + al() + al() - 1.5) * 1.3, 1.3 + al() ** 6 * 6], i * 3);
      tonos.set([...TONOS[Math.floor(al() * 3)], 0.3 + al() * 0.5], i * 4);
      suertes.set([al(), al(), al(), al()], i * 4);
    }
    agregar(new Points(geometria({ position: [lugares, 3], tono: [tonos, 4], suerte: [suertes, 4] }), luz(POLVO_VERT, PUNTO_FRAG, uHilo)), 2);

    /* ── Planetas: cada uno mira hacia el otro ── */
    const planetas = [new Vector3(1, 0.66, 0.58), new Vector3(1, 0.86, 0.58)].map((aire, i) => {
      const uPlaneta = {
        uTamano, uMapa: { value: mapas[i] }, uLugar: { value: new Vector3() }, uLuz: { value: new Vector3() }, uAire: { value: aire },
        uBrillo: { value: 1 }, uInclinacion: { value: i ? -0.3 : 0.35 }, uGiro: { value: 0 }, uAnillo: { value: 0 }, uPlano: { value: 0.3 }, uAlfa: { value: 0 },
      };
      agregar(new Mesh(PLANO(), cuerpo(PLANETA_VERT, PLANETA_FRAG, uPlaneta)), 3);
      return uPlaneta;
    });

    /* ── Donde el hilo se une ── */
    const uLucero = { uTamano, uLugar: { value: new Vector3() }, uAlfa: { value: 0 } };
    const lucero = agregar(new Mesh(PLANO(), luz(LUCERO_VERT, LUCERO_FRAG, uLucero)), 4);

    const separacion: Celebracion = {
      fuerza: 0.5,
      conPlanetas: false,
      avance: 0,
      ajustar(c, densidad) {
        sitio = disponer(c);
        u = c.u;
        uTamano.value.set(c.ancho, c.alto);
        uHilo.uPixel.value = densidad;
        uHilo.uU.value = Math.max(c.u, 0.7);
        uHilo.uCurva.value.set(sitio.curva.x, sitio.curva.y);
      },
      dibujar(dt, pintarCielo) {
        if (!sitio) return;
        t += dt;
        llegada = Math.min(1, llegada + dt / 2.4);
        const antes = separados.union;
        separados.union = Math.max(0, Math.min(1, antes + (separados.uniendo ? dt / 1.05 : -dt / 1.6)));
        if (antes < 1 && separados.union === 1) destello = 1;
        destello *= Math.exp(-dt * 1.5);
        const union = suave(separados.union);
        // De vez en cuando las puntas se buscan, sin alcanzarse.
        const busca = Math.max(0, Math.sin(t * 0.9)) ** 6 * (1 - union);
        const aparece = suave(llegada, 0.35, 1);

        const { a, b } = sitio;
        const dx = b.x - a.x, dy = b.y - a.y;
        const lejos = Math.hypot(dx, dy);
        const puntas = [a, b].map((c, i) => {
          const signo = i ? -1 : 1;
          const flota = 6 * u;
          // Llegan alejándose uno del otro y, al unirse el hilo, se acercan.
          const corre = (mezclar(0.16, 0, suave(llegada)) + union * 0.05 + busca * 0.012) * signo;
          const x = c.x + dx * corre + Math.sin(t * 0.43 + i * 2.4) * flota;
          const y = c.y + dy * corre + Math.cos(t * 0.37 + i * 1.7) * flota;
          const p = planetas[i];
          p.uLugar.value.set(x, y, c.r);
          p.uLuz.value.set((dx / lejos) * signo * 0.8, (dy / lejos) * signo * 0.8 + 0.15, 0.42);
          p.uBrillo.value = mezclar(0.82, 1.15, union) + destello * 0.35;
          p.uGiro.value = -t * (i ? 0.045 : 0.06) + (i ? 1.2 : 0.4);
          p.uAlfa.value = suave(llegada, 0, 0.5);
          return [x, y] as const;
        });
        uHilo.uA.value.set(...puntas[0]);
        uHilo.uB.value.set(...puntas[1]);
        uHilo.uCorte.value = CORTE * (1 - union) * (1 - busca * 0.3);
        uHilo.uUnion.value = union;
        uHilo.uTiempo.value = t;
        uHilo.uAlfa.value = aparece;

        const medio = (eje: 'x' | 'y', i: 0 | 1) => (puntas[0][i] + puntas[1][i]) / 4 + sitio!.curva[eje] / 2;
        uLucero.uLugar.value.set(medio('x', 0), medio('y', 1), 150 * u * (0.5 + destello));
        uLucero.uAlfa.value = Math.min(1, suave(union, 0.8, 1) * 0.55 + destello);
        lucero.visible = uLucero.uAlfa.value > 0.01;
        separacion.fuerza = 0.5 + union * 0.12 + destello * 0.35;

        pintarCielo();
        renderer.render(escena, camara);
      },
      destruir() {
        escena.traverse(o => {
          if (o instanceof Mesh || o instanceof Points || o instanceof LineSegments) { o.geometry.dispose(); o.material.dispose(); }
        });
      },
    };
    return separacion;
  };
}
