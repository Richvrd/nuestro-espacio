'use client';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { celebracion } from '@/modules/cielo/celebracion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { bloquearRecorrido } from '@/modules/cielo/recorrido';
import { marcarCumpleMesVisto, obtenerCumpleMes } from '../actions';
import type { Etapa } from '../guion';
import { sonido } from '../sonido';
import type { CumpleMes } from '../types';
import { CumpleMesQuieto } from './CumpleMesQuieto';

interface CumpleMesEventoProps {
  /** Inicio ya hizo su entrada. */
  listo: boolean;
  /** Se están viendo los dos planetas. */
  enNosotros: boolean;
  alEmpezar: () => void;
  alTerminar: () => void;
}

/** Espera a que termine la entrada de Inicio antes de empezar solo. */
const ESPERA = 5200;
/** Lo que tarda en cubrirse la pantalla al salir antes del final. Igual que en app/globals.css. */
const VELO = 700;

type Modo = 'nada' | 'cielo' | 'quieto' | 'cerrando';

/** El evento de cumple mes: decide cuándo empieza y muestra los textos sobre el cielo 3D. */
export function CumpleMesEvento({ listo, enNosotros, alEmpezar, alTerminar }: CumpleMesEventoProps) {
  const estado = useEstadoCielo();
  const [datos, setDatos] = useState<CumpleMes | null>(null);
  const [modo, setModo] = useState<Modo>('nada');
  const [etapa, setEtapa] = useState<Etapa>({ nombre: 'cielo' });
  const [suena, setSuena] = useState(false);
  const empezoRef = useRef(false);
  const esperaRef = useRef(0);
  const salirRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let vigente = true;
    obtenerCumpleMes().then(d => { if (vigente) setDatos(d); }).catch(() => {});
    return () => { vigente = false; };
  }, []);

  const terminar = useCallback(() => {
    window.clearTimeout(esperaRef.current);
    bloquearRecorrido(false);
    sonido.parar();
    empezoRef.current = false;
    setModo('nada');
    alTerminar();
  }, [alTerminar]);

  // Desde aquí ya cuenta como visto y no vuelve a empezar solo.
  const marcarVisto = useCallback(() => {
    if (!datos?.toca) return;
    setDatos({ ...datos, toca: false });
    marcarCumpleMesVisto(datos.numero).catch(() => {});
  }, [datos]);

  const empezar = useCallback(async () => {
    if (!datos || empezoRef.current) return;
    empezoRef.current = true;
    alEmpezar();
    bloquearRecorrido(true);
    // Antes de cualquier espera: el iPhone solo permite sonido en el mismo toque.
    sonido.empezar(datos.fotos.length, setSuena);
    const quieto = estado === 'respaldo' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motor = quieto ? null : await import('../escena').catch(() => null);
    // Mientras se descargaba, la persona pudo haber salido de Inicio.
    if (!empezoRef.current) return;
    setEtapa({ nombre: 'cielo' });
    if (!motor) { sonido.irAlMensaje(); marcarVisto(); setModo('quieto'); return; }
    const alCambiar = (nueva: Etapa) => {
      if (nueva.nombre === 'fin') { terminar(); return; }
      if (nueva.nombre === 'mensaje') marcarVisto();
      setEtapa(nueva);
    };
    const familia = getComputedStyle(document.documentElement).getPropertyValue('--fuente-firma').trim() || 'cursive';
    celebracion.crear = prestado => motor.crearCumpleMes(prestado, { fotos: datos.fotos, familia, alCambiar, desfase: sonido.desfase });
    setModo('cielo');
  }, [datos, estado, alEmpezar, marcarVisto, terminar]);

  // El día del cumple mes empieza solo, cuando no haya nada abierto encima.
  const pendiente = !!datos?.toca && listo && enNosotros && modo === 'nada' && estado !== 'cargando';
  useEffect(() => {
    if (!pendiente) return;
    sonido.preparar();
    let desde = performance.now();
    const id = window.setInterval(() => {
      if (document.hidden || document.querySelector('dialog[open], .fusion, .barra.abierta')) desde = performance.now();
      else if (performance.now() - desde > ESPERA) { window.clearInterval(id); empezar(); }
    }, 400);
    return () => window.clearInterval(id);
  }, [pendiente, empezar]);

  const salir = useCallback(() => {
    window.clearTimeout(esperaRef.current);
    marcarVisto();
    sonido.parar();
    setModo('cerrando');
    esperaRef.current = window.setTimeout(terminar, VELO);
  }, [terminar, marcarVisto]);

  const abierto = modo === 'cielo' || modo === 'quieto';
  useEffect(() => {
    if (!abierto) return;
    salirRef.current?.focus({ preventScroll: true });
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') salir(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [abierto, salir]);

  useEffect(() => () => {
    window.clearTimeout(esperaRef.current);
    empezoRef.current = false;
    celebracion.crear = null;
    sonido.parar();
    bloquearRecorrido(false);
  }, []);

  if (!datos) return null;
  // Si el equipo pierde el lienzo 3D a mitad de camino, sigue la versión sin animación.
  const visible = modo === 'cielo' && estado === 'respaldo' ? 'quieto' : modo;
  const foto = etapa.nombre === 'foto' ? datos.fotos[etapa.foto] : null;

  return (
    <>
      {datos.prueba && modo === 'nada' && enNosotros && listo && (
        <div className="cumple-prueba">
          <p>Solo para pruebas</p>
          <button type="button" className="enlace-inicio" onClick={empezar}>Repetir cumple mes</button>
        </div>
      )}
      {modo !== 'nada' && (
        <div className="cumple" role="group" aria-label="Cumple mes">
          {visible === 'quieto' && <CumpleMesQuieto datos={datos} />}
          {visible === 'cielo' && (
            <div role="status">
              {foto && etapa.nombre === 'foto' && (
                <p key={foto.id} className="cumple-foto" style={{ '--pie': `${etapa.pie}px` } as CSSProperties}>
                  {foto.texto && <span>{foto.texto}</span>}
                  <small>{foto.fecha}</small>
                </p>
              )}
              {etapa.nombre === 'mensaje' && (
                <div className="cumple-mensaje">
                  <h2 className="cumple-oculto">Feliz cumple mes</h2>
                  <p>{datos.frase}</p>
                  <p><small>{datos.fecha}</small></p>
                </div>
              )}
              {etapa.nombre === 'faroles' && <p className="cumple-oculto">Y todos los que vienen</p>}
            </div>
          )}
          {abierto && (
            <div className="cumple-acciones">
              <button type="button" className="enlace-inicio" onClick={sonido.alternar}>{suena ? 'Quitar sonido' : 'Activar sonido'}</button>
              <button type="button" ref={salirRef} className="enlace-inicio cumple-salir" onClick={salir}>Volver a Inicio</button>
            </div>
          )}
        </div>
      )}
      <div className={`cumple-velo${modo === 'cerrando' ? ' cubre' : ''}`} aria-hidden="true" />
    </>
  );
}
