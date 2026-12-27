import { daLaVuelta, indiceDe, irA, mando, pasar } from './mando';

const LIBRES = 'button, a, input, textarea, select, [data-libre]';
const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

interface Opciones {
  /** Cambió la carta que está al frente. */
  alCambiar: (frente: number) => void;
  /** Se tocó el pétalo del frente. */
  alAbrir: (indice: number) => void;
}

/** Arrastrar, la rueda y las flechas giran la rosa. Devuelve la función de limpieza. */
export function iniciarGestos(escenario: HTMLElement, { alCambiar, alAbrir }: Opciones) {
  let cuadro = 0, ultimo = performance.now(), espera = 0, previo = -2;
  let toque: { id: number; x: number; y: number; t: number; v: number; eje: '' | 'x' | 'y' } | null = null;

  const atiende = () => mando.vista === 'rosa' && !mando.abierta && mando.cartas.length > 0;
  const girar = (cantidad: number) => {
    const fuera = !daLaVuelta() && ((mando.destino + cantidad < 0 && cantidad < 0) || (mando.destino + cantidad > mando.cartas.length - 1 && cantidad > 0));
    mando.destino += cantidad * (fuera ? 0.25 : 1);
  };
  const acomodar = () => {
    if (!atiende()) return;
    mando.destino = Math.round(daLaVuelta() ? mando.destino : limitar(mando.destino, 0, mando.cartas.length - 1));
  };

  function alGirar(e: WheelEvent) {
    if (e.ctrlKey || !atiende() || (e.target as Element).closest('[data-libre]')) return;
    e.preventDefault();
    const escala = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const cantidad = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * escala;
    girar(limitar(cantidad / 170, -0.6, 0.6));
    window.clearTimeout(espera);
    espera = window.setTimeout(acomodar, 150);
  }
  function alPresionar(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || !atiende() || (e.target as Element).closest(LIBRES)) return;
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, eje: '' };
    window.clearTimeout(espera);
  }
  function alMover(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    if (!toque.eje) {
      if (Math.hypot(dx, dy) < 8) return;
      toque.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const paso = -(toque.eje === 'x' ? dx : dy) / 130;
    if (atiende()) girar(paso);
    toque.v = toque.v * 0.4 + (paso / Math.max(e.timeStamp - toque.t, 4)) * 0.6;
    Object.assign(toque, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  }
  function alSoltar(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const { eje, v } = toque;
    toque = null;
    if (!atiende()) return;
    if (eje) {
      girar(limitar(v * 160, -2.5, 2.5)); // el impulso con que se soltó
      acomodar();
      return;
    }
    const lugar = e.type === 'pointercancel' ? null : mando.tocar?.(e.clientX, e.clientY);
    if (lugar === null || lugar === undefined) return;
    if (lugar === Math.round(mando.destino)) alAbrir(indiceDe(lugar));
    else mando.destino = lugar;
  }
  function alTeclear(e: KeyboardEvent) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !atiende()) return;
    if ((e.target as HTMLElement).closest('input, textarea, select, dialog, .barra, .musica-vista')) return;
    const sentido = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (sentido) pasar(sentido);
    else if (e.key === 'Home' || e.key === 'End') irA(e.key === 'Home' ? 0 : mando.cartas.length - 1);
    else return;
    e.preventDefault();
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;
    mando.pos += (mando.destino - mando.pos) * (1 - Math.exp(-dt * 5.4));
    if (Math.abs(mando.destino - mando.pos) < 0.0005) mando.pos = mando.destino;
    const n = mando.cartas.length;
    const frente = !n ? -1 : indiceDe(daLaVuelta() ? mando.pos : limitar(mando.pos, 0, n - 1));
    if (frente !== previo) alCambiar(previo = frente);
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
    escenario.removeEventListener('wheel', alGirar);
    escenario.removeEventListener('pointerdown', alPresionar);
    window.removeEventListener('pointermove', alMover);
    window.removeEventListener('pointerup', alSoltar);
    window.removeEventListener('pointercancel', alSoltar);
    window.removeEventListener('keydown', alTeclear);
  };
}
