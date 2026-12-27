'use client';

import { claseTitulo } from '@/modules/cartas/titulo';
import { useResumen } from '@/modules/galeria/hooks/useResumen';
import { afinidad, clase, cuandoLaVieron, opinionesDe, otraPersona, quienesQuieren } from '../estado';
import type { Opinion, Persona, Titulo } from '../types';

interface FrenteProps {
  titulo: Titulo;
  opiniones: Opinion[];
  yo: Persona;
  /** Salió en «¿Qué vemos hoy?». */
  sorteada: boolean;
  alAbrir: () => void;
  alQuerer: () => void;
  alSortear: () => void;
}

function estadoDe(t: Titulo, opiniones: Opinion[], yo: Persona) {
  if (t.estado === 'pendiente') return quienesQuieren(t, yo) && `${quienesQuieren(t, yo)}.`;
  if (t.estado === 'viendo') return t.capitulo ? `Van en la temporada ${t.temporada}, capítulo ${t.capitulo}.` : 'Todavía no ven el primer capítulo.';
  const [a, b] = opinionesDe(t, opiniones);
  if (a && b) return `Coinciden en un ${afinidad(a.nota, b.nota)} %.`;
  if (!t.opinaron.includes(yo.id)) return t.opinaron.length ? `${otraPersona(yo.nombre)} ya dejó su nota. Falta la tuya.` : 'Falta la nota de los dos.';
  return `Falta la nota de ${otraPersona(yo.nombre)}.`;
}

/** El cometa que está al frente. Se resume hasta caber entre el título y los controles. */
export function Frente({ titulo: t, opiniones, yo, sorteada, alAbrir, alQuerer, alSortear }: FrenteProps) {
  const ref = useResumen<HTMLDivElement>(5, `${t.id}${t.quieren.length}${sorteada}`);
  return (
    <div ref={ref} className="car-frente cin-frente" data-tipo={t.tipo}>
      <p className="car-frente-linea">{sorteada ? 'Hoy les toca' : t.estado === 'vista' ? cuandoLaVieron(t) : t.estado === 'viendo' ? 'La están viendo' : 'Por ver'}</p>
      <h2 className={claseTitulo(t.titulo)}>{t.titulo}</h2>
      <p className="cin-clase">{clase(t)}</p>
      <p className="cin-estado">{estadoDe(t, opiniones, yo)}</p>
      {t.sinopsis && <p className="car-frente-texto">{t.sinopsis}</p>}
      <div className="cin-botones">
        <button type="button" className="gal-boton" onClick={alAbrir}>{t.estado === 'vista' && !t.opinaron.includes(yo.id) ? 'Poner mi nota' : 'Ver más'}</button>
        {sorteada ? <button type="button" className="gal-todas" onClick={alSortear}>Elegir otra</button>
          : t.estado === 'pendiente' && !t.quieren.includes(yo.id) && <button type="button" className="gal-todas" onClick={alQuerer}>Yo también quiero verla</button>}
      </div>
    </div>
  );
}
