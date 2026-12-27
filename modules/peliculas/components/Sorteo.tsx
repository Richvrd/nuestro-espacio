'use client';

import { useEffect, useRef } from 'react';
import { type Gustos, TIEMPOS, candidatas, generosDe } from '../estado';
import type { Titulo } from '../types';

interface SorteoProps {
  titulos: Titulo[];
  gustos: Gustos;
  alCambiar: (gustos: Gustos) => void;
  saliendo: boolean;
  alCerrar: () => void;
  alSortear: () => void;
}

/** «¿Qué vemos hoy?»: cuánto tiempo tienen y qué se les antoja. El cielo elige. */
export function Sorteo({ titulos, gustos, alCambiar, saliendo, alCerrar, alSortear }: SorteoProps) {
  const cerrarRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }, []);
  const porVer = titulos.filter(t => t.estado !== 'vista');
  const sirven = candidatas(titulos, gustos);
  const favoritas = sirven.filter(t => t.quieren.length > 1).length;
  const conSeries = porVer.some(t => t.tipo === 'serie') && porVer.some(t => t.tipo === 'pelicula');
  const opciones = <T,>(titulo: string, lista: [T, string][], valor: T, elegir: (v: T) => void) => (
    <div className="lt-opciones" role="group" aria-label={titulo}>
      <p>{titulo}</p>
      <div>{lista.map(([v, nombre]) => <button key={nombre} type="button" aria-pressed={v === valor} onClick={() => elegir(v)}>{nombre}</button>)}</div>
    </div>
  );
  return (
    <section className={`lt-taller cin-sorteo${saliendo ? ' sale' : ''}`} role="dialog" aria-label="¿Qué vemos hoy?" inert={saliendo} data-libre>
      <div className="lt-rollo gal-formulario">
        <h2>¿Qué vemos <em>hoy</em>?</h2>
        {opciones('¿Cuánto tiempo tienen?', TIEMPOS, gustos.tiempo, tiempo => alCambiar({ ...gustos, tiempo }))}
        {conSeries && opciones<Gustos['tipo']>('¿Película o serie?', [['', 'Da igual'], ['pelicula', 'Película'], ['serie', 'Un capítulo']], gustos.tipo, tipo => alCambiar({ ...gustos, tipo }))}
        {opciones('¿De qué género?', [['', 'Cualquiera'], ...generosDe(porVer).slice(0, 12).map(([g]): [string, string] => [g, g])], gustos.genero, genero => alCambiar({ ...gustos, genero }))}
        <p className="cin-sirven" role="status">
          {!sirven.length ? 'Ninguna de su lista cumple con eso.' : sirven.length === 1 ? 'Solo hay una que cumple con eso.' : `Hay ${sirven.length} para elegir.${favoritas ? ' Las que quieren ver los dos tienen más posibilidades.' : ''}`}
        </p>
        <button type="button" className="gal-boton" disabled={!sirven.length} onClick={alSortear}>Que el cielo elija</button>
      </div>
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
    </section>
  );
}
