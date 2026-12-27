'use client';

import { type CSSProperties, useEffect, useRef } from 'react';
import { opinionesDe, resumir } from '../estado';
import type { Opinion, Titulo } from '../types';
import { Afiche } from './Afiche';
import { InsigniaNota } from './InsigniaNota';

interface HistoriaProps {
  titulos: Titulo[];
  opiniones: Opinion[];
  saliendo: boolean;
  /** Hay otra ventana encima. */
  oculta: boolean;
  alCerrar: () => void;
  alVer: (titulo: Titulo) => void;
}

/** «120 horas», o los minutos si todavía es menos de una. */
const horas = (minutos: number): [number, string] => (minutos < 60 ? [minutos, 'minutos juntos'] : [Math.round(minutos / 60), Math.round(minutos / 60) === 1 ? 'hora juntos' : 'horas juntos']);

/** Todo lo que han visto, en unas cuantas cifras. */
export function Historia({ titulos, opiniones, saliendo, oculta, alCerrar, alVer }: HistoriaProps) {
  const cerrarRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!oculta) cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }, [oculta]);
  const r = resumir(titulos, opiniones);
  const cifras: [number, string][] = [
    [r.peliculas, r.peliculas === 1 ? 'película' : 'películas'],
    ...(r.series ? [[r.series, r.series === 1 ? 'serie' : 'series'] as [number, string]] : []),
    ...(r.minutos ? [horas(r.minutos)] : []),
  ];
  const tira = (nombre: string, lista: Titulo[], notas = true) => lista.length > 0 && (
    <section>
      <h3>{nombre}</h3>
      <ul className="cin-tira">
        {lista.map(t => (
          <li key={t.id}>
            <button type="button" onClick={() => alVer(t)} aria-label={t.titulo}>
              <Afiche ruta={t.afiche} titulo={t.titulo} ancho={154} />
              {notas ? <span className="cin-notas">{opinionesDe(t, opiniones).map(o => <InsigniaNota key={o.de} nota={o.nota} />)}</span> : <small>{t.vistas.length} veces</small>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
  const mayor = r.generos[0]?.[1] ?? 1;
  return (
    <section className={`lt-taller cin-historia${saliendo ? ' sale' : ''}`} role="dialog" aria-label="Su historia de cine" inert={oculta || saliendo} data-libre>
      <div className="lt-rollo" tabIndex={0} aria-label="Resumen">
        <h2>Su historia de <em>cine</em></h2>
        {!r.peliculas && !r.series ? <p>Cuando marquen la primera como vista, aquí empezará su historia.</p> : (
          <>
            <div className="cin-cifras">{cifras.map(([n, nombre]) => <p key={nombre}><strong>{n.toLocaleString('es-CL')}</strong>{nombre}</p>)}</div>
            {r.sinDuracion > 0 && r.minutos > 0 && <p className="cin-aclara">Sin contar {r.sinDuracion === 1 ? 'una de la que' : `${r.sinDuracion} de las que`} no se sabe cuánto dura{r.sinDuracion === 1 ? '' : 'n'}.</p>}
            {r.afinidad !== null && (
              <div className="cin-afinidad" style={{ '--parte': r.afinidad / 100 } as CSSProperties}>
                <strong>{r.afinidad} %</strong><span>de afinidad entre sus notas</span><i aria-hidden="true" />
              </div>
            )}
            {r.generos.length > 0 && (
              <section>
                <h3>Lo que más ven</h3>
                <ul className="cin-generos">{r.generos.map(([g, n]) => <li key={g} style={{ '--parte': n / mayor } as CSSProperties}><span>{g}</span><b>{n}</b></li>)}</ul>
              </section>
            )}
            {tira('Las favoritas de los dos', r.favoritas.map(j => j.titulo))}
            {tira('Sintieron lo mismo', r.coinciden.map(j => j.titulo))}
            {tira('No se pusieron de acuerdo', r.discrepan.map(j => j.titulo))}
            {tira('Las que volvieron a ver', r.repetidas, false)}
            {r.faltan > 0 && <p className="cin-aclara">{r.faltan === 1 ? 'A una le falta' : `A ${r.faltan} les falta`} alguna nota.</p>}
          </>
        )}
      </div>
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
    </section>
  );
}
