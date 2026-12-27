import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { avisar } from '@/modules/correo/avisar';
import { PAGINA } from '@/modules/galeria/consulta';
import type { Elemento } from '@/modules/galeria/types';
import { enlazar } from '@/modules/musica/datos';
import type { Cancion } from '@/modules/musica/types';
import type { Borrador, Capsula, Contenido, FotoAbierta, FotoElegida, FotoGuardada, Grabacion } from './types';

/* Desde el navegador, sin acciones del servidor: estas vuelven a dibujar la página y
   borran del historial la cápsula abierta, que es lo que cierra el botón «atrás».
   El sello lo cuida la base de datos: el contenido no se puede leer antes de abrirla. */

const DEPOSITO = 'capsulas';
const CAMPOS = 'id, de, para, titulo, abre_en, momento, con_carta, fotos, con_voz, con_cancion, creada_en, abierta_en, abierta_por';
/** Segundos que valen las direcciones de los archivos. */
const VIGENCIA = 6 * 3600;

export async function consultarCapsulas(supabase: SupabaseClient): Promise<Capsula[]> {
  const { data, error } = await supabase.from('capsulas').select(CAMPOS);
  if (error) throw error;
  return data as Capsula[];
}
export const traerCapsulas = () => consultarCapsulas(createClient());

/* ── Abrir ── */

/** Rompe el sello. La base de datos lo rechaza si no es quien la recibe o si falta para su fecha. */
export async function abrirCapsula(id: string): Promise<Capsula> {
  const supabase = createClient();
  const { data, error } = await supabase.from('capsulas').update({ abierta_en: new Date().toISOString() }).eq('id', id).select(CAMPOS).maybeSingle();
  if (error) throw error;
  if (data) return data as Capsula;
  // La otra persona pudo abrirla un momento antes.
  const { data: actual } = await supabase.from('capsulas').select(CAMPOS).eq('id', id).maybeSingle();
  if (actual?.abierta_en) return actual as Capsula;
  throw new Error('SELLADA');
}

export async function traerContenido(id: string): Promise<Contenido> {
  const supabase = createClient();
  const { data, error } = await supabase.from('capsulas_contenido').select('carta, fotos, voz, voz_segundos, cancion_id').eq('capsula_id', id).single();
  if (error) throw error;
  const guardadas = data.fotos as FotoGuardada[];
  const deGaleria = guardadas.flatMap(f => ('galeria' in f ? [f.galeria] : []));
  const archivos = [...guardadas.flatMap(f => ('archivo' in f ? [f.archivo] : [])), ...(data.voz ? [data.voz as string] : [])];
  const [galeria, firmadas, cancion] = await Promise.all([
    deGaleria.length ? supabase.from('galeria').select('id, url, muestra, ancho, alto').eq('tipo', 'foto').in('id', deGaleria) : null,
    archivos.length ? supabase.storage.from(DEPOSITO).createSignedUrls(archivos, VIGENCIA) : null,
    data.cancion_id ? supabase.from('canciones').select('titulo, artista, archivo').eq('id', data.cancion_id).maybeSingle() : null,
  ]);
  if (galeria?.error) throw galeria.error;
  if (firmadas?.error) throw firmadas.error;
  const url = (archivo: string) => firmadas?.data?.find(f => f.path === archivo)?.signedUrl ?? '';
  const fotos = guardadas.flatMap((f): FotoAbierta[] => {
    if ('archivo' in f) return [{ clave: f.archivo, url: url(f.archivo), muestra: f.muestra, forma: f.ancho / f.alto }];
    const g = galeria?.data?.find(x => x.id === f.galeria);
    return g ? [{ clave: g.id, url: g.url, muestra: g.muestra, forma: g.ancho && g.alto ? g.ancho / g.alto : 4 / 3 }] : [];
  });
  // La canción es un agregado: si no llega, lo demás se ve igual.
  const direccion = cancion?.data ? (await enlazar([cancion.data.archivo]).catch(() => null))?.[cancion.data.archivo] : undefined;
  return {
    carta: data.carta, fotos, faltan: guardadas.length - fotos.length,
    voz: data.voz ? { url: url(data.voz), segundos: data.voz_segundos ?? 0 } : null,
    cancion: cancion?.data && direccion ? { titulo: cancion.data.titulo, artista: cancion.data.artista, url: direccion } : null,
  };
}

/* ── Crear y borrar ── */

