'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { musica } from '@/components/layout/musica';
import { diaEnChile } from '@/modules/capsula/fechas';
import { claseTitulo } from '@/modules/cartas/titulo';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { imagenTmdb } from '../afiche';
import { type Cambios, traerFicha } from '../datos';
import { clase, cuandoLaVieron, diaLargo, opinionesDe, otraPersona, quienesQuieren, siguienteCapitulo } from '../estado';
import { type Ficha as DatosFicha, LARGO_FRASE, type Nota, type Opinion, type Persona, type Plataforma, type Titulo } from '../types';
import { Afiche } from './Afiche';
import { Opiniones } from './Opiniones';

interface FichaProps {
  titulo: Titulo;
  opiniones: Opinion[];
  yo: Persona;
  con3d: boolean;
  saliendo: boolean;
  alCerrar: () => void;
  /** Guardan el cambio y devuelven si se pudo. */
  alCambiar: (cambios: Cambios, aviso?: string) => Promise<boolean>;
  alQuerer: (quiere: boolean) => Promise<void>;
  alOpinar: (nota: Nota, comentario: string) => Promise<boolean>;
  alRecordar: (dia: string, titulo: string, texto: string) => Promise<boolean>;
  alBorrar: () => Promise<boolean>;
  /** Llegaron datos de TMDB que podían faltar en lo guardado. */
  alLlegar: (ficha: DatosFicha) => void;
}

function Plataformas({ lista }: { lista: Plataforma[] }) {
  return (
    <ul className="cin-plataformas">
      {lista.map(p => (
        // eslint-disable-next-line @next/next/no-img-element -- ya viene reducida desde TMDB
        <li key={p.nombre}><img src={imagenTmdb(p.logo, 92)} alt="" width={34} height={34} loading="lazy" />{p.nombre}</li>
      ))}
    </ul>
  );
}

