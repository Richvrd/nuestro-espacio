import {
  AddEquation, BufferGeometry, CanvasTexture, CustomBlending, DoubleSide, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Texture,
} from 'three';
import type { Uniformes } from '@/modules/cielo/base';
import type { FotoMes } from './types';

/** El color sale multiplicado por su opacidad: con opacidad 0 solo suma luz. */
export function sumar(vertexShader: string, fragmentShader: string, uniforms: Uniformes) {
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, side: DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
}

/** Papel de sección cuadrada y suave, abierto abajo y cerrado arriba como un globo. Mide 1 de alto. */
export function geometriaFarol(vueltas: number, alturas: number) {
  const puntos: number[] = [];
  const indices: number[] = [];
  const suavizar = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v));
  for (let j = 0; j <= alturas; j++) {
    const f = j / alturas;
    let ancho = 0.8 + 0.2 * Math.sin(Math.min(1, f * 1.15) * 2);
    if (f > 0.8) ancho *= Math.sqrt(Math.max(0, 1 - ((f - 0.8) / 0.2) ** 2));
    for (let k = 0; k <= vueltas; k++) {
      const a = (k / vueltas) * Math.PI * 2;
      puntos.push(suavizar(Math.cos(a)) * 0.31 * ancho, f - 0.5, suavizar(Math.sin(a)) * 0.31 * ancho);
      if (j < alturas && k < vueltas) {
        const p = j * (vueltas + 1) + k, q = p + vueltas + 1;
        indices.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(puntos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface FotoCargada { textura: Texture; aspecto: number; real: number }

/* Muy apaisadas o muy altas se recortan. */
const ANGOSTA = 0.75;
const ANCHA = 1.34;

/** Cuánto de la imagen se usa para llenar un marco sin deformarla. */
export function recorte(real: number, marco: number): [number, number] {
  return real > marco ? [marco / real, 1] : [1, real / marco];
}

/** La foto reducida por el servidor de imágenes, que también evita problemas de permisos entre dominios. */
export function direccion({ url, miniatura }: FotoMes, ancho: number) {
  if (miniatura && ancho === 640) return miniatura;
  const fuente = miniatura && ancho < 640 ? miniatura : url;
  const origen = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return origen && fuente.startsWith(`${origen}/`) ? `/_next/image?url=${encodeURIComponent(fuente)}&w=${ancho}&q=75` : fuente;
}

async function abrirFoto(src: string) {
  const imagen = new Image();
  imagen.crossOrigin = 'anonymous';
  imagen.decoding = 'async';
  imagen.src = src;
  try { await imagen.decode(); } catch { return null; }
  return imagen;
}

/** Devuelve null si la foto no se puede leer: el evento sigue sin ella. */
export async function cargarFoto(foto: FotoMes, ancho: number): Promise<FotoCargada | null> {
  // Si el servidor de imágenes falla o agota su cupo, sirve el archivo guardado.
  const imagen = await abrirFoto(direccion(foto, ancho)) ?? await abrirFoto(foto.miniatura ?? foto.url);
  if (!imagen) return null;
  const textura = new Texture(imagen);
  textura.minFilter = LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.anisotropy = 4;
  textura.needsUpdate = true;
  const real = imagen.naturalWidth / imagen.naturalHeight;
  return { textura, real, aspecto: Math.max(ANGOSTA, Math.min(ANCHA, real)) };
}

export interface Letras {
  textura: CanvasTexture;
  /** Tamaño en píxeles de pantalla. */
  ancho: number;
  alto: number;
  /** Puntos dentro del trazo, medidos desde el centro. */
  puntos: [number, number][];
}

/** Escribe las líneas con la firma del sitio. La primera línea se apoya a "tamano * 1.1" del borde de arriba. */
export function escribir(lineas: string[], tamano: number, familia: string, densidad: number): Letras {
  const lienzo = document.createElement('canvas');
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })!;
  const fuente = `${tamano}px ${familia}`;
  ctx.font = fuente;
  const ancho = Math.ceil(Math.max(...lineas.map(l => ctx.measureText(l).width)) + tamano * 1.2);
  const alto = Math.ceil(tamano * (1.85 + 0.92 * (lineas.length - 1)));
  // Cambiar el tamaño del lienzo borra los estilos: se ponen en cada pasada.
  const pintar = (escala: number, estilo: () => void) => {
    lienzo.width = Math.ceil(ancho * escala);
    lienzo.height = Math.ceil(alto * escala);
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.font = fuente;
    ctx.textAlign = 'center';
    estilo();
    lineas.forEach((l, i) => ctx.fillText(l, ancho / 2, tamano * (1.1 + 0.92 * i)));
  };

  pintar(1, () => {});
  const puntos: [number, number][] = [];
  const { data, width, height } = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 128) puntos.push([x - ancho / 2, y - alto / 2]);
  }

  const tono = ctx.createLinearGradient(tamano * 0.5, 0, ancho - tamano * 0.5, 0);
  ([[0, '#f6cfc2'], [0.35, '#fff3e0'], [0.7, '#f7dcb2'], [1, '#eebd9c']] as const).forEach(([en, color]) => tono.addColorStop(en, color));
  pintar(densidad, () => {
    ctx.fillStyle = tono;
    ctx.shadowColor = 'rgba(255,176,140,0.55)';
    ctx.shadowBlur = tamano * 0.2 * densidad;
  });

  const textura = new CanvasTexture(lienzo);
  textura.flipY = false;
  textura.premultiplyAlpha = true;
  textura.generateMipmaps = false;
  textura.minFilter = LinearFilter;
  return { textura, ancho, alto, puntos };
}
