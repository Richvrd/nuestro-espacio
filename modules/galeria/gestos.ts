import type { Lista } from './lista';
import { mando } from './mando';

const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export interface EstadoGestos {
  /** Mes al que se dirige, y elemento que está al frente. */
  mes: number;
  frente: number;
  reuniendo: boolean;
}

interface Opciones {
  alCambiar: (e: EstadoGestos) => void;
  /** Se tocó un elemento del anillo o del álbum. */
  alTocar: (lista: Lista, lugar: number) => void;
  /** Deslizar hacia abajo con una foto abierta, o hacia arriba o abajo en un álbum. */
  alCerrar: () => void;
}

const LIBRES = 'button, a, input, textarea, select, [data-libre]';

/** Pasa a la foto siguiente o anterior de una lista. Los álbumes se saltan. */
export function pasarFoto(lista: Lista, sentido: number) {
  for (let i = 1; i < lista.total; i++) {
    const lugar = Math.round(lista.destino) + sentido * i;
    if (!lista.circular && (lugar < 0 || lugar >= lista.total)) return;
    const elemento = lista.elementos[lista.indice(lugar)];
    if (elemento?.tipo === 'album') continue;
    lista.destino = lugar;
    void lista.pedir(lista.indice(lugar));
    return;
  }
}

/**
 * De lado gira el anillo, hacia arriba o abajo cambia de mes. Con una foto abierta, de lado
 * pasa a la siguiente y hacia abajo la cierra. Devuelve la función de limpieza.
 */
