import { FRECUENCIA } from '@/modules/musica/comprimir';

const BARRAS = 160;

/** El volumen de la canción a lo largo del tiempo, de 0 a 100. Null si el navegador no pudo leerla. */
export async function leerOnda(archivo: Blob): Promise<number[] | null> {
  try {
    const muestras = (await new OfflineAudioContext(1, 1, FRECUENCIA).decodeAudioData(await archivo.arrayBuffer())).getChannelData(0);
    const tramo = muestras.length / BARRAS;
    const fuerza = Array.from({ length: BARRAS }, (_, i) => {
      let suma = 0, n = 0;
      // Una de cada ocho muestras basta para el dibujo.
      for (let j = Math.floor(i * tramo); j < (i + 1) * tramo; j += 8) { suma += (muestras[j] ?? 0) ** 2; n++; }
      return Math.sqrt(suma / Math.max(1, n));
    });
    const mayor = Math.max(...fuerza);
    return mayor > 0 ? fuerza.map(f => Math.round((f / mayor) * 100)) : null;
  } catch { return null; }
}
