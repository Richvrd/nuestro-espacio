import { useCallback, useEffect, useRef, useState } from 'react';

type Avanzar = (parte: number) => void;

/** Una subida a la vez, con su avance y su aviso. Al salir de la página se cancela. */
export function useSubida() {
  const [avance, setAvance] = useState<number | null>(null);
  const [aviso, setAviso] = useState('');
  const controlRef = useRef<AbortController | null>(null);
  useEffect(() => () => controlRef.current?.abort(), []);
  const correr = useCallback(async (tarea: (senal: AbortSignal, avanzar: Avanzar) => Promise<void>, siFalla: string) => {
    const control = new AbortController();
    controlRef.current = control;
    setAviso('');
    setAvance(0);
    try {
      await tarea(control.signal, setAvance);
    } catch (e) {
      if (!control.signal.aborted) { console.error(e); setAviso(navigator.onLine ? siFalla : 'No hay internet. Inténtalo cuando vuelva.'); }
    }
    if (controlRef.current === control) { controlRef.current = null; setAvance(null); }
  }, []);
  return { avance, aviso, setAviso, correr, cancelar: useCallback(() => controlRef.current?.abort(), []) };
}
