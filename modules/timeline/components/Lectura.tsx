'use client';

import { useEffect, useRef, useState } from 'react';
import { claseTitulo } from '@/modules/cartas/titulo';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { Imagen } from '@/modules/galeria/components/Imagen';
import { direccionChica } from '@/modules/galeria/direccion';
import { nombreDe } from '@/modules/galeria/fechas';
import type { Elemento } from '@/modules/galeria/types';
import { traerFotosDelDia } from '../datos';
import { enSuHistoria, fechaLarga } from '../fechas';
import { type Momento, categoriaDe } from '../types';
import { Figura } from './Figura';

interface LecturaProps {
  momento: Momento;
  /** Sin cielo 3D el dibujo se muestra como imagen. */
  con3d: boolean;
  saliendo: boolean;
  /** Hay otra ventana encima. */
  oculta: boolean;
  alCerrar: () => void;
  alPasar: { antes?: () => void; despues?: () => void };
  alEditar: () => void;
  alBorrar: () => Promise<boolean>;
}

/** Un momento abierto: su constelación queda a un lado y se cuenta lo que pasó. */
export function Lectura({ momento, con3d, saliendo, oculta, alCerrar, alPasar, alEditar, alBorrar }: LecturaProps) {
  const [pregunta, setPregunta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [fotos, setFotos] = useState<{ fecha: string; lista: Elemento[] } | null>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const { date } = momento;
  useEffect(() => {
    if (!oculta) cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, [oculta]);
  useEffect(() => {
    let vigente = true;
    // Son un agregado: si no llegan, el momento se lee igual.
    traerFotosDelDia(date).then(lista => { if (vigente) setFotos({ fecha: date, lista }); }, () => {});
    return () => { vigente = false; };
  }, [date]);

  const categoria = categoriaDe(momento.category);
  const suyas = fotos?.fecha === date ? fotos.lista : [];
  const destacado = momento.intensity === 'vhigh' ? 'Muy especial' : momento.intensity === 'high' ? 'Especial' : '';

  return (
    <section className={`lt-lectura${saliendo ? ' sale' : ''}${con3d ? '' : ' plana'}`} role="dialog" aria-label={momento.title} inert={oculta || saliendo} data-libre>
      {!con3d && <Figura categoria={momento.category} className="lt-lectura-figura" />}
      <div className="lt-rollo" key={momento.id} tabIndex={0} aria-label="Lo que pasó ese día">
        <article>
          <p className="lt-dia">{fechaLarga(date)}</p>
          <h2 className={claseTitulo(momento.title)}>{momento.title}</h2>
          <p className="lt-lapso">{enSuHistoria(date)}</p>
          <p className="lt-clase"><span aria-hidden="true">{momento.emoji}</span> {categoria.nombre}{destacado && `, ${destacado.toLowerCase()}`}</p>
          {momento.description && <p className="lt-texto">{momento.description}</p>}
          {momento.private_note && <p className="lt-nota"><span>Solo de ustedes</span>{momento.private_note}</p>}
          {suyas.length > 0 && (
            <div className="lt-fotos">
              <h3>{suyas.length === 1 ? 'La foto de ese día' : 'Las fotos de ese día'}</h3>
              <div>{suyas.map(f => (
                <Imagen key={f.id} src={direccionChica(f)} muestra={f.muestra} alt={nombreDe(f)} style={{ aspectRatio: f.ancho && f.alto ? f.ancho / f.alto : 4 / 3 }} />
              ))}</div>
            </div>
          )}
          <div className="gal-acciones">
            <button type="button" onClick={alEditar}>Editar</button>
            <button type="button" onClick={() => setPregunta(true)}>Eliminar</button>
          </div>
        </article>
      </div>
      <div className="lt-pasos">
        <button type="button" aria-label="Momento anterior en el tiempo" disabled={!alPasar.antes} onClick={alPasar.antes}>‹</button>
        <button type="button" aria-label="Momento siguiente en el tiempo" disabled={!alPasar.despues} onClick={alPasar.despues}>›</button>
      </div>
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>

      {pregunta && (
        <Dialogo titulo="¿Eliminar este momento?" alCerrar={() => setPregunta(false)}>
          <p>Su estrella se apagará para los dos. No se puede recuperar.</p>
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
