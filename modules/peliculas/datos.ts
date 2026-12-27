import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import type { Datos, Ficha, Nota, Opinion, Resultado, Tipo, Titulo } from './types';

/* Desde el navegador, sin acciones del servidor: estas vuelven a dibujar la página y
   borran del historial el título abierto, que es lo que cierra el botón «atrás».
   La base de datos cuida que ninguna opinión se lea antes de que estén las dos. */

const CAMPOS = 'id, tipo, tmdb_id, titulo, anio, afiche, sinopsis, generos, minutos, direccion, temporadas, estado, temporada, capitulo, vistas, frase, propuesta_por, quieren, opinaron, creada_en';

export async function consultarCine(supabase: SupabaseClient): Promise<{ titulos: Titulo[]; opiniones: Opinion[] }> {
  const [titulos, opiniones] = await Promise.all([
    supabase.from('cine').select(CAMPOS),
    supabase.from('cine_opiniones').select('cine_id, de, nota, comentario'),
  ]);
  if (titulos.error) throw titulos.error;
  if (opiniones.error) throw opiniones.error;
  return { titulos: titulos.data as Titulo[], opiniones: opiniones.data as Opinion[] };
}
export const traerCine = () => consultarCine(createClient());

/** Agrega un título. Si ya estaba (la otra persona pudo agregarlo recién), lanza REPETIDA. */
export async function agregarTitulo(datos: Datos, inicio: Pick<Titulo, 'estado' | 'vistas'>): Promise<Titulo> {
  const { data, error } = await createClient().from('cine').insert({ ...datos, ...inicio }).select(CAMPOS).single();
  if (error?.code === '23505') throw new Error('REPETIDA');
  if (error) throw error;
  return data as Titulo;
}
export type Cambios = Partial<Pick<Titulo, 'estado' | 'temporada' | 'capitulo' | 'vistas' | 'frase' | 'anio' | 'afiche' | 'sinopsis' | 'generos' | 'minutos' | 'direccion' | 'temporadas'>>;
export async function cambiarTitulo(id: string, cambios: Cambios): Promise<Titulo> {
  const { data, error } = await createClient().from('cine').update(cambios).eq('id', id).select(CAMPOS).single();
  if (error) throw error;
  return data as Titulo;
}
export async function quererVer(id: string, quiere: boolean): Promise<Titulo> {
  const { data, error } = await createClient().rpc('querer_ver', { p_id: id, p_quiere: quiere }).select(CAMPOS).single();
  if (error) throw error;
  return data as unknown as Titulo;
}
export async function borrarTitulo(id: string) {
  const { error } = await createClient().from('cine').delete().eq('id', id);
  if (error) throw error;
}

/** Guarda la opinión propia y devuelve el título con las que ya se pueden leer. */
export async function opinar(id: string, yo: string, nota: Nota, comentario: string): Promise<{ titulo: Titulo; opiniones: Opinion[] }> {
  const supabase = createClient();
  const valores = { nota, comentario: comentario.trim() };
  const { data: previa, error: fallo } = await supabase.from('cine_opiniones').update(valores).eq('cine_id', id).eq('de', yo).select('cine_id');
  if (fallo) throw fallo;
  if (!previa.length) {
    const { error } = await supabase.from('cine_opiniones').insert({ cine_id: id, ...valores });
    if (error) throw error;
  }
  const [titulo, opiniones] = await Promise.all([
    supabase.from('cine').select(CAMPOS).eq('id', id).single(),
    supabase.from('cine_opiniones').select('cine_id, de, nota, comentario').eq('cine_id', id),
  ]);
  if (titulo.error) throw titulo.error;
  if (opiniones.error) throw opiniones.error;
  return { titulo: titulo.data as Titulo, opiniones: opiniones.data as Opinion[] };
}

/* ── TMDB ── pasa por el servidor, que guarda la clave. */
async function pedir<T>(url: string, senal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal: senal });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}
export const buscar = (texto: string, senal: AbortSignal) => pedir<Resultado[]>(`/api/cine/buscar?q=${encodeURIComponent(texto)}`, senal);
export const traerFicha = (tipo: Tipo, id: number, senal?: AbortSignal) => pedir<Ficha>(`/api/cine/ficha?tipo=${tipo}&id=${id}`, senal);

/** Lo que la ficha sabe y al título guardado le falta. Null si no hay nada nuevo. */
export function porCompletar(t: Titulo, { datos }: Ficha): Cambios | null {
  const cambios: Cambios = {};
  if (!t.generos.length && datos.generos.length) cambios.generos = datos.generos;
  if (!t.minutos && datos.minutos) cambios.minutos = datos.minutos;
  if (!t.direccion && datos.direccion) cambios.direccion = datos.direccion;
  if (!t.sinopsis && datos.sinopsis) cambios.sinopsis = datos.sinopsis;
  if (!t.afiche && datos.afiche) cambios.afiche = datos.afiche;
  if (!t.anio && datos.anio) cambios.anio = datos.anio;
  // Las series suman capítulos y temporadas.
  if (datos.temporadas.length && datos.temporadas.join() !== t.temporadas.join()) cambios.temporadas = datos.temporadas;
  return Object.keys(cambios).length ? cambios : null;
}
