'use client';

import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { borrarFoto, corregirFoto, crearAlbum, elegirPortada, marcarEspecial, moverFoto, traerAlbumes } from '../datos';
import { fechaLarga, hoy, tituloDe } from '../fechas';
import { pasarFoto } from '../gestos';
import type { Lista } from '../lista';
import { mando } from '../mando';
import type { Album, Elemento } from '../types';
import { Dialogo } from './Dialogo';
import { Imagen } from './Imagen';
import { Estrella } from './Muro';

/** Lo que tarda la foto en deshacerse. */
const DESPEDIDA = 1000;

interface FotoAbiertaProps {
  lista: Lista;
  indice: number;
  /** El cielo ya dibuja la foto; si no, va aquí. */
  en3d: boolean;
  /** Si se abrió desde su álbum. */
  enAlbum: boolean;
  autor: string;
  alCerrar: () => void;
  alCorregir: (id: string, cambios: Partial<Elemento>) => void;
  /** Cambió de fecha, de álbum o ya no está: hay que volver a pedir la lista. */
  alMover: (cambio: { foto: Elemento; fecha?: string; quitada?: boolean }) => Promise<void> | void;
  alAbrirAlbum: (id: string) => void;
}

export function FotoAbierta({ lista, indice, en3d, enAlbum, autor, alCerrar, alCorregir, alMover, alAbrirAlbum }: FotoAbiertaProps) {
  const [dialogo, setDialogo] = useState<'' | 'editar' | 'mover' | 'borrar'>('');
  const [ocupada, setOcupada] = useState(false);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const foto = lista.elementos[indice];

  useEffect(() => { cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }, []);
  useEffect(() => { void lista.pedir(indice); }, [lista, indice]);

  /** Hace algo con la foto y avisa si no se pudo. */
  async function hacer(accion: () => Promise<void>, error: string) {
    if (ocupada) return;
    setOcupada(true);
    try { await accion(); setDialogo(''); } catch { mando.borrada = ''; toast.error(error); } finally { setOcupada(false); }
  }

  const especial = () => foto && hacer(async () => {
    await marcarEspecial(foto.id, !foto.especial);
    alCorregir(foto.id, { especial: !foto.especial });
  }, 'No se pudo guardar. Inténtalo de nuevo.');

  const borrar = () => foto && hacer(async () => {
    setDialogo('');
    if (en3d) mando.borrada = foto.id;
    await Promise.all([borrarFoto(foto), new Promise(listo => setTimeout(listo, en3d ? DESPEDIDA : 0))]);
    await alMover({ foto, quitada: true });
  }, 'No se pudo eliminar. Inténtalo de nuevo.');

  const portada = () => foto?.album_id && hacer(async () => {
    await elegirPortada(foto.album_id!, foto.id);
    toast.success('Esta foto es la nueva portada');
    await alMover({ foto });
  }, 'No se pudo cambiar la portada. Inténtalo de nuevo.');

  const titulo = foto && tituloDe(foto);
  return (
    <section className={`gal-foto${en3d ? '' : ' plana'}`} role="dialog" aria-label={titulo || 'Foto'} aria-busy={ocupada}>
      {!en3d && foto && (
        <Imagen key={foto.id} className="gal-foto-imagen" src={foto.url} muestra={foto.muestra} alt={titulo || `Foto del ${fechaLarga(foto.fecha)}`}
          style={{ '--forma': foto.ancho && foto.alto ? foto.ancho / foto.alto : 4 / 3 } as CSSProperties} />
      )}
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
      {foto ? (
        <div className="gal-ficha" key={foto.id} data-libre>
          <h2>{titulo || fechaLarga(foto.fecha)}</h2>
          <p className="gal-ficha-fecha">{titulo ? fechaLarga(foto.fecha) : ''}{titulo && autor ? ', ' : ''}{autor && (titulo ? `por ${autor}` : `Por ${autor}`)}</p>
          {foto.descripcion && <p className="gal-ficha-texto">{foto.descripcion}</p>}
          {foto.album_id && !enAlbum && (
            <p className="gal-ficha-album">En el álbum <button type="button" onClick={() => alAbrirAlbum(foto.album_id!)}>{foto.album_titulo}</button></p>
          )}
          <div className="gal-acciones">
            <button type="button" className={foto.especial ? 'activa' : ''} aria-pressed={foto.especial} onClick={especial}><Estrella />Especial</button>
            <button type="button" onClick={() => setDialogo('editar')}>Editar</button>
            <button type="button" onClick={() => setDialogo('mover')}>{foto.album_id ? 'Cambiar de álbum' : 'Mover a un álbum'}</button>
            {enAlbum && <button type="button" onClick={portada}>Usar como portada</button>}
            <a href={foto.url} target="_blank" rel="noreferrer">Ver completa</a>
            <button type="button" onClick={() => setDialogo('borrar')}>Eliminar</button>
          </div>
        </div>
      ) : <div className="gal-ficha"><p>{lista.fallo ? 'No se pudo cargar. Reintentando…' : 'Reuniendo recuerdos'}</p></div>}
      {lista.total > 1 && (
        <div className="gal-cuenta" data-libre>
          <button type="button" aria-label="Foto anterior" disabled={!lista.circular && indice === 0} onClick={() => pasarFoto(lista, -1)}>‹</button>
          <span aria-live="polite">{indice + 1} de {lista.total}</span>
          <button type="button" aria-label="Foto siguiente" disabled={!lista.circular && indice === lista.total - 1} onClick={() => pasarFoto(lista, 1)}>›</button>
        </div>
      )}

      {foto && dialogo === 'editar' && (
        <Editar foto={foto} ocupada={ocupada} alCerrar={() => setDialogo('')} alGuardar={datos => hacer(async () => {
          await corregirFoto(foto.id, datos);
          alCorregir(foto.id, datos);
          if (datos.fecha !== foto.fecha) await alMover({ foto, fecha: datos.fecha });
        }, 'No se pudo guardar. Inténtalo de nuevo.')} />
      )}
      {foto && dialogo === 'mover' && (
        <Mover foto={foto} ocupada={ocupada} alCerrar={() => setDialogo('')} alElegir={(album, nuevo) => hacer(async () => {
          await moverFoto(foto, nuevo ? await crearAlbum(nuevo) : album);
          await alMover({ foto, quitada: enAlbum || !!nuevo || !!album });
        }, 'No se pudo mover. Inténtalo de nuevo.')} />
      )}
      {dialogo === 'borrar' && (
        <Dialogo titulo="¿Eliminar esta foto?" alCerrar={() => setDialogo('')}>
          <p>Se borrará para los dos y no se puede recuperar.</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupada} onClick={borrar}>Eliminar</button>
            <button type="button" className="enlace-inicio" autoFocus onClick={() => setDialogo('')}>Conservarla</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}

interface EditarProps {
  foto: Elemento;
  ocupada: boolean;
  alCerrar: () => void;
  alGuardar: (datos: { titulo: string; descripcion: string; fecha: string }) => void;
}

function Editar({ foto, ocupada, alCerrar, alGuardar }: EditarProps) {
  function alEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    alGuardar({ titulo: String(datos.get('titulo')).trim(), descripcion: String(datos.get('descripcion')).trim(), fecha: String(datos.get('fecha')) });
  }
  return (
    <Dialogo titulo="Editar la foto" alCerrar={alCerrar}>
      <form className="gal-formulario" onSubmit={alEnviar}>
        <label>Título<input name="titulo" defaultValue={tituloDe(foto)} maxLength={120} placeholder="Ponle un nombre" /></label>
        <label>Descripción<textarea name="descripcion" defaultValue={foto.descripcion} maxLength={1000} rows={3} placeholder="Escribe lo que quieras recordar" /></label>
        <label>Fecha<input name="fecha" type="date" defaultValue={foto.fecha} max={hoy()} required /></label>
        <div className="gal-botones">
          <button type="submit" className="gal-boton" disabled={ocupada}>{ocupada ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" className="enlace-inicio" onClick={alCerrar}>Cancelar</button>
        </div>
      </form>
    </Dialogo>
  );
}

interface MoverProps { foto: Elemento; ocupada: boolean; alCerrar: () => void; alElegir: (album: string | null, nuevo?: string) => void }

function Mover({ foto, ocupada, alCerrar, alElegir }: MoverProps) {
  const [albumes, setAlbumes] = useState<Album[] | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => { traerAlbumes().then(setAlbumes, () => setFallo(true)); }, []);
  const otros = albumes?.filter(a => a.id !== foto.album_id);
  return (
    <Dialogo titulo={foto.album_id ? 'Cambiar de álbum' : 'Mover a un álbum'} alCerrar={alCerrar}>
      <div className="gal-albumes">
        {foto.album_id && <button type="button" disabled={ocupada} onClick={() => alElegir(null)}>Dejarla suelta en su mes</button>}
        {fallo && <p>No se pudieron cargar los álbumes.</p>}
        {!albumes && !fallo && <p>Buscando tus álbumes…</p>}
        {otros?.map(a => <button key={a.id} type="button" disabled={ocupada} onClick={() => alElegir(a.id)}>{a.title || 'Álbum sin título'}</button>)}
      </div>
      <form className="gal-formulario" onSubmit={e => { e.preventDefault(); alElegir(null, String(new FormData(e.currentTarget).get('nuevo')).trim()); }}>
        <label>Álbum nuevo<input name="nuevo" required pattern=".*\S.*" maxLength={120} placeholder="Nombre del álbum" /></label>
        <div className="gal-botones">
          <button type="submit" className="gal-boton" disabled={ocupada}>{ocupada ? 'Moviendo…' : 'Crear y mover'}</button>
          <button type="button" className="enlace-inicio" onClick={alCerrar}>Cancelar</button>
        </div>
      </form>
    </Dialogo>
  );
}
