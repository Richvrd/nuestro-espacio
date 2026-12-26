import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { createClient } from '@/lib/supabase/client';
import { ESCENAS, SENAL, bloquearRecorrido, distancia, recorrido } from '@/modules/cielo/recorrido';
import { VUELO, cambiarSenal, senal } from '@/modules/cielo/senal';
import { enviarSenal, marcarLeida, recargarPrueba } from '../actions';
import { consultarSenales } from '../consulta';
import type { Senal, SenalesIniciales } from '../types';

/** Lo que tarda el planeta en volver a cargarse. Lo decide la base de datos (supabase/migrations). */
export const RECARGA = 6 * 3_600_000;
/** Si las dos señales salen con menos de este tiempo entre sí, los planetas se funden. */
const COINCIDENCIA = 10 * 60_000;
/** Cada cuánto se busca una señal nueva con Inicio a la vista. */
const CONSULTA = 15_000;
/** Alcanza para leer los dos mensajes con calma; también se puede cerrar antes. */
const duraFusion = (mio: string, suyo: string) => Math.max(26_000, 12_000 + (mio.length + suyo.length) * 85);

const SIMULADA = 'simulada';
const ms = (fecha: string) => new Date(fecha).getTime();
const avisar = () => window.dispatchEvent(new Event('inicio:avance'));
const fundidos = () => !!senal.fusion && !senal.fusion.fin;
const quieto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function nueva(datos: Pick<Senal, 'id' | 'de' | 'mensaje'>): Senal {
  const t = Date.now();
  return { ...datos, creada_en: new Date(t).toISOString(), recarga_en: new Date(t + RECARGA).toISOString(), leida_en: null };
}

/** Señal es la escena a la vista y no hay nada abierto encima. */
function enEscena() {
  return Math.abs(distancia(recorrido.posicion, SENAL, ESCENAS)) < 0.05 && !document.hidden && !document.querySelector('dialog[open]');
}

export interface Encuentro { en: number; mio: string; suyo: string }

interface Opciones {
  yoId: string;
  iniciales: SenalesIniciales;
  prueba: boolean;
}

