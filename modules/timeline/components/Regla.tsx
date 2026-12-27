'use client';

import { type CSSProperties, type PointerEvent, useMemo, useRef } from 'react';
import { diasEntre } from '../fechas';
import { type Momento, categoriaDe } from '../types';

interface ReglaProps {
  momentos: Momento[];
  frente: number;
  alIr: (indice: number) => void;
  alPasar: (sentido: number) => void;
}

/** Toda la historia en una línea, del primer momento al más reciente. Se toca o se arrastra para viajar. */
export function Regla({ momentos, frente, alIr, alPasar }: ReglaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const ultimo = momentos.length - 1;
  const { lugares, anios } = useMemo(() => {
    const desde = momentos[ultimo].date, total = Math.max(1, diasEntre(desde, momentos[0].date));
    const parte = (fecha: string) => diasEntre(desde, fecha) / total;
    const primero = Number(desde.slice(0, 4)), hasta = Number(momentos[0].date.slice(0, 4));
    // Con muchos años se escriben solo algunos para que no se encimen.
    const cada = Math.ceil((hasta - primero) / 5) || 1;
    return {
      lugares: momentos.map(m => parte(m.date)),
      anios: Array.from({ length: hasta - primero }, (_, i) => primero + i + 1).filter(a => (hasta - a) % cada === 0).map(a => ({ anio: a, parte: parte(`${a}-01-01`) })),
    };
  }, [momentos, ultimo]);

  function buscar(e: PointerEvent) {
    const caja = ref.current!.getBoundingClientRect();
    const parte = (e.clientX - caja.left) / caja.width;
    let mejor = 0;
    lugares.forEach((l, i) => { if (Math.abs(l - parte) < Math.abs(lugares[mejor] - parte)) mejor = i; });
    if (mejor !== frente) alIr(mejor);
  }

  return (
    <div className="lt-regla" data-libre>
      <button type="button" aria-label="Momento anterior en el tiempo" disabled={frente >= ultimo} onClick={() => alPasar(1)}>‹</button>
      <div className="lt-regla-zona" aria-hidden="true"
        onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); buscar(e); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) buscar(e); }}>
        <div ref={ref} className="lt-regla-linea">
          {anios.map(({ anio, parte }) => <small key={anio} style={{ left: `${parte * 100}%` }}>{anio}</small>)}
          {momentos.map((m, i) => (
            <i key={m.id} className={`${m.intensity}${i === frente ? ' aqui' : ''}`} style={{ left: `${lugares[i] * 100}%`, '--tono': categoriaDe(m.category).color } as CSSProperties} />
          ))}
        </div>
      </div>
      <button type="button" aria-label="Momento siguiente en el tiempo" disabled={frente <= 0} onClick={() => alPasar(-1)}>›</button>
      <span className="solo-lector">{momentos.length - frente} de {momentos.length}</span>
    </div>
  );
}
