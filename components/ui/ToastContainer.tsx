'use client';

import { use, useEffect, useRef } from 'react';
import { ToastContext } from '@/contexts/ToastContext';
import { ToastItem } from './ToastItem';

/** Los avisos. Van en un popover para que se vean también sobre las ventanas abiertas. */
export function ToastContainer() {
  const { toasts, toast, pausar, seguir } = use(ToastContext)!;
  const ref = useRef<HTMLDivElement>(null);
  const ultimo = toasts.at(-1)?.id;

  // Al volver a mostrarlo queda encima de lo último que se abrió.
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (ultimo) el.showPopover();
  }, [ultimo]);

  return (
    <div ref={ref} className="avisos" popover="manual" aria-live="polite"
      onPointerEnter={pausar} onPointerLeave={seguir} onFocus={pausar} onBlur={seguir}>
      {toasts.map(t => <ToastItem key={t.id} toast={t} alCerrar={id => { toast.dismiss(id); seguir(); }} />)}
    </div>
  );
}
