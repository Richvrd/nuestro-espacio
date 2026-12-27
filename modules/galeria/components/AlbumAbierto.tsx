'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { borrarAlbum, corregirAlbum } from '../datos';
import { cuantasFotos, periodo, tituloDe } from '../fechas';
import type { Lista } from '../lista';
import type { Elemento } from '../types';
import { Dialogo } from './Dialogo';
import { Muro } from './Muro';

interface AlbumAbiertoProps {
  album: Elemento;
  lista: Lista;
  /** En el cielo es una constelación; sin él, sus fotos van en filas. */
  en3d: boolean;
  oculto: boolean;
  alCerrar: () => void;
  alAgregar: () => void;
  alAbrir: (indice: number) => void;
  alElegirPortada: () => void;
  eligiendo: boolean;
  alCorregir: (cambios: Partial<Elemento>) => void;
  alBorrar: () => Promise<void> | void;
}

export function AlbumAbierto({ album, lista, en3d, oculto, alCerrar, alAgregar, alAbrir, alElegirPortada, eligiendo, alCorregir, alBorrar }: AlbumAbiertoProps) {
  const [dialogo, setDialogo] = useState<'' | 'editar' | 'borrar'>('');
  const [ocupado, setOcupado] = useState(false);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const toast = useToast();
  useEffect(() => { if (!oculto) cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }, [oculto]);

  async function hacer(accion: () => Promise<unknown>, error: string) {
    if (ocupado) return;
    setOcupado(true);
    try { await accion(); setDialogo(''); } catch { toast.error(error); } finally { setOcupado(false); }
  }
  const borrar = (conFotos: boolean) => hacer(async () => { await borrarAlbum(album.id, conFotos); await alBorrar(); }, 'No se pudo eliminar. Inténtalo de nuevo.');

  const listas = useMemo(() => [lista], [lista]);
  // Van de la más antigua a la más reciente.
  const primera = lista.elementos[0];
  const titulo = tituloDe(album) || 'Álbum';
  const corte = titulo.lastIndexOf(' ', Math.ceil(titulo.length * 0.62));
  const cabecera = (
    <>
      <h1>{corte > 0 ? titulo.slice(0, corte) : ''} <em>{corte > 0 ? titulo.slice(corte + 1) : titulo}</em></h1>
      <p>{cuantasFotos(lista.total)}{primera ? `, ${periodo(primera.fecha, album.fecha)}` : ''}. {album.descripcion}</p>
    </>
  );
  const acciones = (
    <div className="gal-acciones">
      {eligiendo ? <><span>Toca la foto que será la portada.</span><button type="button" onClick={alElegirPortada}>Cancelar</button></> : (
        <>
          <button type="button" className="activa" onClick={alAgregar}>Agregar fotos</button>
          <button type="button" onClick={() => setDialogo('editar')}>Editar</button>
          <button type="button" onClick={alElegirPortada}>Elegir portada</button>
          <button type="button" onClick={() => setDialogo('borrar')}>Eliminar</button>
        </>
      )}
    </div>
  );

  return (
    <section className={`gal-album${en3d ? '' : ' plano'}`} role="dialog" aria-label={`Álbum: ${titulo}`} inert={oculto}>
      {en3d ? <><header className="gal-titulo">{cabecera}</header>{acciones}</>
        : <Muro listas={listas} cabecera={<>{cabecera}{acciones}</>} alAbrir={(_, i) => alAbrir(i)} />}
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Volver a la galería" onClick={alCerrar}>×</button>

      {dialogo === 'editar' && (
        <Dialogo titulo="Editar el álbum" alCerrar={() => setDialogo('')}>
          <form className="gal-formulario" onSubmit={e => {
            e.preventDefault();
            const datos = new FormData(e.currentTarget);
            const cambios = { titulo: String(datos.get('titulo')).trim(), descripcion: String(datos.get('descripcion')).trim() };
            void hacer(async () => { await corregirAlbum(album.id, cambios.titulo, cambios.descripcion); alCorregir(cambios); }, 'No se pudo guardar. Inténtalo de nuevo.');
          }}>
            <label>Título<input name="titulo" defaultValue={album.titulo} maxLength={120} required pattern=".*\S.*" /></label>
            <label>Descripción<textarea name="descripcion" defaultValue={album.descripcion} maxLength={1000} rows={3} /></label>
            <div className="gal-botones">
              <button type="submit" className="gal-boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
              <button type="button" className="enlace-inicio" onClick={() => setDialogo('')}>Cancelar</button>
            </div>
          </form>
        </Dialogo>
      )}
      {dialogo === 'borrar' && (
        <Dialogo titulo="¿Eliminar este álbum?" alCerrar={() => setDialogo('')}>
          <p>Las fotos pueden volver sueltas a sus meses o borrarse con el álbum. Lo que se borra no se puede recuperar.</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupado} onClick={() => borrar(false)}>Conservar las fotos</button>
            <button type="button" className="enlace-inicio" disabled={ocupado} onClick={() => borrar(true)}>Borrar todo</button>
            <button type="button" className="enlace-inicio" autoFocus onClick={() => setDialogo('')}>Cancelar</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
