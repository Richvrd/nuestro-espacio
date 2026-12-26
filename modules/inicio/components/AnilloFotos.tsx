'use client';

import { type ReactNode, use, useEffect, useRef } from 'react';
import { ESCENAS, distancia, recorrido } from '@/modules/cielo/recorrido';
import { ComposicionContext } from './ComposicionContext';

const ESCENA = 2;

/** Las fotos viajan por los anillos del planeta. Arrastrar de lado las hace girar. */
export function AnilloFotos({ fotos }: { fotos: { id: string; imagen: ReactNode }[] }) {
  const comp = use(ComposicionContext);
  const fotosRef = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (!comp) return;
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { galeria: g, vertical } = comp;
    const radioX = g.r * (vertical ? 1.52 : 2.4);
    const radioY = g.r * (vertical ? 1.18 : 0.72);
    const centroY = g.y + g.r * (vertical ? 0.86 : 0.55);
    let inicio = performance.now();
    let cuadro = 0;
    let dibujado = false;

    const animar = (ahora: number) => {
      cuadro = requestAnimationFrame(animar);
      const d = Math.abs(distancia(recorrido.posicion, ESCENA, ESCENAS));
      if (d > 0.62) { inicio = ahora; return; } // al volver, la primera foto está al frente
      if (reducido && dibujado) return;
      dibujado = true;
      const paso = reducido ? 0 : ((ahora - inicio) / 1000) * 0.07;
      const total = fotosRef.current.length;
      fotosRef.current.forEach((el, i) => {
        if (!el) return;
        // La primera foto empieza al frente.
        const a = Math.PI / 2 + (i / total) * Math.PI * 2 - paso - recorrido.giro;
        const x = Math.cos(a);
        const z = Math.sin(a); // 1 al frente, -1 detrás
        const abre = 1 + d * 1.6; // al llegar o irse, el anillo se abre
        const escala = (0.66 + 0.34 * z) * (1 - d * 0.4);
        const px = g.x + x * radioX * abre;
        const py = centroY + (z * radioY + x * g.giro * g.r * 0.55) * abre;
        // Detrás del planeta no se ven.
        const tapada = z < 0 ? Math.max(0, Math.min(1, ((Math.abs(x) * radioX) / g.r - 1.05) * 4)) : 1;
        el.style.transform = `translate(-50%, -50%) translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${(x * -7).toFixed(2)}deg) scale(${escala.toFixed(3)})`;
        el.style.opacity = (tapada * Math.max(0, 1.25 - d * 2.6)).toFixed(3);
        el.style.zIndex = String(Math.round(z * 10) + 10);
        el.style.setProperty('--sombra', (Math.max(0, 0.45 - z * 0.45)).toFixed(3));
      });
    };
    cuadro = requestAnimationFrame(animar);
    return () => cancelAnimationFrame(cuadro);
  }, [comp, fotos.length]);

  return (
    <div className="anillo-fotos">
      {fotos.map((f, i) => (
        <figure key={f.id} className="foto-orbita" ref={el => { fotosRef.current[i] = el; }}>{f.imagen}</figure>
      ))}
    </div>
  );
}
