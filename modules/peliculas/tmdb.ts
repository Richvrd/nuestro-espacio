import { USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import type { Datos, Ficha, Plataforma, Resultado, Tipo } from './types';

/* Solo en el servidor: usa la clave de TMDB. Pide todo en español latino y para Chile. */

const BASE = process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3';
const HORA = 3600;

/** Las respuestas son para las dos cuentas, no para cualquiera que conozca la dirección. */
export async function esLaPareja() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  return !!USER_EMAIL_MAP[user?.email ?? ''];
}

async function pedir<T>(ruta: string, parametros: Record<string, string>, vigencia: number): Promise<T> {
  const url = new URL(`${BASE}${ruta}`);
  Object.entries({ language: 'es-MX', ...parametros, api_key: process.env.TMDB_API_KEY ?? '' }).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url, { next: { revalidate: vigencia }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

/* Lo que se usa de cada respuesta */
interface Basico {
  id: number; media_type?: string; title?: string; name?: string; release_date?: string; first_air_date?: string;
  poster_path?: string | null; overview?: string;
}
interface Proveedor { provider_name: string; logo_path: string }
interface Detalle extends Basico {
  genres?: { name: string }[];
  runtime?: number | null;
  episode_run_time?: number[];
  last_episode_to_air?: { runtime?: number | null } | null;
  created_by?: { name: string }[];
  seasons?: { season_number: number; episode_count: number }[];
  credits?: { crew?: { job: string; name: string }[] };
  videos?: { results?: { site: string; type: string; key: string; iso_639_1: string; iso_3166_1: string; official?: boolean }[] };
  translations?: { translations?: { iso_639_1: string; iso_3166_1: string; data?: { title?: string; name?: string; overview?: string } }[] };
  'watch/providers'?: { results?: Record<string, { link?: string; flatrate?: Proveedor[]; free?: Proveedor[]; ads?: Proveedor[]; rent?: Proveedor[]; buy?: Proveedor[] }> };
}

/** TMDB deja en inglés los géneros que solo existen para series. */
const GENEROS: Record<string, string[]> = {
  'Action & Adventure': ['Acción', 'Aventura'], 'Sci-Fi & Fantasy': ['Ciencia ficción', 'Fantasía'], 'War & Politics': ['Bélica'],
  Kids: ['Infantil'], Reality: ['Realidad'], News: ['Noticias'], Soap: ['Telenovela'], Talk: ['Conversación'],
};

const base = (tipo: Tipo, m: Basico) => ({
  tipo, tmdb_id: m.id, titulo: m.title ?? m.name ?? '', anio: (m.release_date ?? m.first_air_date)?.slice(0, 4) || null, afiche: m.poster_path ?? null, sinopsis: m.overview ?? '',
});

export async function buscarEnTmdb(texto: string): Promise<Resultado[]> {
  const { results = [] } = await pedir<{ results?: Basico[] }>('/search/multi', { query: texto, include_adult: 'false' }, HORA);
  return results.flatMap(m => (m.media_type === 'movie' ? [base('pelicula', m)] : m.media_type === 'tv' ? [base('serie', m)] : [])).filter(r => r.titulo).slice(0, 12);
}

function elegirTrailer(videos: NonNullable<Detalle['videos']>['results'] = []) {
  const puntos = (v: (typeof videos)[number]) => (v.type === 'Trailer' ? 8 : 0) + (v.iso_639_1 === 'es' ? (v.iso_3166_1 === 'ES' ? 2 : 4) : 0) + (v.official ? 1 : 0);
  return videos.filter(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser')).sort((a, b) => puntos(b) - puntos(a))[0]?.key ?? null;
}
function plataformas(...listas: (Proveedor[] | undefined)[]): Plataforma[] {
  const vistas = new Map<string, Plataforma>();
  for (const p of listas.flat()) if (p && !vistas.has(p.provider_name)) vistas.set(p.provider_name, { nombre: p.provider_name, logo: p.logo_path });
  return [...vistas.values()];
}

export async function fichaDeTmdb(tipo: Tipo, id: number): Promise<Ficha> {
  const m = await pedir<Detalle>(`/${tipo === 'serie' ? 'tv' : 'movie'}/${id}`, {
    append_to_response: 'credits,videos,translations,watch/providers', include_video_language: 'es,en,null',
  }, 12 * HORA);
  // Si no hay versión latina, primero la de España y después la inglesa.
  const version = (idioma: string, pais: string) => m.translations?.translations?.find(t => t.iso_639_1 === idioma && t.iso_3166_1 === pais)?.data;
  const versiones = [version('es', 'MX'), version('es', 'ES'), version('en', 'US')];
  const basico = base(tipo, m);
  const datos: Datos = {
    ...basico,
    titulo: versiones.slice(0, 2).map(v => v?.title || v?.name).find(Boolean) || basico.titulo,
    sinopsis: basico.sinopsis || versiones.map(v => v?.overview).find(Boolean) || '',
    generos: [...new Set((m.genres ?? []).flatMap(g => GENEROS[g.name] ?? [g.name]))],
    minutos: (tipo === 'serie' ? m.episode_run_time?.[0] || m.last_episode_to_air?.runtime : m.runtime) || null,
    direccion: (tipo === 'serie' ? m.created_by ?? [] : (m.credits?.crew ?? []).filter(c => c.job === 'Director')).map(p => p.name).slice(0, 3).join(', '),
    // La temporada 0 son los especiales.
    temporadas: (m.seasons ?? []).filter(s => s.season_number > 0 && s.episode_count > 0).sort((a, b) => a.season_number - b.season_number).map(s => s.episode_count),
  };
  const chile = m['watch/providers']?.results?.CL;
  const incluida = plataformas(chile?.flatrate, chile?.free, chile?.ads);
  return {
    datos, trailer: elegirTrailer(m.videos?.results),
    donde: { incluida, pagando: plataformas(chile?.rent, chile?.buy).filter(p => !incluida.some(i => i.nombre === p.nombre)), enlace: chile?.link ?? null },
  };
}
