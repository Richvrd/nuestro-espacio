import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Texture } from 'three';
import { descargar } from '@/modules/galeria/imagenes';
import { imagenTmdb } from './afiche';
import type { Titulo } from './types';

type Color = [number, number, number];
export interface Afiche {
  textura: Texture;
  /** El color de su cola. */
  tono: Color;
  /** De 0 a 1: cuánto se ve la imagen que llegó. */
  lista: number;
  propia: boolean;
  uso: number;
}
const ORO: Color = [1, 0.79, 0.55];

/** El color que más se siente en la imagen, llevado hacia el dorado para que combine con el cielo. */
function colorDe(imagen: HTMLImageElement): Color {
  const lienzo = document.createElement('canvas');
  lienzo.width = 12; lienzo.height = 18;
  const pincel = lienzo.getContext('2d', { willReadFrequently: true })!;
  pincel.drawImage(imagen, 0, 0, 12, 18);
  const { data } = pincel.getImageData(0, 0, 12, 18);
  const suma = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    const mayor = Math.max(data[i], data[i + 1], data[i + 2]), menor = Math.min(data[i], data[i + 1], data[i + 2]);
    const peso = ((mayor - menor) / 255) ** 1.5 * (mayor / 255) + 0.002;
    for (let k = 0; k < 3; k++) suma[k] += data[i + k] * peso;
  }
  const mayor = Math.max(...suma) || 1;
  return suma.map((v, k) => (v / mayor) * 0.62 + ORO[k] * 0.38) as Color;
}

/** Afiche de respaldo: el título escrito, para los que no tienen imagen o mientras llega. */
function escribir(titulo: string) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 300; lienzo.height = 450;
  const p = lienzo.getContext('2d')!;
  const fondo = p.createLinearGradient(0, 0, 120, 450);
  fondo.addColorStop(0, '#4b2c33'); fondo.addColorStop(1, '#1a131d');
  p.fillStyle = fondo; p.fillRect(0, 0, 300, 450);
  p.fillStyle = '#fdebd6'; p.textAlign = 'center';
  p.font = `500 34px ${getComputedStyle(document.documentElement).getPropertyValue('--fuente-titulo') || 'serif'}`;
  const lineas: string[] = [];
  for (const palabra of titulo.split(/\s+/)) {
    const junta = lineas.length ? `${lineas.at(-1)} ${palabra}` : palabra;
    if (lineas.length && p.measureText(junta).width <= 240) lineas[lineas.length - 1] = junta;
    else lineas.push(palabra);
  }
  const visibles = lineas.slice(0, 7);
  visibles.forEach((l, i) => p.fillText(l, 150, 236 + (i - (visibles.length - 1) / 2) * 40, 250));
  return new CanvasTexture(lienzo);
}

/** Guarda los afiches usados hace poco y suelta el resto. */
export function crearAfiches(ancho: 342 | 500, limite: number) {
  const guardados = new Map<string, Afiche>();
  let cuadro = 0, destruido = false;
  return {
    pedir(t: Titulo): Afiche {
      const clave = `${t.id}|${t.afiche}`;
      let a = guardados.get(clave);
      if (!a) {
        const nuevo: Afiche = { textura: escribir(t.titulo), tono: [...ORO], lista: t.afiche ? 0 : 1, propia: false, uso: cuadro };
        a = nuevo;
        guardados.set(clave, nuevo);
        if (t.afiche) descargar(imagenTmdb(t.afiche, ancho)).then(imagen => {
          if (destruido || guardados.get(clave) !== nuevo) return;
          const textura = new Texture(imagen);
          textura.minFilter = LinearMipmapLinearFilter; textura.magFilter = LinearFilter; textura.anisotropy = 4;
          textura.needsUpdate = true;
          nuevo.textura.dispose();
          Object.assign(nuevo, { textura, tono: colorDe(imagen), propia: true });
        }, () => { nuevo.propia = true; });
      }
      a.uso = cuadro;
      return a;
    },
    /** Una vez por cuadro. */
    ordenar() {
      cuadro++;
      if (guardados.size <= limite) return;
      const viejos = [...guardados].filter(([, a]) => a.uso < cuadro - 60).sort((a, b) => a[1].uso - b[1].uso);
      for (const [clave, a] of viejos.slice(0, guardados.size - limite)) { a.textura.dispose(); guardados.delete(clave); }
    },
    destruir() {
      destruido = true;
      guardados.forEach(a => a.textura.dispose());
      guardados.clear();
    },
  };
}
