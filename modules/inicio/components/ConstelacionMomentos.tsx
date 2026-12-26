'use client';

import { type CSSProperties, use, useState, useSyncExternalStore } from 'react';
import { puntoCorazon } from '@/modules/cielo/composicion';
import { ComposicionContext } from './ComposicionContext';
import { Destello } from './Pareja';

export interface MomentoEstrella { id: string; titulo: string; detalle: string; fecha: string }

/* Lugares del corazón donde hay estrella, y cuáles guardan un momento. */
const ESTRELLAS = [0, 0.07, 0.13, 0.19, 0.27, 0.36, 0.5, 0.62, 0.71, 0.8, 0.87, 0.94];
const SITIOS = {
  ancha: [{ i: 9, lado: 'arriba' }, { i: 2, lado: 'derecha' }, { i: 6, lado: 'derecha' }],
  alta: [{ i: 9, lado: 'arriba' }, { i: 4, lado: 'izquierda' }, { i: 6, lado: 'abajo' }],
};

const sinCambios = () => () => {};

/** Un corazón de estrellas en el que cada momento es una estrella que se toca. */
export function ConstelacionMomentos({ momentos }: { momentos: MomentoEstrella[] }) {
  const comp = use(ComposicionContext);
  // Llega por partes desde el servidor: el primer dibujo tiene que coincidir con el suyo, que no conoce la pantalla.
  const montado = useSyncExternalStore(sinCambios, () => true, () => false);
  const [abierto, setAbierto] = useState<string | null>(null);
  if (!comp || !montado) return null;
  const { constelacion, vertical, u, ancho, alto } = comp;
  const puntos = ESTRELLAS.map(t => puntoCorazon(constelacion, t));
  const sitios = vertical ? SITIOS.alta : SITIOS.ancha;
  const conMomento = sitios.slice(0, momentos.length).map(s => s.i);

  return (
    <div className="constelacion">
      <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
        <polygon points={puntos.map(p => p.join()).join(' ')} pathLength={1} />
        {puntos.map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${Math.max(u, 0.8) * (conMomento.includes(i) ? 1.7 : 0.62 + (i % 3) * 0.16)})`}>
            <Destello k={i} />
          </g>
        ))}
      </svg>
      {momentos.slice(0, sitios.length).map((m, k) => {
        const { i, lado } = sitios[k];
        const [x, y] = puntos[i];
        const activo = abierto === m.id;
        return (
          <button key={m.id} type="button" className={`momento momento-${lado}${activo ? ' momento-abierto' : ''}`}
            style={{ '--x': `${x}px`, '--y': `${y}px`, '--k': k } as CSSProperties}
            aria-expanded={m.detalle ? activo : undefined} onClick={() => setAbierto(activo ? null : m.id)}>
            <span className="momento-titulo">{m.titulo}</span>
            <span className="momento-fecha">{m.fecha}</span>
            {m.detalle && <span className="momento-detalle" hidden={!activo}>{m.detalle}</span>}
          </button>
        );
      })}
    </div>
  );
}