/** Sube con XMLHttpRequest porque es la única forma de conocer el avance. */
async function subir(datos: Blob, archivo: string, senal: AbortSignal, alAvanzar: (bytes: number) => void) {
  const { data: { session } } = await createClient().auth.getSession();
  if (!session) throw new Error('Sin sesión');
  senal.throwIfAborted();
  await new Promise<void>((listo, falla) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${DEPOSITO}/${archivo}`);
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('Content-Type', datos.type.split(';')[0]);
    xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
    xhr.upload.onprogress = e => alAvanzar(e.loaded);
    xhr.onload = () => (xhr.status < 300 ? listo() : falla(new Error(xhr.responseText)));
    xhr.onerror = () => falla(new Error('Sin conexión'));
    xhr.onabort = () => falla(new DOMException('Cancelada', 'AbortError'));
    senal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(datos);
  });
}

const EXTENSIONES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' };

interface PorSellar extends Pick<Borrador, 'para' | 'titulo' | 'momento' | 'carta' | 'cancion'> {
  /** null si se abre en un momento. */
  abreEn: Date | null;
  fotos: FotoElegida[];
  voz: Grabacion | null;
}

/** Sube los archivos y guarda la cápsula con su contenido. Si algo falla, no deja nada suelto. */
export async function sellarCapsula(c: PorSellar, senal: AbortSignal, alAvanzar: (parte: number) => void): Promise<Capsula> {
  const supabase = createClient();
  const id = crypto.randomUUID();
  const subidos: string[] = [];
  const total = c.fotos.reduce((n, f) => n + (f.tipo === 'nueva' ? f.datos.size : 0), c.voz?.datos.size ?? 0);
  let listos = 0;
  const guardarArchivo = async (datos: Blob) => {
    const archivo = `${id}/${crypto.randomUUID()}.${EXTENSIONES[datos.type.split(';')[0]] ?? 'bin'}`;
    subidos.push(archivo);
    await subir(datos, archivo, senal, bytes => alAvanzar(Math.min(1, (listos + Math.min(bytes, datos.size)) / total)));
    listos += datos.size;
    return archivo;
  };
  const limpiar = () => (subidos.length ? supabase.storage.from(DEPOSITO).remove(subidos).catch(() => {}) : null);
  let argumentos;
  try {
    const fotos: FotoGuardada[] = [];
    for (const f of c.fotos) {
      fotos.push(f.tipo === 'galeria' ? { galeria: f.elemento.id } : { archivo: await guardarArchivo(f.datos), muestra: f.muestra, ancho: f.ancho, alto: f.alto });
    }
    const voz = c.voz ? await guardarArchivo(c.voz.datos) : null;
    senal.throwIfAborted();
    argumentos = {
      p_id: id, p_para: c.para, p_titulo: c.titulo, p_abre_en: c.abreEn?.toISOString() ?? null, p_momento: c.momento,
      p_carta: c.carta, p_fotos: fotos, p_voz: voz, p_voz_segundos: c.voz ? Math.max(1, Math.round(c.voz.segundos)) : null, p_cancion: c.cancion || null,
    };
  } catch (e) {
    await limpiar();
    throw e;
  }
  const { data, error } = await supabase.rpc('sellar_capsula', argumentos).select(CAMPOS).maybeSingle();
  if (data) { avisar('capsula', id); return data as Capsula; }
  // Pudo guardarse aunque la respuesta se perdiera: solo se borran los archivos si se confirma que no existe.
  const { data: guardada, error: sinRespuesta } = await supabase.from('capsulas').select(CAMPOS).eq('id', id).maybeSingle();
  if (guardada) { avisar('capsula', id); return guardada as Capsula; }
  if (!sinRespuesta) await limpiar();
  throw error ?? new Error('No se guardó');
}

/** Solo borra las propias. Los archivos se buscan por carpeta porque el contenido sellado no se puede leer. */
export async function borrarCapsula(id: string) {
  const supabase = createClient();
  const { data: archivos } = await supabase.storage.from(DEPOSITO).list(id);
  const { error } = await supabase.from('capsulas').delete().eq('id', id).select('id').single();
  if (error) throw error;
  if (archivos?.length) await supabase.storage.from(DEPOSITO).remove(archivos.map(a => `${id}/${a.name}`)).catch(() => {});
}

/* ── Para elegir ── */

/** Fotos de la galería, de la más reciente a la más antigua. */
export async function traerFotos(desde: number): Promise<Elemento[]> {
  const { data, error } = await createClient().from('galeria').select('*').eq('tipo', 'foto')
    .order('fecha', { ascending: false }).order('creada', { ascending: false }).order('id').range(desde, desde + PAGINA - 1);
  if (error) throw error;
  return data;
}
export async function traerCanciones(): Promise<Pick<Cancion, 'id' | 'titulo' | 'artista'>[]> {
  const { data, error } = await createClient().from('canciones').select('id, titulo, artista').order('titulo');
  if (error) throw error;
  return data;
}

/* ── Borrador ── queda en el dispositivo hasta que la cápsula se sella. */
const clave = (yo: string) => `capsula-borrador:${yo}`;
export function leerBorrador(yo: string): Partial<Borrador> | null {
  try { return JSON.parse(localStorage.getItem(clave(yo)) ?? 'null'); } catch { return null; }
}
/** Devuelve si se pudo guardar. */
export function guardarBorrador(yo: string, borrador: Borrador | null) {
  try {
    if (borrador) localStorage.setItem(clave(yo), JSON.stringify(borrador));
    else localStorage.removeItem(clave(yo));
    return true;
  } catch { return false; }
}
