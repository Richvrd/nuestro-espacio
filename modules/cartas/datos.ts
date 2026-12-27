import type { SupabaseClient } from '@supabase/supabase-js';
import { COUPLE } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import { avisar } from '@/modules/correo/avisar';
import type { Borrador, Carta } from './types';

/* Desde el navegador, sin acciones del servidor: estas vuelven a dibujar la página y
   borran del historial la carta abierta, que es lo que cierra el botón «atrás». */

/** Todas las cartas, de la más reciente a la más antigua. */
export async function consultarCartas(supabase: SupabaseClient): Promise<Carta[]> {
  const { data, error } = await supabase.from('letters')
    .select('id, from_name, to_name, subject, body, unread, mood, created_at').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export const traerCartas = () => consultarCartas(createClient());

const campos = ({ asunto, texto, animo }: Borrador) => ({ subject: asunto.trim(), body: texto.trim(), mood: animo });
export const otraPersona = (yo: string) => (yo === COUPLE.name1 ? COUPLE.name2 : COUPLE.name1);

export async function enviarCarta(yo: string, borrador: Borrador): Promise<Carta> {
  const { data, error } = await createClient().from('letters')
    .insert({ ...campos(borrador), from_name: yo, to_name: otraPersona(yo), unread: true }).select().single();
  if (error) throw error;
  avisar('carta', data.id);
  return data;
}

/** Solo cambia o elimina cartas propias. */
export async function corregirCarta(yo: string, id: string, borrador: Borrador): Promise<Carta> {
  const { data, error } = await createClient().from('letters').update(campos(borrador)).eq('id', id).eq('from_name', yo).select().single();
  if (error) throw error;
  return data;
}
export async function borrarCarta(yo: string, id: string) {
  const { error } = await createClient().from('letters').delete().eq('id', id).eq('from_name', yo).select('id').single();
  if (error) throw error;
}

/** La marca como leída quien la recibe, nunca quien la escribió. */
export async function marcarLeida(yo: string, id: string) {
  const { error } = await createClient().from('letters').update({ unread: false }).eq('id', id).eq('to_name', yo);
  if (error) throw error;
}

/* ── Borradores ── quedan en el dispositivo hasta que la carta se envía. */
const clave = (yo: string, id?: string) => `carta-borrador:${yo}:${id ?? 'nueva'}`;
export function leerBorrador(yo: string, id?: string): Borrador | null {
  try { return JSON.parse(localStorage.getItem(clave(yo, id)) ?? 'null'); } catch { return null; }
}
/** Devuelve si se pudo guardar. */
export function guardarBorrador(yo: string, id: string | undefined, borrador: Borrador | null) {
  try {
    if (borrador) localStorage.setItem(clave(yo, id), JSON.stringify(borrador));
    else localStorage.removeItem(clave(yo, id));
    return true;
  } catch { return false; }
}
