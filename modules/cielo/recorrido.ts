/**
 * Recorrido infinito de Inicio. La posición es un número sin límites: la parte
 * entera es la escena y el resto, el avance hacia la siguiente. Como las escenas
 * se eligen con módulo, no hay principio ni final ni saltos.
 */
export const recorrido = {
  posicion: 0,
  destino: 0,
  /** Vueltas por arrastre lateral, en radianes: mueve los anillos y los planetas. */
  giro: 0,
  /** Mientras dura la fusión de los planetas no se cambia de escena. */
  bloqueado: false,
};

export function bloquearRecorrido(bloqueado: boolean) {
  recorrido.bloqueado = bloqueado;
}

/** Cuántas escenas tiene Inicio, contando la de los dos planetas. */
export const ESCENAS = 6;
/** Lugar de la escena Señal. */
export const SENAL = 4;

/** Distancia más corta de la posición a una escena, en el rango [-n/2, n/2). */
export function distancia(posicion: number, escena: number, total: number) {
  const d = (((posicion - escena) % total) + total) % total;
  return d >= total / 2 ? d - total : d;
}

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

interface Opciones {
  movimientoReducido: boolean;
  alAvanzar: (posicion: number) => void;
}

/** Conecta rueda, dedo y teclado con el recorrido. Devuelve la función de limpieza. */
export function iniciarRecorrido(escenario: HTMLElement, { movimientoReducido, alAvanzar }: Opciones) {
  let ancla = Math.round(recorrido.destino);
  let espera = 0;
  let cuadro = 0;
  let ultimo = performance.now();
  let dibujada = NaN;
  let toque: { id: number; x: number; y: number; t: number; v: number; eje: '' | 'x' | 'y' } | null = null;
  let evitarClic = false;
  let velocidadGiro = 0;

  /* Al soltar, se acomoda en la escena hacia la que iba el gesto. */
  function acomodar() {
    const avance = recorrido.destino - ancla;
    const pasos = Math.abs(avance) < 0.08 ? 0 : Math.sign(avance) * Math.max(1, Math.round(Math.abs(avance)));
    ancla += pasos;
    recorrido.destino = ancla;
  }
  function empujar(cantidad: number) {
    recorrido.destino = limitar(recorrido.destino + cantidad, recorrido.posicion - 1.2, recorrido.posicion + 1.2);
  }
  function avanzar(pasos: number) {
    ancla = Math.round(recorrido.destino) + pasos;
    recorrido.destino = ancla;
  }

  function alGirar(e: WheelEvent) {
    if (e.ctrlKey) return; // zoom del navegador
    e.preventDefault();
    if (recorrido.bloqueado) return;
    const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
    empujar(limitar(px / window.innerHeight, -0.4, 0.4) * 0.8);
    window.clearTimeout(espera);
    espera = window.setTimeout(acomodar, 140);
  }
  function alPresionar(e: PointerEvent) {
    evitarClic = false;
    if (!e.isPrimary || e.button !== 0 || recorrido.bloqueado) return;
    // Los planetas se arrastran por su cuenta.
    if ((e.target as Element).closest('[data-arrastre]')) return;
    window.clearTimeout(espera);
    velocidadGiro = 0;
    ancla = Math.round(recorrido.destino);
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, eje: '' };
  }
  function alMover(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const dx = e.clientX - toque.x;
    const dy = e.clientY - toque.y;
    if (!toque.eje) {
      if (Math.hypot(dx, dy) < 8) return;
      // El ratón ya tiene la rueda: al arrastrar solo gira.
      toque.eje = e.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      evitarClic = true;
    }
    if (toque.eje === 'y') {
      const avance = (-dy / escenario.clientHeight) * 1.25;
      const dt = Math.max(e.timeStamp - toque.t, 4);
      toque.v = toque.v * 0.4 + (avance / dt) * 0.6;
      empujar(avance);
    } else if (!movimientoReducido) {
      const giro = (dx / Math.min(escenario.clientWidth, 900)) * 3.6;
      const dt = Math.max((e.timeStamp - toque.t) / 1000, 0.008);
      velocidadGiro = limitar(velocidadGiro * 0.5 + (giro / dt) * 0.5, -7, 7);
      recorrido.giro += giro;
    }
    toque.x = e.clientX;
    toque.y = e.clientY;
    toque.t = e.timeStamp;
  }
  function alSoltar(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    if (toque.eje === 'y') empujar(limitar(toque.v * 160, -0.8, 0.8));
    toque = null;
    acomodar();
  }
  function alHacerClic(e: MouseEvent) {
    if (!evitarClic) return;
    evitarClic = false;
    e.preventDefault();
    e.stopPropagation();
  }
  function alTeclear(e: KeyboardEvent) {
    const destino = e.target as HTMLElement;
    if (recorrido.bloqueado || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (destino.closest('input, textarea, select, [role="dialog"], dialog, .barra')) return;
    if (e.key === ' ' && destino.closest('a, button')) return;
    const paso = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    avanzar(paso);
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;
    if (!toque) {
      recorrido.giro += velocidadGiro * dt;
      velocidadGiro *= Math.exp(-dt * 1.6);
    }
    const falta = recorrido.destino - recorrido.posicion;
    if (movimientoReducido) recorrido.posicion = Math.round(recorrido.destino);
    else if (Math.abs(falta) < 0.0004) recorrido.posicion = recorrido.destino;
    else recorrido.posicion += falta * (1 - Math.exp(-dt * 4.6));
    if (recorrido.posicion === dibujada) return;
    dibujada = recorrido.posicion;
    alAvanzar(dibujada);
  }

  escenario.addEventListener('wheel', alGirar, { passive: false });
  escenario.addEventListener('pointerdown', alPresionar);
  window.addEventListener('pointermove', alMover);
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('pointercancel', alSoltar);
  escenario.addEventListener('click', alHacerClic, true);
  window.addEventListener('keydown', alTeclear);
  cuadro = requestAnimationFrame(animar);

  return {
    /** Va a una escena por el camino más corto. */
    irA(escena: number, total: number) {
      window.clearTimeout(espera);
      ancla = Math.round(recorrido.destino);
      ancla -= distancia(ancla, escena, total);
      recorrido.destino = ancla;
    },
    detener() {
      cancelAnimationFrame(cuadro);
      window.clearTimeout(espera);
      escenario.removeEventListener('wheel', alGirar);
      escenario.removeEventListener('pointerdown', alPresionar);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
      escenario.removeEventListener('click', alHacerClic, true);
      window.removeEventListener('keydown', alTeclear);
      recorrido.posicion = recorrido.destino = recorrido.giro = 0;
    },
  };
}
