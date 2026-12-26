'use client';

import { type CSSProperties, type PointerEvent as PunteroReact, useEffect, useRef, useState } from 'react';
import { COUPLE } from '@/lib/constants';
import type { Circulo, Composicion } from '@/modules/cielo/composicion';
import { estrellasDeLetras, puntosDeLetras } from '@/modules/cielo/letras';
import { cambiarPareja } from '@/modules/cielo/pareja';

const NOMBRES = [COUPLE.name1, COUPLE.name2] as const;

interface ParejaProps {
  composicion: Composicion;
  juntos: boolean;
  /** Reúne los planetas; con 0 los separa. */
  alJuntar: (dura?: number) => void;
}

const lugar = ({ x, y, r }: Circulo) => ({ '--x': `${x}px`, '--y': `${y}px`, '--r': `${r}px` }) as CSSProperties;

/** Los nombres y los planetas: se tocan, se encienden y se arrastran. */
export function Pareja({ composicion, juntos, alJuntar }: ParejaProps) {
  const { planetas, nombres, nombresJuntos, juntos: reunidos } = composicion;
  const [encendido, setEncendido] = useState(-1);
  const [toco, setToco] = useState(false);
  const apagarRef = useRef(0);
  const agarreRef = useRef<{ id: number; x: number; y: number; movio: boolean } | null>(null);
  const evitarClicRef = useRef(false);

  function encender(cual: number, dura = 0) {
    window.clearTimeout(apagarRef.current);
    cambiarPareja({ encendido: cual });
    setEncendido(cual);
    if (cual >= 0) setToco(true);
    if (dura) apagarRef.current = window.setTimeout(() => encender(-1), dura);
    window.dispatchEvent(new Event('inicio:avance'));
  }
  useEffect(() => () => {
    window.clearTimeout(apagarRef.current);
    cambiarPareja({ encendido: -1, arrastre: null });
  }, []);

  function agarrar(e: PunteroReact<HTMLButtonElement>) {
    evitarClicRef.current = false;
    // En pantallas táctiles, deslizar sobre un nombre cambia de escena.
    const esNombre = !('arrastre' in e.currentTarget.dataset);
    if (!e.isPrimary || e.button !== 0 || juntos || (esNombre && e.pointerType !== 'mouse')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    agarreRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, movio: false };
  }
  function arrastrar(e: PunteroReact<HTMLButtonElement>, cual: 0 | 1) {
    const agarre = agarreRef.current;
    if (!agarre || agarre.id !== e.pointerId) return;
    const dx = e.clientX - agarre.x;
    const dy = e.clientY - agarre.y;
    if (!agarre.movio && Math.hypot(dx, dy) < 6) return;
    agarre.movio = evitarClicRef.current = true;
    const mio = planetas[cual];
    const otro = planetas[1 - cual];
    cambiarPareja({ arrastre: { cual, x: mio.x + dx, y: mio.y + dy } });
    // Al acercarse lo suficiente, se atraen solos.
    if (Math.hypot(mio.x + dx - otro.x, mio.y + dy - otro.y) < (mio.r + otro.r) * 1.3) {
      soltar();
      setToco(true);
      alJuntar();
    }
  }
  function soltar() {
    agarreRef.current = null;
    cambiarPareja({ arrastre: null });
  }

  return (
    <>
      <h1 className="solo-lector">{NOMBRES[0]} y {NOMBRES[1]}</h1>
      {planetas.map((p, i) => (
        <button key={`p${i}`} type="button" className={`planeta planeta-${i}`} data-arrastre style={lugar(juntos ? reunidos[i] : p)}
          aria-label={juntos ? 'Separar los planetas' : `Acercar el planeta de ${NOMBRES[i]} al de ${NOMBRES[1 - i]}`}
          onPointerDown={agarrar} onPointerMove={e => arrastrar(e, i as 0 | 1)} onPointerUp={soltar} onPointerCancel={soltar}
          onClick={e => {
            if (evitarClicRef.current && e.detail > 0) return;
            setToco(true);
            alJuntar(juntos ? 0 : undefined);
          }} />
      ))}
      {nombres.map((n, i) => {
        const junto = nombresJuntos[i];
        const estilo = { ...lugar(juntos ? { ...junto, r: n.r } : n), '--e': juntos ? junto.r / n.r : 1 } as CSSProperties;
        const clase = encendido === i ? ' encendido' : encendido >= 0 ? ' apagado' : '';
        return (
          <button key={NOMBRES[i]} type="button" className={`nombre nombre-${i}${clase}`} style={estilo}
            aria-pressed={encendido === i} aria-label={`Encender la constelación de ${NOMBRES[i]}`}
            onPointerDown={agarrar} onPointerMove={e => arrastrar(e, i as 0 | 1)}
            onPointerUp={soltar} onPointerCancel={soltar}
            onPointerEnter={e => { if (e.pointerType === 'mouse' && !juntos) encender(i); }}
            onPointerLeave={e => { if (e.pointerType === 'mouse') encender(-1); }}
            onClick={e => {
              if (evitarClicRef.current && e.detail > 0) return;
              encender(encendido === i ? -1 : i, 6000);
            }}>
            <span className="nombre-letras">{NOMBRES[i]}</span>
            {encendido === i && <ConstelacionNombre texto={NOMBRES[i]} tamano={n.r} />}
          </button>
        );
      })}
      <p className={`pista${toco ? ' pista-lista' : ''}`} aria-hidden="true">Toca un nombre o acerca los planetas</p>
    </>
  );
}

/** Une con luz las puntas de las letras. */
function ConstelacionNombre({ texto, tamano }: { texto: string; tamano: number }) {
  const [estrellas] = useState(() => {
    const familia = getComputedStyle(document.documentElement).getPropertyValue('--fuente-firma').trim() || 'cursive';
    return estrellasDeLetras(puntosDeLetras(texto, tamano, familia, 2), texto.length > 5 ? 11 : 9);
  });
  const linea = estrellas.map(p => p.join()).join(' ');
  return (
    <svg className="constelacion-nombre" width="2" height="2" viewBox="-1 -1 2 2" aria-hidden="true">
      <polyline points={linea} pathLength={1} />
      {estrellas.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${(tamano / 168) * (0.8 + (i % 3) * 0.35)})`}>
          <Destello k={i} />
        </g>
      ))}
    </svg>
  );
}

/** Estrella de cuatro puntas de 20 px de radio. */
export function Destello({ k = 0 }: { k?: number }) {
  return (
    <g className="destello" style={{ '--k': k } as CSSProperties}>
      <circle r="9" />
      <path d="M0-20C.7-3 3-.7 20 0C3 .7 .7 3 0 20C-.7 3-3 .7-20 0C-3-.7-.7-3 0-20Z" />
    </g>
  );
}
