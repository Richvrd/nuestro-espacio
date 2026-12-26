import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, NoBlending, NormalBlending, PlaneGeometry,
  RepeatWrapping, Scene, ShaderMaterial, Vector3, WebGLRenderer, WebGLRenderTarget, OrthographicCamera,
} from 'three';
import { PANTALLA_VERT } from './sombreadores';

export type Uniformes = ShaderMaterial['uniforms'];

export function rgb(hex: number) {
  return new Vector3((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

/* Las dos caras: al medir la altura hacia abajo, los planos quedan de espaldas. */

/** Material de luz: se suma a lo que hay detrás. */
export function luz(vertexShader: string, fragmentShader: string, uniforms: Uniformes) {
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, side: DoubleSide, depthTest: false, depthWrite: false, blending: AdditiveBlending,
  });
}

/** Material que tapa lo que hay detrás. El color sale multiplicado por su opacidad. */
export function cuerpo(vertexShader: string, fragmentShader: string, uniforms: Uniformes) {
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, side: DoubleSide, depthTest: false, depthWrite: false, blending: NormalBlending, premultipliedAlpha: true,
  });
}

export function geometria(atributos: Record<string, [Float32Array, number]>) {
  const geo = new BufferGeometry();
  for (const [nombre, [datos, paso]] of Object.entries(atributos)) {
    geo.setAttribute(nombre, new BufferAttribute(datos, paso));
  }
  return geo;
}

export const PLANO = () => new PlaneGeometry(2, 2);

/** Pinta un sombreador costoso una sola vez; después solo se lee la textura. */
export function hornear(renderer: WebGLRenderer, fragmentShader: string, ancho: number, alto: number, uniforms: Uniformes = {}) {
  const destino = new WebGLRenderTarget(ancho, alto, { depthBuffer: false });
  destino.texture.wrapS = destino.texture.wrapT = RepeatWrapping;
  const material = new ShaderMaterial({ vertexShader: PANTALLA_VERT, fragmentShader, uniforms, blending: NoBlending, depthTest: false });
  const plano = PLANO();
  const malla = new Mesh(plano, material);
  malla.frustumCulled = false;
  const escena = new Scene();
  escena.add(malla);
  renderer.setRenderTarget(destino);
  renderer.render(escena, new OrthographicCamera());
  renderer.setRenderTarget(null);
  material.dispose();
  plano.dispose();
  return destino;
}
