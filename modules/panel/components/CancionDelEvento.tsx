'use client';

import { useEffect, useRef, useState } from 'react';
import { musica } from '@/components/layout/musica';
import { borrar, subir } from '@/modules/aniversario/datos';
import { CORAZON, FINAL, type Guion, INICIO, VIAJE_MINIMO } from '@/modules/aniversario/guion';
import { leerOnda } from '@/modules/aniversario/onda';
import { type Aniversario, LIMITES } from '@/modules/aniversario/types';
import { reloj } from '@/modules/capsula/fechas';
import { leerNombre, preparar } from '@/modules/musica/comprimir';
import type { Cambiar, CambiarYa } from '../useAniversario';
import { useSubida } from '../useSubida';
import { Avance, BotonArchivo, Caja, useDireccion } from './Piezas';

const ESCENAS = { constelacion: 'la constelación', lluvia: 'la lluvia de estrellas', hitos: 'los momentos importantes' };
/** Lo más corto que admite el evento. */
const MINIMA = INICIO + VIAJE_MINIMO + CORAZON + FINAL;
const unir = (partes: string[]) => partes.join(', ').replace(/, ([^,]*)$/, ' y $1');

interface Props { a: Aniversario; guion: Guion | null; fotos: number; cambiar: Cambiar; cambiarYa: CambiarYa }

