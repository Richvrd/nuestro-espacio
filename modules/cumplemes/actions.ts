'use server';

import { USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { EN_PRUEBAS } from '@/modules/senal/entorno';
import { cumpleMesDe, frase } from './fechas';
import type { CumpleMes, FotoMes } from './types';

/** Fotos que bastan para llenar la pantalla. Si el mes tiene menos, se completa con anteriores. */
const SUFICIENTES = 12;
const MAXIMO = 44;
const FOTOS_DE_PRUEBA = 28;
const TEXTOS_DE_PRUEBA = ['La duna donde vimos ponerse el sol', 'El día que corrió por toda la playa', 'El cielo de aquel día'];

type Fila = { id: string; url: string; title: string | null; caption: string | null; miniatura: string | null; tomada_en: string };

/** El nombre de un archivo no dice nada; en ese caso solo se muestra la fecha. */
function texto({ title, caption }: Fila) {
  const t = (caption || title || '').trim();
  return !/\s/.test(t) && /[\d_]/.test(t) ? '' : t;
}

const diaYMes = (fecha: Date) => fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'UTC' });

function fotosDePrueba(hasta: Date): FotoMes[] {
  return Array.from({ length: FOTOS_DE_PRUEBA }, (_, i) => ({
    id: `prueba-${i}`,
    url: `/cumple-mes-prueba/${i + 1}.webp`,
    miniatura: null,
    texto: TEXTOS_DE_PRUEBA[i] ?? '',
    fecha: diaYMes(new Date(hasta.getTime() - (24 - (i % 24)) * 86_400_000)),
  }));
}

async function sesion() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, nombre: user?.email ? USER_EMAIL_MAP[user.email] : undefined };
}

/** Lo que muestra el evento, o null si hoy no corresponde. En las vistas previas está siempre disponible. */
export async function obtenerCumpleMes(): Promise<CumpleMes | null> {
  const { numero, esAhora, desde, hasta, fecha } = cumpleMesDe(new Date());
  if (!esAhora && !EN_PRUEBAS) return null;
  const { supabase, nombre } = await sesion();
  if (!nombre) return null;

  let toca = false;
  if (esAhora && !EN_PRUEBAS) {
    const { data, error } = await supabase.from('anniversary_events').select('seen_by').eq('month_number', numero).maybeSingle();
    toca = !error && !data?.seen_by?.includes(nombre);
    if (!toca) return null;
  }

  const { data } = await supabase.from('photos').select('id, url, title, caption, miniatura, tomada_en')
    .not('url', 'is', null).order('tomada_en', { ascending: false }).order('created_at', { ascending: false }).limit(200);
  const filas = (data ?? []) as Fila[];
  // Cuenta el día en que se tomó la foto, no el día en que se subió.
  const esDelMes = (f: Fila) => f.tomada_en >= desde && f.tomada_en <= hasta;
  // Las que tienen texto van primero: son las que se acercan.
  const delMes = filas.filter(esDelMes).sort((a, b) => Number(!!texto(b)) - Number(!!texto(a)));
  const elegidas = delMes.length >= SUFICIENTES ? delMes.slice(0, MAXIMO)
    : [...delMes, ...filas.filter(f => !esDelMes(f))].slice(0, SUFICIENTES);

  return {
    numero, toca, prueba: EN_PRUEBAS,
    frase: frase(numero),
    fecha: fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    fotos: EN_PRUEBAS && !delMes.length ? fotosDePrueba(fecha)
      : elegidas.map(f => ({ id: f.id, url: f.url, miniatura: f.miniatura, texto: texto(f), fecha: diaYMes(new Date(f.tomada_en)) })),
  };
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
