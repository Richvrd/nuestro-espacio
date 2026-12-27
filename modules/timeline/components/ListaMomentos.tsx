'use client';

import { type ReactNode, useMemo } from 'react';
import { diaYMes } from '../fechas';
import { type Momento, categoriaDe } from '../types';
import { Figura } from './Figura';

/** Todos los momentos unidos por un hilo, por año. */
export function ListaMomentos({ momentos, cabecera, alAbrir }: { momentos: Momento[]; cabecera: ReactNode; alAbrir: (momento: Momento) => void }) {
  const anios = useMemo(() => {
    const grupos: { anio: string; momentos: Momento[] }[] = [];
    for (const m of momentos) {
      const anio = m.date.slice(0, 4);
      if (grupos.at(-1)?.anio !== anio) grupos.push({ anio, momentos: [] });
      grupos.at(-1)!.momentos.push(m);
    }
    return grupos;
  }, [momentos]);

  return (
    <div className="gal-muro car-lista lt-lista">
      <div className="gal-muro-cabecera">{cabecera}</div>
      {anios.map(({ anio, momentos: suyos }) => (
        <section key={anio}>
          <h2>{anio}</h2>
          <ul>
            {suyos.map(m => (
              <li key={m.id}>
                <button type="button" className={`car-fila lt-fila ${m.intensity}`} onClick={() => alAbrir(m)}>
                  <Figura categoria={m.category} />
                  <strong>{m.title}</strong>
                  <span>{m.description || categoriaDe(m.category).nombre}</span>
                  <small>{diaYMes(m.date)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
