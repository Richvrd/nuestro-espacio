import { Mesh, PerspectiveCamera, Points, LineSegments, Scene, Vector2, WebGLRenderer } from 'three';
import { VUELTA } from './base';
import { crearFondo } from './fondo';
import { recorrido } from './recorrido';
import { crearReloj } from './reloj';

export interface EscenaCielo {
  /** Cambia de página: en Inicio se ve el reloj; en el resto, solo el cielo. */
  setRuta(ruta: string): void;
  destruir(): void;
}

interface Opciones {
  movimientoReducido: boolean;
  alPerderContexto: () => void;
}

const FOV = 50;
const CAMARA_Z = 10;
const MEDIO_ALTO = Math.tan((FOV * Math.PI) / 360) * CAMARA_Z;
const ENTRADA = 2.6; // segundos que tarda en armarse el reloj
const SELECTOR_VENTANA = '.modal-backdrop, .pelicula-search-overlay, .cartas-composer-overlay, #lightbox';

/** Lanza un error si el navegador no puede crear un contexto WebGL. */
export function crearEscena(contenedor: HTMLElement, opciones: Opciones): EscenaCielo {
  const { movimientoReducido } = opciones;
  const movil = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;

  const renderer = new WebGLRenderer({ antialias: !movil, powerPreference: 'low-power', depth: false });
  renderer.autoClear = false; // la nebulosa cubre toda la pantalla
  const lienzo = renderer.domElement;
  contenedor.appendChild(lienzo);

  const escena = new Scene();
  const camara = new PerspectiveCamera(FOV, 1, 0.1, 80);
  const fondo = crearFondo(renderer, escena, movil, movimientoReducido);
  const reloj = crearReloj(movil, movimientoReducido);
  escena.add(reloj.grupo);
  reloj.uEscala.value = CAMARA_Z;

  let enInicio = false;
  let entrada = movimientoReducido ? 1 : 0;
  let desvioRuta = 0;
  let desvioActual = 0;
  let avance = 0;
  let giro = 0;
  let velocidadGiro = 0;
  const puntero = new Vector2();
  const punteroSuave = new Vector2();
  let punteroActivo = false;
  let corazonActivo = false;
  let brilloHasta = 0;
  let lluviaHasta = 0;
  let cuadro = 0;
  let ultimo = 0;
  let contador = 0;
  let ventanaAbierta = false;
  let costo = 16;
  let densidad = Math.min(window.devicePixelRatio || 1, movil ? 1.75 : 2);
  let destruida = false;

  function ajustar() {
    const ancho = contenedor.clientWidth;
    const alto = contenedor.clientHeight;
    if (!ancho || !alto) return;
    renderer.setPixelRatio(densidad);
    renderer.setSize(ancho, alto);
    fondo.uPixel.value = reloj.uPixel.value = densidad;
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    fondo.ajustar(ancho, alto);
    reloj.ajustar(MEDIO_ALTO * camara.aspect, MEDIO_ALTO);
    if (movimientoReducido) dibujar(0);
  }

  function dibujar(dt: number) {
    const hacia = (ritmo: number) => (movimientoReducido ? 1 : 1 - Math.exp(-dt * ritmo));
    const ahora = performance.now();
    desvioActual += (desvioRuta - desvioActual) * hacia(2.5);
    punteroSuave.lerp(puntero, hacia(4));
    if (!arrastre) {
      giro += velocidadGiro * dt;
      velocidadGiro *= Math.exp(-dt * 1.8);
      const frente = Math.round(giro / VUELTA) * VUELTA;
      giro += (frente - giro) * (1 - Math.exp(-dt * 1.1));
    }
    fondo.uBrillo.value += ((ahora < brilloHasta ? 0.8 : 0) - fondo.uBrillo.value) * hacia(4);
    fondo.uLluvia.value = ahora < lluviaHasta ? 1 : 0;
    reloj.uCorazon.value += ((corazonActivo ? 1 : 0) - reloj.uCorazon.value) * hacia(2.4);

    const t = (reloj.uTiempo.value = fondo.uTiempo.value);
    avance = enInicio ? recorrido.posicion : avance;
    fondo.uDesvio.value.set(
      desvioActual + t * 0.0012 - giro * 0.1 - punteroSuave.x * 0.02 + Math.sin(avance * VUELTA / 5) * 0.12,
      -avance * 0.55 - punteroSuave.y * 0.02,
    );

    reloj.grupo.visible = enInicio;
    if (enInicio) {
      entrada = Math.min(1, entrada + dt / ENTRADA);
      reloj.actualizar(recorrido.posicion, giro + punteroSuave.x * 0.1, entrada, dt);
      const r = reloj.radio();
      if (punteroActivo) {
        reloj.uPuntero.value.set((puntero.x * MEDIO_ALTO * camara.aspect) / r, (puntero.y * MEDIO_ALTO) / r);
      } else reloj.uPuntero.value.set(9, 9);
    }
    camara.position.set(punteroSuave.x * 0.2, punteroSuave.y * 0.15, CAMARA_Z);
    camara.lookAt(0, 0, 0);
    renderer.render(escena, camara);
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    // Fuera de Inicio basta con 30 cuadros por segundo.
    if (!enInicio && ahora - ultimo < 31) return;
    const real = ahora - ultimo;
    ultimo = ahora;
    if (++contador % 20 === 0) ventanaAbierta = !!document.querySelector(SELECTOR_VENTANA);
    if (ventanaAbierta) return;
    const dt = Math.min(real / 1000, 0.05);
    fondo.uTiempo.value += dt;
    dibujar(dt);

    // Si el equipo no sostiene la fluidez, baja la resolución por pasos.
    if (enInicio && real < 200) {
      costo += (real - costo) * 0.03;
      if (costo > 24 && densidad > 0.8) {
        densidad = Math.max(0.8, densidad - 0.25);
        costo = 16;
        ajustar();
      }
    }
  }

  /* Con movimiento reducido no hay animación: un dibujo por segundo para el reloj. */
  let intervalo = 0;
  function reanudar() {
    cancelAnimationFrame(cuadro);
    window.clearInterval(intervalo);
    if (document.hidden) return;
    if (movimientoReducido) {
      dibujar(0);
      intervalo = window.setInterval(() => { if (enInicio) dibujar(0); }, 1000);
      return;
    }
    ultimo = performance.now();
    cuadro = requestAnimationFrame(animar);
  }

  /* ── Interacción: arrastrar de lado gira el reloj ── */
  let arrastre: { id: number; x: number; y: number; t: number; gira: boolean } | null = null;

  function alPresionar(e: PointerEvent) {
    if (movimientoReducido || !enInicio || !e.isPrimary || e.button !== 0) return;
    if (!(e.target as Element).closest('.escenario') || (e.pointerType === 'mouse' && (e.target as Element).closest('a, button'))) return;
    arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, gira: e.pointerType === 'mouse' };
    velocidadGiro = 0;
  }
  function alMover(e: PointerEvent) {
    if (movimientoReducido) return;
    punteroActivo = true;
    if (e.pointerType === 'mouse' || arrastre) {
      puntero.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    }
    if (!arrastre || arrastre.id !== e.pointerId) return;
    const dx = e.clientX - arrastre.x;
    if (!arrastre.gira) {
      const dy = e.clientY - arrastre.y;
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { arrastre = null; return; }
      arrastre.gira = true;
    }
    const delta = (dx / contenedor.clientWidth) * Math.PI * 1.2;
    const dt = Math.max((e.timeStamp - arrastre.t) / 1000, 0.008);
    giro += delta;
    velocidadGiro = Math.max(-6, Math.min(6, velocidadGiro * 0.5 + (delta / dt) * 0.5));
    arrastre.x = e.clientX;
    arrastre.t = e.timeStamp;
  }
  function alSoltar(e: PointerEvent) {
    if (e.pointerType !== 'mouse') { punteroActivo = false; puntero.set(0, 0); }
    if (arrastre?.id === e.pointerId) arrastre = null;
  }
  function alCambiarCorazon(e: Event) {
    corazonActivo = !!(e as CustomEvent).detail?.active;
    if (corazonActivo && !movimientoReducido) brilloHasta = performance.now() + 2800;
    if (movimientoReducido) dibujar(0);
  }
  function alLlover() { lluviaHasta = performance.now() + 5000; }
  function alAvanzar() { if (movimientoReducido) dibujar(0); }
  function alPerder(e: Event) {
    e.preventDefault();
    opciones.alPerderContexto();
  }

  const observador = new ResizeObserver(ajustar);
  observador.observe(contenedor);
  window.addEventListener('pointerdown', alPresionar);
  window.addEventListener('pointermove', alMover, { passive: true });
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('pointercancel', alSoltar);
  document.addEventListener('visibilitychange', reanudar);
  window.addEventListener('celebracion:heart-mode', alCambiarCorazon);
  window.addEventListener('celebracion:storm-start', alLlover);
  window.addEventListener('inicio:avance', alAvanzar);
  lienzo.addEventListener('webglcontextlost', alPerder);

  ajustar();
  reanudar();

  // El número se dibuja con la tipografía del reloj; se repite cuando termina de cargar.
  const familia = getComputedStyle(document.documentElement).getPropertyValue('--fuente-tiempo').trim();
  if (familia) {
    document.fonts.load(`600 100px ${familia}`, '0123456789').then(() => {
      if (destruida) return;
      reloj.reescribir();
      if (movimientoReducido) dibujar(0);
    }).catch(() => {});
  }

  return {
    setRuta(ruta) {
      const antes = enInicio;
      enInicio = ruta === '/inicio';
      if (enInicio && !antes && !movimientoReducido) entrada = 0;
      arrastre = null;
      let suma = 0;
      for (const letra of ruta) suma = (suma * 31 + letra.charCodeAt(0)) % 97;
      desvioRuta = enInicio ? 0 : 0.15 + (suma / 97) * 0.5;
      if (movimientoReducido) dibujar(0);
    },
    destruir() {
      destruida = true;
      cancelAnimationFrame(cuadro);
      window.clearInterval(intervalo);
      observador.disconnect();
      window.removeEventListener('pointerdown', alPresionar);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
      document.removeEventListener('visibilitychange', reanudar);
      window.removeEventListener('celebracion:heart-mode', alCambiarCorazon);
      window.removeEventListener('celebracion:storm-start', alLlover);
      window.removeEventListener('inicio:avance', alAvanzar);
      lienzo.removeEventListener('webglcontextlost', alPerder);
      escena.traverse(o => {
        if (o instanceof Mesh || o instanceof Points || o instanceof LineSegments) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      fondo.destruir();
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