export function iniciarGestos(escenario: HTMLElement, { alCambiar, alTocar, alCerrar }: Opciones) {
  let cuadro = 0, ultimo = performance.now(), espera = 0, esperaGiro = 0;
  let toque: { id: number; x: number; y: number; x0: number; y0: number; t: number; vx: number; vy: number; eje: '' | 'x' | 'y'; ancla: number; libre: boolean } | null = null;
  let anclaMes: number | null = null;
  let previo: EstadoGestos = { mes: -1, frente: -1, reuniendo: false };

  const lista = (): Lista | null => mando.abierta ?? mando.album ?? mando.meses[Math.round(mando.mesDestino)] ?? null;
  /** En «Ver todo» solo se atiende la foto abierta: lo demás se desplaza como cualquier página. */
  const atiende = () => mando.vista === 'anillos' || (mando.vista === 'muro' && !!mando.abierta);
  const enAnillos = () => mando.vista === 'anillos' && !mando.album && !mando.abierta;

  /* ── Meses ── */
  function empujarMes(cantidad: number) {
    anclaMes ??= Math.round(mando.mesDestino);
    const fin = mando.meses.length - 1;
    // En los extremos el anillo cede un poco y vuelve.
    mando.mesDestino = limitar(limitar(mando.mesDestino + cantidad, anclaMes - 1, anclaMes + 1), -0.18, fin + 0.18);
  }
  function acomodarMes() {
    if (anclaMes === null) return;
    const avance = mando.mesDestino - anclaMes;
    const paso = Math.abs(avance) < 0.1 ? 0 : Math.sign(avance);
    mando.mesDestino = limitar(anclaMes + paso, 0, Math.max(0, mando.meses.length - 1));
    anclaMes = null;
  }

  /* ── Giro ── */
  const anchoDePaso = () => (mando.album ? escenario.clientWidth * (escenario.clientWidth < escenario.clientHeight ? 0.46 : 0.175) : Math.min(escenario.clientWidth * 0.55, 260));
  function girar(l: Lista, cantidad: number) {
    const cede = l.circular ? 1 : (l.destino + cantidad < 0 && cantidad < 0) || (l.destino + cantidad > l.total - 1 && cantidad > 0) ? 0.25 : 1;
    l.destino += cantidad * cede;
  }
  function acomodarGiro(l: Lista) {
    l.destino = Math.round(l.circular ? l.destino : limitar(l.destino, 0, l.total - 1));
  }

  function alGirar(e: WheelEvent) {
    if (e.ctrlKey || !atiende() || (e.target as Element).closest('[data-libre]')) return;
    e.preventDefault();
    const escala = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const dx = (e.shiftKey ? e.deltaY : e.deltaX) * escala, dy = e.shiftKey ? 0 : e.deltaY * escala;
    const l = lista();
    const lateral = Math.abs(dx) > Math.abs(dy);
    if (l && (lateral || !enAnillos())) {
      const cantidad = lateral ? dx : dy;
      if (mando.abierta) {
        // Un golpe de rueda, una foto.
        if (esperaGiro) return;
        pasarFoto(l, Math.sign(cantidad));
        esperaGiro = window.setTimeout(() => { esperaGiro = 0; }, 420);
        return;
      }
      girar(l, limitar(cantidad / 260, -0.6, 0.6));
      window.clearTimeout(esperaGiro);
      esperaGiro = window.setTimeout(() => { esperaGiro = 0; acomodarGiro(l); }, 160);
      return;
    }
    if (!enAnillos()) return;
    empujarMes(limitar(dy / window.innerHeight, -0.4, 0.4) * 0.8);
    window.clearTimeout(espera);
    espera = window.setTimeout(acomodarMes, 140);
  }

  function alPresionar(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || !atiende()) return;
    const l = lista();
    toque = {
      id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, vx: 0, vy: 0, eje: '',
      ancla: l ? Math.round(l.destino) : 0, libre: !!(e.target as Element).closest(LIBRES),
    };
    window.clearTimeout(espera);
    acomodarMes();
  }
  function alMover(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    if (!toque.eje) {
      if (Math.hypot(dx, dy) < 8) return;
      toque.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (toque.libre) return;
    const dt = Math.max(e.timeStamp - toque.t, 4), l = lista();
    toque.vx = toque.vx * 0.4 + (dx / dt) * 0.6;
    toque.vy = toque.vy * 0.4 + (dy / dt) * 0.6;
    if (toque.eje === 'x' && l && !mando.abierta) girar(l, -dx / anchoDePaso());
    else if (toque.eje === 'y' && enAnillos()) empujarMes((-dy / escenario.clientHeight) * 1.5);
    toque.x = e.clientX;
    toque.y = e.clientY;
    toque.t = e.timeStamp;
  }
  function alSoltar(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const { eje, vx, vy, x0, y0, libre } = toque;
    const cancelado = e.type === 'pointercancel';
    toque = null;
    const l = lista();
    if (libre) return;
    if (!eje) {
      if (cancelado || mando.abierta) return;
      const tocado = mando.tocar?.(e.clientX, e.clientY);
      if (tocado) alTocar(tocado.lista, tocado.lugar);
      return;
    }
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (mando.abierta) {
      if (eje === 'x' && l && (Math.abs(dx) > 50 || Math.abs(vx) > 0.4)) pasarFoto(l, -Math.sign(dx));
      if (eje === 'y' && (dy > 90 || (dy > 30 && vy > 0.5))) alCerrar();
      return;
    }
    if (eje === 'x' && l) {
      girar(l, limitar(-vx * 1.1, -3, 3)); // el impulso con que se soltó
      acomodarGiro(l);
    } else if (eje === 'y' && enAnillos()) {
      empujarMes(limitar(-vy * 0.35, -0.8, 0.8));
      acomodarMes();
    } else if (eje === 'y' && mando.album && dy > 120) alCerrar();
  }

  function alTeclear(e: KeyboardEvent) {
    const destino = e.target as HTMLElement;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !atiende()) return;
    if (destino.closest('input, textarea, select, dialog, .barra, .musica-vista')) return;
    const l = lista();
    const lado = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const alto = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (lado && l) {
      if (mando.abierta) pasarFoto(l, lado);
      else { l.destino = Math.round(l.destino) + lado; acomodarGiro(l); }
    } else if (alto && enAnillos()) mando.mesDestino = limitar(Math.round(mando.mesDestino) + alto, 0, Math.max(0, mando.meses.length - 1));
    else return;
    e.preventDefault();
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;
    const f = 1 - Math.exp(-dt * 4.6);
    mando.mes += (mando.mesDestino - mando.mes) * f;
    if (Math.abs(mando.mesDestino - mando.mes) < 0.0005) mando.mes = mando.mesDestino;
    const l = lista();
    if (l) {
      const paso = (l.destino - l.pos) * (1 - Math.exp(-dt * 6));
      l.pos += paso;
      mando.giro += paso * 0.3;
      if (Math.abs(l.destino - l.pos) < 0.0005) l.pos = l.destino;
    }
    const mes = limitar(Math.round(mando.mesDestino), 0, Math.max(0, mando.meses.length - 1));
    const frente = !l || !l.total ? -1 : mando.abierta ? l.indice(l.destino) : l.frente;
    if (mes !== previo.mes || frente !== previo.frente || mando.reuniendo !== previo.reuniendo) {
      previo = { mes, frente, reuniendo: mando.reuniendo };
      alCambiar(previo);
    }
  }

  escenario.addEventListener('wheel', alGirar, { passive: false });
  escenario.addEventListener('pointerdown', alPresionar);
  window.addEventListener('pointermove', alMover);
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('pointercancel', alSoltar);
  window.addEventListener('keydown', alTeclear);
  cuadro = requestAnimationFrame(animar);

  return () => {
    cancelAnimationFrame(cuadro);
    window.clearTimeout(espera);
    window.clearTimeout(esperaGiro);
    escenario.removeEventListener('wheel', alGirar);
    escenario.removeEventListener('pointerdown', alPresionar);
    window.removeEventListener('pointermove', alMover);
    window.removeEventListener('pointerup', alSoltar);
    window.removeEventListener('pointercancel', alSoltar);
    window.removeEventListener('keydown', alTeclear);
  };
}
