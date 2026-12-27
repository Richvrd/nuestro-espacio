'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { mando } from '../mando';

/** Segundos que hay que mantenerlo presionado. */
const DURA = 1.6;

/** Rompe el sello al mantenerlo presionado, para que nadie la abra sin querer. Con el teclado basta una pulsación. */
export function BotonAbrir({ alAbrir }: { alAbrir: () => Promise<boolean> }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [abriendo, setAbriendo] = useState(false);
  const estado = useRef({ presiona: false, solo: false, carga: 0, cuadro: 0, antes: 0, ocupado: false });
  const alAbrirRef = useRef(alAbrir);
  useEffect(() => { alAbrirRef.current = alAbrir; });

  const mover = useCallback(() => {
    const e = estado.current;
    if (e.cuadro) return;
    e.antes = performance.now();
    const paso = (ahora: number) => {
      const dt = Math.max(0, Math.min((ahora - e.antes) / 1000, 0.05));
      e.antes = ahora;
      if (!e.ocupado) e.carga = Math.max(0, Math.min(1, e.carga + (e.presiona || e.solo ? dt / DURA : -dt / 0.5)));
      mando.carga = e.carga;
      ref.current?.style.setProperty('--carga', String(e.carga));
      if (e.carga >= 1 && !e.ocupado) {
        e.ocupado = true;
        setAbriendo(true);
        navigator.vibrate?.([30, 40, 90]);
        void alAbrirRef.current().then(abrio => {
          if (abrio) { mando.carga = 0; return; }
          Object.assign(e, { ocupado: false, solo: false, presiona: false });
          setAbriendo(false);
        });
      }
      e.cuadro = e.carga > 0 || e.presiona || e.solo ? requestAnimationFrame(paso) : 0;
    };
    e.cuadro = requestAnimationFrame(paso);
  }, []);
  const presionar = useCallback(() => { estado.current.presiona = true; mover(); }, [mover]);
  const soltar = useCallback(() => { estado.current.presiona = false; }, []);

  useEffect(() => {
    const e = estado.current;
    const mio = (mando.sello = { presionar, soltar });
    return () => {
      cancelAnimationFrame(e.cuadro);
      e.cuadro = 0;
      if (mando.sello === mio) { mando.sello = null; mando.carga = 0; }
    };
  }, [presionar, soltar]);

  return (
    <button ref={ref} type="button" className="cap-abrir" aria-busy={abriendo} data-libre
      onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); presionar(); }}
      onPointerUp={soltar} onPointerCancel={soltar} onContextMenu={e => e.preventDefault()}
      onClick={e => { if (e.detail === 0) { estado.current.solo = true; mover(); } }}>
      <span>{abriendo ? 'Abriendo…' : 'Mantén presionado para abrirla'}</span>
    </button>
  );
}
