'use client';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { musica } from '@/components/layout/musica';
import { COUPLE } from '@/lib/constants';
import { claseTitulo } from '@/modules/cartas/titulo';
import { Imagen } from '@/modules/galeria/components/Imagen';
import { traerContenido } from '../datos';
import { otraPersona, quienes } from '../estado';
import { diaLargo } from '../fechas';
import type { Capsula, Contenido, Persona } from '../types';
import { CancionDeFondo, NotaDeVoz } from './Sonidos';

interface LecturaProps {
  capsula: Capsula;
  yo: Persona;
  /** Acaba de abrirse: el contenido espera a que el disco termine de pasar. */
  estrena: boolean;
  con3d: boolean;
  saliendo: boolean;
  /** Hay otra ventana encima. */
  oculta: boolean;
  alCerrar: () => void;
  alEliminar: () => void;
}

/** Una cápsula por dentro: su luz queda a un lado y aparece todo lo que guardaba. */
export function Lectura({ capsula: c, yo, estrena, con3d, saliendo, oculta, alCerrar, alEliminar }: LecturaProps) {
  const [contenido, setContenido] = useState<Contenido | null>(null);
  const [fallo, setFallo] = useState(false);
  const [voz, setVoz] = useState(false);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const { id } = c;
  useEffect(() => {
    if (!oculta) cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, [oculta]);
  const traer = useCallback(() => {
    let vigente = true;
    traerContenido(id).then(x => { if (vigente) setContenido(x); }, () => { if (vigente) setFallo(true); });
    return () => { vigente = false; };
  }, [id]);
  useEffect(traer, [traer]);
  // La música del sitio se calla si la cápsula trae sonido, y vuelve al cerrarla.
  const conSonido = !!contenido && !!(contenido.voz || contenido.cancion);
  useEffect(() => {
    if (!conSonido) return;
    musica.callar();
    return () => musica.volver();
  }, [conSonido]);

  const mia = c.de === yo.id;
  const autor = mia ? yo.nombre : otraPersona(yo.nombre);
  const titulo = c.titulo || c.momento;
  const parrafos = contenido?.carta.split(/\n\s*\n/).filter(p => p.trim()) ?? [];
  const espera = estrena && con3d ? 1.5 : 0.2;

  return (
    <section className={`lt-lectura cap-lectura${saliendo ? ' sale' : ''}${con3d ? '' : ' plana'}`} role="dialog" aria-label={titulo} inert={oculta || saliendo} data-libre style={{ '--espera': `${espera}s` } as CSSProperties}>
      <div className="lt-rollo" tabIndex={0} aria-label="Lo que guardaba">
        <article>
          <p className="lt-dia">{quienes(c, yo)}, guardada el {diaLargo(c.creada_en)}</p>
          {!c.abre_en && <p className="cap-cuando">Ábrela cuando</p>}
          <h2 className={claseTitulo(titulo)}>{titulo}</h2>
          {!contenido && (fallo
            ? <p className="gal-aviso" role="alert">No se pudo traer lo que guarda. <button type="button" className="gal-todas" onClick={() => { setFallo(false); traer(); }}>Volver a intentar</button></p>
            : <p className="cap-trae" role="status">Trayendo lo que guardaba…</p>)}
          {contenido?.voz && <NotaDeVoz url={contenido.voz.url} segundos={contenido.voz.segundos} alSonar={setVoz} />}
          {parrafos.length > 0 && (
            <div className={`car-hoja cap-hoja ${autor === COUPLE.name1 ? 'de-rosa' : 'de-oro'}`}>
              <div className="car-texto">{parrafos.map((p, i) => <p key={i}>{p}</p>)}</div>
              <p className="car-firma">{autor}</p>
            </div>
          )}
          {contenido && contenido.fotos.length > 0 && (
            <div className={`cap-fotos${contenido.fotos.length === 1 ? ' una' : ''}`}>
              {contenido.fotos.map((f, i) => <Imagen key={f.clave} src={f.url} muestra={f.muestra} alt={`Foto ${i + 1} de ${contenido.fotos.length}`} style={{ aspectRatio: f.forma, flexGrow: f.forma, '--forma': f.forma } as CSSProperties} />)}
            </div>
          )}
          {!!contenido?.faltan && <p className="cap-faltan">{contenido.faltan === 1 ? 'Una foto ya no está' : `${contenido.faltan} fotos ya no están`} en la galería.</p>}
          {contenido && mia && <div className="gal-acciones"><button type="button" onClick={alEliminar}>Eliminar</button></div>}
        </article>
      </div>
      {contenido?.cancion && <CancionDeFondo cancion={contenido.cancion} demora={estrena ? 0.6 : 0.2} callada={voz || saliendo} />}
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
    </section>
  );
}
