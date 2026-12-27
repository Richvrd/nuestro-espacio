'use client';

import { createContext, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning';
  message: string;
  exiting: boolean;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  dismiss: (id: string) => void;
}

export interface ToastContextValue {
  toasts: Toast[];
  toast: ToastApi;
  /** Mientras se lee uno, ninguno se va. */
  pausar: () => void;
  seguir: () => void;
}

export const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const MAXIMO = 3;
/** Lo que tarda en deshacerse. Igual que "aviso-polvo" en app/globals.css. */
const SALIDA = 900;
/** Lo que queda después de soltarlo. */
const GRACIA = 2500;

/** Tiempo para leerlo con calma; los errores se quedan más. */
const duracion = (tipo: Toast['type'], mensaje: string) => (tipo === 'success' ? 3600 : 6000) + mensaje.length * 45;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  /** Cuándo se va cada uno. */
  const relojes = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    clearTimeout(relojes.current.get(id));
    relojes.current.delete(id);
    setToasts(t => t.map(x => (x.id === id ? { ...x, exiting: true } : x)));
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), SALIDA);
  }, []);

  const agregar = useCallback((type: Toast['type'], message: string) => {
    const id = crypto.randomUUID();
    // Si el mismo aviso sigue a la vista, el nuevo lo reemplaza.
    setToasts(t => [...t.filter(x => x.message !== message), { id, type, message, exiting: false }].slice(-MAXIMO));
    relojes.current.set(id, setTimeout(() => dismiss(id), duracion(type, message)));
  }, [dismiss]);

  const toast = useMemo<ToastApi>(() => ({
    success: m => agregar('success', m), error: m => agregar('error', m), warning: m => agregar('warning', m), dismiss,
  }), [agregar, dismiss]);

  const pausar = useCallback(() => relojes.current.forEach(reloj => clearTimeout(reloj)), []);
  const seguir = useCallback(() => {
    for (const id of relojes.current.keys()) {
      clearTimeout(relojes.current.get(id));
      relojes.current.set(id, setTimeout(() => dismiss(id), GRACIA));
    }
  }, [dismiss]);

  const valor = useMemo(() => ({ toasts, toast, pausar, seguir }), [toasts, toast, pausar, seguir]);
  return <ToastContext.Provider value={valor}>{children}</ToastContext.Provider>;
}
