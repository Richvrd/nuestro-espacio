'use client';

import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { componer, type Composicion } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { cambiarPareja } from '@/modules/cielo/pareja';
import { distancia, iniciarRecorrido } from '@/modules/cielo/recorrido';
import AnniversaryEvent, { type AnniversaryEventHandle } from './AnniversaryEvent';
import { ComposicionContext } from './ComposicionContext';
import { Contador } from './Contador';
import { Luna } from './Luna';
import { Pareja } from './Pareja';
import { checkAndClaimAnniversaryEvent } from '../actions/anniversaryActions';

export interface EscenaInicio {
  id: string;
  /** Nombre corto para la navegación. */
  nombre: string;
  contenido: ReactNode;
}

interface InicioInfinitoProps {
  escenas: EscenaInicio[];
  currentUserName?: string;
}

/* La luna crece, se llena y mengua mientras se da la vuelta a Inicio. */
const FASES = [0.12, 0.27, 0.5, 0.66, 0.77, 0.88];

/** Inicio como recorrido infinito que empieza y termina en los dos planetas. */
export function InicioInfinito({ escenas, currentUserName }: InicioInfinitoProps) {
  const escenarioRef = useRef<HTMLDivElement>(null);
  const escenasRef = useRef<(HTMLElement | null)[]>([]);
  const controlRef = useRef<ReturnType<typeof iniciarRecorrido> | null>(null);
  const aniversarioRef = useRef<AnniversaryEventHandle>(null);
  const [activa, setActiva] = useState(0);
  const [entro, setEntro] = useState(false);
  const [juntos, setJuntos] = useState(false);
  const [composicion, setComposicion] = useState<Composicion | null>(null);
  const estado = useEstadoCielo();
  const total = escenas.length + 1;

  useEffect(() => {
    if (!currentUserName) return;
    checkAndClaimAnniversaryEvent(currentUserName).then(({ shouldFire }) => {
      if (shouldFire) setTimeout(() => aniversarioRef.current?.trigger(), 5200);
    });
  }, [currentUserName]);

  // Los nombres esperan al cielo para escribirse juntos; si tarda demasiado, aparecen igual.
  useEffect(() => {
    if (entro) return;
    const entrar = () => {
      setEntro(true);
      window.dispatchEvent(new Event('inicio:entrar'));
    };
    const id = window.setTimeout(entrar, estado === 'cargando' ? 6000 : 60);
    return () => window.clearTimeout(id);
  }, [estado, entro]);

  // Si el cielo llega después de ese límite, entra sin volver a esconder los nombres.
  useEffect(() => {
    if (entro && estado === 'activo') window.dispatchEvent(new Event('inicio:entrar'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  const alAvanzar = useCallback((posicion: number) => {
    escenasRef.current.forEach((el, i) => {
      if (!el) return;
      const d = distancia(posicion, i, total);
      const visible = Math.abs(d) < 0.62;
      el.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) el.style.setProperty('--d', d.toFixed(4));
    });
    setActiva(((Math.round(posicion) % total) + total) % total);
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
    const observador = new ResizeObserver(() => {
      setComposicion(componer(escenario.clientWidth, escenario.clientHeight));
    });
    observador.observe(escenario);
    return () => { control.detener(); observador.disconnect(); };
  }, [alAvanzar]);

  // El encuentro dura un rato y cada planeta vuelve a su órbita.
  const encuentroRef = useRef(0);
  const juntar = useCallback((dura = 9000) => {
    const cambiar = (juntos: boolean) => {
      cambiarPareja({ juntos });
      setJuntos(juntos);
      window.dispatchEvent(new Event('inicio:avance'));
    };
    window.clearTimeout(encuentroRef.current);
    cambiar(dura > 0);
    if (dura > 0) encuentroRef.current = window.setTimeout(() => cambiar(false), dura);
  }, []);

  useEffect(() => {
    const alCelebrar = (e: Event) => juntar((e as CustomEvent).detail?.active ? 60_000 : 0);
    window.addEventListener('celebracion:heart-mode', alCelebrar);
    return () => {
      window.removeEventListener('celebracion:heart-mode', alCelebrar);
      window.clearTimeout(encuentroRef.current);
      cambiarPareja({ juntos: false });
    };
  }, [juntar]);

  const nombres = ['Nosotros', ...escenas.map(e => e.nombre)];
  const medidas = composicion && {
    '--u': `${composicion.u}px`, '--ox': `${composicion.ox}px`, '--oy': `${composicion.oy}px`,
  } as CSSProperties;
  const clases = ['escenario', composicion && entro ? 'entra' : 'espera', juntos && 'juntos', `cielo-${estado}`].filter(Boolean).join(' ');

  return (
    <div className={clases} ref={escenarioRef} style={medidas || undefined}>
      <AnniversaryEvent ref={aniversarioRef} />
      <ComposicionContext value={composicion}>
        <section className="escena escena-nosotros" ref={el => { escenasRef.current[0] = el; }}
          inert={activa !== 0} aria-label="Nosotros">
          {composicion && <Pareja composicion={composicion} juntos={juntos} alJuntar={juntar} />}
          <Contador />
        </section>

        {escenas.map((escena, i) => (
          <section key={escena.id} className={`escena escena-${escena.id}`} style={{ visibility: 'hidden' }}
            ref={el => { escenasRef.current[i + 1] = el; }} inert={activa !== i + 1} aria-label={escena.nombre}>
            {escena.contenido}
          </section>
        ))}
      </ComposicionContext>

      <div className="lunas" role="group" aria-label="Escenas de Inicio">
        {nombres.map((nombre, i) => (
          <button key={nombre} type="button" className={`luna-${i ? escenas[i - 1].id : 'nosotros'}${i === activa ? ' activa' : ''}`} aria-current={i === activa || undefined}
            onClick={() => controlRef.current?.irA(i, total)}>
            <Luna fase={FASES[i % FASES.length]} />
            <span>{nombre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
