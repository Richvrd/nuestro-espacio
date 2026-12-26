'use client';

import { type CSSProperties, type FormEvent, type KeyboardEvent, use, useEffect, useRef, useState } from 'react';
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

/** Mientras no se guarde ni se envíe nada, se muestra el aviso y los controles de prueba. */
const EN_PRUEBAS = true;
const LARGO = 140;
/** Milisegundos que hay que mantener presionado. */
const CARGA = 1500;

const NOMBRES = [COUPLE.name1, COUPLE.name2] as const;
const lugar = ({ x, y, r }: Circulo) => ({ '--x': `${x}px`, '--y': `${y}px`, '--r': `${r}px` }) as CSSProperties;

function espera(ms: number) {
  const minutos = Math.ceil(ms / 60_000);
  const horas = Math.floor(minutos / 60);
  return [horas && `${horas} h`, minutos % 60 && `${minutos % 60} min`].filter(Boolean).join(' ');
}

/** Los mensajes largos se escriben más pequeños para que quepan. */
function Mensaje({ texto }: { texto: string }) {
  return <blockquote className={texto.length > 80 ? 'largo' : undefined}>{texto}</blockquote>;
}

/** Mantener presionado el planeta propio lanza una estrella hacia el de la otra persona. */
export function SenalPlanetas({ yo }: { yo: 0 | 1 }) {
  const comp = use(ComposicionContext);
  const { registro, vuelo, eclipse, falta, ...acciones } = useSenal();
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

  if (!comp) return <Titulo firma="en mí?">¿Estás pensando</Titulo>;

  const suNombre = NOMBRES[1 - yo];
  const leyendo = !!registro.recibido && !vuelo;
  // Con un mensaje abierto no se envía: el propio no está a la vista.
  const lista = falta <= 0 && !vuelo && !eclipse && !leyendo;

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
    acciones.enviar(mensaje.texto);
    setMensaje({ texto: otroMensaje(mensaje.texto), propio: false });
  }
  const esTecla = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';

  function guardarPropio(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const texto = String(new FormData(e.currentTarget).get('mensaje')).trim();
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
    <div className={`senal${eclipse ? ' senal-eclipse' : ''}`}>
      <div className="senal-todo" inert={!!eclipse}>
        <Titulo firma="en mí?">¿Estás pensando</Titulo>

        {EN_PRUEBAS && (
          <div className="senal-pruebas linea" style={orden(1)}>
            <p>En pruebas: aún no se envía nada.</p>
            <button type="button" disabled={!!vuelo} onClick={() => acciones.recibir(otroMensaje(registro.recibido))}>Simular respuesta</button>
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
              <p className="senal-rotulo">{suNombre} está pensando en ti</p>
              <Mensaje key={registro.recibido} texto={registro.recibido} />
              <div className="senal-acciones">
                <button type="button" className="enlace-inicio" onClick={acciones.leer}>{falta > 0 ? 'Cerrar' : 'Responder'}</button>
              </div>
            </>
          ) : falta > 0 ? (
            <>
              <p className="senal-rotulo">{vuelo === 'ida' ? 'Tu mensaje' : `Tu último mensaje para ${suNombre}`}</p>
              <Mensaje key={registro.enviado} texto={registro.enviado} />
              <p className="senal-total">{registro.enviadas > 0 && `Señales enviadas: ${registro.enviadas}`}</p>
            </>
          ) : (
            <>
              <p className="senal-rotulo">Tu mensaje para {suNombre}</p>
              <Mensaje key={mensaje.texto} texto={mensaje.texto} />
              <div className="senal-acciones">
                <button type="button" className="enlace-inicio" onClick={() => escribirRef.current?.showModal()}>
                  {mensaje.propio ? 'Editar' : 'Escribir el mío'}
                </button>
                <button type="button" className="enlace-inicio"
                  onClick={() => setMensaje({ texto: otroMensaje(mensaje.texto), propio: false })}>Uno al azar</button>
              </div>
            </>
          )}
        </div>
      </div>

      {eclipse && (
        <div className="senal-encuentro" role="status">
          <h2>Pensaron el uno en el otro <em>a la vez</em></h2>
          <p>{new Date(eclipse).toLocaleString('es-CL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false })}</p>
          <button type="button" className="enlace-inicio" onClick={acciones.terminarEclipse}>Volver</button>
        </div>
      )}

      {createPortal(
        <dialog ref={escribirRef} className="lectura escribir" aria-labelledby="escribir-titulo"
          onClick={e => { if (e.target === e.currentTarget) escribirRef.current?.close(); }}>
          <form className="lectura-caja" onSubmit={guardarPropio}>
            <h3 id="escribir-titulo">Tu mensaje para {suNombre}</h3>
            <textarea key={mensaje.texto} name="mensaje" rows={4} maxLength={LARGO} required autoFocus
              defaultValue={mensaje.propio ? mensaje.texto : ''} aria-labelledby="escribir-titulo" aria-describedby="escribir-limite" />
            <p id="escribir-limite" className="lectura-fecha">Hasta {LARGO} caracteres</p>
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
