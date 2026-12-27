import {
  CanvasTexture, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, PlaneGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { direccion, sumar } from './materiales';
import { FAROLITOS_FRAG, FAROLITOS_VERT, TESELA_FRAG, TESELA_VERT } from './sombreadores';
import type { FotoMes } from './types';

/** Lado del mosaico que guarda todas las fotos en una sola textura. */
const LADO = 2048;
/** Lado máximo de cada foto en el mosaico, en píxeles. */
const CASILLA = 96;

interface Opciones {
  renderer: WebGLRenderer;
  fotos: FotoMes[];
  movil: boolean;
  uTamano: { value: Vector2 };
  uTiempo: { value: number };
  /** Lugar en la galaxia, en el brazo que le toca. */
  enGalaxia: (i: number) => [number, number, number];
}

const plano = (cuantas: number, atributos: Record<string, [Float32Array, number]>) => {
  const base = new PlaneGeometry(1, 1), geo = new InstancedBufferGeometry();
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setIndex(base.getIndex());
  for (const [nombre, [datos, medida]] of Object.entries(atributos)) geo.setAttribute(nombre, new InstancedBufferAttribute(datos, medida));
  geo.instanceCount = cuantas;
  return geo;
};

async function abrir(src: string) {
  const imagen = new Image();
  imagen.crossOrigin = 'anonymous';
  imagen.decoding = 'async';
  imagen.src = src;
  try { await imagen.decode(); return imagen; } catch { return null; }
}

/**
 * Las fotos que no caben en grande. Van todas en una textura y cada grupo se dibuja de una vez,
 * así que mil fotos cuestan casi lo mismo que cien. Empiezan con su muestra de 24 píxeles, que ya
 * viene con los datos, y las primeras se cambian por una versión más nítida.
 */
export function crearPequenas({ renderer, fotos, movil, uTamano, uTiempo, enGalaxia }: Opciones) {
  const n = fotos.length;
  const columnas = Math.max(1, Math.ceil(Math.sqrt(n)));
  const casilla = Math.max(1, Math.min(CASILLA, Math.floor(LADO / columnas)));
  const nitidas = movil ? 160 : 320;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = columnas * casilla;
  const ctx = lienzo.getContext('2d')!;
  const mosaico = new CanvasTexture(lienzo);
  mosaico.flipY = false;
  mosaico.generateMipmaps = false;
  mosaico.minFilter = LinearFilter;
  const lugar = (i: number) => new Vector2((i % columnas) * casilla, Math.floor(i / columnas) * casilla);
  /** Recorta el centro de la foto para llenar su casilla. */
  const pintar = (en: CanvasRenderingContext2D, imagen: HTMLImageElement, x: number, y: number) => {
    const lado = Math.min(imagen.naturalWidth, imagen.naturalHeight);
    en.drawImage(imagen, (imagen.naturalWidth - lado) / 2, (imagen.naturalHeight - lado) / 2, lado, lado, x, y, casilla, casilla);
  };

  const uMosaico = { value: mosaico }, uCeldas = { value: columnas };
  const galaxia = { uMosaico, uCeldas, uSale: { value: -1 }, uAlfa: { value: 0 }, uLuz: { value: 1 } };
  const faroles = { uMosaico, uCeldas, uTamano, uTiempo, uPasa: { value: -1 }, uDespega: { value: 0 }, uAlfa: { value: 0 }, uRio: { value: new Vector3(1, 30, 0) } };
  const enElCielo = new Mesh(plano(0, {}), sumar(TESELA_VERT, TESELA_FRAG, galaxia));
  const farolitos = new Mesh(plano(0, {}), sumar(FAROLITOS_VERT, FAROLITOS_FRAG, faroles));
  const cambiar = (malla: Mesh, geo: InstancedBufferGeometry) => { malla.geometry.dispose(); malla.geometry = geo; };

  let destruida = false, empezo = false;
  const porSubir: { i: number; textura: CanvasTexture }[] = [];
  async function cargar(orden: number[]) {
    const deMuestra = async (cola: number[]) => {
      for (let i = cola.shift(); i !== undefined && !destruida; i = cola.shift()) {
        const imagen = await abrir(fotos[i].muestra!);
        if (imagen) { const { x, y } = lugar(i); pintar(ctx, imagen, x, y); }
      }
    };
    const conMuestra = orden.filter(i => fotos[i].muestra);
    await Promise.all(Array.from({ length: 8 }, () => deMuestra(conMuestra)));
    mosaico.needsUpdate = true;
    // Las que no tienen muestra se cargan siempre.
    const cola = [...orden.filter(i => !fotos[i].muestra), ...orden.filter(i => fotos[i].muestra).slice(0, nitidas)];
    const nitida = async () => {
      for (let i = cola.shift(); i !== undefined && !destruida; i = cola.shift()) {
        const imagen = await abrir(direccion(fotos[i], 128));
        if (!imagen || destruida) continue;
        const uno = document.createElement('canvas');
        uno.width = uno.height = casilla;
        pintar(uno.getContext('2d')!, imagen, 0, 0);
        const textura = new CanvasTexture(uno);
        textura.flipY = false;
        textura.generateMipmaps = false;
        textura.minFilter = LinearFilter;
        porSubir.push({ i, textura });
      }
    };
    await Promise.all(Array.from({ length: 5 }, nitida));
  }
  let carga: Promise<void> = Promise.resolve();

  return {
    enElCielo, farolitos, galaxia, faroles,
    /** Reparte las fotos que faltan en la galaxia y en los faroles grandes. */
    repartir(sinMarco: number[], sinFarol: number[], u: number, ancho: number, alto: number) {
      if (sinMarco.length) {
        // Más chicas cuantas más haya, para que la galaxia respire.
        const tamano = Math.min(0.95, Math.sqrt(75 / sinMarco.length));
        cambiar(enElCielo, plano(sinMarco.length, {
          orbita: [new Float32Array(sinMarco.flatMap(i => enGalaxia(i))), 3],
          rasgos: [new Float32Array(sinMarco.flatMap(i => [i, tamano * (0.8 + 0.4 * Math.random()), Math.random(), (Math.random() - 0.5) * 0.5])), 4],
        }));
      }
      enElCielo.visible = sinMarco.length > 0;
      const total = sinFarol.length;
      if (total) {
        // Un río de faroles: con pocas fotos caben en la pantalla; con muchas, va pasando.
        const base = (ancho * alto) / (movil ? 7600 : 10500);
        const porPantalla = Math.max(base, Math.min(base * 2.4, total / 4));
        const pisos = Math.max(1, total / porPantalla);
        const mide = Math.sqrt((ancho * alto) / porPantalla) * 0.68;
        const lados = Math.max(3, Math.round(Math.sqrt(porPantalla * ancho / alto)));
        const filas = Math.ceil(total / lados);
        cambiar(farolitos, plano(total, {
          rasgos: [new Float32Array(sinFarol.flatMap((i, k) => {
            const fila = Math.floor(k / lados), enFila = fila === filas - 1 ? total - fila * lados : lados;
            const x = ((k % lados) + 0.5 + (fila % 2 ? 0.22 : -0.22) + (Math.random() - 0.5) * 0.4) / enFila;
            return [i, Math.max(0.03, Math.min(0.97, x)), (fila + 0.5 + (Math.random() - 0.5) * 0.5) / filas, 0.8 + 0.4 * Math.random()];
          })), 4],
        }));
        faroles.uRio.value.set(pisos, Math.max(18, mide), u);
      }
      const orden = [...new Set([...sinMarco, ...sinFarol])];
      if (!empezo && orden.length) { empezo = true; carga = cargar(orden); }
    },
    /** Pasa a la textura unas pocas fotos nítidas por cuadro, para no trabar la animación. */
    subir(cuantas = 3) {
      for (let k = 0; k < cuantas; k++) {
        const lista = porSubir.shift();
        if (!lista) return false;
        renderer.initTexture(mosaico);
        renderer.copyTextureToTexture(lista.textura, mosaico, null, lugar(lista.i));
        lista.textura.dispose();
      }
      return true;
    },
    async listo() { await carga; while (this.subir()); },
    agregarA(galaxiaGrupo: Group, frente: Group) {
      for (const [malla, orden, padre] of [[enElCielo, 3, galaxiaGrupo], [farolitos, 22, frente]] as const) {
        malla.frustumCulled = false;
        malla.renderOrder = orden;
        malla.visible = false;
        padre.add(malla);
      }
    },
    destruir() {
      destruida = true;
      mosaico.dispose();
      porSubir.forEach(p => p.textura.dispose());
    },
  };
}
