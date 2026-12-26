import { useCallback, useEffect, useRef, useState } from 'react';
import { VUELO, cambiarSenal, senal } from '@/modules/cielo/senal';

/** Lo que tarda el planeta en volver a cargarse. */
export const RECARGA = 6 * 3_600_000;
/** Si las dos señales salen con menos de este tiempo entre sí, hay eclipse. */
const COINCIDENCIA = 10 * 60_000;
const DURA_ECLIPSE = 12_000;

interface Registro {
  /** Momento en que el planeta vuelve a estar listo. */
  listaEn: number;
  enviadas: number;
  enviadaEn: number;
  recibidaEn: number;
  enviado: string;
  /** Mensaje de la otra persona que falta leer. */
  recibido: string;
}

/* Todavía no hay base de datos ni correos: esto dura hasta recargar la página. */
const memoria: Registro = { listaEn: 0, enviadas: 0, enviadaEn: 0, recibidaEn: 0, enviado: '', recibido: '' };
function recordar(cambios: Partial<Registro>): Registro {
  return { ...Object.assign(memoria, cambios) };
}
const avisar = () => window.dispatchEvent(new Event('inicio:avance'));

/** Envío, llegada, recarga y eclipse de la señal. */
export function useSenal() {
  const [registro, setRegistro] = useState<Registro>(() => ({ ...memoria }));
  const [ahora, setAhora] = useState(0);
  const [vuelo, setVuelo] = useState<'ida' | 'vuelta' | null>(null);
  /** Momento del eclipse que se está viendo. */
  const [eclipse, setEclipse] = useState<number | null>(null);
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
      cambiarSenal({ carga: 0, vuelo: null, eclipse: false });
    };
  }, [guardar]);

  const luego = (ms: number, hacer: () => void) => { esperasRef.current.push(window.setTimeout(hacer, ms)); };

  function terminarEclipse() {
    cambiarSenal({ eclipse: false });
    setEclipse(null);
    avisar();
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
      luego(quieto ? 0 : 1100, () => {
        guardar({ enviadaEn: 0, recibidaEn: 0 });
        cambiarSenal({ eclipse: true });
        setEclipse(Date.now());
        avisar();
        luego(DURA_ECLIPSE, terminarEclipse);
      });
    });
  }

  return {
    registro, vuelo, eclipse, terminarEclipse,
    falta: Math.max(0, registro.listaEn - ahora),
    enviar(texto: string) {
      const t = Date.now();
      guardar({ listaEn: t + RECARGA, enviadaEn: t, enviado: texto, recibido: '' });
      volar(1, () => guardar({ enviadas: memoria.enviadas + 1 }));
    },
    recibir(texto: string) {
      volar(-1, () => guardar({ recibido: texto, recibidaEn: Date.now() }));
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
