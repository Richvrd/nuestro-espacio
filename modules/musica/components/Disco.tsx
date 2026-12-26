import type { CSSProperties } from 'react';

interface Props { planeta: string; /** De 0 a 1. */ avance: number; gira: boolean; mini?: boolean }

/** Vinilo con surcos de polvo y un planeta al centro. El arco de luz marca el avance. */
export function Disco({ planeta, avance, gira, mini }: Props) {
  return (
    <span className={`disco${gira ? ' gira' : ''}${mini ? ' disco-mini' : ''}`} aria-hidden="true"
      style={{ '--avance': Math.max(0, Math.min(1, avance)) } as CSSProperties}>
      <i className="disco-surcos" />
      <i className="disco-reflejo" />
      {/* eslint-disable-next-line @next/next/no-img-element -- ya viene del tamaño justo */}
      <img src={planeta} alt="" />
      <i className="disco-arco" />
      <i className="disco-punta" />
    </span>
  );
}
