'use client';

import { type ReactNode, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { direccionChica } from '../direccion';
import { anio, cuantasFotos, nombreDe, nombreMes, tituloDe } from '../fechas';
import type { Lista } from '../lista';
import { type Franja, repartirEnFilas } from '../muro';
import type { Elemento, Mes } from '../types';
import { Imagen } from './Imagen';

export interface ControlMuro { irAMes: (i: number) => void }

interface MuroProps {
  listas: Lista[];
  /** Sin meses, las fotos van seguidas, como en un álbum. */
  meses?: Mes[];
  cabecera: ReactNode;
  alAbrir: (lista: Lista, indice: number, elemento: Elemento) => void;
  /** Avisa cuál es el mes que está arriba. */
  alPasar?: (mes: number) => void;
  control?: Ref<ControlMuro>;
}

/** Cuánto se dibuja más allá de lo que se ve, en píxeles. */
const MARGEN = 700;

/** Todas las fotos en filas. Solo existen en la página las que están cerca de la vista. */
export function Muro({ listas, meses, cabecera, alAbrir, alPasar, control }: MuroProps) {
  const rodilloRef = useRef<HTMLDivElement>(null);
  const muroRef = useRef<HTMLDivElement>(null);
  const [medidas, setMedidas] = useState({ ancho: 0, alto: 0, inicio: 0 });
  const [arriba, setArriba] = useState(0);
  const anclaRef = useRef<{ mes: number; y: number } | null>(null);
  /** Mes al que se pidió ir: manda hasta que la persona se desplaza por su cuenta. */
  const objetivoRef = useRef<number | null>(null);
  const alPasarRef = useRef(alPasar);
  useEffect(() => { alPasarRef.current = alPasar; });

  const chico = medidas.ancho < 700;
  // Las listas se llenan por dentro: lo que cambia es cuántas fotos ya se conocen.
  const conocidas = listas.reduce((n, l) => n + l.elementos.reduce((k, e) => k + (e ? 1 + (e.ancho ? 1 : 0) : 0), 0), 0);
  const { franjas, alto } = useMemo(
    () => (medidas.ancho ? repartirEnFilas(listas, medidas.ancho, chico ? 132 : Math.max(170, medidas.ancho * 0.15), chico ? 5 : 9, meses ? (chico ? 56 : 68) : 0) : { franjas: [], alto: 0 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [listas, meses, medidas.ancho, chico, conocidas],
  );
  const franjasRef = useRef<Franja[]>(franjas);

  useEffect(() => {
    const rodillo = rodilloRef.current!, muro = muroRef.current!;
    const medir = () => setMedidas({ ancho: muro.clientWidth, alto: rodillo.clientHeight, inicio: muro.offsetTop });
    const observador = new ResizeObserver(medir);
    observador.observe(rodillo);
    observador.observe(muro.previousElementSibling ?? muro); // la cabecera también empuja
    let cuadro = 0;
    const alRodar = () => { cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(() => setArriba(rodillo.scrollTop)); };
    const soltar = () => { objetivoRef.current = null; };
    const propios = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    rodillo.addEventListener('scroll', alRodar, { passive: true });
    propios.forEach(e => rodillo.addEventListener(e, soltar, { passive: true }));
    return () => {
      observador.disconnect();
      rodillo.removeEventListener('scroll', alRodar);
      propios.forEach(e => rodillo.removeEventListener(e, soltar));
      cancelAnimationFrame(cuadro);
    };
  }, []);

  const y = arriba - medidas.inicio;
  const inicioMes = (mes: number) => franjas.find(f => f.mes === mes)?.y ?? 0;
  const alturaDe = (mes: number) => (mes ? medidas.inicio + inicioMes(mes) - (chico ? 64 : 84) : 0);
  const primera = franjas.find(f => f.y + f.alto > y + 90);
  const mesVisible = primera?.mes ?? 0;

  /* Al conocer las medidas reales de un mes, su alto cambia: lo que se estaba mirando no debe saltar. */
  useLayoutEffect(() => {
    const ancla = anclaRef.current;
    if (franjasRef.current !== franjas && objetivoRef.current !== null && franjas.length) rodilloRef.current?.scrollTo({ top: alturaDe(objetivoRef.current) });
    else if (franjasRef.current !== franjas && ancla && rodilloRef.current && rodilloRef.current.scrollTop > medidas.inicio) {
      const corrido = inicioMes(ancla.mes) - ancla.y;
      if (Math.abs(corrido) > 1) rodilloRef.current.scrollTop += corrido;
    }
    franjasRef.current = franjas;
    anclaRef.current = franjas.length ? { mes: mesVisible, y: inicioMes(mesVisible) } : null;
  });

  useEffect(() => { alPasarRef.current?.(mesVisible); }, [mesVisible]);

  const visibles = franjas.filter(f => f.y + f.alto > y - MARGEN && f.y < y + medidas.alto + MARGEN);
  useEffect(() => {
    for (const f of visibles) if (f.tipo === 'fila') for (const c of f.celdas) if (!listas[f.mes].elementos[c.indice]) void listas[f.mes].pedir(c.indice);
  });

  useImperativeHandle(control, () => ({
    irAMes(i) {
      const rodillo = rodilloRef.current;
      if (!rodillo) return;
      objetivoRef.current = i;
      const cerca = Math.abs(alturaDe(i) - rodillo.scrollTop) < rodillo.clientHeight * 2;
      rodillo.scrollTo({ top: alturaDe(i), behavior: cerca ? 'smooth' : 'auto' });
    },
  }));

  return (
    <div className="gal-muro" ref={rodilloRef} data-libre>
      <div className="gal-muro-cabecera">{cabecera}</div>
      <div className="gal-filas" ref={muroRef} style={{ height: alto }}>
        {visibles.map(f => {
          const lista = listas[f.mes];
          if (f.tipo === 'mes') {
            const m = meses![f.mes];
            return <h2 key={`m${m.mes}`} style={{ top: f.y, height: f.alto }}>{nombreMes(m.mes)} <span>{anio(m.mes)}</span><i>{lista.total}</i></h2>;
          }
          return f.celdas.map(c => {
            const e = lista.elementos[c.indice];
            const lugar = { left: c.x, top: f.y, width: c.ancho, height: f.alto };
            if (!e) return <span key={`${lista.clave}-${c.indice}`} className="gal-celda espera" style={lugar} />;
            return (
              <button key={`${lista.clave}-${e.id}`} type="button" className={`gal-celda ${e.tipo}`} style={lugar} onClick={() => alAbrir(lista, c.indice, e)}
                aria-label={e.tipo === 'album' ? `Álbum: ${nombreDe(e)}, ${cuantasFotos(e.cantidad)}` : nombreDe(e)}>
                <Imagen src={direccionChica(e)} muestra={e.muestra} alt="" />
                {e.especial && <Estrella />}
                {e.tipo === 'album' && <span className="gal-celda-texto">{tituloDe(e) || 'Álbum'}<i>{cuantasFotos(e.cantidad)}</i></span>}
              </button>
            );
          });
        })}
      </div>
    </div>
  );
}

export function Estrella() {
  return <svg className="gal-estrella" viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10" /></svg>;
}
