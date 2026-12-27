import type { CSSProperties } from 'react';
import { COUPLE } from '@/lib/constants';
import { luzDe, otraPersona, puedeAbrir } from '../estado';
import type { Capsula, Persona } from '../types';

/** Una cápsula como ícono: la luz asoma según lo que falta para abrirla. */
export function Eclipse({ capsula: c, yo, ahora, className = '' }: { capsula: Capsula; yo: Persona; ahora: number; className?: string }) {
  const autor = c.de === yo.id ? yo.nombre : otraPersona(yo.nombre);
  const tono = c.para === 'ambos' ? '#d9b3ee' : c.para === 'mi' ? '#fbeccd' : autor === COUPLE.name1 ? '#f3a594' : '#f0cb8e';
  const clase = c.abierta_en ? 'abierto' : c.abre_en ? '' : 'anular';
  return <i aria-hidden="true" className={`cap-eclipse ${clase} ${puedeAbrir(c, yo.id, ahora) && c.abre_en ? 'listo' : ''} ${className}`} style={{ '--tono': tono, '--luz': luzDe(c, ahora) } as CSSProperties} />;
}
