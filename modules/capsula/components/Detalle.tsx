'use client';

import { useEffect, useState } from 'react';
import { claseTitulo } from '@/modules/cartas/titulo';
import { adentro, esPara, llego, otraPersona, puedeAbrir, quienes } from '../estado';
import { cuando, diaLargo, faltan } from '../fechas';
import type { Capsula, Persona } from '../types';
import { BotonAbrir } from './BotonAbrir';

const UNIDADES = [['día', 'días'], ['hora', 'horas'], ['minuto', 'minutos'], ['segundo', 'segundos']];

/** Lo que falta para su fecha, segundo a segundo. */
function CuentaAtras({ hasta, ahora: inicial }: { hasta: string; ahora: number }) {
  const [ahora, setAhora] = useState(inicial);
  useEffect(() => {
    const id = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="cap-cuenta" role="timer" aria-live="off">
      {faltan(hasta, ahora).map((n, i) => <span key={i}><strong>{i ? String(n).padStart(2, '0') : n}</strong>{UNIDADES[i][n === 1 ? 0 : 1]}</span>)}
    </div>
  );
}

function estadoDe(c: Capsula, yo: Persona, ahora: number) {
  const otra = otraPersona(yo.nombre);
  if (c.abierta_en) return `${c.abierta_por === yo.id ? 'La abriste' : `${otra} la abrió`} el ${diaLargo(c.abierta_en)}.`;
  if (c.abre_en && !llego(c, ahora)) return `Se abre el ${cuando(c.abre_en)}.`;
  if (puedeAbrir(c, yo.id, ahora)) return c.abre_en ? 'Llegó su día. Ya puedes abrirla.' : 'Se abre una sola vez. Guárdala hasta que llegue ese momento.';
  return c.abre_en ? `Llegó su día. ${otra} todavía no la abre.` : `Espera a que ${otra} la necesite.`;
}

interface DetalleProps {
  capsula: Capsula;
  yo: Persona;
  ahora: number;
  alAbrir: () => Promise<boolean>;
  alVer: () => void;
  alEliminar: () => void;
}

/** Lo que se sabe de una cápsula sin abrirla, y cómo abrirla cuando se puede. */
export function Detalle({ capsula: c, yo, ahora, alAbrir, alVer, alEliminar }: DetalleProps) {
  const titulo = c.titulo || c.momento;
  return (
    <>
      <p className="car-frente-linea">{quienes(c, yo)}</p>
      {!c.abre_en && <p className="cap-cuando">Ábrela cuando</p>}
      <h2 className={claseTitulo(titulo)}>{titulo}</h2>
      {c.abre_en && !llego(c, ahora) && <CuentaAtras hasta={c.abre_en} ahora={ahora} />}
      <p className="cap-estado">{estadoDe(c, yo, ahora)}</p>
      <p className="cap-adentro">Guarda {adentro(c)}.</p>
      {c.abierta_en ? <button type="button" className="gal-boton" onClick={alVer}>Volver a verla</button>
        : puedeAbrir(c, yo.id, ahora) ? <BotonAbrir key={c.id} alAbrir={alAbrir} /> : null}
      {!c.abierta_en && c.de === yo.id && !(esPara(c, yo.id) && llego(c, ahora)) && <button type="button" className="gal-todas cap-eliminar" onClick={alEliminar}>Eliminar</button>}
    </>
  );
}
