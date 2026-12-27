import { FIGURAS } from '../figuras';
import { type Categoria, categoriaDe } from '../types';

/** La constelación de una categoría, como ícono. */
export function Figura({ categoria, className = '' }: { categoria: Categoria; className?: string }) {
  const { puntos, lineas } = FIGURAS[categoria];
  return (
    <svg className={`lt-figura ${className}`} viewBox="-1.2 -1.2 2.4 2.4" style={{ color: categoriaDe(categoria).color }} aria-hidden="true">
      {lineas.map(([a, b]) => <line key={`${a}-${b}`} x1={puntos[a][0]} y1={puntos[a][1]} x2={puntos[b][0]} y2={puntos[b][1]} />)}
      {puntos.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i ? 0.09 : 0.17} />)}
    </svg>
  );
}
