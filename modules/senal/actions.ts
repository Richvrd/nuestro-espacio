'use server';

import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { COLUMNAS, consultarSenales } from './consulta';
import { avisarSenal } from './correo';
import { EN_PRUEBAS } from './entorno';
import { LARGO } from './mensajes';
import type { Senal, SenalesIniciales } from './types';

export async function obtenerSenales(yoId: string): Promise<SenalesIniciales> {
  const supabase = await createClient();
  const [senales, { count }] = await Promise.all([
    consultarSenales(supabase, EN_PRUEBAS),
    supabase.from('senales').select('id', { count: 'exact', head: true }).eq('prueba', EN_PRUEBAS).eq('de', yoId),
  ]);
  return { senales: senales ?? [], enviadas: count ?? 0 };
}

/** La base de datos pone la fecha y rechaza el envío si el planeta aún se recarga. El correo sale después: si falla, la señal ya quedó guardada. */
export async function enviarSenal(texto: string): Promise<{ senal: Senal } | { error: 'recargando' | 'fallo' }> {
  const mensaje = texto.trim();
  if (!mensaje || mensaje.length > LARGO) return { error: 'fallo' };
  const supabase = await createClient();
  const { data, error } = await supabase.from('senales').insert({ mensaje, prueba: EN_PRUEBAS }).select(COLUMNAS).single();
  if (error) return { error: error.message.includes('RECARGANDO') ? 'recargando' : 'fallo' };
  after(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    await avisarSenal(data, user?.email);
  });
  return { senal: data };
}

export async function marcarLeida(id: string) {
  const supabase = await createClient();
  await supabase.from('senales').update({ leida_en: new Date().toISOString() }).eq('id', id);
}

/** Solo funciona con señales de prueba; la base de datos no lo permite con las demás. */
export async function recargarPrueba(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!EN_PRUEBAS || !user) return false;
  const ahora = new Date().toISOString();
  const { error } = await supabase.from('senales').update({ recarga_en: ahora })
    .eq('de', user.id).eq('prueba', true).gt('recarga_en', ahora);
  return !error;
}
