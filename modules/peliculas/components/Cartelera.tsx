'use client';

import type { ReactNode } from 'react';
import { opinionesDe } from '../estado';
import type { Opinion, Persona, Titulo } from '../types';
import { Afiche } from './Afiche';
import { InsigniaNota } from './InsigniaNota';

interface CarteleraProps {
  titulos: Titulo[];
  opiniones: Opinion[];
  yo: Persona;
  cabecera: ReactNode;
  alAbrir: (titulo: Titulo) => void;
}

/** Todos los títulos con su afiche. */
export function Cartelera({ titulos, opiniones, yo, cabecera, alAbrir }: CarteleraProps) {
  return (
    <div className="gal-muro car-lista cin-cartelera">
      <div className="gal-muro-cabecera">{cabecera}</div>
      <ul>
        {titulos.map(t => {
          const suyas = opinionesDe(t, opiniones);
          const dice = t.estado === 'viendo' ? (t.capitulo ? `Temporada ${t.temporada}, capítulo ${t.capitulo}` : 'Por empezar')
            : t.estado === 'pendiente' ? (t.quieren.length > 1 ? 'La quieren ver los dos' : t.anio) : !t.opinaron.includes(yo.id) ? 'Falta tu nota' : t.anio;
          return (
            <li key={t.id}>
              <button type="button" className={`cin-celda ${t.estado}`} onClick={() => alAbrir(t)}>
                <Afiche ruta={t.afiche} titulo={t.titulo} />
                {suyas.length > 0 && <span className="cin-notas">{suyas.map(o => <InsigniaNota key={o.de} nota={o.nota} />)}</span>}
                <strong>{t.titulo}</strong>
                <small>{dice}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
