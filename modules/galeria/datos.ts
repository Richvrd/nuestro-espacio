import { createClient } from '@/lib/supabase/client';
import { consultarAlbum, consultarElementos, consultarMeses } from './consulta';
import { type Preparada, reducirPublicada } from './preparar';
import type { Album, Elemento, Filtro, Mes } from './types';

const DEPOSITO = 'photos';

/* ── Lectura ── */

export const traerMeses = (filtro: Filtro, busca: string): Promise<Mes[]> => consultarMeses(createClient(), filtro, busca);
export const traerElementos = (mes: string, desde: number, filtro: Filtro, busca: string) => consultarElementos(createClient(), mes, desde, filtro, busca);
export const traerAlbum = (album: string, desde: number) => consultarAlbum(createClient(), album, desde);

/** Un solo elemento, por ejemplo un álbum del que solo se conoce el identificador. */
export async function traerUno(tipo: Elemento['tipo'], id: string): Promise<Elemento | null> {
  const { data, error } = await createClient().from('galeria').select('*').eq('tipo', tipo).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function traerAlbumes(): Promise<Album[]> {
  const { data, error } = await createClient().from('albums').select('id, title').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

/* ── Archivos ── */

const direccion = (archivo: string) => createClient().storage.from(DEPOSITO).getPublicUrl(archivo).data.publicUrl;
const archivoDe = (url: string) => decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');

/** Sube con XMLHttpRequest porque es la única forma de conocer el avance. */
async function subirArchivo(datos: Blob, archivo: string, senal?: AbortSignal, alAvanzar?: (parte: number) => void) {
  const { data: { session } } = await createClient().auth.getSession();
  if (!session) throw new Error('Sin sesión');
  senal?.throwIfAborted();
  await new Promise<void>((listo, falla) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${DEPOSITO}/${archivo}`);
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('Content-Type', datos.type);
    // Un archivo nunca cambia: el navegador puede guardarlo un año.
    xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
    xhr.upload.onprogress = e => { if (e.lengthComputable) alAvanzar?.(e.loaded / e.total); };
    xhr.onload = () => (xhr.status < 300 ? listo() : falla(new Error(xhr.responseText)));
    xhr.onerror = () => falla(new Error('Sin conexión'));
    xhr.onabort = () => falla(new DOMException('Cancelada', 'AbortError'));
    senal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(datos);
  });
}

const borrarArchivos = (archivos: string[]) =>
  archivos.length ? createClient().storage.from(DEPOSITO).remove(archivos) : null;

const extension = (b: Blob) => (b.type === 'image/webp' ? 'webp' : 'jpg');

/* ── Fotos ── */

export interface DatosFoto { titulo: string; descripcion: string; fecha: string; album_id: string | null }

/** Sube los dos tamaños, guarda la foto y devuelve su identificador. Si algo falla, no deja archivos sueltos. */
export async function publicarFoto(p: Preparada, datos: DatosFoto, senal: AbortSignal, alAvanzar: (parte: number) => void): Promise<string> {
  const nombre = crypto.randomUUID();
  const grande = `${nombre}.${extension(p.grande)}`;
  const chica = `${nombre}-m.${extension(p.miniatura)}`;
  const chicaPesa = p.miniatura.size / (p.miniatura.size + p.grande.size);
  try {
    await subirArchivo(p.miniatura, chica, senal, a => alAvanzar(a * chicaPesa));
    await subirArchivo(p.grande, grande, senal, a => alAvanzar(chicaPesa + a * (1 - chicaPesa)));
    const { data, error } = await createClient().from('photos').insert({
      url: direccion(grande), miniatura: direccion(chica), muestra: p.muestra, ancho: p.ancho, alto: p.alto,
      title: datos.titulo.trim(), caption: datos.descripcion.trim(), tomada_en: datos.fecha, album_id: datos.album_id,
      // La galería anterior muestra este texto tal cual.
      date: new Date(`${datos.fecha}T00:00:00Z`).toLocaleDateString('es-CL', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
    }).select('id').single();
    if (error) throw error;
    return data.id;
  } catch (e) {
    await Promise.resolve(borrarArchivos([grande, chica])).catch(() => {});
    throw e;
  }
}

export async function corregirFoto(id: string, { titulo, descripcion, fecha }: Omit<DatosFoto, 'album_id'>) {
  const { error } = await createClient().from('photos')
    .update({ title: titulo.trim(), caption: descripcion.trim(), tomada_en: fecha }).eq('id', id);
  if (error) throw error;
}

export async function marcarEspecial(id: string, especial: boolean) {
  const { error } = await createClient().from('photos').update({ is_special: especial }).eq('id', id);
  if (error) throw error;
}

export async function borrarFoto(foto: Elemento) {
  const { error } = await createClient().from('photos').delete().eq('id', foto.id);
  if (error) throw error;
  await borrarArchivos([foto.url, foto.miniatura].filter(u => u !== null).map(archivoDe));
  if (foto.album_id) await quitarSiQuedoVacio(foto.album_id);
}

/** Una foto que se subió desde la galería anterior: se le crean miniatura, muestra y medidas. */
export async function completarFoto(foto: Elemento): Promise<Partial<Elemento>> {
  const r = await reducirPublicada(foto.url);
  const archivo = `${crypto.randomUUID()}-m.${extension(r.miniatura)}`;
  await subirArchivo(r.miniatura, archivo);
  const cambios = { miniatura: direccion(archivo), muestra: r.muestra, ancho: r.ancho, alto: r.alto };
  // Si la otra persona la completó al mismo tiempo, vale la primera.
  const { data, error } = await createClient().from('photos').update(cambios).eq('id', foto.id).is('miniatura', null).select('id');
  if (error || !data.length) {
    await borrarArchivos([archivo]);
    if (error) throw error;
    return {};
  }
  return cambios;
}

/* ── Álbumes ── */

export async function crearAlbum(titulo: string): Promise<string> {
  const { data, error } = await createClient().from('albums').insert({ title: titulo.trim(), caption: '' }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function corregirAlbum(id: string, titulo: string, descripcion: string) {
  const { error } = await createClient().from('albums').update({ title: titulo.trim(), caption: descripcion.trim() }).eq('id', id);
  if (error) throw error;
}

export async function elegirPortada(album: string, foto: string) {
  const { error } = await createClient().from('albums').update({ portada_id: foto }).eq('id', album);
  if (error) throw error;
}

export async function quitarSiQuedoVacio(album: string) {
  const supabase = createClient();
  const { count, error } = await supabase.from('photos').select('id', { count: 'exact', head: true }).eq('album_id', album);
  if (!error && count === 0) await supabase.from('albums').delete().eq('id', album);
}

export async function moverFoto(foto: Elemento, album: string | null) {
  const { error } = await createClient().from('photos').update({ album_id: album }).eq('id', foto.id);
  if (error) throw error;
  if (foto.album_id && foto.album_id !== album) await quitarSiQuedoVacio(foto.album_id);
}

/** Con "conFotos" también se borran sus fotos; sin él, vuelven sueltas a sus meses. */
export async function borrarAlbum(id: string, conFotos: boolean) {
  const supabase = createClient();
  let archivos: string[] = [];
  if (conFotos) {
    const { data, error } = await supabase.from('photos').select('url, miniatura').eq('album_id', id);
    if (error) throw error;
    archivos = data.flatMap(f => [f.url, f.miniatura]).filter(u => u !== null).map(archivoDe);
  } else {
    const { error } = await supabase.from('photos').update({ album_id: null }).eq('album_id', id);
    if (error) throw error;
  }
  // Las fotos que quedan en el álbum se borran con él.
  const { error } = await supabase.from('albums').delete().eq('id', id);
  if (error) throw error;
  await borrarArchivos(archivos);
}
