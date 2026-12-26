'use client';

import { useEffect } from 'react';
import { COUPLE } from '@/lib/constants';
import { useEstadoCielo } from '@/modules/cielo/estado';
import type { Encuentro } from '../hooks/useSenal';
import { Mensaje } from './Mensaje';

interface FusionPlanetasProps {
  encuentro: Encuentro;
  yo: 0 | 1;
  alSeparar: () => void;
  /** Mientras se lee un mensaje completo, los planetas siguen juntos. */
  alLeer: () => void;
  alTerminarDeLeer: () => void;
}

/** Los planetas laten como un solo corazón, con el mensaje de cada quien a un lado. */
export function FusionPlanetas({ encuentro, yo, alSeparar, alLeer, alTerminarDeLeer }: FusionPlanetasProps) {
  const sinWebGL = useEstadoCielo() === 'respaldo';
  const mensajes = yo === 0 ? [encuentro.mio, encuentro.suyo] : [encuentro.suyo, encuentro.mio];

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { 
      // Con un mensaje abierto, Escape solo cierra el mensaje.
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) alSeparar();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [alSeparar]);

  return (
    <div className="fusion" role="status">
      {sinWebGL && (
        <div className="fusion-respaldo" aria-hidden="true">
          <i /><i />
          <svg viewBox="-20 -18 40 36">
            <defs><linearGradient id="fusion-tono"><stop offset="0.3" stopColor="#d08f82" /><stop offset="0.7" stopColor="#d9bb80" /></linearGradient></defs>
            <path d="M0 16C-26-2-14-17-6-15-2-14 0-10 0-8 0-10 2-14 6-15 14-17 26-2 0 16Z" fill="url(#fusion-tono)" />
          </svg>
        </div>
      )}
      <div className="fusion-titulo">
        <h2>Pensaron el uno en el otro <em>a la vez</em></h2>
        <p>{new Date(encuentro.en).toLocaleString('es-CL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false })}</p>
      </div>
      {[COUPLE.name1, COUPLE.name2].map((nombre, i) => (
        <figure key={nombre} className={`fusion-mensaje fusion-${i}`}>
          <figcaption>{nombre}</figcaption>
          <Mensaje texto={mensajes[i]} titulo={`Mensaje de ${nombre}`} alAbrir={alLeer} alCerrar={alTerminarDeLeer} />
        </figure>
      ))}
      <button type="button" className="enlace-inicio" onClick={alSeparar}>Volver</button>
    </div>
  );
}
