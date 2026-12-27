import {
  BufferGeometry, Color, FrontSide, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, Object3D,
  PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget,
} from 'three';
import { suave } from '@/modules/cielo/astros';
import { PLANO, cuerpo, geometria, hornear, luz } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { LUCERO_FRAG, LUCERO_VERT, PANTALLA_VERT, PLANETA_FRAG, PLANETA_VERT } from '@/modules/cielo/sombreadores';
import { CADA_FOTO, ESTALLA, GALAXIA, VUELO, ZAMBULLE, crearGuion, type Etapa } from './guion';
import { cargarFoto, escribir, geometriaFarol, recorte, sumar, type FotoCargada, type Letras } from './materiales';
import { crearPequenas } from './pequenas';
import { crearAzar, repartir, type Capa, type Puesto } from './reparto';
import {
  BRILLO_FRAG, CAUDAL_VERT, CINTAS_FRAG, CINTAS_VERT, DISCO_FRAG, DISCO_VERT, ESTALLIDO_FRAG, FAROL_FRAG, FAROL_VERT, FIRMA_FRAG, FIRMA_VERT,
  FOTO_FRAG, FOTO_VERT, GALAXIA_VERT, LEJANOS_FRAG, LEJANOS_VERT, LETRAS_VERT, LLAMA_FRAG, PENUMBRA_FRAG, PUNTO_FRAG, RESPLANDOR_FRAG, REVELAR_FRAG, TEXTURA_FRAG,
} from './sombreadores';
import type { FotoMes } from './types';

/** Giros de los brazos de la galaxia, de radio 10. */
const ENROSCA = 3.1;
const CAMPO = 45;
/** Píxeles entre la foto destacada, su texto y el borde de la pantalla. */
const SEPARA = 16;
const TANGENTE = Math.tan((CAMPO * Math.PI) / 360);
/** Distancias entre las que viajan las fotos durante el vuelo, y a qué velocidad. */
const LEJOS = 23, CERCA = 1.3, RAPIDEZ = 0.95;

const ROSA = [1, 0.6, 0.55], ORO = [1, 0.8, 0.5], MARFIL = [1, 0.93, 0.82], FRIO = [0.5, 0.8, 0.86];
const CLAROS = [MARFIL, [1, 0.84, 0.74], [1, 0.88, 0.69], [0.84, 0.91, 0.93]];

const mezclar = (a: number, b: number, f: number) => a + (b - a) * f;
const azar = (a = 1, b = 0) => b + (a - b) * Math.random();
const elegir = <T,>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)];
const campana = () => { let s = -3; for (let i = 0; i < 6; i++) s += Math.random(); return s * 1.41; };
/** Punto de un brazo: 0 rosa, 1 dorado. */
const enBrazo = (r: number, brazo: number, corrido = 0) => {
  const a = ENROSCA * Math.log(r / 10 + 0.06) + brazo * Math.PI + corrido;
  return [Math.cos(a) * r, Math.sin(a) * r];
};

const MENSAJE = { ancha: ['Feliz cumple mes'], alta: ['Feliz', 'cumple mes'] };
const DESPEDIDA = { ancha: ['Y todos los que vienen'], alta: ['Y todos los', 'que vienen'] };

interface Opciones {
  fotos: FotoMes[];
  familia: string;
  /** Avisa una vez al entrar en cada momento. */
  alCambiar: (etapa: Etapa) => void;
  /** Segundos que la música va adelante (o atrás, en negativo) de la animación. */
  desfase?: (t: number) => number;
  /** Alto en píxeles del texto de la foto destacada número k, para hacerle lugar debajo. */
  altoTexto?: (k: number) => number;
}

