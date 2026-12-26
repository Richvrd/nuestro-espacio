import { Mp3Encoder } from '@breezystack/lamejs';

/** Muestras por vuelta: un múltiplo del cuadro de MP3 (1152). */
const TRAMO = 1152 * 40;

function aEnteros(f: Float32Array) {
  const s = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) s[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
  return s;
}

self.onmessage = ({ data }: MessageEvent<{ canales: Float32Array[]; frecuencia: number; kbps: number }>) => {
  const { canales: [izq, der], frecuencia, kbps } = data;
  const codificador = new Mp3Encoder(der ? 2 : 1, frecuencia, kbps);
  const partes: BlobPart[] = [];
  for (let i = 0; i < izq.length; i += TRAMO) {
    const a = aEnteros(izq.subarray(i, i + TRAMO));
    partes.push(new Uint8Array(codificador.encodeBuffer(a, der && aEnteros(der.subarray(i, i + TRAMO)))));
    self.postMessage({ parte: Math.min(1, (i + TRAMO) / izq.length) });
  }
  partes.push(new Uint8Array(codificador.flush()));
  self.postMessage({ listo: new Blob(partes, { type: 'audio/mpeg' }) });
};
