'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { COUPLE } from '@/lib/constants';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { fechaLarga } from '../fechas';
import { claseTitulo } from '../titulo';
import { type Carta, animoDe } from '../types';

interface LecturaProps {
  carta: Carta;
  yo: string;
  /** Se abre por primera vez: el capullo florece antes de volverse hoja. */
  nueva: boolean;
  saliendo: boolean;
  /** Hay otra ventana encima. */
  oculta: boolean;
  alCerrar: () => void;
  alPasar?: { antes?: () => void; despues?: () => void };
  alEditar: () => void;
  alBorrar: () => Promise<boolean>;
}

/** Una carta abierta: el pétalo que llega volando se despliega en una hoja. */
export function Lectura({ carta, yo, nueva, saliendo, oculta, alCerrar, alPasar, alEditar, alBorrar }: LecturaProps) {
  const [pregunta, setPregunta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!oculta) cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, [oculta]);

  const mia = carta.from_name === yo;
  const animo = animoDe(carta.mood);
  const parrafos = carta.body.split(/\n\s*\n/).filter(p => p.trim());
  const clases = ['car-ventana', 'car-lectura', nueva && 'florece', saliendo && 'sale'].filter(Boolean).join(' ');

  return (
    <section className={clases} role="dialog" aria-label={`Carta: ${carta.subject}`} inert={oculta || saliendo} data-libre>
      <div className="car-rollo" key={carta.id} tabIndex={0} aria-label="Contenido de la carta" onClick={e => { if (e.target === e.currentTarget) alCerrar(); }}>
        <article className={`car-hoja ${carta.from_name === COUPLE.name1 ? 'de-rosa' : 'de-oro'}`} style={animo && { '--animo': animo.color } as CSSProperties}>
          <header>
            <p className="car-para">Para <em>{carta.to_name}</em></p>
            <p className="car-dia">{fechaLarga(carta.created_at)}{animo && <span className="car-animo"><i />{animo.nombre}</span>}</p>
          </header>
          <h2 className={claseTitulo(carta.subject)}>{carta.subject}</h2>
          <div className="car-texto">
            {parrafos.map((p, i) => <p key={i} style={{ '--n': Math.min(i, 9) } as CSSProperties}>{p}</p>)}
          </div>
          <p className="car-firma" style={{ '--n': Math.min(parrafos.length, 10) } as CSSProperties}>{carta.from_name}</p>
        </article>
        {mia && (
          <div className="gal-acciones car-acciones">
            <span>{carta.unread ? `${carta.to_name} todavía no la abre` : `${carta.to_name} ya la leyó`}</span>
            <button type="button" onClick={alEditar}>Editar</button>
            <button type="button" onClick={() => setPregunta(true)}>Eliminar</button>
          </div>
        )}
      </div>
      {alPasar?.antes && <button type="button" className="car-paso antes" aria-label="Carta más reciente" onClick={alPasar.antes}>‹</button>}
      {alPasar?.despues && <button type="button" className="car-paso despues" aria-label="Carta más antigua" onClick={alPasar.despues}>›</button>}
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar la carta" onClick={alCerrar}>×</button>

      {pregunta && (
        <Dialogo titulo="¿Eliminar esta carta?" alCerrar={() => setPregunta(false)}>
          <p>{carta.to_name} tampoco podrá volver a leerla. No se puede recuperar.</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={ocupado} onClick={async () => {
              setOcupado(true);
              if (await alBorrar()) setPregunta(false);
              setOcupado(false);
            }}>{ocupado ? 'Eliminando…' : 'Eliminar'}</button>
            <button type="button" className="enlace-inicio" autoFocus onClick={() => setPregunta(false)}>Cancelar</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