/** El evento de cumple mes. Todo depende solo del tiempo "t", así que se puede dibujar cualquier instante. */
export function crearCumpleMes({ renderer, movil, nebulosa, planetas: superficies }: Prestado, { fotos, familia, alCambiar, desfase, altoTexto }: Opciones) {
  const guion = crearGuion(fotos.length);
  const escena = new Scene();
  const camara = new PerspectiveCamera(CAMPO, 1, 0.05, 200);
  /** Lo que se ubica respecto de la cámara: fotos y faroles. */
  const frente = new Group();
  frente.matrixAutoUpdate = false;
  escena.add(frente);

  const uTamano = { value: new Vector2(1, 1) };
  const uPixel = { value: 1 };
  const uTiempo = { value: 0 };
  const uU = { value: 1 };
  const uCentro = { value: new Vector2() };
  let t = 0;
  let comp: Composicion | null = null;
  let etapa = '';
  const semilla = 1 + Math.floor(Math.random() * 1e6);
  let destruida = false;

  const agregar = <T extends Object3D>(objeto: T, orden: number, padre: Object3D = escena) => {
    objeto.frustumCulled = false;
    objeto.renderOrder = orden;
    padre.add(objeto);
    return objeto;
  };

  /* ── Cintas de luz ── */
  const tramos = 12;
  const tira: number[] = [], orden: number[] = [];
  for (let i = 0; i <= tramos; i++) {
    tira.push(i / tramos, -1, 0, i / tramos, 1, 0);
    if (i < tramos) orden.push(...[0, 1, 2, 1, 3, 2].map(n => n + i * 2));
  }
  const geoCintas = new InstancedBufferGeometry();
  geoCintas.setAttribute('position', geometria({ position: [new Float32Array(tira), 3] }).getAttribute('position'));
  geoCintas.setIndex(orden);
  const cantCintas = (geoCintas.instanceCount = movil ? 420 : 900);
  geoCintas.setAttribute('rasgos', new InstancedBufferAttribute(new Float32Array(Array.from({ length: cantCintas }, () => [azar(6.2832), azar(), azar(), azar()]).flat()), 4));
  geoCintas.setAttribute('color', new InstancedBufferAttribute(new Float32Array(Array.from({ length: cantCintas }, () => elegir(CLAROS)).flat()), 3));
  const uCintas = { uTamano, uCentro, uU, uCae: { value: 0 }, uEstalla: { value: -1 }, uAlcance: { value: 1 } };
  const cintas = agregar(new Mesh(geoCintas, sumar(CINTAS_VERT, CINTAS_FRAG, uCintas)), 8);

  /* ── Caudal de los planetas ── */
  const cantCaudal = movil ? 2200 : 6000;
  const uCaudal = { uTamano, uCentro, uU, uPixel, uTiempo, uAlfa: { value: 0 }, uPlanetas: { value: [new Vector3(), new Vector3()] } };
  const caudal = agregar(new Points(geometria({
    position: [new Float32Array(cantCaudal * 3).map((_, i) => (i % 3 ? 0 : (i / 3) % 2)), 3],
    rasgos: [new Float32Array(Array.from({ length: cantCaudal }, () => [azar(), campana(), campana(), azar()]).flat()), 4],
  }), sumar(CAUDAL_VERT, PUNTO_FRAG, uCaudal)), 7);

  const uLucero = { uTamano, uLugar: { value: new Vector3() }, uAlfa: { value: 0 } };
  const lucero = agregar(new Mesh(PLANO(), luz(LUCERO_VERT, LUCERO_FRAG, uLucero)), 9);

  /* ── Estallido ── */
  const uEstallido = { uMapa: { value: nebulosa }, uTamano, uCentro, uT: { value: 0 }, uRadio: { value: 1 } };
  const estallido = agregar(new Mesh(PLANO(), sumar(PANTALLA_VERT, ESTALLIDO_FRAG, uEstallido)), 6);

  /* ── Galaxia ── */
  const galaxia = new Group();
  escena.add(galaxia);
  const ladoDisco = movil ? 768 : 1280;
  const mapaDisco = hornear(renderer, DISCO_FRAG, ladoDisco, ladoDisco, { uEnrosca: { value: ENROSCA } });
  const uDisco = { uMapa: { value: mapaDisco.texture }, uAlfa: { value: 0 } };
  const disco = agregar(new Mesh(new PlaneGeometry(32, 32).rotateX(-Math.PI / 2), sumar(DISCO_VERT, TEXTURA_FRAG, uDisco)), 1, galaxia);
  const cantEstrellas = movil ? 24000 : 70000;
  const lugar = new Float32Array(cantEstrellas * 3), rasgos = new Float32Array(cantEstrellas * 4), color = new Float32Array(cantEstrellas * 3);
  for (let i = 0; i < cantEstrellas; i++) {
    const brazo = i % 2, grande = i < 46;
    const r = grande ? azar(10.5, 1.5) : Math.min(14, 0.35 + 10 * Math.random() ** 1.25 * (Math.random() < 0.12 ? 1.35 : 1));
    const [x, z] = enBrazo(r, brazo, campana() * (Math.random() < 0.24 ? 1.2 : 0.27));
    lugar.set([x, campana() * (0.1 + 0.55 * Math.exp(-r * 0.9)), z], i * 3);
    rasgos.set([grande ? azar(1.2, 0.5) : (0.02 + Math.random() ** 9 * 0.1) * (movil ? 1.5 : 1), grande ? 0.9 : azar(0.95, 0.4), azar(), 0], i * 4);
    color.set(Math.random() < 0.13 ? FRIO : Math.random() < 0.3 ? MARFIL : brazo ? ORO : ROSA, i * 3);
  }
  const uGalaxia = { uTiempo, uPixel, uNace: { value: 0 }, uEscala: { value: 1 }, uAlfa: { value: 0 } };
  agregar(new Points(
    geometria({ position: [lugar, 3], rasgos: [rasgos, 4], color: [color, 3] }), sumar(GALAXIA_VERT, PUNTO_FRAG, uGalaxia),
  ), 2, galaxia);

  /* ── Fotos ── con pocas, cada una se repite unas veces; con muchas, las que no caben en grande van en "pequenas". */
  const cantFotos = Math.min(movil ? 30 : 44, fotos.length > 5 ? Infinity : fotos.length * 4);
  const planoFoto = new PlaneGeometry(1, 1);
  const cargadas: (FotoCargada | null)[] = fotos.map(() => null);
  /** Momento en que cada foto quedó lista, para que aparezca con un fundido. */
  const listas = fotos.map(() => Infinity);
  const marcos = Array.from({ length: fotos.length ? cantFotos : 0 }, (_, i) => {
    const cual = i % fotos.length;
    const brazo = i % 2;
    const u = {
      uFoto: { value: null as FotoCargada['textura'] | null }, uRecorte: { value: new Vector2(1, 1) }, uTono: { value: new Color(...(brazo ? ORO : ROSA)) },
      uAspecto: { value: 1 }, uBorroso: { value: 0 }, uLuz: { value: 1 }, uHalo: { value: 0.5 }, uAlfa: { value: 0 },
    };
    // Todas en el mismo orden: three.js las dibuja de lejos a cerca.
    const malla = agregar(new Mesh(planoFoto, sumar(FOTO_VERT, FOTO_FRAG, u)), 20, frente);
    return {
      cual, u, malla, orbita: new Vector3(), alto: 1, demora: azar(), giro: azar(0.17, -0.17), incl: [azar(0.2, -0.2), azar(0.3, -0.3)],
      carril: new Vector2(), fase: 0, altoVuelo: azar(2.1, 1.35), puesto: null as Puesto | null,
    };
  });

  // Un poco separadas entre sí dentro de los brazos.
  for (const m of marcos) {
    let mejor = -1;
    for (let k = 0; k < 90; k++) {
      const r = mezclar(2.4, 11.5, Math.random() ** 0.75);
      const [x, z] = enBrazo(r, marcos.indexOf(m) % 2, campana() * 0.3);
      const cerca = Math.min(9, ...marcos.filter(o => o !== m && o.orbita.lengthSq() > 0).map(o => Math.hypot(o.orbita.x - x, o.orbita.z - z)));
      if (cerca > mejor) { mejor = cerca; m.orbita.set(x, campana() * 0.3 + 0.3, z); m.alto = mezclar(0.75, 1.6, r / 12) * azar(1.1, 0.85); }
    }
  }

  const pequenas = crearPequenas({
    renderer, fotos, movil, uTamano, uTiempo,
    enGalaxia: i => { const [x, z] = enBrazo(mezclar(1.6, 13, Math.random() ** 0.7), i % 2, campana() * 0.42); return [x, campana() * 0.28 + 0.15, z]; },
  });
  pequenas.agregarA(galaxia, frente);

  /* ── Textos ── */
  const penumbra = { uTamano, uCaja: { value: [0, 0, 1, 1] }, uAlfa: { value: 0 } };
  const fondoTexto = agregar(new Mesh(PLANO(), sumar(FIRMA_VERT, PENUMBRA_FRAG, penumbra)), 30);
  const cantLetras = movil ? 1500 : 3600;
  const crearFirma = (chispa = 1) => {
    const comunes = { uTamano, uTiempo, uPixel, uU, uLlega: { value: 0 }, uSale: { value: 0 } };
    const uTexto = { ...comunes, uMapa: { value: null as Letras['textura'] | null }, uCaja: { value: [0, 0, 1, 1] } };
    const uChispas = { ...comunes, uCentro: { value: new Vector2() } };
    const geo = geometria({ position: [new Float32Array(cantLetras * 3), 3], rasgos: [new Float32Array(cantLetras * 4), 4] });
    geo.setDrawRange(0, Math.round(cantLetras * chispa));
    const texto = agregar(new Mesh(PLANO(), sumar(FIRMA_VERT, FIRMA_FRAG, uTexto)), 31);
    const chispas = agregar(new Points(geo, sumar(LETRAS_VERT, PUNTO_FRAG, uChispas)), 32);
    return {
      comunes, uTexto, texto, chispas, caja: [0, 0, 1, 1],
      /** "base" es la altura en píxeles donde se apoya la primera línea. */
      escribir(lineas: string[], tamano: number, base: number) {
        uTexto.uMapa.value?.dispose();
        const { textura, ancho, alto, puntos } = escribir(lineas, tamano, familia, uPixel.value);
        const x = uTamano.value.x / 2, y = base - tamano * 1.1 + alto / 2;
        uTexto.uMapa.value = textura;
        uTexto.uCaja.value = [x, y, ancho, alto];
        uChispas.uCentro.value.set(x, y);
        this.caja = [x, y - tamano * 0.1, Math.min(uTamano.value.x * 2.2, ancho * 1.9), alto * 2.3];
        if (!puntos.length) return;
        const pos = geo.getAttribute('position'), ras = geo.getAttribute('rasgos');
        const grandes = movil ? 9 : 17;
        for (let i = 0; i < cantLetras; i++) {
          const [px, py] = elegir(puntos);
          const suelta = i >= grandes && Math.random() < 0.55 ? tamano * 0.09 : tamano * 0.01;
          pos.setXYZ(i, px + campana() * suelta, py + campana() * suelta, i < grandes ? tamano * mezclar(0.25, 0.6, Math.random() ** 2) : 0);
          const a = azar(6.2832), lejos = azar(0.55, 0.12) * Math.max(uTamano.value.x, uTamano.value.y);
          ras.setXYZW(i, Math.cos(a) * lejos, Math.sin(a) * lejos, px / ancho + 0.5, azar());
        }
        pos.needsUpdate = ras.needsUpdate = true;
      },
    };
  };
  const mensaje = crearFirma(), despedida = crearFirma(0.45);

  /* ── Faroles ── */
  const papel = geometriaFarol(movil ? 32 : 48, 22);
  const cantFaroles = movil ? 22 : 29;
  const faroles = Array.from({ length: cantFaroles }, (_, i) => {
    const marco = marcos.length ? marcos[i % marcos.length] : null;
    const uAlfa = { value: 0 };
    const u = {
      uFoto: { value: null as FotoCargada['textura'] | null }, uRecorte: { value: new Vector2(1, 1) }, uConFoto: { value: 0 },
      uAlfa, uLejos: { value: 0 }, uLlama: { value: 1 },
    };
    const grupo = new Group();
    frente.add(grupo);
    // Es convexo: primero la cara de atrás y luego la de adelante.
    const material = sumar(FAROL_VERT, FAROL_FRAG, u);
    material.forceSinglePass = false;
    const halo = agregar(new Mesh(new PlaneGeometry(2.7, 2.7), sumar(DISCO_VERT, RESPLANDOR_FRAG, { uAlfa })), 24, grupo);
    const cuerpoFarol = agregar(new Mesh(papel, material), 25, grupo);
    const llama = agregar(new Mesh(new PlaneGeometry(0.5, 0.5), sumar(DISCO_VERT, LLAMA_FRAG, { uAlfa })), 25, grupo);
    halo.position.z = -0.4;
    llama.position.set(0, -0.48, 0.1);
    return {
      grupo, cuerpo: cuerpoFarol, u, cual: marco?.cual ?? -1, marco: i < marcos.length ? marcos[i] : null,
      puesto: { x: 0, y: 0, alto: 1, z: 10 } as Puesto, giro: azar(0.3, -0.3), ladeo: azar(0.08, -0.08), fase: azar(6.28),
    };
  });
  const cantLejanos = movil ? 260 : 620, cantFarolitos = movil ? 40 : 80;
  const uLejanos = { uTamano, uPixel, uU, uTiempo, uSube: { value: 0 }, uAlfa: { value: 0 }, uAlto: { value: new Vector2() } };
  const lejanos = agregar(new Points(geometria({
    position: [new Float32Array(Array.from({ length: cantLejanos }, () => [azar(), azar(), 0]).flat()), 3],
    rasgos: [new Float32Array(Array.from({ length: cantLejanos }, (_, i) => (i < cantFarolitos ? [azar(58, 22), azar(0.024, 0.012), azar(), 1] : [azar(4.5, 1.5), azar(0.05, 0.02), azar(), 0])).flat()), 4],
  }), sumar(LEJANOS_VERT, LEJANOS_FRAG, uLejanos)), 19);

  /* ── Los dos planetas, enormes, desde donde suben los faroles ── */
  const suelo = [new Vector3(1, 0.66, 0.58), new Vector3(1, 0.86, 0.58)].map((aire, i) => {
    const u = {
      uTamano, uMapa: { value: superficies[i] }, uLugar: { value: new Vector3(0, 0, 1) }, uLuz: { value: new Vector3(i ? -0.45 : 0.45, -0.78, 0.4) },
      uAire: { value: aire }, uBrillo: { value: 0.88 }, uInclinacion: { value: i ? -0.2 : 0.2 }, uGiro: { value: i ? 1.2 : 0.4 }, uAnillo: { value: 0 },
      uPlano: { value: 0.3 }, uAlfa: { value: 1 },
    };
    return { u, malla: agregar(new Mesh(PLANO(), cuerpo(PLANETA_VERT, PLANETA_FRAG, u)), 18), casa: new Vector3() };
  });

  /* ── Imagen final ── */
  const flotante = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const destino = (muestras = 0) => new WebGLRenderTarget(1, 1, {
    type: flotante ? HalfFloatType : UnsignedByteType, depthBuffer: false, samples: muestras, minFilter: LinearFilter, magFilter: LinearFilter,
  });
  const imagen = destino(movil ? 0 : 4);
  const brillos = [destino(), destino(), destino(), destino()];
  const plana = new Scene();
  const pantalla = new Mesh(PLANO(), undefined as unknown as ShaderMaterial);
  pantalla.frustumCulled = false;
  plana.add(pantalla);
  const pase = (frag: string, uniforms: ShaderMaterial['uniforms']) => new ShaderMaterial({ vertexShader: PANTALLA_VERT, fragmentShader: frag, uniforms, side: FrontSide, depthTest: false, depthWrite: false });
  const uDifuso = { uImagen: { value: imagen.texture }, uPaso: { value: new Vector2() }, uCorte: { value: 0 } };
  const difuso = pase(BRILLO_FRAG, uDifuso);
  const uRevelar = { uImagen: { value: imagen.texture }, uBrilloA: { value: brillos[1].texture }, uBrilloB: { value: brillos[3].texture }, uFuerza: { value: 0 } };
  const revelar = pase(REVELAR_FRAG, uRevelar);

  /* ── Carga de fotos ── de a pocas, mientras caen las estrellas. */
  const cola = [...new Set(marcos.map(m => m.cual))];
  const porSubir: { i: number; foto: FotoCargada }[] = [];
  const cargar = async () => {
    for (let i = cola.shift(); i !== undefined && !destruida; i = cola.shift()) {
      const foto = await cargarFoto(fotos[i], movil ? 640 : 828);
      if (!foto) continue;
      if (destruida) foto.textura.dispose();
      else porSubir.push({ i, foto });
    }
  };
  const carga = Promise.all([cargar(), cargar(), cargar()]);
  /** Una textura por cuadro, para no trabar la animación. */
  function subirUna() {
    const lista = porSubir.shift();
    if (!lista) return false;
    const { i, foto } = lista;
    renderer.initTexture(foto.textura);
    cargadas[i] = foto;
    listas[i] = t;
    for (const m of marcos) if (m.cual === i) {
      m.u.uFoto.value = foto.textura;
      m.u.uAspecto.value = foto.aspecto;
      m.u.uRecorte.value.set(...recorte(foto.real, foto.aspecto));
    }
    for (const f of faroles) if (f.cual === i) {
      f.u.uFoto.value = foto.textura;
      f.u.uRecorte.value.set(...recorte(foto.real, 0.92));
      f.u.uConFoto.value = 1;
    }
    return true;
  }

  /* ── Cámara ── */
  const desde = { p: new Vector3(), m: new Vector3(), giro: 0.2 }, vuelo = { p: new Vector3(), m: new Vector3(0, 0.1, 0), giro: 0.18 };
  const mira = new Vector3(), inversa = new Matrix4(), tmp = new Vector3(), meta = new Vector3();

  /** Punto de la pantalla a cierta distancia, respecto de la cámara. */
  const enPantalla = (x: number, y: number, z: number, en: Vector3) => {
    const { x: ancho, y: alto } = uTamano.value;
    return en.set((x / ancho * 2 - 1) * TANGENTE * z * (ancho / alto), (1 - y / alto * 2) * TANGENTE * z, -z);
  };
  const aMundo = (px: number, z: number) => (px / uTamano.value.y) * 2 * TANGENTE * z;

  function ajustar(c: Composicion, densidad: number) {
    const mismoTamano = comp?.ancho === c.ancho && comp.alto === c.alto;
    comp = c;
    const { ancho, alto, vertical, u } = c;
    uTamano.value.set(ancho, alto);
    uPixel.value = densidad;
    uU.value = u;
    uCentro.value.set(c.orbita.x, c.orbita.y);
    uCintas.uAlcance.value = Math.hypot(ancho, alto) * 0.62;
    uEstallido.uRadio.value = vertical ? ancho * 0.72 : alto * 0.62;
    c.planetas.forEach((p, i) => uCaudal.uPlanetas.value[i].set(p.x, p.y, p.r));
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    uGalaxia.uEscala.value = (alto * densidad) / (2 * TANGENTE);
    if (vertical) { desde.p.set(1.2, 21.5, 14); desde.m.set(0, 0, 0.6); desde.giro = 0.35; vuelo.p.set(1.5, 3.6, 9.5); }
    else { desde.p.set(0, 12.2, 15.6); desde.m.set(0, -0.9, 1); desde.giro = 0.2; vuelo.p.set(1, 2.1, 9.4); }

    const w = Math.round(ancho * densidad), h = Math.round(alto * densidad);
    imagen.setSize(w, h);
    brillos.forEach((b, i) => b.setSize(Math.ceil(w / (i < 2 ? 4 : 12)), Math.ceil(h / (i < 2 ? 4 : 12))));

    // El cielo baja la resolución si el equipo no da abasto: nada tiene que moverse de lugar.
    if (mismoTamano) return;
    const suerte = crearAzar(semilla);
    const aspecto = (i: number) => (marcos.length ? marcos[i % marcos.length].u.uAspecto.value : 1);
    // Los carriles del vuelo llenan el campo de visión sin pasar por encima de la cámara.
    const abre = camara.aspect * TANGENTE * 13, sube = TANGENTE * 13;
    marcos.forEach((m, i) => {
      let mejor = -1;
      for (let k = 0; k < 30; k++) {
        const x = (suerte() * 2 - 1) * abre, y = (suerte() * 2 - 1) * sube;
        if (Math.hypot(x, y) < 2) continue;
        const cerca = Math.min(9, ...marcos.slice(0, i).map(o => Math.hypot(o.carril.x - x, (o.carril.y - y) * 1.2)));
        if (cerca > mejor) { mejor = cerca; m.carril.set(x, y); }
      }
      m.fase = ((i * 0.618034) % 1) * (LEJOS - CERCA);
    });

    const capas: Capa[] = vertical ? [[8, 0.15, 0.19, 6, 8], [14, 0.08, 0.11, 11, 14], [8, 0.045, 0.06, 16, 20]]
      : [[12, 0.24, 0.32, 6, 8], [20, 0.13, 0.17, 11, 14], [12, 0.06, 0.09, 16, 20]];
    const puestos = repartir(capas, ancho, alto, aspecto, suerte, vertical ? [0.5, 0.5, 0.5, 0.19] : [0.5, 0.505, 0.37, 0.235]);
    marcos.forEach((m, i) => { m.puesto = puestos[i] ?? null; });

    const vuelan: Capa[] = vertical ? [[2, 0.19, 0.22, 8, 8], [7, 0.12, 0.15, 11, 11], [13, 0.07, 0.09, 16, 16]] : [[4, 0.32, 0.38, 8, 8], [8, 0.2, 0.25, 11, 11], [17, 0.11, 0.15, 16, 16]];
    // La zona libre queda detrás de la despedida cuando los faroles ya subieron un poco.
    const lugares = repartir(vuelan, ancho, alto, () => 0.68, suerte, vertical ? [0.5, 0.42, 0.42, 0.15] : [0.5, 0.45, 0.29, 0.2]);
    faroles.forEach((f, i) => { f.puesto = lugares[i] ?? { x: -ancho, y: 0, alto: 1, z: 16 }; f.u.uLejos.value = Math.min(1, (f.puesto.z - 5) / 17); });
    uLejanos.uAlto.value.set(alto * 0.94, 0);
    const conMarco = new Set(marcos.map(m => m.cual)), conFarol = new Set(faroles.flatMap((f, i) => (lugares[i] ? f.cual : [])));
    const todas = fotos.map((_, i) => i);
    pequenas.repartir(todas.filter(i => !conMarco.has(i)), todas.filter(i => !conFarol.has(i)), u, ancho, alto);

    mensaje.escribir(vertical ? MENSAJE.alta : MENSAJE.ancha, (vertical ? 104 : 178) * u, alto * (vertical ? 0.44 : 0.5));
    despedida.escribir(vertical ? DESPEDIDA.alta : DESPEDIDA.ancha, (vertical ? 64 : 104) * u, alto * (vertical ? 0.17 : 0.215) - (vertical ? 10 * u : 0));
    const casas = vertical
      ? [[ancho * 0.12, alto + 190 * u, 300 * u], [ancho * 0.98, alto + 176 * u, 262 * u]]
      : [[ancho * 0.2, alto + 470 * u, 620 * u], [ancho * 0.84, alto + 430 * u, 540 * u]];
    suelo.forEach((s, i) => s.casa.set(casas[i][0], casas[i][1], casas[i][2]));
  }

  /** Cuánto está al frente la foto destacada número k. */
  const alFrente = (k: number) => {
    const en = VUELO + 1 + k * CADA_FOTO;
    return suave(t, en, en + 1.5) * (1 - suave(t, en + CADA_FOTO - 1.5, en + CADA_FOTO - 0.1));
  };

  function anunciar() {
    let nueva: Etapa = { nombre: 'cielo' };
    if (t >= guion.fin) nueva = { nombre: 'fin' };
    else if (t >= guion.faroles) nueva = { nombre: 'faroles' };
    else if (t >= guion.mensaje + 1.6) nueva = { nombre: 'mensaje' };
    else {
      const k = Math.floor((t - VUELO - 1) / CADA_FOTO), pasa = t - VUELO - 1 - k * CADA_FOTO;
      if (k >= 0 && k < guion.destacadas && pasa > 0.8 && pasa < CADA_FOTO - 1.1 && cargadas[k] && comp) {
        const { y, alto } = lugarDestacada(k, cargadas[k].aspecto);
        nueva = { nombre: 'foto', foto: k, pie: Math.round(y + alto / 2 + SEPARA) };
      }
    }
    const clave = nueva.nombre + (nueva.nombre === 'foto' ? `${nueva.foto}-${nueva.pie}` : '');
    if (clave === etapa) return;
    etapa = clave;
    alCambiar(nueva);
  }
  /** Centro y alto en píxeles. Si el texto es largo, la foto sube y se achica para que quepan los dos. */
  function lugarDestacada(k: number, aspecto: number) {
    const { ancho, alto: total } = comp!, techo = total * 0.1;
    const piso = total - 2 * SEPARA - (altoTexto?.(k) ?? 0);
    const alto = Math.max(total * 0.25, Math.min(total * 0.6, (ancho * 0.8) / aspecto, piso - techo));
    return { y: Math.min(total * 0.43, piso - alto / 2), alto };
  }

  function animar() {
    const c = comp!;
    const { fin } = guion;
    uTiempo.value = t;

    /* Llamado: el punto de luz late dos veces, se encoge y estalla. */
    const s = t - ESTALLA;
    cintas.visible = t > 0.6 && s < 4;
    uCintas.uCae.value = t - 0.6;
    uCintas.uEstalla.value = s;
    caudal.visible = s < 0;
    uCaudal.uAlfa.value = suave(t, 0.8, 4.2);
    const late = Math.exp(-(((t - 4.1) / 0.16) ** 2)) + Math.exp(-(((t - 5.1) / 0.16) ** 2));
    const encoge = suave(t, 5.5, ESTALLA);
    lucero.visible = t > 0.8 && s < 0.4;
    uLucero.uLugar.value.set(uCentro.value.x, uCentro.value.y, c.u * (c.vertical ? 190 : 300) * (0.35 + 0.65 * suave(t, 1, 5) + late * 0.35) * (1 - encoge * 0.75));
    uLucero.uAlfa.value = suave(t, 0.8, 2.5) * (1 - suave(s, 0, 0.4));
    estallido.visible = s > 0 && s < 4;
    uEstallido.uT.value = Math.max(s, 0);

    /* Cámara: de la galaxia entera a volar entre las fotos. El estallido ocurre donde estaba el cruce de la órbita. */
    const baja = suave(t, ZAMBULLE, VUELO + 0.5);
    const aleja = mezclar(0.72, 1, 1 - Math.exp(-Math.max(s, 0) * 0.55));
    camara.position.copy(desde.p).multiplyScalar(aleja).lerp(vuelo.p, baja);
    mira.copy(desde.m).lerp(vuelo.m, baja);
    const paseo = Math.max(0, t - VUELO) * 0.012;
    camara.position.applyAxisAngle(camara.up.set(0, 1, 0), paseo);
    camara.up.set(mezclar(desde.giro, vuelo.giro, baja), 1, 0).normalize();
    camara.lookAt(mira);
    camara.updateMatrixWorld(true);
    camara.clearViewOffset();
    const centrado = 1 - suave(s, 1.5, 6);
    if (centrado > 0) {
      tmp.set(0, 0, 0).project(camara);
      camara.setViewOffset(c.ancho, c.alto, ((tmp.x + 1) / 2 * c.ancho - uCentro.value.x) * centrado, ((1 - tmp.y) / 2 * c.alto - uCentro.value.y) * centrado, c.ancho, c.alto);
    }
    frente.matrix.copy(camara.matrixWorld);
    frente.matrixWorldNeedsUpdate = true;
    inversa.copy(camara.matrixWorld).invert();

    /* Galaxia */
    const nace = 1 - Math.exp(-Math.max(s - 0.1, 0) * 1.05);
    const apaga = 1 - suave(t, guion.faroles - 0.3, guion.faroles + 2.2);
    galaxia.visible = s > 0.1 && apaga > 0;
    galaxia.rotation.y = -0.045 * (t - GALAXIA);
    uGalaxia.uNace.value = nace;
    uGalaxia.uAlfa.value = suave(s, 0.1, 1.4) * apaga * mezclar(1, 0.75, baja);
    disco.scale.setScalar(Math.max(nace, 0.01));
    uDisco.uAlfa.value = suave(s, 0.6, 3) * apaga * mezclar(1, 0.36, baja) / 0.45;

    /* Fotos */
    const enMensaje = t - guion.mensaje, enFaroles = t - guion.faroles;
    const fijo = Array.from({ length: guion.destacadas }, (_, k) => alFrente(k));
    const alguna = Math.max(0, ...fijo);
    // Las pequeñas quedan en penumbra mientras se mira una foto o se lee el mensaje.
    pequenas.galaxia.uSale.value = s;
    pequenas.galaxia.uAlfa.value = suave(s, 0.05, 0.6) * apaga * (1 - 0.35 * suave(enMensaje, 0, 1.5));
    pequenas.galaxia.uLuz.value = (1 - 0.55 * alguna) * (1 - 0.45 * suave(enMensaje, 0, 1.5));
    pequenas.farolitos.visible = enFaroles > 0.6;
    pequenas.faroles.uPasa.value = enFaroles;
    pequenas.faroles.uDespega.value = suave(t, fin - 4.6, fin - 0.2) ** 1.4;
    pequenas.faroles.uAlfa.value = suave(enFaroles, 0.6, 1.6);
    marcos.forEach((m, i) => {
      const lista = suave(t, listas[m.cual], listas[m.cual] + 0.8);
      const sale = s - 0.05 - m.demora * 0.5;
      const conFarol = i < faroles.length;
      const seVa = suave(enFaroles, conFarol ? 0.7 : 0, conFarol ? 1.7 : 1.4);
      m.malla.visible = sale > 0 && lista > 0 && seVa < 1;
      if (!m.malla.visible) return;

      // En la galaxia: salen del centro y siguen girando con su brazo.
      const abre = 1 - Math.exp(-sale * 1.0), g = galaxia.rotation.y - (1 - abre) * 2.2;
      tmp.set(Math.cos(g) * m.orbita.x + Math.sin(g) * m.orbita.z, m.orbita.y, Math.cos(g) * m.orbita.z - Math.sin(g) * m.orbita.x).multiplyScalar(abre).applyMatrix4(inversa);
      let alto = m.alto * mezclar(0.25, 1, abre), borroso = 0, brillo = 1.05, halo = 0.6, alfa = lista * suave(sale, 0, 0.35), recta = 0;

      // En el vuelo: vienen hacia la cámara y, al pasar, vuelven a empezar a lo lejos.
      const entra = suave(t, ZAMBULLE + 0.4 + m.demora * 1.4, VUELO - 0.6 + m.demora * 1.4);
      if (entra > 0) {
        const largo = LEJOS - CERCA;
        const z = LEJOS - ((m.fase + Math.max(0, t - ZAMBULLE) * RAPIDEZ) % largo);
        meta.set(m.carril.x, m.carril.y, -z);
        tmp.lerp(meta, entra);
        alto = mezclar(alto, m.altoVuelo, entra);
        // Ninguna pasa por delante de la que se está mirando.
        if (i >= guion.destacadas || !fijo[i]) alfa *= 1 - alguna * (1 - suave(z, 4.4, 6));
        alfa *= mezclar(1, suave(z, CERCA, CERCA + 1.4) * (1 - suave(z, LEJOS - 4, LEJOS)), entra);
        borroso = entra * 0.055 * (1 - suave(z, 2.4, 5));
        halo = mezclar(halo, 0.28, entra);
      }

      // Se acerca para verla, y las demás esperan en penumbra.
      const mia = i < guion.destacadas ? fijo[i] : 0;
      if (alguna > 0) {
        brillo *= 1 - 0.62 * (alguna - mia);
        borroso += 0.03 * (alguna - mia);
      }
      if (mia > 0) {
        const lugar = lugarDestacada(i, m.u.uAspecto.value);
        enPantalla(c.ancho / 2, lugar.y, 4, meta);
        tmp.lerp(meta, mia);
        alto = mezclar(alto, aMundo(lugar.alto, 4), mia);
        halo = mezclar(halo, 0.85, mia);
        alfa = mezclar(alfa, lista, mia);
        borroso *= 1 - mia;
        brillo = mezclar(brillo, 1.1, mia);
        recta = mia;
      }

      // Alrededor del mensaje.
      const ubica = suave(enMensaje, m.demora * 1.2 - 0.6, m.demora * 1.2 + 1.4);
      if (ubica > 0) {
        if (m.puesto) {
          const { x, y, z, alto: px } = m.puesto;
          enPantalla(x, y + Math.sin(t * 0.5 + i) * 5 * c.u, z, meta);
          tmp.lerp(meta, ubica);
          alto = mezclar(alto, aMundo(px, z), ubica);
          alfa = mezclar(alfa, lista, ubica);
        } else alfa *= 1 - ubica;
        borroso *= 1 - ubica;
      }

      // Se vuelve la foto de su farol, o se apaga.
      if (enFaroles > 0 && conFarol) {
        const f = faroles[i], pasa = suave(enFaroles, 0, 1.3);
        ubicarFarol(f, meta);
        const h = aMundo(f.puesto.alto, f.puesto.z);
        meta.y += h * -0.03;
        meta.z += h * 0.3;
        tmp.lerp(meta, pasa);
        alto = mezclar(alto, h * 0.5 * Math.min(1, 0.92 / m.u.uAspecto.value), pasa);
      }
      alfa *= 1 - seVa;

      m.malla.position.copy(tmp);
      m.malla.scale.setScalar(alto);
      const bamboleo = Math.sin(t * 0.4 + i * 1.7) * 0.05;
      m.malla.rotation.set(m.incl[0] * (1 - recta), (m.incl[1] + bamboleo) * (1 - recta), mezclar(m.giro + bamboleo * 0.4, -0.025, recta));
      m.u.uBorroso.value = borroso;
      m.u.uLuz.value = brillo;
      m.u.uHalo.value = halo;
      m.u.uAlfa.value = alfa;
      m.malla.visible = alfa > 0.004;
    });

    /* Textos */
    const poner = (f: typeof mensaje, llega: number, sale: number) => {
      f.comunes.uLlega.value = llega;
      f.comunes.uSale.value = sale;
      f.texto.visible = f.chispas.visible = llega > 0 && sale < 1;
      return f.texto.visible;
    };
    const llegaA = Math.max(0, Math.min(1, (enMensaje - 0.6) / 3.2)), saleA = suave(enFaroles, -0.6, 1);
    const llegaB = Math.max(0, Math.min(1, (enFaroles - 4) / 2.8)), saleB = suave(t, fin - 3.4, fin - 1.4);
    const verA = poner(mensaje, llegaA, saleA), verB = poner(despedida, llegaB, saleB);
    fondoTexto.visible = verA || verB;
    penumbra.uCaja.value = verB ? despedida.caja : mensaje.caja;
    penumbra.uAlfa.value = verB ? suave(llegaB, 0, 0.5) * (1 - saleB) : suave(llegaA, 0, 0.4) * (1 - saleA);

    /* Faroles */
    const hayFaroles = enFaroles > 0;
    faroles.forEach(f => {
      const alfa = suave(enFaroles, f.marco ? 0.5 : 1.2, f.marco ? 1.5 : 3);
      f.grupo.visible = alfa > 0;
      if (!alfa) return;
      ubicarFarol(f, f.grupo.position);
      f.grupo.scale.setScalar(aMundo(f.puesto.alto, f.puesto.z));
      f.cuerpo.rotation.set(-0.13 - f.grupo.position.y * 0.035, f.giro + Math.sin(t * 0.3 + f.fase) * 0.12, f.ladeo + Math.sin(t * 0.6 + f.fase) * 0.03);
      f.u.uAlfa.value = alfa;
      f.u.uLlama.value = 1 + 0.05 * Math.sin(t * 7 + f.fase * 9) + 0.04 * Math.sin(t * 11.3 + f.fase * 5);
    });
    const despega = suave(t, fin - 4.5, fin - 0.4);
    lejanos.visible = hayFaroles;
    uLejanos.uSube.value = Math.max(0, enFaroles) + despega * 24;
    uLejanos.uAlfa.value = suave(enFaroles, 0.8, 3.5) * (1 - suave(t, fin - 2.6, fin - 0.4));
    suelo.forEach((p, i) => {
      const asoma = suave(enFaroles, 0.2 + i * 0.3, 3.6 + i * 0.3) * (1 - suave(t, fin - 3.6, fin - 0.3));
      p.malla.visible = asoma > 0;
      p.u.uLugar.value.set(p.casa.x, p.casa.y + (1 - asoma) * p.casa.z * 0.85, p.casa.z);
      p.u.uGiro.value = (i ? 1.2 : 0.4) - t * 0.02;
    });
  }

  /** Suben despacio todo el tiempo y al final se van por arriba. */
  function ubicarFarol(f: (typeof faroles)[number], en: Vector3) {
    const { x, y, alto, z } = f.puesto;
    const pasa = Math.max(0, t - guion.faroles);
    const sube = comp!.alto * (0.0135 * pasa * (10 / z) + 1.5 * suave(t, guion.fin - 5, guion.fin + 1.2) ** 1.4) - comp!.alto * 0.1;
    enPantalla(x + Math.sin(t * 0.35 + f.fase) * alto * 0.05, y - sube, z, en);
    // Los que no vienen de una foto salen desde los planetas.
    if (!f.marco) en.y -= (1 - suave(pasa, 0.8, 5.5)) * TANGENTE * z * 1.3;
    return en;
  }

  function componerImagen() {
    const { x: w, y: h } = uTamano.value;
    const pasar = (material: ShaderMaterial, a: WebGLRenderTarget | null) => {
      pantalla.material = material;
      renderer.setRenderTarget(a);
      renderer.render(plana, camara);
    };
    const difuminar = (de: WebGLRenderTarget, a: WebGLRenderTarget, medio: WebGLRenderTarget, corte: number) => {
      uDifuso.uImagen.value = de.texture;
      uDifuso.uCorte.value = corte;
      uDifuso.uPaso.value.set(1 / medio.width, 0);
      pasar(difuso, medio);
      uDifuso.uImagen.value = medio.texture;
      uDifuso.uCorte.value = 0;
      uDifuso.uPaso.value.set(0, 1 / a.height);
      pasar(difuso, a);
    };
    if (w && h) {
      difuminar(imagen, brillos[1], brillos[0], 0.8);
      difuminar(brillos[1], brillos[3], brillos[2], 0);
    }
    pasar(revelar, null);
  }

  const espectaculo = {
    guion,
    /** Para revisar un instante cualquiera. */
    irA(instante: number) { t = instante; },
    async listo() { await carga; while (subirUna()); await pequenas.listo(); listas.fill(-9); },
    fuerza: 0.72,
    conPlanetas: true as boolean,
    ajustar,
    dibujar(dt: number, pintarCielo: () => void) {
      if (!comp) return;
      // La imagen sigue a la música: corregir el sonido dejaría cortes.
      t += dt + Math.min(0.15, Math.max(-dt / 2, (desfase?.(t) ?? 0) * 0.25));
      subirUna();
      pequenas.subir();
      anunciar();
      // La nebulosa se apaga al caer las estrellas y acompaña el resto sin competir.
      const { faroles: f, fin } = guion;
      espectaculo.fuerza = t < ESTALLA ? 0.6 : t < VUELO ? 0.42 : t < fin - 3 ? (t < f ? 0.5 : 0.62) : 0.72;
      espectaculo.conPlanetas = t < ESTALLA + 0.05;
      uRevelar.uFuerza.value = suave(t, 0, 2) * (1 - suave(t, fin - 2, fin - 0.2));
      animar();
      const limpia = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(imagen);
      pintarCielo();
      renderer.render(escena, camara);
      componerImagen();
      renderer.autoClear = limpia;
    },
    destruir() {
      destruida = true;
      const geometrias = new Set<BufferGeometry>();
      escena.traverse(o => {
        if (!(o instanceof Mesh || o instanceof Points)) return;
        geometrias.add(o.geometry);
        o.material.dispose();
      });
      geometrias.forEach(g => g.dispose());
      pantalla.geometry.dispose();
      pequenas.destruir();
      [difuso, revelar].forEach(m => m.dispose());
      [imagen, ...brillos, mapaDisco].forEach(d => d.dispose());
      [...cargadas, ...porSubir.map(p => p.foto)].forEach(f => f?.textura.dispose());
      [mensaje, despedida].forEach(f => f.uTexto.uMapa.value?.dispose());
    },
  } satisfies Celebracion & Record<string, unknown>;
  return espectaculo;
}
