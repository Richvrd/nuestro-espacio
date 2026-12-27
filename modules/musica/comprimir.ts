/** Calidad final de las canciones pesadas. */
const KBPS = 128;
/** Desde aquí vale la pena comprimir. Las más ligeras perderían calidad sin ganar casi nada. */
const PESADA = 160;
/** Más larga que esto, un celular podría quedarse sin memoria al decodificarla. */
const LARGA = 15 * 60;
export const FRECUENCIA = 44100;

export interface Preparada { datos: Blob; tipo: string; extension: string; segundos: number }

function leerDuracion(archivo: Blob): Promise<number> {
  return new Promise((listo, falla) => {
    const audio = new Audio();
    const url = URL.createObjectURL(archivo);
    const terminar = (fin: () => void) => { URL.revokeObjectURL(url); fin(); };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => terminar(() => (Number.isFinite(audio.duration) && audio.duration > 0 ? listo(audio.duration) : falla(new Error('Sin duración'))));
    audio.onerror = () => terminar(() => falla(new Error('No es audio')));
    audio.src = url;
  });
}

/** Los MP3 suelen traer la carátula al principio. No se usa y a veces pesa varios MB; quitarla no toca el sonido. */
async function sinCaratula(archivo: Blob): Promise<Blob> {
  const b = new Uint8Array(await archivo.slice(0, 10).arrayBuffer());
  if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return archivo; // «ID3»
  const largo = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  return largo < archivo.size ? archivo.slice(largo) : archivo;
}

/** Convierte sonido sin comprimir en MP3 sin detener la página. */
export async function codificar(canales: Float32Array<ArrayBuffer>[], kbps: number, senal?: AbortSignal, alAvanzar?: (parte: number) => void): Promise<Blob> {
  const trabajador = new Worker(new URL('./comprimir.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Blob>((listo, falla) => {
      trabajador.onmessage = ({ data }) => (data.listo ? listo(data.listo) : alAvanzar?.(data.parte));
      trabajador.onerror = () => falla(new Error('No se pudo comprimir'));
      senal?.addEventListener('abort', () => falla(new DOMException('Cancelada', 'AbortError')), { once: true });
      trabajador.postMessage({ canales, frecuencia: FRECUENCIA, kbps }, canales.map(c => c.buffer));
    });
  } finally {
    trabajador.terminate();
  }
}

async function comprimir(archivo: Blob, senal: AbortSignal, alAvanzar: (parte: number) => void): Promise<Blob> {
  const audio = await new OfflineAudioContext(2, 1, FRECUENCIA).decodeAudioData(await archivo.arrayBuffer());
  senal.throwIfAborted();
  return codificar(Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, i) => audio.getChannelData(i).slice()), KBPS, senal, alAvanzar);
}

/** Deja la canción lista para subir. Solo comprime las pesadas; si algo falla, sube la original. */
export async function preparar(original: File, senal: AbortSignal, alAvanzar: (parte: number) => void): Promise<Preparada> {
  const segundos = await leerDuracion(original);
  const datos = await sinCaratula(original);
  const extension = original.name.match(/\.(\w{2,5})$/)?.[1].toLowerCase() ?? 'mp3';
  const tipo = extension === 'mp3' ? 'audio/mpeg' : original.type.startsWith('audio/') ? original.type : 'audio/mp4';
  const tal = { datos, tipo, extension, segundos: Math.max(1, Math.round(segundos)) };
  if ((datos.size * 8) / segundos / 1000 <= PESADA || segundos > LARGA) return tal;
  try {
    const ligera = await comprimir(datos, senal, alAvanzar);
    return ligera.size < datos.size * 0.85 ? { ...tal, datos: ligera, tipo: 'audio/mpeg', extension: 'mp3' } : tal;
  } catch {
    senal.throwIfAborted();
    return tal;
  }
}

/** «Título - Artista.mp3», sin lo que va entre corchetes o paréntesis. */
export function leerNombre(nombre: string): { titulo: string; artista: string } {
  const limpio = nombre.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/\s*[[(][^\])]*[\])]/g, '').trim();
  const [titulo, ...resto] = limpio.split(' - ');
  return { titulo: titulo.trim().slice(0, 120), artista: resto.join(' - ').trim().slice(0, 120) };
}
