'use client';

import { useEffect, useRef, useState } from 'react';
import { buscar } from '../datos';
import type { Estado, Resultado, Titulo } from '../types';
import { Afiche } from './Afiche';

interface BuscarProps {
  titulos: Titulo[];
  saliendo: boolean;
  alCerrar: () => void;
  /** Devuelve si se pudo agregar. */
  alAgregar: (resultado: Resultado, estado: Estado) => Promise<boolean>;
  alVer: (titulo: Titulo) => void;
}

const DONDE = { pendiente: 'Ya está por ver', viendo: 'La están viendo', vista: 'Ya la vieron' };

/** Busca películas y series y las agrega donde corresponda. */
export function Buscar({ titulos, saliendo, alCerrar, alAgregar, alVer }: BuscarProps) {
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [estado, setEstado] = useState<'quieta' | 'buscando' | 'lista' | 'fallo'>('quieta');
  const [intento, setIntento] = useState(0);
  const [ocupada, setOcupada] = useState('');
  const campoRef = useRef<HTMLInputElement>(null);
  useEffect(() => { campoRef.current?.focus({ preventScroll: true }); }, []);

  const limpio = texto.trim();
  useEffect(() => {
    if (limpio.length < 2) return;
    // Al seguir escribiendo se cancela lo anterior: así una respuesta vieja no pisa a la nueva.
    const control = new AbortController();
    const id = window.setTimeout(() => {
      setEstado('buscando');
      buscar(limpio, control.signal).then(r => { setResultados(r); setEstado('lista'); }, () => { if (!control.signal.aborted) setEstado('fallo'); });
    }, 350);
    return () => { window.clearTimeout(id); control.abort(); };
  }, [limpio, intento]);

  const corto = limpio.length < 2;
  async function agregar(r: Resultado, donde: Estado) {
    setOcupada(`${r.tipo}${r.tmdb_id}`);
    await alAgregar(r, donde);
    setOcupada('');
  }
  return (
    <section className={`lt-taller cin-buscar${saliendo ? ' sale' : ''}`} role="dialog" aria-label="Agregar una película o serie" inert={saliendo} data-libre>
      <div className="lt-rollo gal-formulario">
        <h2>Para su <em>lista</em></h2>
        <label>Película o serie
          <input ref={campoRef} type="search" className="lt-campo-titulo" value={texto} maxLength={100} autoComplete="off" enterKeyHint="search" onChange={e => setTexto(e.target.value)} />
        </label>
        <div aria-live="polite">
          {!corto && estado === 'fallo' && <p className="gal-aviso">No se pudo buscar. <button type="button" className="gal-todas" onClick={() => setIntento(n => n + 1)}>Volver a intentar</button></p>}
          {!corto && estado === 'lista' && !resultados.length && <p>No encontramos nada con ese nombre. Prueben con el título original.</p>}
          {!corto && estado === 'buscando' && !resultados.length && <p className="cin-espera">Buscando…</p>}
        </div>
        {!corto && estado !== 'fallo' && (
          <ul className={`cin-resultados${estado === 'buscando' ? ' cambia' : ''}`}>
            {resultados.map(r => {
              const clave = `${r.tipo}${r.tmdb_id}`, ya = titulos.find(t => t.tipo === r.tipo && t.tmdb_id === r.tmdb_id);
              return (
                <li key={clave}>
                  <Afiche ruta={r.afiche} titulo={r.titulo} ancho={154} />
                  <div>
                    <strong>{r.titulo}</strong>
                    <span>{r.tipo === 'serie' ? 'Serie' : 'Película'}{r.anio && ` de ${r.anio}`}</span>
                    <div className="cin-poner">
                      {ya ? <button type="button" onClick={() => alVer(ya)}>{DONDE[ya.estado]}</button>
                        : ocupada === clave ? <span role="status">Agregando…</span> : (
                          <>
                            <button type="button" disabled={!!ocupada} onClick={() => void agregar(r, 'pendiente')}>Por ver</button>
                            {r.tipo === 'serie' && <button type="button" disabled={!!ocupada} onClick={() => void agregar(r, 'viendo')}>La estamos viendo</button>}
                            <button type="button" disabled={!!ocupada} onClick={() => void agregar(r, 'vista')}>Ya la vimos</button>
                          </>
                        )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="cin-creditos">Los datos y las imágenes vienen de TMDB. Este sitio usa su servicio, pero TMDB no lo avala ni lo certifica.</p>
      </div>
      <button type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
    </section>
  );
}
