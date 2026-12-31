import { diaEnChile } from '@/modules/cumplemes/fechas';
import { COUPLE } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import type { Resumen } from './types';

/** El período de un aniversario: del día en que empezó ese año hasta antes del siguiente 7 de febrero. */
export function periodoDe(aniversario: number) {
  const [año, ...resto] = diaEnChile(COUPLE.startDate).split('-');
  const dia = (n: number) => [Number(año) + n, ...resto].join('-');
  return { desde: dia(aniversario - 1), hasta: dia(aniversario) };
}

export async function obtenerResumen(aniversario: number): Promise<Resumen> {
  const { desde, hasta } = periodoDe(aniversario);
  const { data, error } = await createClient().rpc('resumen_del_anio', { p_desde: desde, p_hasta: hasta });
  if (error) throw error;
  return data as Resumen;
}
