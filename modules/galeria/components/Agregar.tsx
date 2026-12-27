'use client';

import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { crearAlbum, publicarFoto, quitarSiQuedoVacio, traerAlbumes } from '../datos';
import { cuantasFotos, hoy } from '../fechas';
import { mando } from '../mando';
import { type OrigenFecha, type Preparada, leerFecha, preparar } from '../preparar';
import type { Album } from '../types';

const NUEVO = 'nuevo';
/** Cuántas se envían a la vez. */
const A_LA_VEZ = 2;
const AYUDA: Record<OrigenFecha, string> = { foto: 'Leída de la foto', nombre: 'Según el nombre del archivo', archivo: 'Revísala: la foto no trae su fecha' };

interface Recuerdo {
  clave: string;
  archivo: File;
  titulo: string;
  descripcion: string;
  fecha: string;
  origen: OrigenFecha | null;
  /** Identificador del álbum, vacío si va suelta, o NUEVO. */
  album: string;
  albumNuevo: string;
  estado: 'leyendo' | 'lista' | 'enviando' | 'enviada' | 'fallo' | 'ilegible';
  parte: number;
  preparada?: Preparada;
  /** Dirección local de la miniatura. */
  vista?: string;
}

export interface Guardada { id: string; fecha: string; album: string | null }

interface AgregarProps {
  archivos: File[];
  /** Álbum al que irán, si se abrió desde él. */
  album?: string;
  alCerrar: () => void;
  /** Al irse, con las que se guardaron. */
  alGuardar: (guardadas: Guardada[]) => void;
}

