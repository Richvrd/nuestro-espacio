import { musica } from '@/components/layout/musica';
import { DESTACADAS, VUELO, crearGuion } from './guion';

/** Música y efectos en una sola pista, con los tiempos de guion.ts para tres fotos destacadas. */
const PISTA = '/cumple-mes/evento.mp3';
const MENSAJE = crearGuion(DESTACADAS).mensaje;
/** Diferencia que no se nota, en segundos. */
const TOLERANCIA = 0.08;
const DESVANECE = 600;

let pista: HTMLAudioElement | null = null;
/** Lo que se salta de la pista cuando hay menos fotos. Cada foto ocupa dos compases, así que la música calza. */
let salto = 0;
let soltar: (() => void) | null = null;

function preparar() {
  if (pista) return pista;
  pista = new Audio(PISTA);
  pista.preload = 'auto';
  return pista;
}

const reproducir = () => { pista?.play().catch(() => {}); };

export const sonido = {
  /** Empieza a descargar para que suene a tiempo. */
  preparar() { preparar(); },

  /** Si el navegador no permite sonido todavía, empieza con el primer toque o tecla. */
  empezar(fotos: number, alCambiar: (suena: boolean) => void) {
    sonido.parar();
    const el = preparar();
    salto = MENSAJE - crearGuion(fotos).mensaje;
    const avisar = () => alCambiar(!el.paused && !el.muted);
    const alTocar = (e: Event) => {
      if (el.paused && !el.ended && (e as KeyboardEvent).key !== 'Escape' && !(e.target as Element).closest?.('button')) reproducir();
    };
    let oculta = false;
    const alOcultar = () => {
      if (document.hidden) { oculta = !el.paused; el.pause(); }
      else if (oculta) reproducir();
    };
    const eventos = ['play', 'pause', 'volumechange'] as const;
    eventos.forEach(n => el.addEventListener(n, avisar));
    window.addEventListener('click', alTocar);
    window.addEventListener('keydown', alTocar);
    document.addEventListener('visibilitychange', alOcultar);
    soltar = () => {
      eventos.forEach(n => el.removeEventListener(n, avisar));
      window.removeEventListener('click', alTocar);
      window.removeEventListener('keydown', alTocar);
      document.removeEventListener('visibilitychange', alOcultar);
    };
    musica.callar();
    avisar();
    reproducir();
  },

  /** Para la versión sin animación. */
  irAlMensaje() { if (pista) pista.currentTime = MENSAJE; },

  /** Cuánto va adelante la pista del instante "t" de la animación. Si se alejó mucho, la acomoda. */
  desfase(t: number) {
    if (!pista || pista.paused || pista.seeking || pista.readyState < 3) return 0;
    const debe = t + (t >= VUELO ? salto : 0), va = pista.currentTime - debe;
    if (Math.abs(va) > 1) { pista.currentTime = debe; return 0; }
    return Math.sign(va) * Math.max(0, Math.abs(va) - TOLERANCIA);
  },

  alternar() {
    if (!pista) return;
    if (pista.paused) { pista.muted = false; reproducir(); }
    else pista.muted = !pista.muted;
  },

  /** Baja el volumen, suelta la pista y devuelve la música del sitio. */
  parar() {
    if (!soltar || !pista) return;
    soltar();
    soltar = null;
    const el = pista, desde = performance.now(), inicial = el.volume;
    pista = null;
    const id = window.setInterval(() => {
      const queda = 1 - (performance.now() - desde) / DESVANECE;
      if (queda > 0 && !el.paused) { el.volume = inicial * queda; return; }
      window.clearInterval(id);
      el.pause();
      el.removeAttribute('src');
      el.load();
      if (!soltar) musica.volver();
    }, 40);
  },
};
