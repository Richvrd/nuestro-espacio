'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Una parte de Inicio que no llegó. Lo demás sigue funcionando. */
export function SeccionFallida({ children }: { children: string }) {
  const router = useRouter();
  const [probando, empezar] = useTransition();
  return (
    <div className="linea seccion-fallida">
      <p role="status">{probando ? 'Volviendo a intentar…' : children}</p>
      <button type="button" className="enlace-inicio" disabled={probando} onClick={() => empezar(() => router.refresh())}>Volver a intentar</button>
    </div>
  );
}
