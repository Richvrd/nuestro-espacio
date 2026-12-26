import { useCallback, useEffect, useRef, useState } from 'react';
import { bloquearRecorrido } from '@/modules/cielo/recorrido';
import { VUELO, cambiarSenal, senal } from '@/modules/cielo/senal';

/** Lo que tarda el planeta en volver a cargarse. */
export const RECARGA = 6 * 3_600_000;
/** Si las dos señales salen con menos de este tiempo entre sí, los planetas se funden. */
const COINCIDENCIA = 10 * 60_000;
/** Alcanza para leer los dos mensajes con calma; también se puede cerrar antes. */
const duraFusion = (mio: string, suyo: string) => Math.max(26_000, 12_000 + (mio.length + suyo.length) * 85);

interface Registro {
  /** Momento en que el planeta vuelve a estar listo. */
  listaEn: number;
  enviadas: number;
  enviadaEn: number;
  recibidaEn: number;
  enviado: string;
  /** Mensaje de la otra persona que falta leer. */
  recibido: string;
  /** El último que llegó, aunque ya se haya leído. */
  suyo: string;
}

/* Todavía no hay base de datos ni correos: esto dura hasta recargar la página. */
const memoria: Registro = { listaEn: 0, enviadas: 0, enviadaEn: 0, recibidaEn: 0, enviado: '', recibido: '', suyo: '' };
function recordar(cambios: Partial<Registro>): Registro {
  return { ...Object.assign(memoria, cambios) };
}
const avisar = () => window.dispatchEvent(new Event('inicio:avance'));

export interface Encuentro { en: number; mio: string; suyo: string }

/** Envío, llegada, recarga y fusión de los planetas. */
export function useSenal() {
  const [registro, setRegistro] = useState<Registro>(() => ({ ...memoria }));
  const [ahora, setAhora] = useState(0);
  const [vuelo, setVuelo] = useState<'ida' | 'vuelta' | null>(null);
  /** La fusión que se está viendo, con el mensaje de cada quien. */
  const [encuentro, setEncuentro] = useState<Encuentro | null>(null);
  const finRef = useRef(0);
  const esperasRef = useRef<number[]>([]);

  const guardar = useCallback((cambios: Partial<Registro>) => {
    const nuevo = recordar(cambios);
    const t = Date.now();
    setRegistro(nuevo);
    setAhora(t);
    cambiarSenal({ recarga: 1 - Math.min(1, Math.max(0, nuevo.listaEn - t) / RECARGA) });
    avisar();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => guardar({}), 20_000);
    const primera = window.setTimeout(() => guardar({}), 0);
    const esperas = esperasRef.current;
    return () => {
      window.clearInterval(id);
      window.clearTimeout(primera);
      esperas.forEach(e => window.clearTimeout(e));
      window.clearTimeout(finRef.current);
      bloquearRecorrido(false);
      cambiarSenal({ carga: 0, vuelo: null, fusion: null });
    };
  }, [guardar]);

  const luego = (ms: number, hacer: () => void) => { esperasRef.current.push(window.setTimeout(hacer, ms)); };

  const separar = useCallback(() => {
    window.clearTimeout(finRef.current);
    if (senal.fusion && !senal.fusion.fin) cambiarSenal({ fusion: { ...senal.fusion, fin: performance.now() } });
    bloquearRecorrido(false);
    setEncuentro(null);
    avisar();
  }, []);

  const pausar = useCallback(() => window.clearTimeout(finRef.current), []);
  const reanudar = useCallback(() => {
    window.clearTimeout(finRef.current);
    if (!senal.fusion || senal.fusion.fin) return;
    finRef.current = window.setTimeout(separar, duraFusion(memoria.enviado, memoria.suyo));
  }, [separar]);

  function fundir() {
    const { enviado: mio, suyo } = memoria;
    bloquearRecorrido(true);
    cambiarSenal({ fusion: { inicio: performance.now(), fin: 0 } });
    setEncuentro({ en: Date.now(), mio, suyo });
    // Los dos mensajes se leen junto al corazón.
    guardar({ enviadaEn: 0, recibidaEn: 0, recibido: '' });
    reanudar();
  }

  function volar(sentido: 1 | -1, alLlegar: () => void) {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cambiarSenal({ carga: 0, vuelo: quieto ? null : { inicio: performance.now(), sentido } });
    setVuelo(sentido > 0 ? 'ida' : 'vuelta');
    luego(quieto ? 400 : VUELO, () => {
      alLlegar();
      setVuelo(null);
      const { enviadaEn, recibidaEn } = memoria;
      if (!enviadaEn || !recibidaEn || Math.abs(enviadaEn - recibidaEn) > COINCIDENCIA) return;
      luego(quieto ? 0 : 700, fundir);
    });
  }

  return {
    registro, vuelo, encuentro, separar, pausar, reanudar,
    falta: Math.max(0, registro.listaEn - ahora),
    enviar(texto: string) {
      const t = Date.now();
      guardar({ listaEn: t + RECARGA, enviadaEn: t, enviado: texto, recibido: '' });
      volar(1, () => guardar({ enviadas: memoria.enviadas + 1 }));
    },
    recibir(texto: string) {
      volar(-1, () => guardar({ recibido: texto, suyo: texto, recibidaEn: Date.now() }));
    },
    leer() { guardar({ recibido: '' }); },
    /** Solo para pruebas: llena el planeta en unos segundos. */
    adelantar() {
      const desde = senal.recarga;
      const inicio = performance.now();
      const paso = () => {
        const f = Math.min(1, (performance.now() - inicio) / 4500);
        guardar({ listaEn: Date.now() + RECARGA * (1 - desde) * (1 - f) });
        if (f < 1) luego(60, paso);
      };
      paso();
    },
  };
}
