import { DataTexture, LinearFilter, LinearMipmapLinearFilter, Texture } from 'three';
import { direccionChica } from './direccion';
import type { Elemento } from './types';

export async function descargar(url: string) {
  const imagen = new Image();
  imagen.crossOrigin = 'anonymous'; // sin esto WebGL no puede usarla
  imagen.decoding = 'async';
  imagen.src = url;
  await imagen.decode();
  return imagen;
}

export interface Imagen {
  /** Sus colores en miniatura: llega con la lista, sin esperar ninguna descarga. */
  muestra: Texture | null;
  chica: Texture | null;
  grande: Texture | null;
  /** Ancho dividido por alto de la foto. */
  real: number;
  fallo: boolean;
  /** Último cuadro en que se usó. */
  uso: number;
}

/* Muy apaisadas o muy altas se recortan dentro del anillo. */
export const aspectoDe = (real: number) => Math.max(0.7, Math.min(1.5, real));

/** Guarda las texturas usadas hace poco y suelta el resto. */
export function crearImagenes(limite: number) {
  const guardadas = new Map<string, Imagen>();
  const grandes = new Set<string>();
  let cuadro = 0;
  let destruido = false;

  function crear(imagen: HTMLImageElement, conNiveles = true) {
    const t = new Texture(imagen);
    t.generateMipmaps = conNiveles;
    t.minFilter = conNiveles ? LinearMipmapLinearFilter : LinearFilter;
    if (conNiveles) t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  const soltar = (i: Imagen) => { i.muestra?.dispose(); i.chica?.dispose(); i.grande?.dispose(); };

  // Color de respaldo para las fotos de las que no se conocen los colores.
  const neutra = new DataTexture(new Uint8Array([232, 190, 150, 255]), 1, 1);
  neutra.needsUpdate = true;

  return {
    neutra,
    /** Devuelve la imagen y, la primera vez, empieza a cargarla. */
    pedir(e: Elemento): Imagen {
      const clave = `${e.id}|${e.url}`;
      let i = guardadas.get(clave);
      if (!i) {
        const nueva: Imagen = { muestra: null, chica: null, grande: null, real: e.ancho && e.alto ? e.ancho / e.alto : 4 / 3, fallo: false, uso: cuadro };
        i = nueva;
        guardadas.set(clave, nueva);
        const vale = () => !destruido && guardadas.get(clave) === nueva;
        if (e.muestra) descargar(e.muestra).then(im => { if (vale()) nueva.muestra = crear(im, false); }, () => {});
        descargar(direccionChica(e)).then(im => {
          if (!vale()) return;
          nueva.real = im.naturalWidth / im.naturalHeight;
          nueva.chica = crear(im);
        }, () => { nueva.fallo = true; setTimeout(() => { if (guardadas.get(clave) === nueva) { soltar(nueva); guardadas.delete(clave); } }, 6000); });
      }
      i.uso = cuadro;
      return i;
    },
    /** La versión de pantalla completa. Solo se guardan las últimas tres. */
    pedirGrande(e: Elemento, i: Imagen) {
      const clave = `${e.id}|${e.url}`;
      if (grandes.has(clave)) return;
      grandes.add(clave);
      descargar(e.url).then(im => {
        if (destruido || guardadas.get(clave) !== i) { grandes.delete(clave); return; }
        i.grande = crear(im);
        for (const vieja of [...grandes].slice(0, -3)) {
          const v = guardadas.get(vieja);
          if (v?.uso === cuadro) continue;
          v?.grande?.dispose();
          if (v) v.grande = null;
          grandes.delete(vieja);
        }
      }, () => grandes.delete(clave));
    },
    /** Una vez por cuadro. */
    ordenar() {
      cuadro++;
      if (guardadas.size <= limite) return;
      const viejas = [...guardadas].filter(([, i]) => i.uso < cuadro - 60).sort((a, b) => a[1].uso - b[1].uso);
      for (const [clave, i] of viejas.slice(0, guardadas.size - limite)) { soltar(i); guardadas.delete(clave); grandes.delete(clave); }
    },
    destruir() {
      destruido = true;
      guardadas.forEach(soltar);
      guardadas.clear();
      neutra.dispose();
    },
  };
}
