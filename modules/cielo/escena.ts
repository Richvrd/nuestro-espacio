import { Camera, LineSegments, Mesh, Points, Scene, Vector2, WebGLRenderer } from 'three';
import { COUPLE } from '@/lib/constants';
import { crearAstros, suave } from './astros';
import { celebracion, llamado, type Celebracion } from './celebracion';
import { componer, type Composicion } from './composicion';
import { viaje } from './despegue';
import { crearFondo } from './fondo';
import { ESCENAS, distancia, recorrido } from './recorrido';
import { leerFusion } from './senal';
import { crearViaje } from './viaje';

export interface EscenaCielo {
  /** Cambia de página: en Inicio se ven los astros; en el resto, solo el cielo. */
  setRuta(ruta: string): void;
  destruir(): void;
}

interface Opciones {
  movimientoReducido: boolean;
  alPerderContexto: () => void;
}

/** Segundos de la animación de entrada. Igual que --entrada en app/globals.css. */
const ENTRADA = 4.4;
/** Tapan el cielo por completo: mientras estén, no se dibuja. */
const SELECTOR_VENTANA = '.musica-vista, .panel';

/** Páginas que continúan lo que se ve en una escena de Inicio. */
const PUENTES: Record<string, number> = { '/linea-de-tiempo': 1, '/galeria': 2, '/cartas': 3, '/capsula': 5 };

/* Nubes de cada escena, en fracciones de pantalla: centro y radios de la
   principal; centro y radio de la segunda (en fracción del lado mayor); fuerza. */
type Nubes = [number, number, number, number, number, number, number, number];
const NUBES: { ancha: Nubes[]; alta: Nubes[] } = {
  ancha: [
    [0.5, 0.38, 0.39, 0.32, 0.86, 0.69, 0.26, 0.72],
    [0.69, 0.47, 0.28, 0.4, 0.12, 0.86, 0.29, 0.62],
    [0.5, 0.49, 0.39, 0.32, 0.14, 0.2, 0.29, 0.6],
    [0.7, 0.48, 0.29, 0.42, 0.18, 0.74, 0.29, 0.5],
    [0.3, 0.6, 0.34, 0.36, 0.8, 0.26, 0.27, 0.62],
    [0.5, 0.43, 0.43, 0.3, 0.83, 0.79, 0.26, 0.55],
  ],
  alta: [
    [0.52, 0.36, 0.61, 0.38, 0.8, 0.14, 0.26, 0.72],
    [0.5, 0.38, 0.58, 0.3, 0.15, 0.88, 0.3, 0.62],
    [0.5, 0.47, 0.63, 0.28, 0.15, 0.14, 0.28, 0.6],
    [0.5, 0.35, 0.56, 0.28, 0.15, 0.81, 0.3, 0.5],
    [0.4, 0.42, 0.6, 0.28, 0.85, 0.16, 0.26, 0.6],
    [0.5, 0.38, 0.68, 0.26, 0.8, 0.81, 0.28, 0.55],
  ],
};

/** Las del inicio de sesión: la segunda queda sobre el amanecer. */
const NUBES_TIERRA: { ancha: Nubes; alta: Nubes } = {
  ancha: [0.24, 0.3, 0.34, 0.42, 0.84, 0.36, 0.3, 0.85],
  alta: [0.3, 0.2, 0.7, 0.26, 0.9, 0.62, 0.3, 0.85],
};

