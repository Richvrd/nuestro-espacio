import type { SupabaseClient } from '@supabase/supabase-js';
import type { Elemento, Filtro, Mes } from './types';

/** Cuántos elementos se piden por vez. */
export const PAGINA = 24;

/** Los meses que tienen algo, del más reciente al más antiguo. */
export async function consultarMeses(supabase: SupabaseClient, filtro: Filtro = 'todo', busca = ''): Promise<Mes[]> {
  const { data, error } = await supabase.rpc('galeria_meses', { p_filtro: filtro, p_busca: busca });
  if (error) throw error;
  return data;
}

export async function consultarElementos(supabase: SupabaseClient, mes: string, desde: number, filtro: Filtro = 'todo', busca = ''): Promise<Elemento[]> {
  const { data, error } = await supabase.rpc('galeria_elementos', {
    p_mes: mes, p_filtro: filtro, p_busca: busca, p_desde: desde, p_cuantos: PAGINA,
  });
  if (error) throw error;
  return data;
}

/** Las fotos de un álbum, en el orden en que se tomaron. */
export async function consultarAlbum(supabase: SupabaseClient, album: string, desde: number): Promise<Elemento[]> {
  const { data, error } = await supabase.from('galeria').select('*').eq('tipo', 'foto').eq('album_id', album)
    .order('fecha').order('creada').order('id').range(desde, desde + PAGINA - 1);
  if (error) throw error;
  return data;
}
