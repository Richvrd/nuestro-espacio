'use client';

import { type CSSProperties, useLayoutEffect, useRef } from 'react';
import { fechaLarga } from '../fechas';
import { claseTitulo } from '../titulo';
import { type Carta, animoDe } from '../types';

/** Cuánto se puede resumir: menos líneas, sin texto, sin ánimo y, al final, el asunto en una línea. */
const RESUMENES = 5;

/** La carta que está al frente de la rosa. Se resume hasta caber entre el título y los filtros. */
export function Frente({ carta, nueva, alAbrir }: { carta: Carta; nueva: boolean; alAbrir: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const animo = animoDe(carta.mood);

  useLayoutEffect(() => {
    const caja = ref.current!;
    const ajustar = () => {
      for (let i = 0; i <= RESUMENES; i++) {
        caja.dataset.resumen = String(i);
        if (caja.scrollHeight <= caja.clientHeight + 1) return;
      }
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(caja);
    // Las medidas cambian cuando llega la letra definitiva.
    document.fonts.addEventListener('loadingdone', ajustar);
    return () => { observador.disconnect(); document.fonts.removeEventListener('loadingdone', ajustar); };
  }, [carta, nueva]);

  return (
    <div ref={ref} className="car-frente" aria-live="polite">
      <p className="car-frente-linea">De {carta.from_name}, {fechaLarga(carta.created_at)}</p>
      <h2 className={claseTitulo(carta.subject)}>{carta.subject}</h2>
      <p className="car-frente-texto">{nueva ? 'Una carta nueva te espera, cerrada en su capullo.' : carta.body}</p>
      {animo && <p className="car-animo" style={{ '--animo': animo.color } as CSSProperties}><i />{animo.nombre}</p>}
      <button type="button" className="gal-boton" onClick={alAbrir}>Abrir la carta</button>
    </div>
  );
}
