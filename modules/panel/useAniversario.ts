import { useCallback, useEffect, useRef, useState } from 'react';
import { guardarAniversario, traerAniversario } from '@/modules/aniversario/datos';
import type { Aniversario } from '@/modules/aniversario/types';

/** Lo que se espera desde el último cambio antes de guardar. */
const ESPERA = 700;
export type Guardado = 'guardado' | 'guardando' | 'fallo';

/** El aniversario que se está preparando. Cada cambio se guarda solo. */
export function useAniversario(numero: number) {
  const [a, setA] = useState<Aniversario | null>(null);
  const [error, setError] = useState(false);
  const [guardado, setGuardado] = useState<Guardado>('guardado');
  const pendienteRef = useRef<Partial<Aniversario>>({});
  const relojRef = useRef(0);
  /** Los guardados van en fila: el último cambio nunca queda debajo de uno anterior. */
  const filaRef = useRef(Promise.resolve(true));

  const cargar = useCallback(() => traerAniversario(numero).then(setA, () => setError(true)), [numero]);
  useEffect(() => { void cargar(); }, [cargar]);

  const guardar = useCallback(() => {
    window.clearTimeout(relojRef.current);
    filaRef.current = filaRef.current.then(async () => {
      const cambios = pendienteRef.current;
      if (!Object.keys(cambios).length) return true;
      pendienteRef.current = {};
      setGuardado('guardando');
      try {
        await guardarAniversario(numero, cambios);
        setGuardado(Object.keys(pendienteRef.current).length ? 'guardando' : 'guardado');
        return true;
      } catch {
        pendienteRef.current = { ...cambios, ...pendienteRef.current };
        setGuardado('fallo');
        return false;
      }
    });
    return filaRef.current;
  }, [numero]);

  const cambiar = useCallback((cambios: Partial<Aniversario>) => {
    setA(antes => antes && { ...antes, ...cambios });
    pendienteRef.current = { ...pendienteRef.current, ...cambios };
    setGuardado('guardando');
    window.clearTimeout(relojRef.current);
    relojRef.current = window.setTimeout(() => void guardar(), ESPERA);
  }, [guardar]);

  /** Guarda ya mismo y dice si se pudo: antes de borrar un archivo hay que saber que nadie lo usa. */
  const cambiarYa = useCallback((cambios: Partial<Aniversario>) => { cambiar(cambios); return guardar(); }, [cambiar, guardar]);

  useEffect(() => {
    const alSalir = (e: BeforeUnloadEvent) => { if (Object.keys(pendienteRef.current).length) { void guardar(); e.preventDefault(); } };
    window.addEventListener('beforeunload', alSalir);
    window.addEventListener('online', guardar);
    return () => { window.removeEventListener('beforeunload', alSalir); window.removeEventListener('online', guardar); void guardar(); };
  }, [guardar]);

  return { a, error, guardado, cambiar, cambiarYa, guardar, reintentar: () => { setError(false); void cargar(); } };
}
export type Cambiar = (cambios: Partial<Aniversario>) => void;
export type CambiarYa = (cambios: Partial<Aniversario>) => Promise<boolean>;