/** Una o muchas fotos nuevas, cada una con sus datos. Viajan como estrellas hacia el planeta. */
export function Agregar({ archivos, album, alCerrar, alGuardar }: AgregarProps) {
  const [recuerdos, setRecuerdos] = useState<Recuerdo[]>(() => archivos.map((archivo, i) => ({
    clave: `${i}-${archivo.name}`, archivo, titulo: '', descripcion: '', fecha: hoy(), origen: null, album: album ?? '', albumNuevo: '', estado: 'leyendo', parte: 0,
  })));
  const [elegida, setElegida] = useState(0);
  const [albumes, setAlbumes] = useState<Album[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');
  const vistaRef = useRef<HTMLDivElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const recuerdosRef = useRef(recuerdos);
  const controlRef = useRef<AbortController | null>(null);
  const guardadasRef = useRef<Guardada[]>([]);
  /** Álbumes creados al enviar: el mismo nombre en varias fotos, o en un reintento, es un solo álbum. */
  const creadosRef = useRef(new Map<string, Promise<string>>());
  const alGuardarRef = useRef(alGuardar);
  useEffect(() => { recuerdosRef.current = recuerdos; alGuardarRef.current = alGuardar; });

  const cambiar = useCallback((clave: string, cambios: Partial<Recuerdo>) => {
    setRecuerdos(rs => rs.map(r => (r.clave === clave ? { ...r, ...cambios } : r)));
  }, []);

  /* Se preparan de a una: varias fotos grandes abiertas a la vez agotan la memoria de un celular. */
  useEffect(() => {
    let vigente = true;
    const direcciones: string[] = [];
    void (async () => {
      const lista = recuerdosRef.current;
      // Las fechas se leen primero, porque es rápido.
      for (const { clave, archivo } of lista) {
        const { fecha, origen } = await leerFecha(archivo);
        if (!vigente) return;
        cambiar(clave, { fecha, origen });
      }
      for (const { clave, archivo } of lista) {
        try {
          const preparada = await preparar(archivo);
          if (!vigente) return;
          const vista = URL.createObjectURL(preparada.miniatura);
          direcciones.push(vista);
          cambiar(clave, { preparada, vista, estado: 'lista' });
        } catch {
          if (!vigente) return;
          cambiar(clave, { estado: 'ilegible' });
        }
      }
    })();
    return () => { vigente = false; direcciones.forEach(d => URL.revokeObjectURL(d)); };
  }, [cambiar]);

  useEffect(() => { traerAlbumes().then(setAlbumes, () => {}); cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }, []);

  // Al irse se detiene lo que falte, y la galería muestra lo que alcanzó a guardarse.
  useEffect(() => () => {
    controlRef.current?.abort();
    if (guardadasRef.current.length) alGuardarRef.current(guardadasRef.current);
  }, []);

  /* La corriente de polvo sale de la foto elegida. */
  useEffect(() => {
    const vista = vistaRef.current;
    if (!vista) return;
    const medir = () => {
      const { left, top, width, height } = vista.getBoundingClientRect();
      mando.origen = { x: left + width / 2, y: top + height / 2 };
    };
    const observador = new ResizeObserver(medir);
    observador.observe(vista);
    window.addEventListener('resize', medir);
    return () => { observador.disconnect(); window.removeEventListener('resize', medir); mando.origen = null; };
  }, []);

  const actual = recuerdos[elegida];
  const validas = recuerdos.filter(r => r.estado !== 'ilegible');
  const enviadas = recuerdos.filter(r => r.estado === 'enviada').length;
  const fallidas = recuerdos.filter(r => r.estado === 'fallo').length;
  const leyendo = recuerdos.some(r => r.estado === 'leyendo');

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando || leyendo) return;
    const sinNombre = validas.findIndex(r => r.album === NUEVO && !r.albumNuevo.trim());
    if (sinNombre >= 0) {
      setElegida(recuerdos.indexOf(validas[sinNombre]));
      setAviso('Falta el nombre del álbum nuevo.');
      return;
    }
    setAviso('');
    setEnviando(true);
    const control = (controlRef.current = new AbortController());
    const { signal } = control;
    const cola = recuerdos.filter(r => (r.estado === 'lista' || r.estado === 'fallo') && r.preparada);

    const creados = creadosRef.current;
    const albumDe = async (r: Recuerdo) => {
      if (r.album !== NUEVO) return r.album || null;
      const nombre = r.albumNuevo.trim();
      const existente = albumes.find(a => a.title.trim().toLowerCase() === nombre.toLowerCase());
      if (existente) return existente.id;
      if (!creados.has(nombre)) creados.set(nombre, crearAlbum(nombre));
      return creados.get(nombre)!;
    };

    let fallaron = 0;
    const trabajar = async () => {
      for (let r = cola.shift(); r && !signal.aborted; r = cola.shift()) {
        const { clave } = r;
        cambiar(clave, { estado: 'enviando', parte: 0 });
        try {
          const destino = await albumDe(r);
          const id = await publicarFoto(r.preparada!, { ...r, album_id: destino }, signal, parte => cambiar(clave, { parte }));
          guardadasRef.current.push({ id, fecha: r.fecha, album: destino });
          mando.estrellas.push(performance.now());
          cambiar(clave, { estado: 'enviada', parte: 1, ...(destino ? { album: destino } : {}) });
        } catch {
          fallaron++;
          if (!signal.aborted) cambiar(clave, { estado: 'fallo' });
        }
      }
    };
    await Promise.all(Array.from({ length: A_LA_VEZ }, trabajar));
    // Un álbum nuevo en el que no entró ninguna foto no debe quedar.
    if (fallaron) for (const [nombre, creado] of [...creados]) {
      const id = await creado.catch(() => null);
      if (id && guardadasRef.current.some(g => g.album === id)) continue;
      creados.delete(nombre);
      if (id) await quitarSiQuedoVacio(id).catch(() => {});
    }
    if (signal.aborted) return;
    setEnviando(false);
    if (fallaron) {
      setAviso(`${fallaron === 1 ? 'Una foto no llegó' : `${fallaron} fotos no llegaron`}. Las demás ya están guardadas.`);
      return;
    }
    // Deja que la última estrella llegue al planeta.
    window.setTimeout(alCerrar, 1500);
  }

  const terminado = enviadas > 0 && enviadas === validas.length;
  const bloqueada = enviando || actual?.estado === 'enviada' || actual?.estado === 'ilegible';
  const poner = (cambios: Partial<Recuerdo>) => actual && cambiar(actual.clave, cambios);

  return (
    <section className="gal-agregar" role="dialog" aria-label="Agregar recuerdos" data-libre>
      <header className="gal-titulo">
        <h1>Nuevos <em>recuerdos</em></h1>
        <p>{cuantasFotos(recuerdos.length)} {recuerdos.length === 1 ? 'elegida' : 'elegidas'}</p>
      </header>
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label={enviando ? 'Dejar de enviar' : 'Cerrar'} onClick={alCerrar}>×</button>

      <div className="gal-agregar-fotos">
        <div className="gal-mazo" ref={vistaRef}>
          {recuerdos.map((r, i) => {
            const d = i - elegida;
            if (Math.abs(d) > 1) return null;
            return (
              <div key={r.clave} className={`gal-carta ${r.estado}`} data-d={d} onClick={() => setElegida(i)}>
                {r.vista
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={r.vista} alt={r.titulo || `Foto ${i + 1}`} draggable={false} />
                  : <span>{r.estado === 'ilegible' ? 'Este navegador no puede abrir esta foto. Prueba con una JPG.' : 'Abriendo la foto…'}</span>}
              </div>
            );
          })}
        </div>
        {recuerdos.length > 1 && (
          <div className="gal-tira" role="group" aria-label="Fotos elegidas">
            {recuerdos.map((r, i) => (
              <button key={r.clave} type="button" className={r.estado} aria-current={i === elegida || undefined} aria-label={`Foto ${i + 1}${r.estado === 'fallo' ? ', no llegó' : r.estado === 'enviada' ? ', enviada' : ''}`}
                onClick={() => setElegida(i)} style={r.vista ? { backgroundImage: `url("${r.vista}")` } : undefined}>
                {r.estado === 'enviando' && <i style={{ transform: `scaleX(${r.parte})` }} />}
              </button>
            ))}
          </div>
        )}
      </div>

      <form className="gal-formulario" onSubmit={enviar}>
        <fieldset disabled={bloqueada}>
          <label>Título<input value={actual.titulo} maxLength={120} placeholder="Ponle un nombre, si quieres" onChange={e => poner({ titulo: e.target.value })} /></label>
          <label>Descripción<textarea value={actual.descripcion} maxLength={1000} rows={2} placeholder="Escribe lo que quieras recordar" onChange={e => poner({ descripcion: e.target.value })} /></label>
          <div className="gal-dos">
            <label>Fecha
              <input type="date" value={actual.fecha} max={hoy()} required onChange={e => { if (e.target.value) poner({ fecha: e.target.value, origen: null }); }} />
              {actual.origen && <small>{AYUDA[actual.origen]}</small>}
            </label>
            <label>Álbum
              <select value={actual.album} onChange={e => poner({ album: e.target.value })}>
                <option value="">Ninguno</option>
                {albumes.map(a => <option key={a.id} value={a.id}>{a.title || 'Álbum sin título'}</option>)}
                <option value={NUEVO}>Álbum nuevo…</option>
              </select>
              {actual.album === NUEVO && <input value={actual.albumNuevo} maxLength={120} placeholder="Nombre del álbum" aria-label="Nombre del álbum nuevo" autoFocus onChange={e => poner({ albumNuevo: e.target.value })} />}
              {recuerdos.length > 1 && actual.album !== '' && recuerdos.some(r => r.album !== actual.album || r.albumNuevo !== actual.albumNuevo) && (
                <button type="button" className="gal-todas" onClick={() => setRecuerdos(rs => rs.map(r => ({ ...r, album: actual.album, albumNuevo: actual.albumNuevo })))}>Usar en todas</button>
              )}
            </label>
          </div>
        </fieldset>
        {aviso && <p className="gal-aviso" role="alert">{aviso}</p>}
        <button type="submit" className="gal-boton" disabled={enviando || leyendo || terminado || !validas.length}>
          {terminado ? 'Ya están en el anillo' : enviando ? `${enviadas} de ${validas.length} en el anillo` : leyendo ? 'Abriendo las fotos…' : fallidas ? 'Volver a enviar' : 'Enviar al anillo'}
        </button>
      </form>
    </section>
  );
}