/** La canción, el tramo que se usa y el momento en que explota el corazón. De ella sale cuántas fotos caben. */
export function CancionDelEvento({ a, guion, fotos, cambiar, cambiarYa }: Props) {
  const { avance, aviso, setAviso, correr, cancelar } = useSubida();
  const { url, fallo } = useDireccion(a.cancion);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [tiempo, setTiempo] = useState(0);
  const [suena, setSuena] = useState(false);
  const total = a.cancion_segundos ?? 0, desde = a.desde ?? 0, hasta = Math.min(a.hasta ?? total, total);
  const explota = a.explota ?? hasta - FINAL;

  useEffect(() => () => musica.volver(), []);

  const elegir = (archivo: File) => correr(async (senal, avanzar) => {
    const p = await preparar(archivo, senal, x => avanzar(x * 0.4)).catch(e => { senal.throwIfAborted(); throw e; });
    if (p.segundos < MINIMA) { setAviso(`Dura ${reloj(p.segundos)} y el evento necesita al menos ${reloj(MINIMA)}.`); return; }
    if (p.segundos > 15 * 60) { setAviso('Dura más de 15 minutos. Elige una canción más corta.'); return; }
    const onda = await leerOnda(p.datos);
    const antes = a.cancion;
    const nueva = await subir(a.numero, p.datos, p.extension, p.tipo, senal, x => avanzar(0.4 + x * 0.6));
    const nombre = leerNombre(archivo.name);
    const seGuardo = await cambiarYa({
      cancion: nueva, cancion_titulo: [nombre.titulo, nombre.artista].filter(Boolean).join(' - ').slice(0, LIMITES.titulo),
      cancion_segundos: p.segundos, cancion_onda: onda, desde: null, hasta: null, explota: null,
    });
    if (seGuardo) await borrar(antes);
  }, 'No se pudo usar esa canción. Prueba con un archivo MP3.');

  function ir(segundos: number) {
    const audio = audioRef.current;
    const t = Math.max(0, Math.min(total, segundos));
    if (audio) audio.currentTime = t;
    setTiempo(t);
  }
  function marcar(clave: 'desde' | 'hasta' | 'explota') {
    const t = Math.round(tiempo * 10) / 10;
    const n = { desde: a.desde, hasta: a.hasta, explota: a.explota, [clave]: t };
    const d = n.desde ?? 0, h = Math.min(n.hasta ?? total, total);
    if (h - d < MINIMA) { setAviso(`Entre el comienzo y el final debe haber al menos ${reloj(MINIMA)}.`); return; }
    if (clave === 'explota') {
      if (t - d < INICIO + VIAJE_MINIMO + CORAZON) { setAviso(`Es muy pronto: antes de la explosión hacen falta al menos ${reloj(INICIO + VIAJE_MINIMO + CORAZON)} de canción.`); return; }
      if (h - t < 6) { setAviso('Es muy tarde: después de la explosión deben quedar unos segundos de canción.'); return; }
    // Si el corte nuevo deja fuera la explosión marcada, vuelve a ser automática.
    } else if (n.explota !== null && (n.explota - d < INICIO + VIAJE_MINIMO + CORAZON || h - n.explota < 6)) n.explota = null;
    setAviso('');
    cambiar(clave === 'desde' && t < 0.5 ? { ...n, desde: null } : n);
  }

  if (avance !== null) return <Caja titulo="Canción" ancha><Avance parte={avance} texto={avance < 0.4 ? 'Preparando la canción…' : 'Subiendo la canción…'} alCancelar={cancelar} /></Caja>;
  if (!a.cancion || !total) {
    return (
      <Caja titulo="Canción" ancha>
        <p>De su duración depende cuántas fotos se muestran. Lo ideal son entre 3 y 5 minutos, con un comienzo tranquilo que crece hacia el final.</p>
        <div className="pan-fila"><BotonArchivo acepta="audio/*,.mp3,.m4a" alElegir={f => void elegir(f)}>Elegir la canción</BotonArchivo></div>
        <p className="pan-nota">No aparecerá en «Nuestra música».</p>
        {aviso && <p className="pan-aviso" role="alert">{aviso}</p>}
      </Caja>
    );
  }

  const parte = (s: number) => `${(Math.max(0, Math.min(total, s)) / total) * 100}%`;
  const onda = a.cancion_onda ?? Array<number>(160).fill(40);
  const enViaje = (s: number) => s >= desde + INICIO && s < explota - CORAZON;
  return (
    <Caja titulo="Canción" nota={reloj(total)} ancha>
      <audio ref={audioRef} src={url || undefined} preload="metadata" onPlay={() => { musica.callar(); setSuena(true); }} onPause={() => { musica.volver(); setSuena(false); }}
        onTimeUpdate={e => { if (e.currentTarget.currentTime || suena) setTiempo(e.currentTarget.currentTime); }} />
      <div className="pan-fila">
        <button type="button" className="pan-boton" disabled={!url} onClick={() => { const s = audioRef.current!; if (s.paused) s.play().catch(() => setAviso('No se pudo escuchar.')); else s.pause(); }}>{suena ? 'Detener' : 'Escuchar'}</button>
        <input className="pan-titulo" type="text" aria-label="Nombre de la canción" maxLength={LIMITES.titulo} value={a.cancion_titulo} onChange={e => cambiar({ cancion_titulo: e.target.value })} />
        <BotonArchivo acepta="audio/*,.mp3,.m4a" alElegir={f => void elegir(f)}>Cambiar</BotonArchivo>
      </div>
      <div className="pan-onda">
        <svg viewBox={`0 0 ${onda.length} 100`} preserveAspectRatio="none" aria-hidden="true">
          {onda.map((v, i) => {
            const s = ((i + 0.5) / onda.length) * total, alto = Math.max(4, v * 0.94);
            return <rect key={i} x={i + 0.15} width={0.7} y={50 - alto / 2} height={alto} className={s < desde || s > hasta ? 'fuera' : enViaje(s) ? 'viaje' : ''} />;
          })}
        </svg>
        <i className="explota" style={{ left: parte(explota) }} />
        <i className="ahora" style={{ left: parte(tiempo) }} />
        <input type="range" min={0} max={total} step={0.1} value={tiempo} aria-label="Lugar de la canción" aria-valuetext={`${reloj(tiempo)} de ${reloj(total)}`} onChange={e => ir(Number(e.target.value))} />
      </div>
      <p className="pan-tiempo">{reloj(tiempo)} <span>Toca la canción para ir a otra parte</span></p>
      <div className="pan-fila">
        <button type="button" className="pan-boton lleno" onClick={() => marcar('explota')}>Aquí explota</button>
        <button type="button" className="pan-boton" onClick={() => marcar('desde')}>Empezar aquí</button>
        <button type="button" className="pan-boton" onClick={() => marcar('hasta')}>Terminar aquí</button>
      </div>
      <ul className="pan-marcas">
        <li><button type="button" className="pan-enlace" onClick={() => ir(desde)}>Empieza en {reloj(desde)}</button></li>
        <li><button type="button" className="pan-enlace" onClick={() => ir(explota - 5)}>Explota en {reloj(explota)}{a.explota === null && ' (automático)'}</button></li>
        <li><button type="button" className="pan-enlace" onClick={() => ir(hasta - 5)}>Termina en {reloj(hasta)}</button></li>
        {(a.desde !== null || a.hasta !== null || a.explota !== null) && <li><button type="button" className="pan-enlace" onClick={() => { setAviso(''); cambiar({ desde: null, hasta: null, explota: null }); }}>Quitar las marcas</button></li>}
      </ul>
      {(aviso || fallo) && <p className="pan-aviso" role="alert">{aviso || 'No se pudo traer la canción. Vuelve a abrir el panel.'}</p>}
      {guion && (
        <div className="pan-calculo">
          <p>Para esta canción se usarán <strong>{guion.protagonistas + guion.dePaso === 1 ? '1 foto' : `${guion.protagonistas + guion.dePaso} fotos`}</strong>
            {guion.dePaso > 0 && `: ${guion.protagonistas} se ven de cerca y ${guion.dePaso} pasan a los lados`}. Hay {fotos} del año y lo ideal son {guion.ideal}.</p>
          {fotos < guion.minimo && <p className="pan-falta">Con {fotos} habría tramos vacíos. Hacen falta al menos {guion.minimo}, o una parte más corta de la canción.</p>}
          <p>El viaje dura {reloj(guion.viaje)} e incluye {unir([...guion.escenas.map(e => ESCENAS[e]), ...(guion.datos ? [`${guion.datos} datos del año`] : [])]) || 'solo fotos'}.</p>
          {guion.noCaben.length > 0 && <p className="pan-falta">No {guion.noCaben.length === 1 ? 'cabe' : 'caben'} {unir(guion.noCaben.map(e => ESCENAS[e]))}: hace falta una canción más larga.</p>}
          {guion.final < FINAL - 0.5 && <p className="pan-falta">«Feliz aniversario» tendrá solo {reloj(guion.final)}. Lo ideal es que la explosión quede al menos {FINAL} segundos antes del final.</p>}
        </div>
      )}
    </Caja>
  );
}
