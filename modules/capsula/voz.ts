import { FRECUENCIA, codificar } from '@/modules/musica/comprimir';
import type { Grabacion } from './types';

/** Lo más que puede durar una nota de voz, en segundos. */
export const MAX_VOZ = 180;
/** Suficiente para una voz clara: un minuto pesa menos de medio MB. */
const KBPS = 64;

export interface EnCurso {
  /** De 0 a 1. */
  volumen: () => number;
  terminar: () => Promise<Grabacion>;
  cancelar: () => void;
}

export const sePuedeGrabar = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Cada navegador graba en su propio formato y no todos leen los de los demás: se guarda siempre en MP3. */
async function aMp3(grabado: Blob, segundos: number): Promise<{ datos: Blob; segundos: number }> {
  try {
    const audio = await new OfflineAudioContext(1, 1, FRECUENCIA).decodeAudioData(await grabado.arrayBuffer());
    const datos = await codificar([audio.getChannelData(0).slice()], KBPS);
    return { datos, segundos: audio.duration };
  } catch {
    return { datos: grabado, segundos };
  }
}

/** Pide el micrófono y empieza a grabar. Lanza el error del navegador si no hay permiso. */
export async function grabar(): Promise<EnCurso> {
  const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const cerrar = () => flujo.getTracks().forEach(p => p.stop());
  try {
    const grabadora = new MediaRecorder(flujo);
    const partes: Blob[] = [];
    grabadora.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
    const contexto = new AudioContext();
    const analiza = contexto.createAnalyser();
    analiza.fftSize = 512;
    contexto.createMediaStreamSource(flujo).connect(analiza);
    const muestras = new Float32Array(analiza.fftSize);
    const inicio = performance.now();
    // Por partes, para no perder lo grabado si el sistema corta el micrófono.
    grabadora.start(1000);
    const detener = () => new Promise<void>(listo => {
      const fin = () => { cerrar(); void contexto.close(); listo(); };
      if (grabadora.state === 'inactive') { fin(); return; }
      grabadora.onstop = fin;
      grabadora.stop();
    });
    return {
      volumen() {
        analiza.getFloatTimeDomainData(muestras);
        return Math.min(1, Math.sqrt(muestras.reduce((s, m) => s + m * m, 0) / muestras.length) * 6);
      },
      async terminar() {
        const duro = (performance.now() - inicio) / 1000;
        await detener();
        const { datos, segundos } = await aMp3(new Blob(partes, { type: grabadora.mimeType || 'audio/webm' }), duro);
        return { datos, segundos, url: URL.createObjectURL(datos) };
      },
      cancelar: () => void detener(),
    };
  } catch (e) {
    cerrar();
    throw e;
  }
}