/** Envío, llegada, recarga y fusión de los planetas. */
export function useSenal({ yoId, iniciales, prueba }: Opciones) {
  const toast = useToast();
  const [senales, setSenales] = useState(iniciales.senales);
  const [enviadas, setEnviadas] = useState(iniciales.enviadas);
  const [ahora, setAhora] = useState(0);
  const [vuelo, setVuelo] = useState<'ida' | 'vuelta' | null>(null);
  /** La fusión que se está viendo, con el mensaje de cada quien. */
  const [encuentro, setEncuentro] = useState<Encuentro | null>(null);

  const listaRef = useRef(iniciales.senales);
  const simuladasRef = useRef<Senal[]>([]);
  const leidasRef = useRef(new Set<string>());
  const fundidasRef = useRef(new Set<string>());
  const volandoRef = useRef(false);
  /** Cambia con cada acción propia: descarta las consultas que quedaron viejas. */
  const versionRef = useRef(0);
  const duraRef = useRef(0);
  const finRef = useRef(0);
  const esperasRef = useRef(new Set<number>());

  const luego = useCallback((espera: number, hacer: () => void) => {
    const id = window.setTimeout(() => { esperasRef.current.delete(id); hacer(); }, espera);
    esperasRef.current.add(id);
  }, []);

  const poner = useCallback((lista: Senal[]) => {
    listaRef.current = lista;
    const t = Date.now();
    const mia = lista.find(s => s.de === yoId);
    setSenales(lista);
    setAhora(t);
    cambiarSenal({ recarga: mia ? 1 - Math.min(1, Math.max(0, ms(mia.recarga_en) - t) / RECARGA) : 1 });
    avisar();
  }, [yoId]);

  const leer = useCallback((id: string) => {
    leidasRef.current.add(id);
    const leida_en = new Date().toISOString();
    simuladasRef.current = simuladasRef.current.map(s => (s.id === id ? { ...s, leida_en } : s));
    poner(listaRef.current.map(s => (s.id === id ? { ...s, leida_en } : s)));
    // Si falla, volverá a aparecer la próxima vez que se abra Inicio.
    if (!id.startsWith(SIMULADA)) marcarLeida(id).catch(() => {});
  }, [poner]);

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
    if (!fundidos()) return;
    finRef.current = window.setTimeout(separar, duraRef.current);
  }, [separar]);

  /** Funde los planetas si las dos señales coincidieron y Señal está a la vista. */
  const fundir = useCallback((tambienLeida = false) => {
    if (volandoRef.current || fundidos() || !enEscena()) return;
    const mias = listaRef.current.filter(s => s.de === yoId);
    const [mia] = mias;
    const suya = mia && listaRef.current.find(s => s.de !== yoId && !fundidasRef.current.has(s.id)
      && (tambienLeida || !s.leida_en)
      // Cada señal se funde una sola vez, con la primera que coincidió.
      && mias.findLast(m => Math.abs(ms(s.creada_en) - ms(m.creada_en)) <= COINCIDENCIA) === mia);
    if (!suya) return;
    fundidasRef.current.add(suya.id);
    bloquearRecorrido(true);
    cambiarSenal({ fusion: { inicio: performance.now(), fin: 0 } });
    setEncuentro({ en: Math.max(ms(mia.creada_en), ms(suya.creada_en)), mio: mia.mensaje, suyo: suya.mensaje });
    // Los dos mensajes se leen junto al corazón.
    if (!suya.leida_en) leer(suya.id);
    duraRef.current = duraFusion(mia.mensaje, suya.mensaje);
    reanudar();
  }, [yoId, leer, reanudar]);

  const volar = useCallback((sentido: 1 | -1) => {
    volandoRef.current = true;
    cambiarSenal({ carga: 0, vuelo: quieto() ? null : { inicio: performance.now(), sentido } });
    setVuelo(sentido > 0 ? 'ida' : 'vuelta');
    luego(quieto() ? 400 : VUELO, () => {
      setVuelo(null);
      luego(quieto() ? 0 : 700, () => {
        volandoRef.current = false;
        // Al responder, la señal de la otra persona ya se leyó.
        fundir(sentido > 0);
      });
    });
  }, [luego, fundir]);

  const refrescar = useCallback(async () => {
    const version = versionRef.current;
    const lista = await consultarSenales(createClient(), prueba).catch(() => null);
    // Con el planeta presionado o algo en camino se espera a la siguiente consulta.
    if (!lista || version !== versionRef.current || senal.carga > 0 || volandoRef.current) return;
    const conocidas = new Set(listaRef.current.map(s => s.id));
    const llega = lista.some(s => s.de !== yoId && !s.leida_en && !conocidas.has(s.id));
    if (llega && enEscena() && !fundidos()) volar(-1);
    poner([...simuladasRef.current, ...lista.map(s => (leidasRef.current.has(s.id) && !s.leida_en ? { ...s, leida_en: s.creada_en } : s))]
      .sort((a, b) => ms(b.creada_en) - ms(a.creada_en)));
  }, [prueba, yoId, poner, volar]);

  useEffect(() => {
    const revisar = () => {
      poner(listaRef.current);
      if (!document.hidden) refrescar();
    };
    const id = window.setInterval(revisar, CONSULTA);
    const primera = window.setTimeout(() => poner(listaRef.current), 0);
    // Al llegar a la escena, por si la coincidencia ocurrió antes.
    const alAvanzar = () => fundir();
    document.addEventListener('visibilitychange', revisar);
    window.addEventListener('inicio:avance', alAvanzar);
    const esperas = esperasRef.current;
    return () => {
      window.clearInterval(id);
      window.clearTimeout(primera);
      document.removeEventListener('visibilitychange', revisar);
      window.removeEventListener('inicio:avance', alAvanzar);
      esperas.forEach(e => window.clearTimeout(e));
      esperas.clear();
      window.clearTimeout(finRef.current);
      volandoRef.current = false;
      bloquearRecorrido(false);
      cambiarSenal({ carga: 0, vuelo: null, fusion: null });
    };
  }, [poner, refrescar, fundir]);

  const mia = senales.find(s => s.de === yoId);
  const pendientes = senales.filter(s => s.de !== yoId && !s.leida_en);

  return {
    enviadas, vuelo, encuentro, separar, pausar, reanudar, leer,
    mia,
    /** La más antigua sin leer. */
    recibida: pendientes.at(-1),
    pendientes: pendientes.length,
    ahora,
    falta: mia && ahora ? Math.max(0, ms(mia.recarga_en) - ahora) : 0,

    /** Devuelve si la señal quedó guardada. */
    async enviar(mensaje: string) {
      const id = `enviando-${++versionRef.current}`;
      volar(1);
      poner([nueva({ id, de: yoId, mensaje }), ...listaRef.current]);
      const respuesta = await enviarSenal(mensaje).catch(() => ({ error: 'fallo' as const }));
      versionRef.current++;
      if ('senal' in respuesta) {
        poner(listaRef.current.map(s => (s.id === id ? respuesta.senal : s)));
        setEnviadas(n => n + 1);
        return true;
      }
      poner(listaRef.current.filter(s => s.id !== id));
      if (respuesta.error === 'recargando') {
        toast.warning('Tu planeta todavía se está recargando.');
        luego(VUELO + 1500, refrescar);
      } else {
        toast.error('No se pudo enviar tu señal. Inténtalo de nuevo.');
      }
      return false;
    },

    /** Solo para pruebas: una respuesta que no se guarda. */
    simular(mensaje: string) {
      const s = nueva({ id: `${SIMULADA}-${Date.now()}`, de: SIMULADA, mensaje });
      simuladasRef.current = [s, ...simuladasRef.current];
      volar(-1);
      poner([s, ...listaRef.current]);
    },

    /** Solo para pruebas: llena el planeta en unos segundos. */
    async adelantar() {
      versionRef.current++;
      const listo = await recargarPrueba().catch(() => false);
      versionRef.current++;
      if (!listo) { toast.error('No se pudo recargar.'); return; }
      const desde = senal.recarga;
      const inicio = performance.now();
      const paso = () => {
        const f = Math.min(1, (performance.now() - inicio) / 4500);
        const recarga_en = new Date(Date.now() + RECARGA * (1 - desde) * (1 - f)).toISOString();
        const propia = listaRef.current.find(s => s.de === yoId);
        poner(listaRef.current.map(s => (s === propia ? { ...s, recarga_en } : s)));
        if (f < 1) luego(60, paso);
      };
      paso();
    },
  };
}
