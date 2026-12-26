import { Mesh, NoBlending, Points, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import { PLANO, geometria, hornear, luz, rgb } from './base';
import {
  DESTELLOS_FRAG, DESTELLOS_VERT, ESTRELLAS_FRAG, ESTRELLAS_VERT, FONDO_FRAG,
  FUGACES_FRAG, FUGACES_VERT, NEBULOSA_FRAG, PANTALLA_VERT,
} from './sombreadores';

/* Marfil, rosa y dorado, con unas pocas estrellas frías como en el cielo real. */
const TONOS = [0xfff0de, 0xfffaf4, 0xffd6be, 0xffe2b0, 0xfff6ea, 0xd6e8ec].map(rgb);

function crearEstrellas(cantidad: number) {
  const lugar = new Float32Array(cantidad * 3);
  const color = new Float32Array(cantidad * 3);
  const rasgos = new Float32Array(cantidad * 3);
  for (let i = 0; i < cantidad; i++) {
    // Pocas brillantes y muchas tenues.
    const magnitud = i < cantidad * 0.008 ? 0.7 + Math.random() * 0.3 : Math.random() ** 5 * 0.54;
    lugar.set([Math.random(), Math.random(), Math.random() ** 2], i * 3);
    TONOS[Math.floor(Math.random() * TONOS.length)].toArray(color, i * 3);
    rasgos.set([magnitud, 0.6 + Math.random() * 3.2, Math.random()], i * 3);
  }
  return geometria({ position: [lugar, 3], color: [color, 3], rasgos: [rasgos, 3] });
}

function crearFugaces(cantidad: number) {
  const puntos: number[] = [];
  const indices: number[] = [];
  for (let n = 0; n < cantidad; n++) {
    puntos.push(0, -1, n, 1.04, -1, n, 1.04, 1, n, 0, 1, n);
    indices.push(...[0, 1, 2, 0, 2, 3].map(i => i + n * 4));
  }
  const geo = geometria({ position: [new Float32Array(puntos), 3] });
  geo.setIndex(indices);
  return geo;
}

/** Nebulosa, estrellas, destellos y estrellas fugaces. */
export function crearFondo(renderer: WebGLRenderer, escena: Scene, movil: boolean, quieto: boolean) {
  const uTiempo = { value: 0 };
  const uPixel = { value: 1 };
  const uBrillo = { value: 0 };
  const uLluvia = { value: 0 };
  const uDesvio = { value: new Vector2() };
  const uAspecto = { value: new Vector2(1, 1) };
  const uTamano = { value: new Vector2(1, 1) };
  const uFoco = { value: new Vector4(0, 0, 1, 1) };
  const uFoco2 = { value: new Vector3(0, 0, 1) };
  const uFuerza = { value: 0.3 };

  const lado = movil ? 512 : 1024;
  const mapa = hornear(renderer, NEBULOSA_FRAG, lado, lado, { uCeldas: { value: movil ? 3 : 4 } });
  const nebulosa = new Mesh(PLANO(), new ShaderMaterial({
    vertexShader: PANTALLA_VERT, fragmentShader: FONDO_FRAG, blending: NoBlending, depthTest: false, depthWrite: false,
    uniforms: { uMapa: { value: mapa.texture }, uDesvio, uAspecto, uTamano, uBrillo, uFoco, uFoco2, uFuerza },
  }));
  const estrellas = new Points(
    crearEstrellas(movil ? 1000 : 2300),
    luz(ESTRELLAS_VERT, ESTRELLAS_FRAG, { uDesvio, uAspecto, uTiempo, uPixel, uBrillo }),
  );
  const destellos = new Points(
    geometria({ position: [new Float32Array([0, 1, 2, 3].flatMap(n => [n, 0, 0])), 3] }),
    luz(DESTELLOS_VERT, DESTELLOS_FRAG, { uTiempo, uPixel }),
  );
  const fugaces = new Mesh(crearFugaces(12), luz(FUGACES_VERT, FUGACES_FRAG, { uTiempo, uLluvia, uTamano }));
  destellos.visible = fugaces.visible = !quieto;

  [nebulosa, estrellas, destellos, fugaces].forEach((objeto, i) => {
    objeto.frustumCulled = false;
    objeto.renderOrder = i;
    escena.add(objeto);
  });

  return {
    uTiempo, uPixel, uBrillo, uLluvia, uDesvio, uTamano, uFoco, uFoco2, uFuerza,
    ajustar(ancho: number, alto: number) {
      uTamano.value.set(ancho, alto);
      // Proporción del trozo de cielo visible, para que no se estire.
      const mayor = Math.max(ancho, alto);
      uAspecto.value.set(ancho / mayor, alto / mayor);
    },
    destruir: () => mapa.dispose(),
  };
}
