import { hoy } from './fechas';

/* Todo ocurre en el dispositivo: el servidor recibe las imágenes ya reducidas. */

const GRANDE = 1920;
/** Alcanza para la foto del frente en pantallas de alta densidad. Pesa unos 40 KB. */
const MINIATURA = 640;
const MUESTRA = 24;

export type OrigenFecha = 'foto' | 'nombre' | 'archivo';

/* ── Fecha ── */

/** «2026:12:19 18:04:11» a 2026-12-19. */
function aDia(texto: string): string | null {
  const m = /^(\d{4})\D(\d{2})\D(\d{2})/.exec(texto);
  if (!m) return null;
  const dia = `${m[1]}-${m[2]}-${m[3]}`;
  // Descarta las cámaras sin reloj y los días que no existen.
  const fecha = new Date(`${dia}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== dia) return null;
  return Number(m[1]) >= 1990 && dia <= hoy() ? dia : null;
}

/** Busca la fecha en que se tomó dentro de un bloque EXIF. */
function leerExif(v: DataView, base: number): string | null {
  const chico = v.getUint16(base) === 0x4949;
  const u16 = (p: number) => v.getUint16(p, chico);
  const u32 = (p: number) => v.getUint32(p, chico);
  const buscar = (tabla: number, marca: number) => {
    const n = u16(tabla);
    for (let i = 0; i < n; i++) {
      const p = tabla + 2 + i * 12;
      if (u16(p) === marca) return p;
    }
    return 0;
  };
  const exif = buscar(base + u32(base + 4), 0x8769);
  if (!exif) return null;
  const tabla = base + u32(exif + 8);
  for (const marca of [0x9003, 0x9004]) { // tomada, digitalizada
    const p = buscar(tabla, marca);
    if (!p) continue;
    const inicio = base + u32(p + 8);
    let texto = '';
    for (let i = 0; i < 19; i++) texto += String.fromCharCode(v.getUint8(inicio + i));
    const dia = aDia(texto);
    if (dia) return dia;
  }
  return null;
}

/** El bloque EXIF empieza con el orden de bytes y el número 42; vale para JPEG, WebP, PNG y HEIC. */
async function fechaInterna(archivo: Blob): Promise<string | null> {
  const v = new DataView(await archivo.slice(0, 512 * 1024).arrayBuffer());
  for (let i = 0; i + 8 < v.byteLength; i++) {
    const orden = v.getUint32(i);
    if (orden !== 0x49492a00 && orden !== 0x4d4d002a) continue;
    try {
      const dia = leerExif(v, i);
      if (dia) return dia;
    } catch { /* no era un bloque EXIF completo */ }
  }
  return null;
}

/** La fecha de la foto; si no la trae, la del nombre (como IMG-20261219-WA0001) y, si tampoco, la del archivo. */
export async function leerFecha(archivo: File): Promise<{ fecha: string; origen: OrigenFecha }> {
  const interna = await fechaInterna(archivo).catch(() => null);
  if (interna) return { fecha: interna, origen: 'foto' };
  const nombre = /(?:^|\D)(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})(?!\d)/.exec(archivo.name);
  const delNombre = nombre && aDia(`${nombre[1]}-${nombre[2]}-${nombre[3]}`);
  if (delNombre) return { fecha: delNombre, origen: 'nombre' };
  const d = new Date(archivo.lastModified);
  const modificado = aDia(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  return { fecha: modificado ?? hoy(), origen: 'archivo' };
}

/* ── Tamaños ── */

type Fuente = ImageBitmap | HTMLImageElement;
const medidas = (f: Fuente) => ('naturalWidth' in f ? [f.naturalWidth, f.naturalHeight] : [f.width, f.height]);

/** Respeta la orientación con la que se tomó. */
async function abrir(archivo: Blob): Promise<Fuente> {
  try { return await createImageBitmap(archivo, { imageOrientation: 'from-image' }); } catch { /* algunos formatos solo los abre <img> */ }
  const url = URL.createObjectURL(archivo);
  try {
    const imagen = new Image();
    imagen.src = url;
    await imagen.decode();
    return imagen;
  } finally { URL.revokeObjectURL(url); }
}

function reducir(fuente: Fuente, lado: number) {
  const [w, h] = medidas(fuente);
  const escala = Math.min(1, lado / Math.max(w, h));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(w * escala));
  lienzo.height = Math.max(1, Math.round(h * escala));
  const ctx = lienzo.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
  return lienzo;
}

/** WebP o, si el navegador no sabe crearlo, JPEG. */
async function exportar(lienzo: HTMLCanvasElement, calidad: number): Promise<Blob> {
  const crear = (tipo: string) => new Promise<Blob | null>(listo => lienzo.toBlob(listo, tipo, calidad));
  const webp = await crear('image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await crear('image/jpeg');
  if (!blob) throw new Error('No se pudo reducir la imagen');
  return blob;
}

export interface Reducida { miniatura: Blob; muestra: string; ancho: number; alto: number }
export interface Preparada extends Reducida { grande: Blob }

async function reducirTodo(fuente: Fuente): Promise<Reducida> {
  const [ancho, alto] = medidas(fuente);
  const mediana = reducir(fuente, MINIATURA);
  const tipo = 'image/webp';
  const chica = reducir(fuente, MUESTRA);
  let muestra = chica.toDataURL(tipo, 0.6);
  if (!muestra.startsWith(`data:${tipo}`)) muestra = chica.toDataURL('image/jpeg', 0.6);
  return { miniatura: await exportar(mediana, 0.74), muestra, ancho, alto };
}

/** Lanza un error si el navegador no puede leer la imagen. */
export async function preparar(archivo: File): Promise<Preparada> {
  const fuente = await abrir(archivo);
  try {
    const lienzo = reducir(fuente, GRANDE);
    const datos = await reducirTodo(fuente);
    return { ...datos, ancho: lienzo.width, alto: lienzo.height, grande: await exportar(lienzo, 0.84) };
  } finally { if ('close' in fuente) fuente.close(); }
}

/** Miniatura y muestra de una foto que se subió sin ellas. */
export async function reducirPublicada(url: string): Promise<Reducida> {
  const fuente = await abrir(await (await fetch(url)).blob());
  try { return await reducirTodo(fuente); } finally { if ('close' in fuente) fuente.close(); }
}
