'use client';

import type { CSSProperties } from 'react';
import type { Toast } from '@/contexts/ToastContext';

/** Polvo en el que se deshace: lugar, vuelo y tamaño de cada mota, repartidos de forma pareja. */
const POLVO = Array.from({ length: 26 }, (_, i) => {
  const a = (i * 0.618) % 1, b = (i * 0.381 + 0.2) % 1;
  return {
    left: `${(i / 25) * 100}%`, top: `${15 + a * 70}%`,
    '--x': `${(12 + b * 46).toFixed(0)}px`, '--y': `${(-8 - a * 44).toFixed(0)}px`, '--t': (1.4 + ((i * 7) % 5) * 0.5).toFixed(1), '--k': (i / 25).toFixed(2),
  } as CSSProperties;
});

/** Una estrella fugaz pasa y deja el mensaje escrito con luz; al irse, se deshace en polvo. */
export function ToastItem({ toast, alCerrar }: { toast: Toast; alCerrar: (id: string) => void }) {
  return (
    <div className={`aviso aviso-${toast.type}${toast.exiting ? ' se-va' : ''}`} role={toast.type === 'error' ? 'alert' : undefined}>
      <p>{toast.message}</p>
      <button type="button" onClick={() => alCerrar(toast.id)} disabled={toast.exiting} aria-label="Cerrar aviso">×</button>
      <span className="aviso-estela" aria-hidden="true"><i /></span>
      <span className="aviso-polvo" aria-hidden="true">{POLVO.map((mota, i) => <i key={i} style={mota} />)}</span>
    </div>
  );
}
