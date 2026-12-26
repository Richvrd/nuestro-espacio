'use client';

import { type CSSProperties, use, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { puntoCorazon } from '@/modules/cielo/composicion';
import { ComposicionContext } from './ComposicionContext';
import { Destello } from './Pareja';

export interface MomentoEstrella { id: string; titulo: string; detalle: string; fecha: string }

/* Lugares del corazón donde hay estrella, y cuáles guardan un momento. */
const ESTRELLAS = [0, 0.07, 0.13, 0.2, 0.27, 0.36, 0.5, 0.62, 0.71, 0.8, 0.87, 0.94];
const SITIOS = {
  ancha: [{ i: 9, lado: 'arriba' }, { i: 2, lado: 'derecha' }, { i: 6, lado: 'derecha' }],
  alta: [{ i: 9, lado: 'arriba' }, { i: 3, lado: 'arriba' }, { i: 6, lado: 'abajo' }],
};

const sinCambios = () => () => {};

/** Un corazón de estrellas en el que cada momento es una estrella que se toca. */
export function ConstelacionMomentos({ momentos }: { momentos: MomentoEstrella[] }) {
  const comp = use(ComposicionContext);
  // Llega por partes desde el servidor: el primer dibujo tiene que coincidir con el suyo, que no conoce la pantalla.
  const montado = useSyncExternalStore(sinCambios, () => true, () => false);
  // Se conserva al cerrar para que el texto no desaparezca antes que el fondo.
  const [leido, setLeido] = useState<MomentoEstrella | null>(null);
  const lecturaRef = useRef<HTMLDialogElement>(null);
  if (!comp || !montado) return null;
  const { constelacion, rotulos, vertical, u, ancho, alto } = comp;
  const puntos = ESTRELLAS.map(t => puntoCorazon(constelacion, t));
  const sitios = vertical ? SITIOS.alta : SITIOS.ancha;
  const conMomento = sitios.slice(0, momentos.length).map(s => s.i);

  // En vertical los rótulos de arriba se reparten el ancho, uno en cada mitad.
  const centro = Math.min(ancho / 4, constelacion.r * 0.86);
  const anchoRotulo = 2 * Math.min(centro, ancho / 2 - centro) - 16;
  const lugar = ([x, y]: [number, number], lado: string): Record<`--${string}`, string> => (vertical && lado === 'arriba'
    ? { '--x': `${ancho / 2 + Math.sign(x - ancho / 2) * centro}px`, '--y': `${rotulos.y}px`, '--salto': `${y - rotulos.y}px`, '--ancho': `${anchoRotulo}px` }
    : { '--x': `${x}px`, '--y': `${y}px` });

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
        return (
          <button key={m.id} type="button" className={`momento momento-${lado}`}
            style={lugar(puntos[i], lado) as CSSProperties}
            aria-haspopup="dialog" onClick={() => { setLeido(m); lecturaRef.current?.showModal(); }}>
            <span className="momento-titulo">{m.titulo}</span>
            <span className="momento-fecha">{m.fecha}</span>
          </button>
        );
      })}
      {/* Fuera del recorrido, para que deslizar el texto no cambie de escena. */}
      {createPortal(
        <dialog ref={lecturaRef} className="lectura" aria-labelledby="lectura-titulo"
          onClick={e => { if (!(e.target as Element).closest('.lectura-texto')) lecturaRef.current?.close(); }}>
          <div className="lectura-caja">
            <svg width="56" height="56" viewBox="-22 -22 44 44" aria-hidden="true"><Destello /></svg>
            <h3 id="lectura-titulo">{leido?.titulo}</h3>
            <p className="lectura-fecha">{leido?.fecha}</p>
            {leido?.detalle && <p className="lectura-texto" tabIndex={-1}>{leido.detalle}</p>}
            <button type="button" className="enlace-inicio">Cerrar</button>
          </div>
        </dialog>,
        document.body,
      )}
    </div>
  );
}
