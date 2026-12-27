'use client';

import type { ReactNode } from 'react';
import { esPara, nombreDe, puedeAbrir, quienes } from '../estado';
import { diaLargo } from '../fechas';
import type { Capsula, Persona } from '../types';
import { Eclipse } from './Eclipse';

interface ListaProps {
  capsulas: Capsula[];
  yo: Persona;
  ahora: number;
  cabecera: ReactNode;
  alElegir: (capsula: Capsula) => void;
}

/** Todas las cápsulas, por lo que les falta para abrirse. */
export function ListaCapsulas({ capsulas, yo, ahora, cabecera, alElegir }: ListaProps) {
  const lista = (c: Capsula) => !!c.abre_en && puedeAbrir(c, yo.id, ahora);
  const GRUPOS: [string, Capsula[]][] = [
    ['Ya se pueden abrir', capsulas.filter(lista)],
    ['Esperan su día', capsulas.filter(c => !c.abierta_en && c.abre_en && !lista(c))],
    ['Para cuando las necesites', capsulas.filter(c => !c.abierta_en && !c.abre_en && esPara(c, yo.id))],
    ['Esperan su momento', capsulas.filter(c => !c.abierta_en && !c.abre_en && !esPara(c, yo.id))],
    ['Abiertas', capsulas.filter(c => c.abierta_en)],
  ];
  return (
    <div className="gal-muro car-lista lt-lista cap-lista">
      <div className="gal-muro-cabecera">{cabecera}</div>
      {GRUPOS.map(([nombre, suyas]) => suyas.length > 0 && (
        <section key={nombre}>
          <h2>{nombre}</h2>
          <ul>
            {suyas.map(c => (
              <li key={c.id}>
                <button type="button" className="car-fila lt-fila" onClick={() => alElegir(c)}>
                  <Eclipse capsula={c} yo={yo} ahora={ahora} />
                  <strong>{nombreDe(c)}</strong>
                  <span>{quienes(c, yo)}</span>
                  <small>{c.abierta_en ? diaLargo(c.abierta_en) : c.abre_en && diaLargo(c.abre_en)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
