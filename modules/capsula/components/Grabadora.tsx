'use client';

import { useEffect, useRef, useState } from 'react';
import { musica } from '@/components/layout/musica';
import { reloj } from '../fechas';
import { mando } from '../mando';
import type { Grabacion } from '../types';
import { type EnCurso, MAX_VOZ, grabar, sePuedeGrabar } from '../voz';
import { NotaDeVoz } from './Sonidos';

/** Graba una nota de voz. Mientras se habla, el eclipse late con el volumen. */
export function Grabadora({ voz, alCambiar, alOcupar, maximo = MAX_VOZ }: { maximo?: number; voz: Grabacion | null; alCambiar: (voz: Grabacion | null) => void; alOcupar: (ocupada: boolean) => void }) {
  const [estado, setEstado] = useState<'quieta' | 'pidiendo' | 'grabando' | 'guardando'>('quieta');
  const [segundos, setSegundos] = useState(0);
  const [aviso, setAviso] = useState('');
  const cursoRef = useRef<EnCurso | null>(null);
  const vivaRef = useRef(true);

  useEffect(() => { alOcupar(estado !== 'quieta'); }, [estado, alOcupar]);
  useEffect(() => {
    vivaRef.current = true;
    return () => { vivaRef.current = false; cursoRef.current?.cancelar(); cursoRef.current = null; mando.voz = 0; };
  }, []);

  async function empezar() {
    setAviso('');
    if (!sePuedeGrabar()) { setAviso('Este navegador no puede grabar.'); return; }
    setEstado('pidiendo');
    try {
      const curso = await grabar();
      if (!vivaRef.current) { curso.cancelar(); return; }
      cursoRef.current = curso;
      setSegundos(0);
      setEstado('grabando');
    } catch (e) {
      setEstado('quieta');
      const nombre = (e as DOMException).name;
      setAviso(nombre === 'NotAllowedError' ? 'Falta el permiso del micrófono. Actívalo en los ajustes del navegador para este sitio.'
        : nombre === 'NotFoundError' ? 'No se encontró un micrófono.' : 'No se pudo usar el micrófono.');
    }
  }
  async function terminar() {
    const curso = cursoRef.current;
    if (!curso) return;
    cursoRef.current = null;
    setEstado('guardando');
    const grabacion = await curso.terminar();
    if (!vivaRef.current) { URL.revokeObjectURL(grabacion.url); return; }
    setEstado('quieta');
    if (grabacion.datos.size && grabacion.segundos >= 0.5) alCambiar(grabacion);
    else setAviso('La grabación quedó vacía. Inténtalo de nuevo.');
  }
  const terminarRef = useRef(terminar);
  useEffect(() => { terminarRef.current = terminar; });

  useEffect(() => {
    if (estado !== 'grabando') return;
    musica.callar();
    const inicio = performance.now();
    let cuadro = requestAnimationFrame(function medir() {
      cuadro = requestAnimationFrame(medir);
      mando.voz += ((cursoRef.current?.volumen() ?? 0) - mando.voz) * 0.25;
    });
    const id = window.setInterval(() => {
      const van = (performance.now() - inicio) / 1000;
      setSegundos(van);
      if (van >= maximo) void terminarRef.current();
    }, 250);
    return () => { cancelAnimationFrame(cuadro); window.clearInterval(id); mando.voz = 0; musica.volver(); };
  }, [estado, maximo]);

  return (
    <div className="lt-opciones cap-grabadora">
      <p>Tu voz</p>
      {voz && estado === 'quieta' ? (
        <div className="cap-grabada">
          <NotaDeVoz url={voz.url} segundos={voz.segundos} />
          <button type="button" onClick={() => alCambiar(null)}>Quitar</button>
        </div>
      ) : (
        <div>
          {estado === 'grabando'
            ? <button type="button" className="cap-grabando" onClick={() => void terminar()}><i />Terminar <span role="timer">{reloj(segundos)} de {reloj(maximo)}</span></button>
            : <button type="button" disabled={estado !== 'quieta'} onClick={() => void empezar()}>{estado === 'pidiendo' ? 'Esperando el micrófono…' : estado === 'guardando' ? 'Preparando tu voz…' : 'Grabar una nota de voz'}</button>}
        </div>
      )}
      {aviso && <p className="gal-aviso" role="alert">{aviso}</p>}
    </div>
  );
}
