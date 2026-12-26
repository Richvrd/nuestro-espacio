import {
  Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Points, RepeatWrapping, Scene,
  ShaderMaterial, Vector2, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { geometria, luz, rgb } from './base';
import {
  DESTELLOS_FRAG, DESTELLOS_VERT, ESTRELLAS_FRAG, ESTRELLAS_VERT, FONDO_FRAG, FRANJA,
  FUGACES_FRAG, FUGACES_VERT, NEBULOSA_FRAG, PANTALLA_VERT,
} from './sombreadores';

/* Temperaturas reales de estrellas, de azul a naranja, según su frecuencia a simple vista. */
const TEMPERATURAS = [0xa9c4ff, 0xc4d6ff, 0xe3ebff, 0xffffff, 0xfff6ea, 0xffe6c4, 0xffcf9b, 0xffb27a].map(rgb);

function crearEstrellas(cantidad: number) {
  const lugar = new Float32Array(cantidad * 3);
  const color = new Float32Array(cantidad * 3);
  const rasgos = new Float32Array(cantidad * 3);
  for (let i = 0; i < cantidad; i++) {
    const x = Math.random();
    let y = Math.random();
    if (i % 5 < 2) {
      const campana = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
      y = FRANJA.base + FRANJA.onda * Math.sin(x * Math.PI * 2) + campana * 0.24;
    }
    // Pocas brillantes y muchas tenues, como en el cielo.
    const magnitud = i < cantidad * 0.008 ? 0.7 + Math.random() * 0.3 : Math.random() ** 5 * 0.54;
    lugar.set([x, y - Math.floor(y), Math.random() ** 2], i * 3);
    TEMPERATURAS[Math.floor(Math.random() * TEMPERATURAS.length)].toArray(color, i * 3);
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
  return geometria({ position: [new Float32Array(puntos), 3] }, indices);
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

  // La nebulosa se dibuja una vez; después solo se lee la textura.
  const textura = new WebGLRenderTarget(movil ? 512 : 1024, movil ? 512 : 1024, { depthBuffer: false });
  textura.texture.wrapS = textura.texture.wrapT = RepeatWrapping;
  const plano = new PlaneGeometry(1, 1);
  const previa = new Scene();
  const pintura = new ShaderMaterial({ vertexShader: PANTALLA_VERT, fragmentShader: NEBULOSA_FRAG, blending: NoBlending, depthTest: false });
  const lienzo = new Mesh(plano, pintura);
  lienzo.frustumCulled = false;
  previa.add(lienzo);
  renderer.setRenderTarget(textura);
  renderer.render(previa, new OrthographicCamera());
  renderer.setRenderTarget(null);
  pintura.dispose();

  const nebulosa = new Mesh(plano, new ShaderMaterial({
    vertexShader: PANTALLA_VERT, fragmentShader: FONDO_FRAG, blending: NoBlending, depthTest: false, depthWrite: false,
    uniforms: { uMapa: { value: textura.texture }, uDesvio, uAspecto, uBrillo },
  }));
  const estrellas = new Points(
    crearEstrellas(movil ? 1100 : 2600),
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
    uTiempo, uPixel, uBrillo, uLluvia, uDesvio,
    ajustar(ancho: number, alto: number) {
      uTamano.value.set(ancho, alto);
      // Proporción del trozo de cielo visible, para que no se estire.
      const mayor = Math.max(ancho, alto);
      uAspecto.value.set(ancho / mayor, alto / mayor);
    },
    destruir: () => textura.dispose(),
  };
}
