import { cuantos, irA, mando, pasar, vaiven } from './mando';

const LIBRES = 'button, a, input, textarea, select, [data-libre]';
const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

interface Opciones {
  /** Cambió el cometa que está al frente. */
  alCambiar: (frente: number) => void;
  /** Se tocó el del frente. */
  alTocar: (indice: number) => void;
  /** Terminó el sorteo. */
  alDetenerse: () => void;
}

/** Arrastrar, la rueda y las flechas pasan de un cometa a otro; tocar uno lo acerca. */
export function iniciarGestos(escenario: HTMLElement, { alCambiar, alTocar, alDetenerse }: Opciones) {
  let cuadro = 0, ultimo = performance.now(), espera = 0, previo = -2;
  let toque: { id: number; x: number; y: number; t: number; v: number; eje: '' | 'x' | 'y' } | null = null;

  const atiende = () => mando.vista === 'cometas' && !mando.abierta && !mando.panel && !mando.giro && cuantos() > 0;
  const avanzar = (cantidad: number) => {
    const fin = cuantos() - 1;
    const fuera = (mando.destino + cantidad < 0 && cantidad < 0) || (mando.destino + cantidad > fin && cantidad > 0);
    mando.destino = limitar(mando.destino + cantidad * (fuera ? 0.25 : 1), -0.35, fin + 0.35);
  };
  const acomodar = () => { if (atiende()) irA(Math.round(mando.destino)); };

  function alGirar(e: WheelEvent) {
    if (e.ctrlKey || !atiende() || (e.target as Element).closest('[data-libre]')) return;
    e.preventDefault();
    const escala = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const cantidad = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * escala;
    avanzar(limitar(cantidad / 210, -0.6, 0.6));
    window.clearTimeout(espera);
    espera = window.setTimeout(acomodar, 150);
  }
  function alPresionar(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || !atiende() || (e.target as Element).closest(LIBRES)) return;
    window.clearTimeout(espera);
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, eje: '' };
  }
  function alMover(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    if (!toque.eje) {
      if (Math.hypot(dx, dy) < 8) return;
      toque.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const paso = -(toque.eje === 'x' ? dx : dy) / 170;
    if (atiende()) avanzar(paso);
    toque.v = toque.v * 0.4 + (paso / Math.max(e.timeStamp - toque.t, 4)) * 0.6;
    Object.assign(toque, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  }
  function alSoltar(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const { eje, v } = toque;
    toque = null;
    if (!atiende()) return;
    if (eje) {
      avanzar(limitar(v * 150, -2.5, 2.5)); // el impulso con que se soltó
      acomodar();
      return;
    }
    const lugar = e.type === 'pointercancel' ? null : mando.tocar?.(e.clientX, e.clientY);
    if (lugar === null || lugar === undefined) return;
    if (lugar === Math.round(mando.destino)) alTocar(lugar);
    else irA(lugar);
  }
  function alTeclear(e: KeyboardEvent) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !atiende()) return;
    if ((e.target as HTMLElement).closest('input, textarea, select, dialog, .barra, .musica-vista')) return;
    const sentido = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1 }[e.key];
    if (sentido) pasar(sentido);
    else if (e.key === 'Home' || e.key === 'End') irA(e.key === 'Home' ? 0 : cuantos() - 1);
    else return;
    e.preventDefault();
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;
    const { giro } = mando, n = cuantos();
    if (giro && n) {
      const f = Math.min(1, Math.max(0, (ahora - giro.inicio) / giro.dura));
      mando.pos = vaiven(giro.desde + (giro.hasta - giro.desde) * (1 - (1 - f) ** 3.2));
      if (f === 1) {
        mando.pos = mando.destino = Math.round(vaiven(giro.hasta));
        mando.giro = null;
        alDetenerse();
      }
      return;
    }
    mando.pos += (mando.destino - mando.pos) * (1 - Math.exp(-dt * 4.4));
    if (Math.abs(mando.destino - mando.pos) < 0.0005) mando.pos = mando.destino;
    const frente = Math.round(limitar(mando.pos, 0, Math.max(0, n - 1)));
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
