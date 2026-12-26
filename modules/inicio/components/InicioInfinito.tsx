'use client';

import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { COUPLE } from '@/lib/constants';
import { useCounter } from '@/hooks/useCounter';
import { distancia, iniciarRecorrido } from '@/modules/cielo/recorrido';
import { useEstadoCielo } from '@/modules/cielo/estado';
import AnniversaryEvent, { type AnniversaryEventHandle } from './AnniversaryEvent';
import { checkAndClaimAnniversaryEvent } from '../actions/anniversaryActions';

export interface EscenaInicio {
  id: string;
  /** Nombre corto para la regla de navegación. */
  nombre: string;
  /** Color del anillo que acompaña la escena. */
  color: string;
  contenido: ReactNode;
}

interface InicioInfinitoProps {
  escenas: EscenaInicio[];
  currentUserName?: string;
}

/** Inicio como recorrido infinito alrededor del contador. */
export function InicioInfinito({ escenas, currentUserName }: InicioInfinitoProps) {
  const escenarioRef = useRef<HTMLDivElement>(null);
  const reglaRef = useRef<HTMLDivElement>(null);
  const escenasRef = useRef<(HTMLElement | null)[]>([]);
  const controlRef = useRef<ReturnType<typeof iniciarRecorrido> | null>(null);
  const aniversarioRef = useRef<AnniversaryEventHandle>(null);
  const [activa, setActiva] = useState(0);
  const total = escenas.length + 1;

  useEffect(() => {
    if (!currentUserName) return;
    checkAndClaimAnniversaryEvent(currentUserName).then(({ shouldFire }) => {
      if (shouldFire) setTimeout(() => aniversarioRef.current?.trigger(), 2800);
    });
  }, [currentUserName]);

  const alAvanzar = useCallback((posicion: number) => {
    escenasRef.current.forEach((el, i) => {
      if (!el) return;
      const d = distancia(posicion, i, total);
      const visible = Math.abs(d) < 0.62;
      el.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) el.style.setProperty('--d', d.toFixed(4));
    });
    // La regla se repite cada 10 marcas, así que el módulo no se nota.
    reglaRef.current?.style.setProperty('--p', (posicion % total).toFixed(4));
    const cercana = ((Math.round(posicion) % total) + total) % total;
    setActiva(cercana);
    window.dispatchEvent(new Event('inicio:avance'));
  }, [total]);

  useEffect(() => {
    const escenario = escenarioRef.current;
    if (!escenario) return;
    const control = iniciarRecorrido(escenario, {
      movimientoReducido: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      alAvanzar,
    });
    controlRef.current = control;
    return () => control.detener();
  }, [alAvanzar]);

  const nombres = ['Nuestro tiempo', ...escenas.map(e => e.nombre)];
  const colores = ['#dce8ff', ...escenas.map(e => e.color)];
  const irA = (i: number) => controlRef.current?.irA(i, total);

  return (
    <div className="escenario" ref={escenarioRef}>
      <AnniversaryEvent ref={aniversarioRef} />

      <section className="escena escena-tiempo" ref={el => { escenasRef.current[0] = el; }}
        inert={activa !== 0} aria-label="Nuestro tiempo juntos">
        <Contador />
      </section>

      {escenas.map((escena, i) => (
        <section key={escena.id} className={`escena escena-${escena.id}`} style={{ '--c': escena.color, visibility: 'hidden' } as CSSProperties}
          ref={el => { escenasRef.current[i + 1] = el; }} inert={activa !== i + 1} aria-label={escena.nombre}>
          {escena.contenido}
        </section>
      ))}

      <div className="regla" ref={reglaRef} style={{ '--c': colores[activa] } as CSSProperties}>
        <div className="regla-marcas" aria-hidden="true" />
        <div className="regla-escenas" role="group" aria-label="Escenas de Inicio">
          {nombres.map((nombre, i) => (
            <button key={nombre} type="button" className={i === activa ? 'activa' : ''} aria-current={i === activa || undefined}
              style={{ '--c': colores[i] } as CSSProperties} onClick={() => irA(i)}>
              <span>{nombre}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function Contador() {
  const t = useCounter();
  const estado = useEstadoCielo();
  const fecha = COUPLE.startDate.toLocaleDateString('es-CL', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Santiago',
  });

  const partes = t && [
    t.years > 0 && plural(t.years, 'año', 'años'),
    t.months > 0 && plural(t.months, 'mes', 'meses'),
    plural(t.days, 'día', 'días'),
  ].filter(Boolean).join(', ');

  return (
    <>
      <h1 className="pareja">
        <span className="nombre nombre-1">{COUPLE.name1}</span>
        <span className="solo-lector"> y </span>
        <span className="nombre nombre-2">{COUPLE.name2}</span>
      </h1>
      <div className="esfera">
        {/* Con el cielo 3D activo, este número lo dibujan las estrellas. */}
        <p className={`dias${estado === 'respaldo' ? '' : ' dias-3d'}`}>
          <span className="dias-numero">{t?.totalDays ?? ''}</span>
          <span className="dias-rotulo">días juntos</span>
        </p>
        <div className="hora" role="timer" aria-label="Horas, minutos y segundos">
          <Par valor={t?.hours} rotulo="h" />
          <Par valor={t?.minutes} rotulo="min" />
          <Par valor={t?.seconds} rotulo="s" />
        </div>
      </div>
      <p className="desde">
        <strong>{partes || '\u00a0'}</strong>
        <span>desde el {fecha}</span>
      </p>
    </>
  );
}

function Par({ valor, rotulo }: { valor?: number; rotulo: string }) {
  const cifras = valor === undefined ? ['–', '–'] : [...String(valor).padStart(2, '0')];
  return (
    <span className="par">
      {cifras.map((c, i) => (
        <span className="cifra" key={i}><span key={c}>{c}</span></span>
      ))}
      <small>{rotulo}</small>
    </span>
  );
}
