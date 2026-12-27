'use client';

import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from 'react';
import { COUPLE } from '@/lib/constants';
import { useToast } from '@/hooks/useToast';
import { corregirCarta, enviarCarta, guardarBorrador, leerBorrador, otraPersona } from '../datos';
import { mando } from '../mando';
import { claseTitulo } from '../titulo';
import { ANIMOS, type Borrador, type Carta, animoDe } from '../types';

interface EscribirProps {
  yo: string;
  /** Si no hay carta, se escribe una nueva. */
  carta?: Carta;
  saliendo: boolean;
  /** Se envió: la hoja se pliega y vuela a la rosa. */
  enviada: boolean;
  alCerrar: () => void;
  alGuardar: (carta: Carta) => void;
}

const original = (carta?: Carta): Borrador => ({ asunto: carta?.subject ?? '', texto: carta?.body ?? '', animo: carta?.mood ?? null });
const iguales = (a: Borrador, b: Borrador) => a.asunto === b.asunto && a.texto === b.texto && a.animo === b.animo;

/** La hoja donde se escribe. Cada cambio queda como borrador en el dispositivo. */
export function Escribir({ yo, carta, saliendo, enviada, alCerrar, alGuardar }: EscribirProps) {
  const [recuperado] = useState(() => leerBorrador(yo, carta?.id));
  const [hoja, setHoja] = useState<Borrador>(recuperado ?? original(carta));
  const [guardado, setGuardado] = useState(!!recuperado);
  const [ocupado, setOcupado] = useState(false);
  const textoRef = useRef<HTMLTextAreaElement>(null);
  const asuntoRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const para = carta?.to_name ?? otraPersona(yo);
  const animo = animoDe(hoja.animo);

  // Al editar se entra por el texto; al escribir, por el asunto.
  useEffect(() => { (carta ? textoRef : asuntoRef).current?.focus({ preventScroll: true }); }, [carta]);
  // La hoja crece con el texto: se desplaza ella y no un recuadro adentro.
  useEffect(() => {
    const campo = textoRef.current!, rollo = campo.closest('.car-rollo')!;
    const ajustar = () => {
      const { scrollTop } = rollo;
      campo.style.height = 'auto';
      campo.style.height = `${campo.scrollHeight}px`;
      rollo.scrollTop = scrollTop;
    };
    ajustar();
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, [hoja.texto]);
  useEffect(() => {
    if (!carta && !saliendo) mando.escribe = Math.min(1, (hoja.asunto.length * 3 + hoja.texto.length) / 500);
  }, [carta, hoja, saliendo]);

  function cambiar(cambios: Partial<Borrador>) {
    const nueva = { ...hoja, ...cambios };
    setHoja(nueva);
    const vale = !iguales(nueva, original(carta));
    setGuardado(guardarBorrador(yo, carta?.id, vale ? nueva : null) && vale);
  }
  function descartar() {
    guardarBorrador(yo, carta?.id, null);
    setHoja(original(carta));
    setGuardado(false);
  }

  const lista = !!hoja.asunto.trim() && !!hoja.texto.trim();
  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!lista || ocupado) return;
    setOcupado(true);
    try {
      const resultado = carta ? await corregirCarta(yo, carta.id, hoja) : await enviarCarta(yo, hoja);
      guardarBorrador(yo, carta?.id, null);
      alGuardar(resultado);
    } catch {
      toast.error(guardado ? 'No se pudo guardar. Tu borrador sigue aquí, inténtalo de nuevo.' : 'No se pudo guardar. Inténtalo de nuevo.');
      setOcupado(false);
    }
  }

  return (
    <section className={`car-ventana car-escribir${saliendo ? enviada ? ' enviada' : ' sale' : ''}`} role="dialog" aria-label={carta ? 'Editar la carta' : 'Escribir una carta'} inert={saliendo} data-libre>
      <form className="car-rollo" onSubmit={guardar}>
        <div className={`car-hoja ${yo === COUPLE.name1 ? 'de-rosa' : 'de-oro'}`} style={animo && { '--animo': animo.color } as CSSProperties}>
          <header><p className="car-para">Para <em>{para}</em></p></header>
          <input ref={asuntoRef} className={`car-asunto ${claseTitulo(hoja.asunto)}`} aria-label="Asunto" placeholder="Asunto" value={hoja.asunto} maxLength={120} disabled={ocupado} autoComplete="off"
            onChange={e => cambiar({ asunto: e.target.value })}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); textoRef.current?.focus(); } }} />
          <textarea ref={textoRef} className="car-texto" aria-label="Carta" placeholder="Escribe lo que sientes" rows={7} value={hoja.texto} disabled={ocupado}
            onChange={e => cambiar({ texto: e.target.value })} />
          <p className="car-firma">{yo}</p>
          <fieldset className="car-animos" disabled={ocupado}>
            <legend>¿Con qué ánimo la escribes?</legend>
            {ANIMOS.map(a => (
              <button key={a.valor} type="button" aria-pressed={hoja.animo === a.valor} style={{ '--animo': a.color } as CSSProperties}
                onClick={() => cambiar({ animo: hoja.animo === a.valor ? null : a.valor })}><i />{a.nombre}</button>
            ))}
          </fieldset>
        </div>
        <div className="car-enviar">
          <button type="submit" className="gal-boton" disabled={!lista || ocupado}>{ocupado ? 'Guardando…' : carta ? 'Guardar cambios' : 'Enviar carta'}</button>
          {guardado && !ocupado && <p>Borrador guardado en este dispositivo. <button type="button" onClick={descartar}>Descartar</button></p>}
        </div>
      </form>
      <button type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
    </section>
  );
}
