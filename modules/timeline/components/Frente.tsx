'use client';

import { claseTitulo } from '@/modules/cartas/titulo';
import { useResumen } from '@/modules/galeria/hooks/useResumen';
import { enSuHistoria, fechaLarga } from '../fechas';
import type { Momento } from '../types';

/** El momento que está al frente del hilo. Se resume hasta caber entre el título y los controles. */
export function Frente({ momento, alAbrir }: { momento: Momento; alAbrir: () => void }) {
  const ref = useResumen<HTMLDivElement>(4, momento);
  return (
    <div ref={ref} className="car-frente lt-frente" aria-live="polite">
      <p className="car-frente-linea">{fechaLarga(momento.date)}</p>
      <h2 className={claseTitulo(momento.title)}>{momento.title}</h2>
      <p className="lt-lapso">{enSuHistoria(momento.date)}</p>
      {momento.description && <p className="car-frente-texto">{momento.description}</p>}
      <button type="button" className="gal-boton" onClick={alAbrir}>Volver a este día</button>
    </div>
  );
}