/** Lanza un error si el navegador no puede crear un contexto WebGL. */
export function crearEscena(contenedor: HTMLElement, opciones: Opciones): EscenaCielo {
  const { movimientoReducido } = opciones;
  const movil = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;

  const renderer = new WebGLRenderer({ antialias: !movil, powerPreference: 'low-power', depth: false });
  renderer.autoClear = false; // la nebulosa cubre toda la pantalla
  const lienzo = renderer.domElement;
  contenedor.appendChild(lienzo);

  const escena = new Scene();
  const camara = new Camera(); // los sombreadores trabajan en píxeles de pantalla
  const fondo = crearFondo(renderer, escena, movil, movimientoReducido);
  const astros = crearAstros(renderer, fondo.uTamano, movil, movimientoReducido);
  escena.add(astros.grupo);
  const partida = crearViaje(renderer, fondo.uTamano, fondo.uTiempo, fondo.mapa, movil);
  escena.add(partida.grupo);
  let comp: Composicion | null = null;

  let enInicio = false;
  /** En el inicio de sesión: el cielo se mira desde la Tierra. */
  let enTierra = false;
  /** De Inicio a la página que continúa la escena: los astros siguen a la vista hasta que la página toma su lugar. */
  let puente = false;
  /** null: Inicio todavía no avisó que está listo. */
  let entrada: number | null = null;
  let desvioRuta = 0;
  let desvioActual = 0;
  let avance = 0;
  const puntero = new Vector2();
  const corrido = new Vector2();
  /** El evento en curso, si hay uno. */
  let fiesta: Celebracion | null = null;
  let deQuien: typeof celebracion.crear = null;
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
    fondo.uPixel.value = astros.uPixel.value = densidad;
    fondo.ajustar(ancho, alto);
    comp = componer(ancho, alto);
    astros.ajustar(comp);
    fiesta?.ajustar(comp, densidad);
    if (movimientoReducido) dibujar(0);
  }

  function iluminar(suaviza: number) {
    if (!comp) return;
    const lista = comp.vertical ? NUBES.alta : NUBES.ancha;
    const base = Math.floor(avance);
    const x = lista[((base % ESCENAS) + ESCENAS) % ESCENAS];
    const y = lista[(((base + 1) % ESCENAS) + ESCENAS) % ESCENAS];
    const f = suave(avance - base);
    const tierra = comp.vertical ? NUBES_TIERRA.alta : NUBES_TIERRA.ancha;
    const [cx, cy, rx, ry, dx, dy, dr, fuerza] = x.map((v, i) => {
      const enCielo = v + (y[i] - v) * f;
      return enCielo + (tierra[i] - enCielo) * partida.tierra;
    });
    const { ancho, alto } = comp;
    fondo.uFoco.value.set(cx * ancho, cy * alto, rx * ancho, ry * alto);
    fondo.uFoco2.value.set(dx * ancho, dy * alto, dr * Math.max(ancho, alto));
    // En las demás páginas la nebulosa se atenúa para que el texto se lea.
    const meta = fiesta ? fiesta.fuerza : enInicio ? fuerza * (0.4 + 0.6 * suave(entrada ?? 0, 0.1, 0.8)) : enTierra ? fuerza * (1 - 0.5 * partida.velocidad) : 0.3;
    fondo.uFuerza.value += (meta - fondo.uFuerza.value) * suaviza;
  }

  function atenderFiesta() {
    const { crear } = celebracion;
    if (crear === deQuien) return;
    // Entre dos páginas puede cambiar sin pasar por null.
    deQuien = crear;
    fiesta?.destruir();
    fiesta = null;
    if (crear) {
      fiesta = crear({ renderer, movil, nebulosa: fondo.mapa, planetas: astros.mapas, rosa: astros.mapaRosa, desdeInicio: puente });
      if (comp) fiesta.ajustar(comp, densidad);
    }
  }

  function dibujar(dt: number) {
    atenderFiesta();
    const hacia = (ritmo: number) => (movimientoReducido ? 1 : 1 - Math.exp(-dt * ritmo));
    const ahora = performance.now();
    desvioActual += (desvioRuta - desvioActual) * hacia(2.5);
    astros.uPuntero.value.lerp(puntero, hacia(4));
    const { x, y } = astros.uPuntero.value;

    const t = (astros.uTiempo.value = fondo.uTiempo.value);
    if (enInicio) avance = recorrido.posicion;
    else if (fiesta?.avance !== undefined) avance -= distancia(avance, fiesta.avance, ESCENAS) * hacia(2);
    const [correX, correY] = fiesta?.desvio ?? [0, 0];
    corrido.x += (correX - corrido.x) * hacia(3);
    corrido.y += (correY - corrido.y) * hacia(3);
    fondo.uDesvio.value.set(
      desvioActual + corrido.x + t * 0.0012 - recorrido.giro * 0.06 - x * 0.02 + Math.sin((avance * Math.PI * 2) / ESCENAS) * 0.12,
      corrido.y - avance * 0.55 + y * 0.02,
    );
    partida.actualizar(dt, enTierra, movimientoReducido);
    fondo.uViaje.value = partida.velocidad;
    iluminar(hacia(3));
    if (comp) {
      const { corazon } = comp.senal, { orbita } = comp;
      if (llamado.toque) fondo.ondular(orbita.x, orbita.y, [(ahora - llamado.toque) / 1000, -1, -1]);
      else fondo.ondular(corazon.x, corazon.y, leerFusion(ahora, movimientoReducido).ondas);
    }

    if (fiesta) puente = false;
    astros.grupo.visible = (enInicio || puente) && entrada !== null && fiesta?.conPlanetas !== false;
    if (enInicio && entrada !== null) {
      // Si la persona sigue de largo, la entrada termina antes.
      const prisa = Math.abs(distancia(avance, 0, ESCENAS)) > 0.04 ? 5 : 1;
      entrada = Math.min(1, entrada + (dt * prisa) / ENTRADA);
      astros.actualizar(entrada, dt);
    }
    const pintar = () => renderer.render(escena, camara);
    if (fiesta) fiesta.dibujar(dt, pintar);
    else pintar();
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    // Donde solo hay cielo basta con 30 cuadros por segundo.
    if (!enInicio && !fiesta && !viaje.activo && !partida.velocidad && ahora - ultimo < 31) return;
    const real = ahora - ultimo;
    ultimo = ahora;
    if (++contador % 20 === 0) ventanaAbierta = !!document.querySelector(SELECTOR_VENTANA);
    if (ventanaAbierta) return;
    const dt = Math.min(real / 1000, 0.05);
    fondo.uTiempo.value += dt;
    dibujar(dt);

    // Si el equipo no sostiene la fluidez, baja la resolución por pasos.
    if ((enInicio || fiesta || partida.velocidad) && real < 200) {
      costo += (real - costo) * 0.03;
      if (costo > 24 && densidad > 0.8) {
        densidad = Math.max(0.8, densidad - 0.25);
        costo = 16;
        ajustar();
        dibujar(0); // cambiar el tamaño borra el lienzo
      }
    }
  }

  /* Con movimiento reducido no hay animación: solo se dibuja cuando algo cambia. */
  function reanudar() {
    cancelAnimationFrame(cuadro);
    if (document.hidden) return;
    if (movimientoReducido) {
      dibujar(0);
      return;
    }
    ultimo = performance.now();
    cuadro = requestAnimationFrame(animar);
  }

  function alMover(e: PointerEvent) {
    if (movimientoReducido || e.pointerType !== 'mouse') return;
    puntero.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  }
  function alEntrar() {
    entrada = movimientoReducido ? 1 : 0;
    const familia = getComputedStyle(document.documentElement).getPropertyValue('--fuente-firma').trim() || 'cursive';
    document.fonts.load(`100px ${familia}`, COUPLE.name1).catch(() => {}).then(() => {
      if (!destruida) astros.escribir([COUPLE.name1, COUPLE.name2], familia);
    });
    if (movimientoReducido) dibujar(0);
  }
  function alAvanzar() { if (movimientoReducido) dibujar(0); }
  function alPerder(e: Event) {
    e.preventDefault();
    opciones.alPerderContexto();
  }

  const observador = new ResizeObserver(ajustar);
  observador.observe(contenedor);
  window.addEventListener('pointermove', alMover, { passive: true });
  window.addEventListener('inicio:entrar', alEntrar);
  document.addEventListener('visibilitychange', reanudar);
  window.addEventListener('inicio:avance', alAvanzar);
  lienzo.addEventListener('webglcontextlost', alPerder);

  ajustar();
  reanudar();

  return {
    setRuta(ruta) {
      const escenaDe = PUENTES[ruta];
      puente = enInicio && escenaDe !== undefined && Math.abs(distancia(avance, escenaDe, ESCENAS)) < 0.3;
      enInicio = ruta === '/inicio';
      enTierra = ruta === '/login';
      if (!enInicio && !puente) entrada = null;
      let suma = 0;
      for (const letra of ruta) suma = (suma * 31 + letra.charCodeAt(0)) % 97;
      desvioRuta = enInicio ? 0 : 0.15 + (suma / 97) * 0.5;
      if (movimientoReducido) dibujar(0);
    },
    destruir() {
      destruida = true;
      cancelAnimationFrame(cuadro);
      fiesta?.destruir();
      observador.disconnect();
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('inicio:entrar', alEntrar);
      document.removeEventListener('visibilitychange', reanudar);
      window.removeEventListener('inicio:avance', alAvanzar);
      lienzo.removeEventListener('webglcontextlost', alPerder);
      escena.traverse(o => {
        if (o instanceof Mesh || o instanceof Points || o instanceof LineSegments) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      fondo.destruir();
      astros.destruir();
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
