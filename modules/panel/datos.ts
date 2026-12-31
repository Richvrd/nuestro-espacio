import { createClient } from '@/lib/supabase/client';

/** Lo que entrega `public.resumen_del_panel`: tamaños en bytes. */
export interface ResumenPanel {
  archivos: Record<string, number>;
  base: number;
  contenido: { fotos: number; cartas: number; momentos: number; capsulas: number; titulos: number; canciones: number };
  /** Visitas a la pantalla de inicio de sesión de hace más de 30 días. */
  visitas: number;
  /** Intentos de entrar que fallaron en los últimos 30 días. */
  fallidos: number;
}
export interface SinUso { deposito: string; archivo: string; bytes: number }

/** Límites del plan gratuito de Supabase. */
export const LIMITE_ARCHIVOS = 1024 ** 3, LIMITE_BASE = 500 * 1024 ** 2;

export async function traerResumen(): Promise<ResumenPanel> {
  const { data, error } = await createClient().rpc('resumen_del_panel');
  if (error) throw error;
  return data;
}
export async function traerSinUso(): Promise<SinUso[]> {
  const { data, error } = await createClient().rpc('archivos_sin_uso');
  if (error) throw error;
  return data;
}
/** Vuelve a preguntar antes de borrar: la lista pudo cambiar desde que se mostró. */
export async function borrarSinUso(vistos: SinUso[]): Promise<number> {
  const siguen = new Set((await traerSinUso()).map(a => `${a.deposito}/${a.archivo}`));
  const lista = vistos.filter(a => siguen.has(`${a.deposito}/${a.archivo}`));
  let borrados = 0;
  for (const deposito of new Set(lista.map(a => a.deposito))) {
    const archivos = lista.filter(a => a.deposito === deposito).map(a => a.archivo);
    for (let i = 0; i < archivos.length; i += 100) {
      const { data, error } = await createClient().storage.from(deposito).remove(archivos.slice(i, i + 100));
      if (error) throw error;
      borrados += data.length;
    }
  }
  return borrados;
}
export async function limpiarVisitas(): Promise<number> {
  const { data, error } = await createClient().rpc('limpiar_visitas');
  if (error) throw error;
  return data;
}

/* Cada tabla con lo que la ordena de forma única, para leerla por partes. De las cápsulas solo llega el contenido que ya se puede leer: el sello lo cuida la base. */
const TABLAS: [string, string[]][] = [
  ['letters', ['id']], ['photos', ['id']], ['albums', ['id']], ['moments', ['id']], ['capsulas', ['id']], ['capsulas_contenido', ['capsula_id']], ['cine', ['id']], ['cine_opiniones', ['cine_id', 'de']],
  ['canciones', ['id']], ['senales', ['id']], ['reproducciones', ['id']], ['anniversary_events', ['id']], ['aniversarios', ['numero']], ['aniversario_fotos', ['numero', 'foto_id']],
];

/** Un archivo con los textos y datos de la página. No incluye las fotos ni los sonidos, solo sus direcciones. */
export async function crearCopia(): Promise<Blob> {
  const copia: Record<string, unknown[]> = {};
  for (const [tabla, orden] of TABLAS) {
    const filas: unknown[] = [];
    for (;;) {
      let consulta = createClient().from(tabla).select('*');
      for (const campo of orden) consulta = consulta.order(campo);
      const { data, error } = await consulta.range(filas.length, filas.length + 999);
      if (error) throw error;
      filas.push(...data);
      if (data.length < 1000) break;
    }
    copia[tabla] = filas;
  }
  return new Blob([JSON.stringify({ creada: new Date().toISOString(), tablas: copia }, null, 1)], { type: 'application/json' });
}

/** «16,5 MB» */
export const tamaño = (bytes: number) => (bytes < 1024 ** 2 ? `${Math.max(bytes ? 1 : 0, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 ** 2).toLocaleString('es-CL', { maximumFractionDigits: bytes < 100 * 1024 ** 2 ? 1 : 0 })} MB`);
