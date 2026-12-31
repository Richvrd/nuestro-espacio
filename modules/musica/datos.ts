import { createClient } from '@/lib/supabase/client';
import type { Cancion } from './types';

const DEPOSITO = 'canciones';
const CAMPOS = 'id, titulo, artista, archivo, segundos';
const SEMANA = 7 * 24 * 3600;
const DIA = 24 * 3600 * 1000;
const GUARDADOS = 'musica-enlaces';

/** Las más antiguas primero, como en un disco. */
export async function listar(): Promise<Cancion[]> {
  const { data, error } = await createClient().from('canciones').select(CAMPOS).order('creada_en').order('id');
  if (error) throw error;
  return data;
}

type Enlaces = Record<string, { url: string; vence: number }>;

function leerEnlaces(): Enlaces {
  try { return JSON.parse(localStorage.getItem(GUARDADOS) ?? '{}'); } catch { return {}; }
}

/**
 * Direcciones temporales de los archivos. Se guardan en el equipo y se reutilizan una semana:
 * con la misma dirección, el navegador no vuelve a descargar lo que ya escuchó.
 */
export async function enlazar(archivos: string[], renovar = false): Promise<Record<string, string>> {
  const antes = leerEnlaces();
  const enlaces: Enlaces = {};
  for (const a of archivos) if (!renovar && antes[a]?.vence > Date.now() + DIA) enlaces[a] = antes[a];
  const faltan = archivos.filter(a => !enlaces[a]);
  if (faltan.length) {
    const { data, error } = await createClient().storage.from(DEPOSITO).createSignedUrls(faltan, SEMANA);
    if (error) throw error;
    const vence = Date.now() + SEMANA * 1000;
    for (const { path, signedUrl } of data) if (path && signedUrl) enlaces[path] = { url: signedUrl, vence };
    try { localStorage.setItem(GUARDADOS, JSON.stringify({ ...(renovar ? antes : {}), ...enlaces })); } catch {}
  }
  return Object.fromEntries(Object.entries(enlaces).map(([a, e]) => [a, e.url]));
}

/** Al cerrar sesión no deben quedar direcciones en el equipo. */
export function olvidarEnlaces() {
  try { localStorage.removeItem(GUARDADOS); } catch {}
}

/** Sube con XMLHttpRequest porque es la única forma de conocer el avance. */
export async function subirArchivo(datos: Blob, archivo: string, tipo: string, senal: AbortSignal, alAvanzar: (parte: number) => void, deposito = DEPOSITO) {
  const { data: { session } } = await createClient().auth.getSession();
  if (!session) throw new Error('Sin sesión');
  senal.throwIfAborted();
  await new Promise<void>((listo, falla) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${deposito}/${archivo}`);
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('Content-Type', tipo);
    xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
    xhr.upload.onprogress = e => { if (e.lengthComputable) alAvanzar(e.loaded / e.total); };
    xhr.onload = () => (xhr.status < 300 ? listo() : falla(new Error(xhr.responseText)));
    xhr.onerror = () => falla(new Error('Sin conexión'));
    xhr.onabort = () => falla(new DOMException('Cancelada', 'AbortError'));
    senal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(datos);
  });
}

export async function borrarArchivo(archivo: string) {
  await createClient().storage.from(DEPOSITO).remove([archivo]);
}

export async function guardar(cancion: Omit<Cancion, 'id'>): Promise<Cancion> {
  const { data, error } = await createClient().from('canciones').insert(cancion).select(CAMPOS).single();
  if (error) throw error;
  return data;
}

export async function quitar(cancion: Cancion) {
  const { error } = await createClient().from('canciones').delete().eq('id', cancion.id);
  if (error) throw error;
  await borrarArchivo(cancion.archivo);
}

/** Para el resumen del aniversario. Si no se puede anotar, la música sigue igual. */
export async function anotarReproduccion(cancion: string) {
  try { await createClient().from('reproducciones').insert({ cancion_id: cancion }); } catch {}
}
