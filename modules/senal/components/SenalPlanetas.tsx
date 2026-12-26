'use client';

import { type CSSProperties, type FormEvent, type KeyboardEvent, use, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { COUPLE } from '@/lib/constants';
import type { Circulo } from '@/modules/cielo/composicion';
import { cambiarPareja } from '@/modules/cielo/pareja';
import { cambiarSenal, senal } from '@/modules/cielo/senal';
import { ComposicionContext } from '@/modules/inicio/components/ComposicionContext';
import { Titulo, orden } from '@/modules/inicio/components/Escena';
import { Luna } from '@/modules/inicio/components/Luna';
import { RECARGA, useSenal } from '../hooks/useSenal';
import { otroMensaje } from '../mensajes';
import type { SenalesIniciales } from '../types';
import { CampoMensaje } from './CampoMensaje';
import { FusionPlanetas } from './FusionPlanetas';
import { Mensaje } from './Mensaje';

/** Milisegundos que hay que mantener presionado. */
const CARGA = 1500;

const sinCambios = () => () => {};

const NOMBRES = [COUPLE.name1, COUPLE.name2] as const;
const lugar = ({ x, y, r }: Circulo) => ({ '--x': `${x}px`, '--y': `${y}px`, '--r': `${r}px` }) as CSSProperties;

function espera(ms: number) {
  const minutos = Math.ceil(ms / 60_000);
  const horas = Math.floor(minutos / 60);
  return [horas && `${horas} h`, minutos % 60 && `${minutos % 60} min`].filter(Boolean).join(' ');
}

function hace(ms: number) {
  if (ms < 10 * 60_000) return 'está pensando en ti';
  const horas = Math.floor(ms / 3_600_000);
  const dias = Math.floor(horas / 24);
  return `pensó en ti hace ${dias ? `${dias} ${dias === 1 ? 'día' : 'días'}` : horas ? `${horas} h` : `${Math.floor(ms / 60_000)} min`}`;
}

interface SenalPlanetasProps {
  yo: 0 | 1;
  yoId: string;
  iniciales: SenalesIniciales;
  /** Fuera del sitio publicado: muestra el aviso y los controles de prueba. */
  prueba: boolean;
}

/** Mantener presionado el planeta propio lanza una estrella hacia el de la otra persona. */
export function SenalPlanetas({ yo, yoId, iniciales, prueba }: SenalPlanetasProps) {
  // El servidor no conoce el tamaño de la pantalla. Como esta escena llega después que el
  // resto, la primera vez debe dibujar lo mismo que el servidor, aunque el tamaño ya se sepa.
  const montado = useSyncExternalStore(sinCambios, () => true, () => false);
  const comp = use(ComposicionContext);
  const { mia, recibida, pendientes, enviadas, ahora, vuelo, encuentro, falta, ...acciones } = useSenal({ yoId, iniciales, prueba });
  const [mensaje, setMensaje] = useState(() => ({ texto: otroMensaje(), propio: false }));
  const [carga, setCarga] = useState<'' | 'cargando' | 'completa' | 'corta'>('');
  const planetaRef = useRef<HTMLButtonElement>(null);
  const cuadroRef = useRef(0);
  const presionadoRef = useRef(false);
  const escribirRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    cambiarPareja({ yo });
    return () => cancelAnimationFrame(cuadroRef.current);
  }, [yo]);

  if (!comp || !montado) return <Titulo firma="en mí?">¿Estás pensando</Titulo>;

  const suNombre = NOMBRES[1 - yo];
  const leyendo = recibida && !vuelo;
  // Con un mensaje abierto no se envía: el propio no está a la vista.
  const lista = ahora > 0 && falta <= 0 && !vuelo && !encuentro && !leyendo;

  function ponerCarga(valor: number) {
    cambiarSenal({ carga: valor });
    planetaRef.current?.style.setProperty('--carga', valor.toFixed(3));
    window.dispatchEvent(new Event('inicio:avance'));
  }
  function presionar() {
    if (!lista || presionadoRef.current) return;
    presionadoRef.current = true;
    setCarga('cargando');
    const inicio = performance.now();
    const cargar = () => {
      const f = Math.min(1, (performance.now() - inicio) / CARGA);
      ponerCarga(f);
      if (f < 1) { cuadroRef.current = requestAnimationFrame(cargar); return; }
      setCarga('completa');
      navigator.vibrate?.(20);
    };
    cuadroRef.current = requestAnimationFrame(cargar);
  }
  function soltar(enviar = true) {
    if (!presionadoRef.current) return;
    presionadoRef.current = false;
    cancelAnimationFrame(cuadroRef.current);
    const completa = senal.carga >= 1;
    ponerCarga(0);
    setCarga(completa && enviar ? '' : 'corta');
    if (completa && enviar) lanzar();
  }
  function lanzar() {
    const enviado = mensaje;
    acciones.enviar(enviado.texto).then(guardada => { if (!guardada) setMensaje(enviado); });
    setMensaje({ texto: otroMensaje(mensaje.texto), propio: false });
  }
  const esTecla = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';

  function guardarPropio(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const texto = String(new FormData(e.currentTarget).get('mensaje')).replace(/\r\n/g, '\n').trim();
    if (texto) setMensaje({ texto, propio: true });
    escribirRef.current?.close();
  }

  const estado = vuelo === 'ida' ? `Tu señal viaja hacia ${suNombre}`
    : vuelo === 'vuelta' ? `Una señal de ${suNombre} viene en camino`
    : falta > 0 ? `Tu planeta se recarga: ${espera(falta)}`
    : leyendo ? 'Tu planeta está listo para responder'
    : carga === 'cargando' ? 'Sigue presionando'
    : carga === 'completa' ? 'Suelta para enviarla'
    : carga === 'corta' ? 'Un poco más: espera a que se cierre el anillo'
    : 'Mantén presionado tu planeta para enviarle tu mensaje';

  return (
    <div className={`senal${encuentro ? ' senal-fusion' : ''}${recibida ? ' senal-nueva' : ''}`}>
      <div className="senal-todo" inert={!!encuentro}>
        <Titulo firma="en mí?">¿Estás pensando</Titulo>

        {prueba && (
          <div className="senal-pruebas linea" style={orden(1)}>
            <p>En pruebas: los correos solo le llegan a Ricardo.</p>
            <button type="button" disabled={!!vuelo} onClick={() => acciones.simular(otroMensaje(recibida?.mensaje))}>Simular respuesta</button>
            <button type="button" disabled={!!vuelo || falta <= 0} onClick={acciones.adelantar}>Recargar ya</button>
          </div>
        )}

        <div className={`senal-lejos tono-${1 - yo}`} style={lugar(comp.senal.suya)}><span>{suNombre}</span></div>

        <button type="button" ref={planetaRef} data-arrastre style={lugar(comp.senal.mia)}
          className={`senal-planeta tono-${yo}${lista ? ' lista' : ''}${carga ? ` ${carga}` : ''}`}
          aria-disabled={!lista} aria-label={`Enviar una señal a ${suNombre}`}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            presionar();
          }}
          onPointerUp={() => soltar()} onPointerCancel={() => soltar(false)} onBlur={() => soltar(false)}
          onContextMenu={e => e.preventDefault()}
          onKeyDown={e => { if (esTecla(e)) { e.preventDefault(); if (!e.repeat) presionar(); } }}
          onKeyUp={e => { if (esTecla(e)) { e.preventDefault(); soltar(); } }}
          // Los lectores de pantalla activan el botón sin puntero ni teclas.
          onClick={e => { if (e.detail === 0 && lista) lanzar(); }}>
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            <circle r="97" />
            <circle r="97" pathLength={1} className="senal-anillo" />
          </svg>
        </button>

        <p className="senal-estado linea" style={orden(1)} role="status">
          {falta > 0 && !vuelo && <Luna fase={(1 - falta / RECARGA) * 0.5} />}
          {estado}
        </p>

        <div className="senal-mensaje linea" style={orden(2)}>
          {leyendo ? (
            <>
              <p className="senal-rotulo">{suNombre} {hace(ahora - new Date(recibida.creada_en).getTime())}</p>
              <Mensaje key={recibida.id} texto={recibida.mensaje} titulo={`Mensaje de ${suNombre}`}>
                <button type="button" className="enlace-inicio" onClick={() => acciones.leer(recibida.id)}>
                  {pendientes > 1 ? 'Siguiente' : falta > 0 ? 'Cerrar' : 'Responder'}
                </button>
              </Mensaje>
            </>
          ) : falta > 0 && mia ? (
            <>
              <p className="senal-rotulo">{vuelo === 'ida' ? 'Tu mensaje' : `Tu último mensaje para ${suNombre}`}</p>
              <Mensaje key={mia.mensaje} texto={mia.mensaje} titulo={`Tu mensaje para ${suNombre}`}>
                <p className="senal-total">{enviadas > 0 && `Señales enviadas: ${enviadas}`}</p>
              </Mensaje>
            </>
          ) : (
            <>
              <p className="senal-rotulo">Tu mensaje para {suNombre}</p>
              <Mensaje key={mensaje.texto} texto={mensaje.texto}>
                <button type="button" className="enlace-inicio" onClick={() => escribirRef.current?.showModal()}>
                  {mensaje.propio ? 'Editar' : 'Escribir el mío'}
                </button>
                <button type="button" className="enlace-inicio"
                  onClick={() => setMensaje({ texto: otroMensaje(mensaje.texto), propio: false })}>Uno al azar</button>
              </Mensaje>
            </>
          )}
        </div>
      </div>

      {encuentro && <FusionPlanetas encuentro={encuentro} yo={yo} alSeparar={acciones.separar} alLeer={acciones.pausar} alTerminarDeLeer={acciones.reanudar} />}

      {createPortal(
        <dialog ref={escribirRef} className="lectura escribir" aria-labelledby="escribir-titulo"
          onClick={e => { if (e.target === e.currentTarget) escribirRef.current?.close(); }}>
          <form className="lectura-caja" onSubmit={guardarPropio}>
            <h3 id="escribir-titulo">Tu mensaje para {suNombre}</h3>
            <CampoMensaje key={mensaje.texto} inicial={mensaje.propio ? mensaje.texto : ''} />
            <div className="senal-acciones">
              <button type="submit" className="enlace-inicio">Usar este mensaje</button>
              <button type="button" className="enlace-inicio" onClick={() => escribirRef.current?.close()}>Cancelar</button>
            </div>
          </form>
        </dialog>,
        document.body,
      )}
    </div>
  );
}
