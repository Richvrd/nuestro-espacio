import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { RECIENTE, separados } from './estado';

/** Lo que tarda el hilo en unirse. */
const UNION = 1200;
/** Si la página no cambió después de este tiempo, se puede volver a tocar el botón. */
const LIMITE = 12_000;

function suscribir(avisar: () => void) {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

export function useConectado() {
  return useSyncExternalStore(suscribir, () => navigator.onLine, () => true);
}

/** Pregunta al sitio, porque el navegador puede creer que hay internet cuando no lo hay. */
async function hayRespuesta() {
  try {
    await fetch('/favicon.ico', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) });
    return true;
  } catch {
    return false;
  }
}

/**
 * Volver a intentar algo que falló. Primero comprueba que haya conexión: sin ella, Next
 * abriría la página de error del navegador. Cuando la conexión vuelve, lo intenta solo.
 */
export function useReintento(error: unknown, reintentar: () => void) {
  const conectado = useConectado();
  const [probando, setProbando] = useState(false);
  const [sinRespuesta, setSinRespuesta] = useState(false);
  // Al fallar de nuevo, Next puede volver a crear la página de error: se nota porque el intento es reciente.
  const [fallos, setFallos] = useState(() => (performance.now() - separados.intento < RECIENTE ? 1 : 0));
  const [previo, setPrevio] = useState(error);
  const reintentarRef = useRef(reintentar);
  const ocupadoRef = useRef(false);
  const esperaRef = useRef(0);

  // Llegó otro error: el intento no sirvió.
  if (error !== previo) {
    setPrevio(error);
    setProbando(false);
    setFallos(f => f + 1);
  }

  useEffect(() => { reintentarRef.current = reintentar; });
  useEffect(() => {
    separados.uniendo = probando;
    ocupadoRef.current = probando;
    if (!probando) window.clearTimeout(esperaRef.current);
  }, [probando]);
  useEffect(() => () => { separados.uniendo = false; window.clearTimeout(esperaRef.current); }, []);

  const intentar = useCallback(async () => {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setProbando(true);
    const [responde] = await Promise.all([hayRespuesta(), new Promise(listo => setTimeout(listo, UNION))]);
    setSinRespuesta(!responde);
    if (!responde) { setProbando(false); return; }
    separados.intento = performance.now();
    esperaRef.current = window.setTimeout(() => { setProbando(false); setFallos(f => f + 1); }, LIMITE);
    reintentarRef.current();
  }, []);

  const sinConexion = !conectado || sinRespuesta;
  useEffect(() => {
    if (!sinConexion) return;
    const alVolver = () => void intentar();
    window.addEventListener('online', alVolver);
    return () => window.removeEventListener('online', alVolver);
  }, [sinConexion, intentar]);

  return { sinConexion, probando, fallos, intentar };
}
