import { cuantas, irA, mando, pasar } from './mando';

const LIBRES = 'button, a, input, textarea, select, [data-libre]';
const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

interface Opciones {
  /** Cambió la cápsula que está al frente. */
  alCambiar: (frente: number) => void;
  /** Se tocó la del frente. */
  alTocar: (indice: number) => void;
}

/** Arrastrar, la rueda y las flechas giran la órbita; mantener presionado el eclipse del frente rompe su sello. */
export function iniciarGestos(escenario: HTMLElement, { alCambiar, alTocar }: Opciones) {
  let cuadro = 0, ultimo = performance.now(), espera = 0, previo = -2;
  let toque: { id: number; x: number; y: number; t: number; v: number; eje: '' | 'x' | 'y'; abre: boolean } | null = null;

  const atiende = () => mando.vista === 'orbita' && !mando.abierta && !mando.taller && cuantas() > 0;
  const avanzar = (cantidad: number) => {
    const fin = cuantas() - 1;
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
    const abre = !!mando.sello && mando.tocar?.(e.clientX, e.clientY) === Math.round(mando.destino);
    toque = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, v: 0, eje: '', abre };
    if (abre) mando.sello?.presionar();
  }
  function alMover(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    if (!toque.eje) {
      // Al romper el sello, el dedo puede moverse un poco sin soltarlo.
      if (Math.hypot(dx, dy) < (toque.abre ? 22 : 8)) return;
      if (toque.abre) mando.sello?.soltar();
      toque.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const paso = -(toque.eje === 'x' ? dx : dy) / 170;
    if (atiende()) avanzar(paso);
    toque.v = toque.v * 0.4 + (paso / Math.max(e.timeStamp - toque.t, 4)) * 0.6;
    Object.assign(toque, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  }
  function alSoltar(e: PointerEvent) {
    if (!toque || toque.id !== e.pointerId) return;
    const { eje, v, abre } = toque;
    toque = null;
    if (abre && !eje) mando.sello?.soltar();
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
    else if (e.key === 'Home' || e.key === 'End') irA(e.key === 'Home' ? 0 : cuantas() - 1);
    else return;
    e.preventDefault();
  }

  function animar(ahora: number) {
    cuadro = requestAnimationFrame(animar);
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;
    mando.pos += (mando.destino - mando.pos) * (1 - Math.exp(-dt * 4));
    if (Math.abs(mando.destino - mando.pos) < 0.0005) mando.pos = mando.destino;
    const frente = Math.round(limitar(mando.pos, 0, Math.max(0, cuantas() - 1)));
    if (frente !== previo) alCambiar(previo = frente);
  }

  // Mantener presionado no debe abrir el menú del celular.
  const alMenu = (e: Event) => { if (toque?.abre) e.preventDefault(); };
  escenario.addEventListener('contextmenu', alMenu);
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
    escenario.removeEventListener('contextmenu', alMenu);
    escenario.removeEventListener('wheel', alGirar);
    escenario.removeEventListener('pointerdown', alPresionar);
    window.removeEventListener('pointermove', alMover);
    window.removeEventListener('pointerup', alSoltar);
    window.removeEventListener('pointercancel', alSoltar);
    window.removeEventListener('keydown', alTeclear);
  };
}
