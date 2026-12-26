'use client';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { planetaDe, useReproductor } from '../hooks/useReproductor';
import type { Cancion } from '../types';
import { AgregarCancion } from './AgregarCancion';
import { Disco } from './Disco';

const reloj = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Botón de la barra y vista de la música. La lista se pide recién al abrirla. */
export function Reproductor() {
  const r = useReproductor();
  const { cargar } = r;
  const ruta = usePathname();
  /** La vista se cierra sola al cambiar de página. */
  const [abiertaEn, setAbiertaEn] = useState('');
  const abierta = abiertaEn === ruta;
  const [nueva, setNueva] = useState<File | null>(null);
  const [quitando, setQuitando] = useState(false);
  const [porQuitar, setPorQuitar] = useState('');
  const [aviso, setAviso] = useState('');
  const botonRef = useRef<HTMLButtonElement>(null);
  const vistaRef = useRef<HTMLDivElement>(null);
  const selectorRef = useRef<HTMLInputElement>(null);

  const cerrar = useCallback(() => {
    setAbiertaEn('');
    setNueva(null);
    setQuitando(false);
    setPorQuitar('');
    botonRef.current?.focus();
  }, []);

  function abrir() {
    if (abierta) { cerrar(); return; }
    setNueva(null);
    setQuitando(false);
    setAviso('');
    setAbiertaEn(ruta);
    cargar();
  }

  useEffect(() => {
    if (!abierta) return;
    vistaRef.current?.focus();
    // La página queda quieta detrás. En celular la vista también tapa la barra.
    const detras = [document.getElementById('main')];
    if (window.matchMedia('(max-width: 1240px)').matches) detras.push(document.querySelector('.barra'));
    detras.forEach(el => { if (el) el.inert = true; });
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (nueva) setNueva(null);
      else cerrar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('keydown', alTeclear);
      detras.forEach(el => { if (el) el.inert = false; });
    };
  }, [abierta, nueva, cerrar]);

  async function quitar(cancion: Cancion) {
    if (porQuitar !== cancion.id) { setPorQuitar(cancion.id); return; }
    setPorQuitar('');
    setAviso('');
    try { await r.quitar(cancion); } catch { setAviso('No se pudo quitar. Inténtalo de nuevo.'); }
  }

  const { actual, canciones } = r;
  const duracion = actual?.segundos ?? 0;
  const avance = duracion ? r.tiempo / duracion : 0;
  const empezada = r.sonando || r.tiempo > 0;
  const mensaje = r.error || aviso;

  const vista = (
    <div className="musica-vista" ref={vistaRef} role="dialog" aria-label="Nuestra música" tabIndex={-1}>
      <button type="button" className="musica-cerrar" onClick={nueva ? () => setNueva(null) : cerrar} aria-label={nueva ? 'Volver a la lista' : 'Cerrar'}>
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 2l14 14M16 2L2 16" /></svg>
      </button>
      {nueva ? (
        <AgregarCancion key={`${nueva.name}-${nueva.lastModified}`} archivo={nueva} planeta={planetaDe(canciones?.length ?? 0)} alVolver={() => setNueva(null)}
          alGuardar={c => { r.agregar(c); setNueva(null); }} />
      ) : (
        <div className="musica-escuchar">
          <Disco planeta={planetaDe(Math.max(0, r.indice))} avance={avance} gira={r.sonando} />
          <div className="musica-datos">
            {actual && (
              <div className="musica-ahora">
                <h2 className={actual.titulo.length > 22 ? 'largo' : undefined}>{actual.titulo}</h2>
                <p className="musica-artista">{actual.artista}</p>
                <div className="musica-avance">
                  <span>{reloj(r.tiempo)}</span>
                  <input type="range" min={0} max={duracion} step={1} value={Math.min(r.tiempo, duracion)} aria-label="Avance de la canción"
                    aria-valuetext={`${reloj(r.tiempo)} de ${reloj(duracion)}`} style={{ '--avance': avance } as CSSProperties} onChange={e => r.irA(+e.target.value)} />
                  <span>{reloj(duracion)}</span>
                </div>
                <div className="musica-controles">
                  <button type="button" onClick={r.anterior} aria-label="Anterior"><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 3h2v16H3zM19 3v16L7 11z" /></svg></button>
                  <button type="button" className="musica-tocar" onClick={r.alternar} aria-label={r.sonando ? 'Pausar' : 'Reproducir'}>
                    <svg viewBox="0 0 22 22" aria-hidden="true"><path d={r.sonando ? 'M4 2h5v18H4zM13 2h5v18h-5z' : 'M5 2v18l15-9z'} /></svg>
                  </button>
                  <button type="button" onClick={r.siguiente} aria-label="Siguiente"><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M17 3h2v16h-2zM3 3v16l12-8z" /></svg></button>
                </div>
              </div>
            )}
            {mensaje && <p className="musica-error" role="alert">{mensaje}{!canciones && <> <button type="button" className="musica-enlace" onClick={cargar}>Reintentar</button></>}</p>}
            {!canciones && !mensaje && <p className="musica-estado" role="status">Buscando nuestra música…</p>}
            {canciones?.length === 0 && <p className="musica-estado">Todavía no hay canciones. Agrega la primera.</p>}
            {!!canciones?.length && (
              <ul className="musica-lista">
                {canciones.map((c, i) => (
                  <li key={c.id} className={i === r.indice ? 'activa' : undefined}>
                    <button type="button" className="musica-cancion" onClick={() => (i === r.indice ? r.alternar() : r.tocar(i))} aria-current={i === r.indice || undefined}>
                      <span className="musica-planeta" style={{ backgroundImage: `url(${planetaDe(i)})` }} />
                      <span className="musica-nombre">{c.titulo}<i>{c.artista}</i></span>
                      {!quitando && (i === r.indice && r.sonando
                        ? <span className="musica-barras sonando" aria-hidden="true"><i /><i /><i /></span>
                        : <span className="musica-duracion">{reloj(c.segundos)}</span>)}
                    </button>
                    {quitando && (
                      <button type="button" className="musica-enlace" onClick={() => quitar(c)} aria-label={`Quitar ${c.titulo}`}>
                        {porQuitar === c.id ? '¿Quitarla?' : 'Quitar'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {canciones && (
              <div className="musica-pie">
                <button type="button" className="musica-enlace" onClick={() => selectorRef.current?.click()}>Agregar una canción</button>
                {canciones.length > 0 && (
                  <button type="button" className="musica-enlace suave" onClick={() => { setQuitando(q => !q); setPorQuitar(''); }}>{quitando ? 'Listo' : 'Quitar canciones'}</button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <input ref={selectorRef} type="file" accept="audio/*" hidden
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setNueva(f); }} />
    </div>
  );

  return (
    <div className="musica">
      <audio {...r.audio} />
      <button type="button" className="musica-boton" ref={botonRef} aria-expanded={abierta} onClick={abrir}
        aria-label={empezada && actual ? `Música: ${actual.titulo}` : 'Música'}>
        {empezada && !abierta && actual
          ? <><Disco mini planeta={planetaDe(r.indice)} avance={avance} gira={r.sonando} /><span className="musica-texto">{actual.titulo}</span></>
          : <><span className={`musica-barras${r.sonando ? ' sonando' : ''}`} aria-hidden="true"><i /><i /><i /><i /></span><span className="musica-texto">Música</span></>}
      </button>
      {abierta && createPortal(vista, document.getElementById('app') ?? document.body)}
    </div>
  );
}
