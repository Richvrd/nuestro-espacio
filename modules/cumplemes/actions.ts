'use server';

import { USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { EN_PRUEBAS } from '@/modules/senal/entorno';
import { cumpleMesDe, frase } from './fechas';
import type { CumpleMes, FotoMes } from './types';

/** Lo máximo que entrega Supabase por consulta. */
const POR_CONSULTA = 1000;

type Fila = { id: string; url: string; title: string | null; caption: string | null; miniatura: string | null; muestra: string | null; tomada_en: string };

/** El nombre de un archivo no dice nada; en ese caso solo se muestra la fecha. */
function texto({ title, caption }: Fila) {
  const t = (caption || title || '').trim();
  return !/\s/.test(t) && /[\d_]/.test(t) ? '' : t;
}

async function sesion() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, nombre: user?.email ? USER_EMAIL_MAP[user.email] : undefined };
}

/** Lo que muestra el evento, o null si hoy no corresponde. En las vistas previas está siempre disponible. */
export async function obtenerCumpleMes(): Promise<CumpleMes | null> {
  const { numero, esAhora, fecha } = cumpleMesDe(new Date());
  if (!esAhora && !EN_PRUEBAS) return null;
  const { supabase, nombre } = await sesion();
  if (!nombre) return null;

  let toca = false;
  if (esAhora && !EN_PRUEBAS) {
    const { data, error } = await supabase.from('anniversary_events').select('seen_by').eq('month_number', numero).maybeSingle();
    toca = !error && !data?.seen_by?.includes(nombre);
    if (!toca) return null;
  }

  return {
    numero, toca, prueba: EN_PRUEBAS,
    frase: frase(numero),
    fecha: fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  };
}

/** Todas las fotos de la galería. Se piden recién cuando la estrella invita. */
export async function obtenerFotosCumpleMes(): Promise<FotoMes[]> {
  const { desde, hasta } = cumpleMesDe(new Date());
  const { supabase, nombre } = await sesion();
  if (!nombre) return [];
  const filas: Fila[] = [];
  for (;;) {
    const { data, error } = await supabase.from('photos').select('id, url, title, caption, miniatura, muestra, tomada_en')
      .not('url', 'is', null).order('tomada_en', { ascending: false }).order('id').range(filas.length, filas.length + POR_CONSULTA - 1);
    // Con las que ya llegaron alcanza para no perder el evento.
    if (error || !data) break;
    filas.push(...(data as Fila[]));
    if (data.length < POR_CONSULTA) break;
  }
  return filas.map(f => {
    // Cuenta el día en que se tomó la foto, no el día en que se subió.
    const delMes = f.tomada_en >= desde && f.tomada_en <= hasta;
    return {
      id: f.id, url: f.url, miniatura: f.miniatura, muestra: f.muestra, texto: texto(f), delMes,
      fecha: new Date(f.tomada_en).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', ...(delMes ? {} : { year: 'numeric' }), timeZone: 'UTC' }),
    };
  });
}

/** Cada persona lo ve solo una vez. Las vistas previas usan la misma base de datos, así que no guardan nada. */
export async function marcarCumpleMesVisto(numero: number) {
  const actual = cumpleMesDe(new Date());
  if (EN_PRUEBAS || !actual.esAhora || actual.numero !== numero) return;
  const { supabase, nombre } = await sesion();
  if (!nombre) return;
  await supabase.from('anniversary_events').upsert({
    month_number: numero,
    triggered_at: actual.fecha.toISOString(),
    expires_at: new Date(`${actual.hasta}T23:59:59Z`).toISOString(),
  }, { onConflict: 'month_number', ignoreDuplicates: true });
  const { data } = await supabase.from('anniversary_events').select('seen_by').eq('month_number', numero).maybeSingle();
  const vistos: string[] = data?.seen_by ?? [];
  if (!vistos.includes(nombre)) {
    await supabase.from('anniversary_events').update({ seen_by: [...vistos, nombre] }).eq('month_number', numero);
  }
}
