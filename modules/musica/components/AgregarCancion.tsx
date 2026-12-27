'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { leerNombre, preparar } from '../comprimir';
import { borrarArchivo, guardar, subirArchivo } from '../datos';
import type { Cancion } from '../types';
import { Disco } from './Disco';

const MAXIMO = 50 * 1024 * 1024;
const enMB = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;

interface Props { archivo: File; planeta: string; alGuardar: (c: Cancion) => void; alVolver: () => void }

type Paso = { nombre: 'aligerando' | 'subiendo' | 'lista'; parte: number } | { nombre: 'fallo'; mensaje: string };
type Subida = Pick<Cancion, 'archivo' | 'segundos'>;

/** La subida empieza sola mientras se revisan el título y el artista. */
export function AgregarCancion({ archivo, planeta, alGuardar, alVolver }: Props) {
  const [datos, setDatos] = useState(() => leerNombre(archivo.name));
  const [paso, setPaso] = useState<Paso>({ nombre: 'aligerando', parte: 0 });
  const [peso, setPeso] = useState(archivo.size);
  const [intento, setIntento] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const subidaRef = useRef<Promise<Subida> | null>(null);
  const guardadaRef = useRef(false);

  useEffect(() => {
    const control = new AbortController();
    const { signal } = control;
    const subir = async (): Promise<Subida> => {
      let lista;
      try {
        lista = await preparar(archivo, signal, parte => { if (!signal.aborted) setPaso({ nombre: 'aligerando', parte }); });
      } catch (e) {
        if (!signal.aborted) setPaso({ nombre: 'fallo', mensaje: 'Este archivo no se puede reproducir. Prueba con otro.' });
        throw e;
      }
      signal.throwIfAborted();
      if (lista.datos.size > MAXIMO) {
        setPaso({ nombre: 'fallo', mensaje: 'El archivo supera los 50 MB. Prueba con otro.' });
        throw new Error('Muy pesada');
      }
      setPeso(lista.datos.size);
      setPaso({ nombre: 'subiendo', parte: 0 });
      const nombre = `${crypto.randomUUID()}.${lista.extension}`;
      try {
        await subirArchivo(lista.datos, nombre, lista.tipo, signal, parte => { if (!signal.aborted) setPaso({ nombre: 'subiendo', parte }); });
      } catch (e) {
        if (!signal.aborted) setPaso({ nombre: 'fallo', mensaje: 'La subida se interrumpió. Revisa la conexión.' });
        throw e;
      }
      if (!signal.aborted) setPaso({ nombre: 'lista', parte: 1 });
      return { archivo: nombre, segundos: lista.segundos };
    };
    const subida = subir();
    subida.catch(() => {});
    subidaRef.current = subida;
    return () => {
      control.abort();
      // Si se arrepintió, el archivo no debe quedar ocupando espacio.
      subida.then(s => { if (!guardadaRef.current) return borrarArchivo(s.archivo); }).catch(() => {});
    };
  }, [archivo, intento]);

  async function alEnviar(e: FormEvent) {
    e.preventDefault();
    if (guardando || !subidaRef.current) return;
    setGuardando(true);
    setError('');
    let subida: Subida;
    try { subida = await subidaRef.current; } catch { setGuardando(false); return; }
    guardadaRef.current = true;
    try {
      alGuardar(await guardar({ ...subida, titulo: datos.titulo.trim(), artista: datos.artista.trim() }));
    } catch {
      guardadaRef.current = false;
      setError('No se pudo guardar. Inténtalo de nuevo.');
      setGuardando(false);
    }
  }

  const porciento = 'parte' in paso ? Math.round(paso.parte * 100) : 0;
  const estado = paso.nombre === 'fallo' ? paso.mensaje
    : paso.nombre === 'lista' ? 'Lista para guardar'
    : paso.nombre === 'subiendo' ? `Subiendo, ${porciento} %`
    : porciento ? `Aligerando, ${porciento} %` : 'Preparando la canción…';

  return (
    <form className="musica-agregar" onSubmit={alEnviar}>
      <Disco planeta={planeta} avance={'parte' in paso ? paso.parte : 0} gira={paso.nombre === 'aligerando' || paso.nombre === 'subiendo'} />
      <div className="musica-datos">
        <h2>Una canción nueva</h2>
        <p className="musica-estado" role="status">{estado}</p>
        <label>Título
          <input value={datos.titulo} maxLength={120} required autoComplete="off" onChange={e => setDatos(d => ({ ...d, titulo: e.target.value }))} />
        </label>
        <label>Artista
          <input value={datos.artista} maxLength={120} autoComplete="off" onChange={e => setDatos(d => ({ ...d, artista: e.target.value }))} />
        </label>
        <p className="musica-archivo"><span>{archivo.name}</span><span>{enMB(peso)}</span></p>
        {error && <p className="musica-error" role="alert">{error}</p>}
        <div className="musica-acciones">
          {paso.nombre === 'fallo'
            ? <button type="button" className="musica-guardar" onClick={() => { setPaso({ nombre: 'aligerando', parte: 0 }); setIntento(n => n + 1); }}>Intentar de nuevo</button>
            : <button className="musica-guardar" disabled={guardando || !datos.titulo.trim()}>{guardando ? 'Guardando…' : 'Guardar en nuestra música'}</button>}
          <button type="button" className="musica-enlace" onClick={alVolver}>Cancelar</button>
        </div>
      </div>
    </form>
  );
}