/** Un título de cerca: su cometa queda a un lado y aquí va todo lo que se puede hacer con él. */
export function Ficha({ titulo: t, opiniones, yo, con3d, saliendo, alCerrar, alCambiar, alQuerer, alOpinar, alRecordar, alBorrar, alLlegar }: FichaProps) {
  const [ficha, setFicha] = useState<DatosFicha | null>(null);
  const [fallo, setFallo] = useState(false);
  const [ventana, setVentana] = useState<'' | 'trailer' | 'vista' | 'fechas' | 'frase' | 'recordar' | 'borrar'>('');
  const [ocupado, setOcupado] = useState(false);
  const [hoy] = useState(() => diaEnChile(new Date()));
  const [dia, setDia] = useState(hoy);
  const [frase, setFrase] = useState('');
  const [recuerdo, setRecuerdo] = useState({ titulo: '', texto: '' });
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const llegarRef = useRef(alLlegar);
  useEffect(() => { llegarRef.current = alLlegar; });
  useEffect(() => { cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }, []);

  const { tipo, tmdb_id } = t;
  const traer = useCallback(() => {
    const control = new AbortController();
    traerFicha(tipo, tmdb_id, control.signal).then(f => { setFicha(f); llegarRef.current(f); }, () => { if (!control.signal.aborted) setFallo(true); });
    return () => control.abort();
  }, [tipo, tmdb_id]);
  useEffect(traer, [traer]);
  // La música del sitio se calla mientras se ve el tráiler.
  const conTrailer = ventana === 'trailer';
  useEffect(() => {
    if (!conTrailer) return;
    musica.callar();
    return () => musica.volver();
  }, [conTrailer]);

  /** Hace algo que se guarda. Si sale bien, cierra la ventana. */
  async function hacer(accion: () => Promise<boolean | void>) {
    if (ocupado) return;
    setOcupado(true);
    if (await accion() !== false) setVentana('');
    setOcupado(false);
  }
  const cambiar = (cambios: Cambios, aviso?: string) => hacer(() => alCambiar(cambios, aviso));
  const abrir = (cual: typeof ventana) => { setDia(hoy); setVentana(cual); };

  const serie = t.tipo === 'serie';
  const sigue = serie ? siguienteCapitulo(t) : null;
  const deTemporada = t.temporadas[t.temporada - 1];
  const quiero = t.quieren.includes(yo.id);
  const mia = opinionesDe(t, opiniones).find(o => o.de === yo.id);
  const futura = dia > hoy;
  const ultima = t.vistas.reduce<string>((m, v) => (v && v > m ? v : m), '');
  const terminada = serie ? 'La terminamos' : 'Ya la vimos';

  function marcarVista(fecha: string | null) {
    const { temporadas } = t;
    void cambiar({
      estado: 'vista', vistas: [...t.vistas, fecha],
      ...(temporadas.length ? { temporada: temporadas.length, capitulo: temporadas.at(-1)! } : {}),
    }, t.vistas.length ? 'Una vez más, anotada' : 'Anotada. Ahora, la nota de cada quien');
  }
  /** La ventana de fechas sigue abierta después de guardar. */
  function ponerFecha(i: number, fecha: string) {
    void hacer(async () => { await alCambiar({ vistas: t.vistas.map((v, k) => (k === i ? fecha : v)) }); return false; });
  }
  function quitarFecha(i: number) {
    const vistas = t.vistas.filter((_, k) => k !== i);
    void hacer(async () => { await alCambiar(vistas.length ? { vistas } : { vistas, estado: serie ? 'viendo' : 'pendiente' }); return !vistas.length; });
  }

  return (
    <section className={`lt-lectura cin-ficha${saliendo ? ' sale' : ''}${con3d ? '' : ' plana'}`} role="dialog" aria-label={t.titulo} inert={saliendo} data-libre>
      {!con3d && <div className="cin-ficha-afiche"><Afiche ruta={t.afiche} titulo={t.titulo} ancho={500} /></div>}
      <div className="lt-rollo" tabIndex={0} aria-label="Sobre este título">
        <article>
          <p className="lt-dia">{clase(t)}</p>
          <h2 className={claseTitulo(t.titulo)}>{t.titulo}</h2>
          {(t.direccion || t.generos.length > 0) && <p className="cin-clase">{t.direccion && `De ${t.direccion}. `}{t.generos.join(', ')}</p>}

          {t.estado === 'pendiente' && (
            <div className="cin-accion">
              {t.quieren.length > 0 && <p>{quienesQuieren(t, yo)}.</p>}
              <div className="cin-botones">
                {serie ? <button type="button" className="gal-boton" disabled={ocupado} onClick={() => void cambiar({ estado: 'viendo', temporada: 1, capitulo: 0 }, 'A disfrutarla')}>Empezar a verla</button>
                  : <button type="button" className="gal-boton" disabled={ocupado} onClick={() => abrir('vista')}>{terminada}</button>}
                <button type="button" className="gal-todas" disabled={ocupado} onClick={() => void hacer(() => alQuerer(!quiero))}>{quiero ? 'Ya no quiero verla' : t.quieren.length ? 'Yo también quiero verla' : 'Quiero verla'}</button>
              </div>
            </div>
          )}

          {t.estado === 'viendo' && (
            <div className="cin-accion">
              <p>{t.capitulo ? <>Van en la <strong>temporada {t.temporada}</strong>, <strong>capítulo {t.capitulo}</strong>{deTemporada ? ` de ${deTemporada}` : ''}.</> : 'Todavía no ven el primer capítulo.'}</p>
              {!!deTemporada && <div className="cin-avance" aria-hidden="true">{Array.from({ length: Math.min(deTemporada, 60) }, (_, i) => <i key={i} className={i < (t.capitulo * Math.min(deTemporada, 60)) / deTemporada ? 'visto' : ''} />)}</div>}
              <div className="cin-botones">
                {sigue ? <button type="button" className="gal-boton" disabled={ocupado} onClick={() => void cambiar(sigue)}>{sigue.temporada > t.temporada ? `Empezar la temporada ${sigue.temporada}` : `Vimos el ${sigue.capitulo}`}</button>
                  : <button type="button" className="gal-boton" disabled={ocupado} onClick={() => abrir('vista')}>{terminada}</button>}
                {sigue && <button type="button" className="gal-todas" disabled={ocupado} onClick={() => abrir('vista')}>{terminada}</button>}
              </div>
              <div className="cin-corregir">
                <label>Temporada<select value={t.temporada} disabled={ocupado} onChange={e => void cambiar({ temporada: Number(e.target.value), capitulo: 1 })}>
                  {Array.from({ length: Math.max(t.temporadas.length, t.temporada) }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select></label>
                <label>Capítulo<select value={t.capitulo} disabled={ocupado} onChange={e => void cambiar({ capitulo: Number(e.target.value) })}>
                  {Array.from({ length: Math.max(deTemporada ?? 0, t.capitulo) + 1 }, (_, i) => <option key={i} value={i}>{i || 'Ninguno'}</option>)}
                </select></label>
              </div>
            </div>
          )}

          {t.estado === 'vista' && (
            <>
              <p className="lt-lapso">{cuandoLaVieron(t)}. <button type="button" className="gal-todas" onClick={() => abrir('fechas')}>{t.vistas.length > 1 || ultima ? 'Fechas' : 'Poner la fecha'}</button></p>
              <Opiniones key={t.id} titulo={t} opiniones={opiniones} yo={yo} alOpinar={alOpinar} />
              {t.frase ? <blockquote className="cin-frase"><p>«{t.frase}»</p><button type="button" className="gal-todas" onClick={() => { setFrase(t.frase); abrir('frase'); }}>Cambiar la frase</button></blockquote>
                : <button type="button" className="gal-todas" onClick={() => { setFrase(''); abrir('frase'); }}>Guardar una frase favorita</button>}
            </>
          )}

          {t.sinopsis && <p className="lt-texto">{t.sinopsis}</p>}

          {ficha?.trailer && <button type="button" className="cin-trailer" onClick={() => abrir('trailer')}><i aria-hidden="true" />Ver el tráiler</button>}
          <section className="cin-donde" aria-live="polite">
            <h3>Dónde verla en Chile</h3>
            {ficha ? (
              <>
                {ficha.donde.incluida.length > 0 && <Plataformas lista={ficha.donde.incluida} />}
                {ficha.donde.pagando.length > 0 && <><p>Para arrendar o comprar</p><Plataformas lista={ficha.donde.pagando} /></>}
                {!ficha.donde.incluida.length && !ficha.donde.pagando.length && <p>Por ahora no aparece en ninguna plataforma.</p>}
                <p className="cin-creditos">{ficha.donde.enlace ? <a href={ficha.donde.enlace} target="_blank" rel="noreferrer">Datos de JustWatch</a> : 'Datos de JustWatch'}, a través de TMDB.</p>
              </>
            ) : fallo ? <p>No se pudo consultar. <button type="button" className="gal-todas" onClick={() => { setFallo(false); traer(); }}>Volver a intentar</button></p> : <p className="cin-espera">Consultando…</p>}
          </section>

          <div className="gal-acciones">
            {t.estado === 'vista' && <button type="button" onClick={() => abrir('vista')}>La vimos otra vez</button>}
            {t.estado === 'vista' && <button type="button" onClick={() => {
              setRecuerdo({ titulo: `Vimos ${t.titulo}`.slice(0, 120), texto: [mia?.comentario, t.frase && `«${t.frase}»`].filter(Boolean).join('\n\n') });
              setVentana('recordar');
              setDia(ultima || hoy);
            }}>Pasar a la línea de tiempo</button>}
            <button type="button" onClick={() => abrir('borrar')}>Eliminar</button>
          </div>
        </article>
      </div>
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>

      {conTrailer && ficha?.trailer && (
        <Dialogo titulo={t.titulo} alCerrar={() => setVentana('')}>
          <div className="cin-video"><iframe src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(ficha.trailer)}?autoplay=1&rel=0`} title={`Tráiler de ${t.titulo}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
          <div className="gal-botones"><button type="button" className="enlace-inicio" onClick={() => setVentana('')}>Cerrar</button><a className="enlace-inicio" href={`https://www.youtube.com/watch?v=${encodeURIComponent(ficha.trailer)}`} target="_blank" rel="noreferrer">Abrir en YouTube</a></div>
        </Dialogo>
      )}
      {ventana === 'vista' && (
        <Dialogo titulo={t.vistas.length ? '¿Cuándo la vieron otra vez?' : serie ? '¿Cuándo la terminaron?' : '¿Cuándo la vieron?'} alCerrar={() => setVentana('')}>
          <div className="gal-formulario"><label>Día<input type="date" value={dia} max={hoy} onChange={e => setDia(e.target.value)} />{futura && <small role="alert">Ese día todavía no llega.</small>}</label></div>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupado || !dia || futura} onClick={() => marcarVista(dia)}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className="enlace-inicio" disabled={ocupado} onClick={() => marcarVista(null)}>No recordamos el día</button>
          </div>
        </Dialogo>
      )}
      {ventana === 'fechas' && (
        <Dialogo titulo="Cuándo la vieron" alCerrar={() => setVentana('')}>
          <ul className="cin-fechas">
            {t.vistas.map((v, i) => (
              <li key={`${v}${i}`}>
                {v ? <span>{diaLargo(v)}</span> : <label>Sin fecha<input type="date" max={hoy} aria-label="Poner la fecha" /* Se guarda al salir: mientras se escribe, la fecha pasa por años imposibles. */ disabled={ocupado} onBlur={e => { const { value } = e.target; if (value > '1950-01-01' && value <= hoy) ponerFecha(i, value); }} /></label>}
                <button type="button" className="enlace-inicio" disabled={ocupado} onClick={() => quitarFecha(i)}>Quitar</button>
              </li>
            ))}
          </ul>
          <p className="cap-nota">{t.vistas.length === 1 ? `Si la quitan, vuelve a ${serie ? 'las que están viendo' : 'las que están por ver'}.` : ''}</p>
          <div className="gal-botones"><button type="button" className="gal-boton" onClick={() => setVentana('')}>Listo</button></div>
        </Dialogo>
      )}
      {ventana === 'frase' && (
        <Dialogo titulo="Una frase para recordar" alCerrar={() => setVentana('')}>
          <div className="gal-formulario"><label>Frase<textarea rows={3} value={frase} maxLength={LARGO_FRASE} autoFocus onChange={e => setFrase(e.target.value)} /><small>{frase.length} de {LARGO_FRASE}. La ven los dos.</small></label></div>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupado || (!frase.trim() && !t.frase)} onClick={() => void cambiar({ frase: frase.trim().replace(/^[«"“]+|[»"”]+$/g, '') })}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className="enlace-inicio" onClick={() => setVentana('')}>Cancelar</button>
          </div>
        </Dialogo>
      )}
      {ventana === 'recordar' && (
        <Dialogo titulo="Pasar a la línea de tiempo" alCerrar={() => setVentana('')}>
          <div className="gal-formulario">
            <label>Título<input value={recuerdo.titulo} maxLength={120} onChange={e => setRecuerdo(r => ({ ...r, titulo: e.target.value }))} /></label>
            <label>Día<input type="date" value={dia} max={hoy} onChange={e => setDia(e.target.value)} />{futura && <small role="alert">Ese día todavía no llega.</small>}</label>
            <label>Lo que quieran contar<textarea rows={4} value={recuerdo.texto} onChange={e => setRecuerdo(r => ({ ...r, texto: e.target.value }))} /><small>Allá lo podrán leer y cambiar los dos.</small></label>
          </div>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupado || !recuerdo.titulo.trim() || !dia || futura} onClick={() => void hacer(() => alRecordar(dia, recuerdo.titulo, recuerdo.texto))}>{ocupado ? 'Guardando…' : 'Crear el momento'}</button>
            <button type="button" className="enlace-inicio" onClick={() => setVentana('')}>Cancelar</button>
          </div>
        </Dialogo>
      )}
      {ventana === 'borrar' && (
        <Dialogo titulo={`¿Eliminar «${t.titulo}»?`} alCerrar={() => setVentana('')}>
          <p>{t.opinaron.length || t.frase ? `Se perderán también las notas y la frase, las tuyas y las de ${otraPersona(yo.nombre)}.` : 'Dejará de estar en la lista de los dos.'} No se puede recuperar.</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupado} onClick={() => void hacer(alBorrar)}>{ocupado ? 'Eliminando…' : 'Eliminar'}</button>
            <button type="button" className="enlace-inicio" autoFocus onClick={() => setVentana('')}>Cancelar</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
