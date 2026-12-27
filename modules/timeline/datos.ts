import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import type { Elemento } from '@/modules/galeria/types';
import type { Borrador, Momento } from './types';

/* Desde el navegador, sin acciones del servidor: estas vuelven a dibujar la página y
   borran del historial el momento abierto, que es lo que cierra el botón «atrás». */

const CAMPOS = 'id, title, description, private_note, date, intensity, category, emoji, created_at';

/** Todos los momentos, del más reciente al más antiguo. */
export async function consultarMomentos(supabase: SupabaseClient): Promise<Momento[]> {
  const { data, error } = await supabase.from('moments').select(CAMPOS)
    .order('date', { ascending: false }).order('created_at', { ascending: false }).order('id');
  if (error) throw error;
  return data as Momento[];
}
export const traerMomentos = () => consultarMomentos(createClient());

/** El mismo orden de la consulta, para ubicar un momento recién guardado. */
export const ordenar = (momentos: Momento[]) => [...momentos].sort((a, b) =>
  b.date.localeCompare(a.date) || (b.created_at ?? '').localeCompare(a.created_at ?? '') || a.id.localeCompare(b.id));

const campos = (b: Borrador) => ({
  title: b.titulo.trim(), description: b.texto.trim(), private_note: b.nota.trim(),
  date: b.fecha, intensity: b.intensidad, category: b.categoria, emoji: b.simbolo,
});

export async function guardarMomento(borrador: Borrador, id?: string): Promise<Momento> {
  const tabla = createClient().from('moments');
  const { data, error } = await (id ? tabla.update(campos(borrador)).eq('id', id) : tabla.insert(campos(borrador))).select(CAMPOS).single();
  if (error) throw error;
  return data as Momento;
}
export async function borrarMomento(id: string) {
  const { error } = await createClient().from('moments').delete().eq('id', id);
  if (error) throw error;
}

/** Fotos de la galería tomadas ese día. */
export async function traerFotosDelDia(fecha: string): Promise<Elemento[]> {
  const { data, error } = await createClient().from('galeria').select('*').eq('tipo', 'foto').eq('fecha', fecha).order('creada').limit(6);
  if (error) throw error;
  return data;
}

/* ── Borradores ── quedan en el dispositivo hasta que el momento se guarda. */
const clave = (id?: string) => `momento-borrador:${id ?? 'nuevo'}`;
export function leerBorrador(id?: string): Partial<Borrador> | null {
  try { return JSON.parse(localStorage.getItem(clave(id)) ?? 'null'); } catch { return null; }
}
/** Devuelve si se pudo guardar. */
export function guardarBorrador(id: string | undefined, borrador: Borrador | null) {
  try {
    if (borrador) localStorage.setItem(clave(id), JSON.stringify(borrador));
    else localStorage.removeItem(clave(id));
    return true;
  } catch { return false; }
}
