import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, PerspectiveCamera,
  PlaneGeometry, Points, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import {
  CUADRO_VERT, ESTRELLAS_VERT, PLANETA_FRAG, POLVO_VERT, PUNTO_FRAG, SOL_FRAG,
} from './sombreadores';

export interface EscenaCielo {
  /** Cambia de página: en Inicio se ven los soles; en el resto, solo estrellas. */
  setRuta(ruta: string): void;
  destruir(): void;
}

interface Opciones {
  movimientoReducido: boolean;
  alPerderContexto: () => void;
}

const VUELTA = Math.PI * 2;
const FOV = 50;
const CAMARA_Z = 10;
const MEDIO_ALTO = Math.tan((FOV * Math.PI) / 360) * CAMARA_Z;
/** Distancia vertical entre una sección de Inicio y la siguiente. */
const PASO = 11;
const SELECTOR_INICIO = '.inicio-scroll-wrap';
const SELECTOR_VENTANA = '.modal-backdrop, .pelicula-search-overlay, .cartas-composer-overlay, #lightbox';
const SELECTOR_CONTROL = 'a, button, input, textarea, select, [role="button"]';

function rgb(hex: number) {
  return new Vector3((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

const ORO = 0xc9a96e;
const ROSA = 0xb8756a;

/* Uno por sección de Inicio: momentos, galería, cartas y cápsulas. Siempre a la
   derecha, porque el rótulo de la sección ocupa la esquina superior izquierda. */
const PLANETAS = [
  { a: 0x173a44, b: 0x5a9ba5, radio: 1.15, arriba: true, bandas: 0, anillo: 0 },
  { a: 0x5c4424, b: 0xc9a96e, radio: 0.95, arriba: false, bandas: 1, anillo: 1 },
  { a: 0x5a2c28, b: 0xb8756a, radio: 1.1, arriba: true, bandas: 0, anillo: 0 },
  { a: 0x25213f, b: 0x7f78ad, radio: 1.0, arriba: false, bandas: 1, anillo: 0 },
];

function crearEstrellas(cantidad: number) {
  const tonos = [0xffffff, 0xffffff, 0xf0ece0, 0xe6cf9f, 0xdba79d, 0xa5cfd6].map(rgb);
  const semilla = new Float32Array(cantidad * 3);
  const color = new Float32Array(cantidad * 3);
  const fase = new Float32Array(cantidad);
  for (let i = 0; i < cantidad; i++) {
    semilla.set([Math.random(), Math.random(), Math.pow(Math.random(), 1.8)], i * 3);
    tonos[Math.floor(Math.random() * tonos.length)].toArray(color, i * 3);
    fase[i] = Math.random();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(semilla, 3));
  geo.setAttribute('color', new BufferAttribute(color, 3));
  geo.setAttribute('fase', new BufferAttribute(fase, 1));
  return geo;
}

function crearPolvo(cantidad: number) {
  const angulo = new Float32Array(cantidad * 3);
  const azar = new Float32Array(cantidad * 3);
  const corazon = new Float32Array(cantidad * 2);
  for (let i = 0; i < cantidad; i++) {
    angulo[i * 3] = (i / cantidad) * VUELTA;
    azar.set([Math.random(), Math.random(), Math.random()], i * 3);
    const t = Math.random() * VUELTA;
    // La mayoría dibuja el contorno; el resto rellena.
    const s = (Math.random() < 0.7 ? 0.94 + Math.random() * 0.08 : Math.sqrt(Math.random())) / 16;
    corazon[i * 2] = 16 * Math.sin(t) ** 3 * s;
    corazon[i * 2 + 1] =
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) * s;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(angulo, 3));
  geo.setAttribute('azarPolvo', new BufferAttribute(azar, 3));
  geo.setAttribute('corazon', new BufferAttribute(corazon, 2));
  return geo;
}

/** Lanza un error si el navegador no puede crear un contexto WebGL. */
export function crearEscena(contenedor: HTMLElement, opciones: Opciones): EscenaCielo {
  const { movimientoReducido } = opciones;
  const movil = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;

  const renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
  const lienzo = renderer.domElement;
  contenedor.appendChild(lienzo);

  const escena = new Scene();
  const camara = new PerspectiveCamera(FOV, 1, 0.1, 60);
  const material = (vertexShader: string, fragmentShader: string, uniforms: ShaderMaterial['uniforms'], suma = true) =>
    new ShaderMaterial({
      vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false,
      ...(suma ? { blending: AdditiveBlending } : {}),
    });

  /* Uniformes compartidos por todos los materiales. */
  const uTiempo = { value: 0 };
  const uPixel = { value: 1 };
  const uBrillo = { value: 0 };

  const uDesvio = { value: new Vector2() };
  const estrellas = new Points(
    crearEstrellas(movil ? 650 : 1800),
    material(ESTRELLAS_VERT, PUNTO_FRAG, { uDesvio, uTiempo, uPixel, uBrillo }),
  );
  estrellas.frustumCulled = false;
  estrellas.renderOrder = 0;
  escena.add(estrellas);

  /* Sistema de Inicio: dos soles y el polvo de su órbita. */
  const sistema = new Group();
  const uRadios = { value: new Vector3() };
  const uAngulo = { value: 0 };
  const uCorazon = { value: 0 };
  const uLatido = { value: 1 };
  const uEscala = { value: CAMARA_Z };
  const polvo = new Points(
    crearPolvo(movil ? 700 : 1100),
    material(POLVO_VERT, PUNTO_FRAG, {
      uRadios, uAngulo, uCorazon, uLatido, uPixel, uTiempo, uEscala,
      uRosa: { value: rgb(ROSA) }, uOro: { value: rgb(ORO) },
    }),
  );
  polvo.frustumCulled = false;
  polvo.renderOrder = 2;
  sistema.add(polvo);

  const cuadro = new PlaneGeometry(1, 1);
  const soles = [{ color: ROSA, radio: 0.2 }, { color: ORO, radio: 0.25 }].map(({ color, radio }) => {
    const sol = new Mesh(cuadro, material(CUADRO_VERT, SOL_FRAG, {
      uColor: { value: rgb(color) }, uTamano: { value: radio * 6 }, uTiempo, uBrillo,
    }));
    sol.frustumCulled = false;
    sol.renderOrder = 3;
    sistema.add(sol);
    return sol;
  });
  escena.add(sistema);

  const uGiro = { value: 0 };
  const uOpacidad = { value: movil ? 0.75 : 0.9 };
  const planetas = PLANETAS.map((p, i) => {
    const malla = new Mesh(cuadro, material(CUADRO_VERT, PLANETA_FRAG, {
      uColorA: { value: rgb(p.a) }, uColorB: { value: rgb(p.b) }, uTamano: { value: p.radio * 2.2 },
      uBandas: { value: p.bandas }, uAnillo: { value: p.anillo }, uTiempo, uGiro, uOpacidad,
    }, false));
    malla.frustumCulled = false;
    malla.renderOrder = 1;
    malla.position.y = -(i + 1) * PASO;
    escena.add(malla);
    return malla;
  });

  /* ── Estado de la animación ── */
  let enInicio = false;
  let progreso = 0;          // sección de Inicio, con decimales
  let desvioRuta = 0;        // desplazamiento del cielo según la página
  let desvioActual = 0;
  let giro = 0;              // giro del sistema por arrastre, en radianes
  let velocidadGiro = 0;
  const puntero = new Vector2();
  const punteroSuave = new Vector2();
  let corazonActivo = false;
  let brilloHasta = 0;
  let cuadroId = 0;
  let ultimo = 0;
  let contador = 0;
  let ventanaAbierta = false;
  let costo = 16;
  let densidad = Math.min(window.devicePixelRatio || 1, movil ? 1.5 : 2);

  function ajustar() {
    const ancho = contenedor.clientWidth;
    const alto = contenedor.clientHeight;
    if (!ancho || !alto) return;
    renderer.setPixelRatio(densidad);
    renderer.setSize(ancho, alto);
    uPixel.value = densidad;
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();

    // La órbita rodea el texto: ancha en computadora, alta en celular vertical.
    const medioAncho = MEDIO_ALTO * camara.aspect;
    uRadios.value.set(Math.min(medioAncho * 0.8, 4.6), MEDIO_ALTO * 0.66, 1.5);
    planetas.forEach((malla, i) => {
      const { arriba, radio } = PLANETAS[i];
      malla.position.x = medioAncho - radio * (camara.aspect < 1 ? 0.35 : 0.9);
      const altura = MEDIO_ALTO - radio * (camara.aspect < 1 ? 0.7 : 1.2);
      malla.position.y = -(i + 1) * PASO + (arriba ? altura : -altura);
    });
    if (movimientoReducido) dibujar(0);
  }

  function leerProgreso() {
    const caja = document.querySelector(SELECTOR_INICIO);
    progreso = caja && caja.clientHeight ? caja.scrollTop / caja.clientHeight : 0;
  }

  function dibujar(dt: number) {
    const t = uTiempo.value;
    const suave = movimientoReducido ? 1 : 1 - Math.exp(-dt * 4);

    desvioActual += (desvioRuta - desvioActual) * (movimientoReducido ? 1 : 1 - Math.exp(-dt * 2.5));
    punteroSuave.lerp(puntero, suave);

    if (!arrastre) {
      giro += velocidadGiro * dt;
      velocidadGiro *= Math.exp(-dt * 1.8);
      // Vuelve despacio a la vista de frente, que deja libre el contador.
      const frente = Math.round(giro / VUELTA) * VUELTA;
      giro += (frente - giro) * (1 - Math.exp(-dt * 0.9));
    }

    uCorazon.value += ((corazonActivo ? 1 : 0) - uCorazon.value) * (movimientoReducido ? 1 : 1 - Math.exp(-dt * 2));
    const pulso = Math.max(0, Math.sin((t % 0.9) / 0.9 * VUELTA));
    uLatido.value = 1 + (movimientoReducido ? 0 : 0.06 * pulso ** 6);
    uBrillo.value += ((performance.now() < brilloHasta ? 0.8 : 0) - uBrillo.value) * suave;

    uAngulo.value = (0.9 + t * 0.3) % VUELTA;
    const r = uRadios.value;
    soles.forEach((sol, i) => {
      const a = uAngulo.value + i * Math.PI;
      sol.position.set(Math.cos(a) * r.x, Math.sin(a) * r.y, Math.sin(a + 0.7) * r.z);
    });
    sistema.rotation.set(punteroSuave.y * 0.12, giro + punteroSuave.x * 0.15, 0);
    uGiro.value = giro;

    const alturaCamara = -progreso * PASO;
    camara.position.set(punteroSuave.x * 0.25, alturaCamara + punteroSuave.y * 0.2, CAMARA_Z);
    sistema.visible = enInicio && progreso < 1.2;
    planetas.forEach((malla, i) => { malla.visible = enInicio && Math.abs(progreso - i - 1) < 1.1; });

    uDesvio.value.set(
      desvioActual + t * 0.0015 - giro * 0.12 - punteroSuave.x * 0.02,
      (enInicio ? progreso * 0.35 : 0) - punteroSuave.y * 0.02,
    );
    renderer.render(escena, camara);
  }

  function animar(ahora: number) {
    cuadroId = requestAnimationFrame(animar);
    // Fuera de Inicio basta con 30 cuadros por segundo.
    if (!enInicio && ahora - ultimo < 31) return;
    const real = ahora - ultimo;
    ultimo = ahora;
    if (++contador % 20 === 0) ventanaAbierta = !!document.querySelector(SELECTOR_VENTANA);
    if (ventanaAbierta) return;

    const dt = Math.min(real / 1000, 0.05);
    uTiempo.value += dt;
    dibujar(dt);

    // Si el equipo no sostiene la fluidez, baja la resolución por pasos.
    if (enInicio && real < 200) {
      costo += (real - costo) * 0.03;
      if (costo > 24 && densidad > 0.75) {
        densidad = Math.max(0.75, densidad - 0.25);
        costo = 16;
        ajustar();
      }
    }
  }

  function reanudar() {
    cancelAnimationFrame(cuadroId);
    if (document.hidden) return;
    if (movimientoReducido) { dibujar(0); return; }
    ultimo = performance.now();
    cuadroId = requestAnimationFrame(animar);
  }

  /* ── Interacción ── */
  let arrastre: { id: number; x: number; t: number } | null = null;

  function alPresionar(e: PointerEvent) {
    const destino = e.target as Element;
    if (movimientoReducido || !enInicio || !e.isPrimary || e.button !== 0) return;
    if (!destino.closest(SELECTOR_INICIO) || destino.closest(SELECTOR_CONTROL)) return;
    arrastre = { id: e.pointerId, x: e.clientX, t: e.timeStamp };
    velocidadGiro = 0;
  }
  function alMover(e: PointerEvent) {
    if (movimientoReducido) return;
    if (e.pointerType === 'mouse') {
      puntero.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    }
    if (!arrastre || arrastre.id !== e.pointerId) return;
    const delta = ((e.clientX - arrastre.x) / contenedor.clientWidth) * Math.PI;
    const dt = Math.max((e.timeStamp - arrastre.t) / 1000, 0.008);
    giro += delta;
    velocidadGiro = Math.max(-5, Math.min(5, velocidadGiro * 0.5 + (delta / dt) * 0.5));
    arrastre.x = e.clientX;
    arrastre.t = e.timeStamp;
  }
  function alSoltar(e: PointerEvent) {
    if (arrastre?.id === e.pointerId) arrastre = null;
  }
  // El evento scroll no sube por el DOM, por eso se escucha en la fase de captura.
  function alDesplazar(e: Event) {
    if (!(e.target instanceof Element) || !e.target.matches(SELECTOR_INICIO)) return;
    leerProgreso();
    if (movimientoReducido) dibujar(0);
  }
  function alCambiarCorazon(e: Event) {
    corazonActivo = !!(e as CustomEvent).detail?.active;
    if (corazonActivo && !movimientoReducido) brilloHasta = performance.now() + 2800;
    if (movimientoReducido) dibujar(0);
  }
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
  document.addEventListener('scroll', alDesplazar, { capture: true, passive: true });
  document.addEventListener('visibilitychange', reanudar);
  window.addEventListener('celebracion:heart-mode', alCambiarCorazon);
  lienzo.addEventListener('webglcontextlost', alPerder);

  ajustar();
  reanudar();

  return {
    setRuta(ruta) {
      enInicio = ruta === '/inicio';
      arrastre = null;
      leerProgreso();
      // Cada página mira hacia un punto distinto del cielo.
      let suma = 0;
      for (const letra of ruta) suma = (suma * 31 + letra.charCodeAt(0)) % 97;
      desvioRuta = enInicio ? 0 : 0.15 + (suma / 97) * 0.5;
      if (movimientoReducido) dibujar(0);
    },
    destruir() {
      cancelAnimationFrame(cuadroId);
      observador.disconnect();
      window.removeEventListener('pointerdown', alPresionar);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
      document.removeEventListener('scroll', alDesplazar, { capture: true });
      document.removeEventListener('visibilitychange', reanudar);
      window.removeEventListener('celebracion:heart-mode', alCambiarCorazon);
      lienzo.removeEventListener('webglcontextlost', alPerder);
      escena.traverse(objeto => {
        if (objeto instanceof Mesh || objeto instanceof Points) {
          objeto.geometry.dispose();
          objeto.material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
