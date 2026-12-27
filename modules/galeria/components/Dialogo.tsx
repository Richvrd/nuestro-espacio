'use client';

import { type ReactNode, useEffect, useRef } from 'react';

/** Pregunta o formulario breve sobre el cielo oscurecido, con el mismo aspecto que las lecturas de Inicio. */
export function Dialogo({ titulo, children, alCerrar }: { titulo: string; children: ReactNode; alCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = ref.current!;
    const antes = document.activeElement as HTMLElement | null;
    dialogo.showModal();
    // Un video incrustado recibe el foco y, con él, la tecla Escape: se devuelve al diálogo.
    if (document.activeElement instanceof HTMLIFrameElement) dialogo.querySelector('button')?.focus();
    return () => { dialogo.close(); antes?.focus({ preventScroll: true }); };
  }, []);
  return (
    <dialog ref={ref} className="lectura gal-dialogo" aria-label={titulo} data-libre
      onCancel={e => { e.preventDefault(); alCerrar(); }} onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation(); }}
      onClick={e => { if (e.target === e.currentTarget) alCerrar(); }}>
      <div className="lectura-caja">
        <h3>{titulo}</h3>
        {children}
      </div>
    </dialog>
  );
}
