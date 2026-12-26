import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from 'three';

export const VUELTA = Math.PI * 2;

export function rgb(hex: number) {
  return new Vector3((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

/** Material de luz: se suma a lo que hay detrás y no usa profundidad. */
export function luz(vertexShader: string, fragmentShader: string, uniforms: ShaderMaterial['uniforms']) {
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
  });
}

export function geometria(atributos: Record<string, [Float32Array, number]>, indices?: number[]) {
  const geo = new BufferGeometry();
  for (const [nombre, [datos, paso]] of Object.entries(atributos)) {
    geo.setAttribute(nombre, new BufferAttribute(datos, paso));
  }
  if (indices) geo.setIndex(indices);
  return geo;
}
