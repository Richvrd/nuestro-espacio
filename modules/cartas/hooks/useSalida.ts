import { useEffect, useState } from 'react';

/** Conserva lo último que hubo mientras termina su animación de salida. Devuelve qué mostrar y si ya se está yendo. */
export function useSalida<T>(valor: T | null, dura: number): [T | null, boolean] {
  const [ultimo, setUltimo] = useState(valor);
  if (valor && valor !== ultimo) setUltimo(valor);
  useEffect(() => {
    if (valor || !ultimo) return;
    const id = window.setTimeout(() => setUltimo(null), dura);
    return () => window.clearTimeout(id);
  }, [valor, ultimo, dura]);
  return [valor ?? ultimo, !valor && !!ultimo];
}
