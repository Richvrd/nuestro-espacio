import type { SupabaseClient } from '@supabase/supabase-js';
import type { Senal } from './types';

export const COLUMNAS = 'id, de, mensaje, creada_en, recarga_en, leida_en';

/** Las últimas señales de los dos, o null si no se pudo consultar. */
export async function consultarSenales(supabase: SupabaseClient, prueba: boolean): Promise<Senal[] | null> {
  const { data, error } = await supabase.from('senales').select(COLUMNAS)
    .eq('prueba', prueba).order('creada_en', { ascending: false }).limit(20);
  return error ? null : data;
}
