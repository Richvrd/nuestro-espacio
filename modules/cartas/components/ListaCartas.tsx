'use client';

import { type CSSProperties, type ReactNode, useMemo } from 'react';
import { COUPLE } from '@/lib/constants';
import { diaYMes, mesYAnio } from '../fechas';
import { type Carta, animoDe } from '../types';

/** Todas las cartas en una lista, por mes. */
export function ListaCartas({ cartas, yo, cabecera, alAbrir }: { cartas: Carta[]; yo: string; cabecera: ReactNode; alAbrir: (indice: number) => void }) {
  const meses = useMemo(() => {
    const grupos: { mes: string; cartas: { carta: Carta; i: number }[] }[] = [];
    cartas.forEach((carta, i) => {
      const mes = mesYAnio(carta.created_at);
      if (grupos.at(-1)?.mes !== mes) grupos.push({ mes, cartas: [] });
      grupos.at(-1)!.cartas.push({ carta, i });
    });
    return grupos;
  }, [cartas]);

  return (
    <div className="gal-muro car-lista">
      <div className="gal-muro-cabecera">{cabecera}</div>
      {meses.map(({ mes, cartas: suyas }) => (
        <section key={mes}>
          <h2>{mes}</h2>
          <ul>
            {suyas.map(({ carta, i }) => {
              const capullo = !!carta.unread && carta.to_name === yo, animo = animoDe(carta.mood);
              return (
                <li key={carta.id}>
                  <button type="button" className={`car-fila ${carta.from_name === COUPLE.name1 ? 'de-rosa' : 'de-oro'}${capullo ? ' capullo' : ''}`} onClick={() => alAbrir(i)}
                    style={animo && { '--animo': animo.color } as CSSProperties}>
                    <i aria-hidden="true" />
                    <strong>{carta.subject}</strong>
                    <span>{capullo ? 'Una carta nueva te espera' : carta.body}</span>
                    <small>De {carta.from_name}<br />{diaYMes(carta.created_at)}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
