import { Camera, LineSegments, Mesh, type Object3D, Points, Scene, Vector2, Vector3, Vector4, type ShaderMaterial } from 'three';
import { PLANO, cuerpo, geometria, luz } from '@/modules/cielo/base';
import type { Celebracion, Prestado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { LUCERO_FRAG, LUCERO_VERT, PANTALLA_VERT, PLANETA_FRAG, PLANETA_VERT } from '@/modules/cielo/sombreadores';
import { COUPLE } from '@/lib/constants';
import { type Disposicion, type Pose, type PosePlaneta, disponer, mezclar, suave } from './disposicion';
import { type Imagen, aspectoDe, crearImagenes } from './imagenes';
import type { Lista } from './lista';
import { mando } from './mando';
import {
  ANILLO_VERT, CORRIENTE_VERT, FOTO_FRAG, FOTO_VERT, HILO_VERT, LINEA_FRAG, POLVO_VERT, PUNTO_FRAG,
} from './sombreadores';
import type { Elemento } from './types';

/** Segundos de la llegada al planeta, del polvo que se junta y de una foto al abrirse. */
const LLEGADA = 2.2;
const REUNE = 1.15;
const VUELO = 1.5;

const ROSA = [1, 0.6, 0.55] as const;
const ORO = [1, 0.8, 0.5] as const;
const CREMA = [1, 0.93, 0.8] as const;
const al = Math.random;
const campana = () => (al() + al() + al() + al() - 2) * 1.2;

/** Cuánto se usa de la imagen para llenar un marco sin deformarla. */
const recorte = (real: number, marco: number): [number, number] => (real > marco ? [marco / real, 1] : [1, real / marco]);

interface Pieza {
  elemento: Elemento;
  lista: Lista;
  lugar: number;
  imagen: Imagen;
  uFoto: ShaderMaterial['uniforms'];
  uPolvo: ShaderMaterial['uniforms'];
  foto: Mesh;
  polvo: Points;
  /** De dónde salió, y cuánto le falta para llegar a su lugar (0 a 1). */
  origen: { x: number; y: number; h: number };
  llega: number;
  abre: number;
  /** 1: hecha polvo. 0: enfocada. */
  esparce: number;
  aspecto: number;
  edad: number;
  presencia: number;
  yendo: boolean;
  pose: Pose;
  vista: number;
}

/** La galería dentro del cielo: el planeta de los anillos, las fotos que viajan en ellos y los álbumes. */
export function crearGaleria() {
  return ({ renderer, movil, planetas, desdeAnillos }: Prestado): Celebracion => {
    const escena = new Scene();
    const camara = new Camera();
    const imagenes = crearImagenes(movil ? 44 : 90);
    const uTamano = { value: new Vector2(1, 1) }, uPixel = { value: 1 }, uU = { value: 1 }, uTiempo = { value: 0 };
    const agregar = <T extends Object3D>(o: T, orden: number) => { o.frustumCulled = false; o.renderOrder = orden; escena.add(o); return o; };
    let comp: Composicion | null = null;
    let sitio: Disposicion | null = null;
    let t = 0, cuadro = 0;

    /* ── Planeta ── */
    const uPlaneta = {
      uTamano, uMapa: { value: planetas[1] }, uLugar: { value: new Vector3() }, uLuz: { value: new Vector3(-0.62, -0.5, 0.6) }, uAire: { value: new Vector3(1, 0.86, 0.58) },
      uBrillo: { value: 1 }, uInclinacion: { value: 0.1 }, uGiro: { value: 1.2 }, uAnillo: { value: 1 }, uPlano: { value: 0.27 }, uAlfa: { value: 0 },
    };
    const planeta = agregar(new Mesh(PLANO(), cuerpo(PLANETA_VERT, PLANETA_FRAG, uPlaneta)), 0);
    let posePlaneta: PosePlaneta | null = null;

    /* ── Anillos de polvo: uno por cada mes a la vista ── */
    const n = movil ? 1700 : 4200;
    const puntos: number[] = [], tonos: number[] = [];
    for (let i = 0; i < n + 26; i++) {
      const lucero = i >= n;
      puntos.push(al() * Math.PI * 2, mezclar(0.93, 1.1, lucero ? al() : al() ** 1.3) + campana() * 0.006, lucero ? 14 + al() * 26 : (0.8 + al() ** 6 * 6) * 1.2);
      tonos.push(...(al() < 0.45 ? ROSA : al() < 0.75 ? ORO : CREMA), lucero ? 0.7 : 0.14 + al() * 0.5);
    }
    const geoAnillo = geometria({ position: [new Float32Array(puntos), 3], tono: [new Float32Array(tonos), 4] });
    const vueltas: number[] = [], claros: number[] = [];
    for (const k of [0.93, 1.015, 1.1]) for (let i = 0; i < 220; i++) for (const j of [i, i + 1]) {
      vueltas.push((j / 220) * Math.PI * 2, k, 1);
      claros.push(...ORO, 0.26);
    }
    const geoLineas = geometria({ position: [new Float32Array(vueltas), 3], tono: [new Float32Array(claros), 4] });
    const uAnillo = { value: new Vector4() }, uInclina = { value: 0 };
    const anillos = [0, 1].map(() => {
      const u = { uTamano, uPixel, uU, uAnillo, uInclina, uVuelta: { value: 0 }, uAbre: { value: 1 }, uAlfa: { value: 0 }, uAvance: { value: -1 } };
      const capas = [-1, 1].flatMap(cara => {
        const uc = { ...u, uCara: { value: cara } };
        return [
          agregar(new Points(geoAnillo, luz(ANILLO_VERT, PUNTO_FRAG, uc)), cara < 0 ? -80 : 60),
          agregar(new LineSegments(geoLineas, luz(ANILLO_VERT, LINEA_FRAG, uc)), cara < 0 ? -81 : 59),
        ];
      });
      return { u, capas };
    });

    /* ── Arco que muestra el avance de la carga ── */
    const arco: number[] = [], brillos: number[] = [];
    for (let i = 0; i < 900; i++) {
      arco.push((i / 900) * Math.PI * 2, 1.19 + campana() * 0.004, 1.3 + al() ** 5 * 4);
      brillos.push(...CREMA, 0.25 + al() * 0.5);
    }
    const uArco = { uTamano, uPixel, uU, uAnillo, uInclina, uVuelta: { value: 0 }, uAbre: { value: 1 }, uAlfa: { value: 0 }, uAvance: { value: 0 }, uCara: { value: 0 } };
    const arcoCarga = agregar(new Points(geometria({ position: [new Float32Array(arco), 3], tono: [new Float32Array(brillos), 4] }), luz(ANILLO_VERT, PUNTO_FRAG, uArco)), 61);
    let avance = 0, espera = 0;

    /* ── Hilo del álbum ── */
    const hebra: number[] = [], tonoHebra: number[] = [];
    for (let i = 0; i < 520; i++) { hebra.push(i / 520, 0, 1.6); tonoHebra.push(...ORO, 0.75); }
    const pelusa: number[] = [], tonoPelusa: number[] = [];
    for (let i = 0; i < (movil ? 420 : 1100); i++) {
      pelusa.push(al(), campana() * 15 + 0.02, 0.9 + al() ** 5 * 6);
      tonoPelusa.push(...(al() < 0.5 ? ORO : ROSA), 0.65 * al());
    }
    const uHilo = { uTamano, uPixel, uU, uTiempo, uHilera: { value: new Vector4() }, uPos: { value: 0 }, uFin: { value: 0 }, uAlfa: { value: 0 } };
    // Tramos unidos: cada punto se repite como fin de uno e inicio del siguiente.
    const tramos: number[] = [], tonoTramos: number[] = [];
    for (let i = 0; i < 519; i++) for (const j of [i, i + 1]) { tramos.push(...hebra.slice(j * 3, j * 3 + 3)); tonoTramos.push(...tonoHebra.slice(j * 4, j * 4 + 4)); }
    const hilo = [
      agregar(new LineSegments(geometria({ position: [new Float32Array(tramos), 3], tono: [new Float32Array(tonoTramos), 4] }), luz(HILO_VERT, LINEA_FRAG, uHilo)), 62),
      agregar(new Points(geometria({ position: [new Float32Array(pelusa), 3], tono: [new Float32Array(tonoPelusa), 4] }), luz(HILO_VERT, PUNTO_FRAG, uHilo)), 63),
    ];
    let hileraVista: Lista | null = null;

    /* ── Corriente y estrellas que llevan las fotos nuevas ── */
    const corre: number[] = [], tonoCorre: number[] = [];
    for (let i = 0; i < (movil ? 500 : 1500); i++) { corre.push(al(), al() * 6.283, 1 + al() ** 5 * 6); tonoCorre.push(...(al() < 0.5 ? ORO : CREMA), al()); }
    const uCorriente = { uTamano, uPixel, uU, uTiempo, uDesde: { value: new Vector2() }, uCurva: { value: new Vector2() }, uHasta: { value: new Vector2() }, uAlfa: { value: 0 } };
    const corriente = agregar(new Points(geometria({ position: [new Float32Array(corre), 3], tono: [new Float32Array(tonoCorre), 4] }), luz(CORRIENTE_VERT, PUNTO_FRAG, uCorriente)), -10);
    const luceros = Array.from({ length: 5 }, () => {
      const u = { uTamano, uLugar: { value: new Vector3() }, uAlfa: { value: 0 } };
      return { u, malla: agregar(new Mesh(PLANO(), luz(LUCERO_VERT, LUCERO_FRAG, u)), 260) };
    });

    /* ── Velo que oscurece lo demás al abrir una foto ── */
    const uVelo = { uAlfa: { value: 0 } };
    const velo = agregar(new Mesh(PLANO(), cuerpo(PANTALLA_VERT, 'uniform float uAlfa; void main() { gl_FragColor = vec4(vec3(0.02, 0.014, 0.028) * uAlfa, uAlfa); }', uVelo)), 240);

    /* ── Fotos ── */
    const geoFoto = PLANO();
    const cantidad = movil ? 2600 : 6500;
    const lugares = new Float32Array(cantidad * 3).map(() => al());
    const suertes = new Float32Array(cantidad).map(() => al());
    const geoPolvo = geometria({ position: [lugares, 3], suerte: [suertes, 1] });
    // Las fotos lejanas son pequeñas: les basta con menos puntos.
    const geoPolvoChico = geometria({ position: [lugares.slice(0, Math.floor(cantidad / 4) * 3), 3], suerte: [suertes.slice(0, Math.floor(cantidad / 4)), 1] });
    const piezas = new Map<string, Pieza>();

    function crearPieza(lista: Lista, elemento: Elemento, lugar: number): Pieza {
      const imagen = imagenes.pedir(elemento);
      const comunes = {
        uTamano, uLugar: { value: new Vector3() }, uAspecto: { value: 1 }, uGiro: { value: 0 }, uPerfil: { value: 0 },
        uFoto: { value: imagenes.neutra as Imagen['chica'] }, uRecorte: { value: new Vector2(1, 1) },
      };
      const deSarai = mando.autor(elemento.subida_por) === COUPLE.name1;
      const uFoto = {
        ...comunes, uTono: { value: new Vector3(...(deSarai ? ROSA : ORO)) }, uBorroso: { value: 0 }, uLuz: { value: 1 }, uHalo: { value: 0.5 }, uAlfa: { value: 0 },
        uLuna: { value: elemento.tipo === 'album' ? 1 : 0 },
      };
      // El polvo toma sus colores de la muestra hasta que llega la foto.
      const uPolvo = { ...comunes, uFoto: { value: imagenes.neutra as Imagen['chica'] }, uTiempo, uPixel, uEsparce: { value: 1 }, uAlfa: { value: 0 }, uSube: { value: 0 } };
      return {
        elemento, lista, lugar, imagen, uFoto, uPolvo,
        foto: agregar(new Mesh(geoFoto, cuerpo(FOTO_VERT, FOTO_FRAG, uFoto)), 0),
        polvo: agregar(new Points(geoPolvoChico, luz(POLVO_VERT, PUNTO_FRAG, uPolvo)), 0),
        origen: { x: uPlaneta.uLugar.value.x, y: uPlaneta.uLugar.value.y, h: 4 }, llega: 1, abre: 0,
        esparce: imagen.chica ? 0 : 1, aspecto: elemento.tipo === 'album' ? 1 : aspectoDe(imagen.real), edad: 0, presencia: 0, yendo: false,
        pose: { x: 0, y: 0, h: 1, giro: 0, perfil: 0, luz: 1, halo: 0, borroso: 0, alfa: 0, orden: 0 }, vista: cuadro,
      };
    }
    function quitarPieza(clave: string, p: Pieza) {
      escena.remove(p.foto, p.polvo);
      (p.foto.material as ShaderMaterial).dispose();
      (p.polvo.material as ShaderMaterial).dispose();
      piezas.delete(clave);
    }

    /* Cuánto se ve cada parte, de 0 a 1. Cambian solas hacia lo que pide el mando. */
    const ve = { anillos: 0, album: 0, abierta: 0, agregar: 0 };
    let llegada = 0;
    let destello = 0;

    /** Dibuja las fotos de una lista que están a la vista. Devuelve cuántas hay y cuántas ya se ven. */
    function mostrar(lista: Lista, ubicar: (d: number, lugar: number, aspecto: number) => Pose, alcance: number, dt: number, alfa: number, origen?: Pieza['origen']) {
      const cuenta = { hay: 0, listas: 0 };
      const { total, pos, circular } = lista;
      if (!total) return cuenta;
      const desde = Math.ceil(pos - alcance), hasta = Math.floor(pos + alcance);
      let quedan = total;
      for (let lugar = desde; lugar <= hasta && quedan > 0; lugar++) {
        if (!circular && (lugar < 0 || lugar >= total)) continue;
        quedan--;
        const indice = lista.indice(lugar);
        const elemento = lista.elementos[indice];
        cuenta.hay++;
        if (!elemento) { void lista.pedir(indice); continue; }
        const clave = `${lista.clave}|${elemento.tipo}${elemento.id}`;
        let p = piezas.get(clave);
        if (!p) {
          p = crearPieza(lista, elemento, lugar);
          if (origen) { p.origen = origen; p.llega = 0; } else if (llegada < 1) p.llega = 0;
          piezas.set(clave, p);
        }
        // Los datos de la foto pueden haber cambiado al editarla.
        p.elemento = elemento;
        p.lista = lista;
        p.lugar = lugar;
        p.imagen = imagenes.pedir(elemento);
        p.vista = cuadro;
        p.pose = ubicar(lugar - pos, lugar, p.aspecto);
        if (p.imagen.chica || p.imagen.fallo) cuenta.listas++;
        p.presencia = Math.min(alfa, p.presencia + dt * 3);
      }
      return cuenta;
    }

    function pintarPieza(clave: string, p: Pieza, dt: number) {
      const { imagen } = p;
      const ausente = p.vista !== cuadro;
      if (ausente) p.presencia -= dt * 2.4;
      p.edad += dt;
      p.yendo = p.elemento.id === mando.borrada;
      if (p.presencia <= 0 && p.edad > 0.2) { quitarPieza(clave, p); return; }

      // Llega a su lugar, con las del frente primero.
      if (p.llega < 1 && p.edad > Math.abs(p.lugar - p.lista.pos) * 0.09) p.llega = Math.min(1, p.llega + dt / 1.5);
      const abierta = !ausente && mando.abierta === p.lista && p.elemento.tipo === 'foto' && Math.round(p.lista.destino) === p.lugar;
      p.abre += ((abierta ? 1 : 0) - p.abre) * (1 - Math.exp(-dt * 5.5));

      const lista = imagen.chica;
      if (p.yendo) p.esparce = Math.min(1.6, p.esparce + dt * 1.2);
      // La que ya estaba en el equipo aparece enseguida, sin polvo.
      else if (lista && p.edad < 0.15 && llegada >= 1) p.esparce = 0;
      else if (lista) p.esparce = Math.max(0, p.esparce - (dt / REUNE) * (p.llega > 0.3 ? 1 : 0));
      else p.esparce = Math.max(0.42 + 0.05 * Math.sin(t * 1.7 + p.lugar), p.esparce - dt * 0.6);

      const luna = p.elemento.tipo === 'album' && p.lista !== mando.album;
      p.aspecto += ((luna ? 1 : aspectoDe(imagen.real)) - p.aspecto) * (1 - Math.exp(-dt * 8));
      const a = suave(p.abre), l = suave(p.llega);
      const real = mezclar(p.aspecto, imagen.real, a);
      const fin = sitio!.abierta(imagen.real), m = p.pose;
      const borde = ve.abierta * (1 - a);
      const x = mezclar(mezclar(p.origen.x, m.x, l), fin.x, a), y = mezclar(mezclar(p.origen.y, m.y, l), fin.y, a);
      const h = mezclar(mezclar(p.origen.h, m.h, l), fin.h, a);
      p.uFoto.uLugar.value.set(x, y, h);
      p.uFoto.uAspecto.value = luna ? 1 : real;
      p.uFoto.uGiro.value = m.giro * (1 - a);
      p.uFoto.uPerfil.value = luna ? 0 : m.perfil * (1 - a);
      p.uFoto.uLuz.value = mezclar(m.luz * (1 - borde * 0.35), fin.luz, a);
      p.uFoto.uHalo.value = mezclar(m.halo, fin.halo, a);
      const alfa = mezclar(m.alfa * suave(p.presencia), Math.min(1, p.presencia * 1.4), a);
      const e = p.esparce;
      p.uFoto.uBorroso.value = Math.max(m.borroso * (1 - a), borde * 0.045, suave(e, 0, 0.5) * 0.16);
      if (a > 0.05) imagenes.pedirGrande(p.elemento, imagen);
      const textura = (a > 0.02 && imagen.grande) || imagen.chica;
      if (textura) {
        p.uFoto.uFoto.value = textura;
        p.uFoto.uRecorte.value.set(...recorte(imagen.real, p.uFoto.uAspecto.value));
      }
      p.uFoto.uAlfa.value = textura ? alfa * (1 - suave(e, 0.05, 0.42)) : 0;
      p.foto.visible = p.uFoto.uAlfa.value > 0.004;
      const capa = m.orden + a * 200;
      p.foto.renderOrder = capa;

      p.uPolvo.uFoto.value = imagen.chica ?? imagen.muestra ?? imagenes.neutra;
      p.uPolvo.uEsparce.value = e * (p.yendo ? 1.4 : 1);
      p.uPolvo.uSube.value = p.yendo ? 1 : 0;
      p.uPolvo.uAlfa.value = alfa * suave(p.edad, 0.08, 0.5) * suave(e, 0, 0.14) * (p.yendo ? 1 - suave(e, 0.7, 1.6) : 1) * (m.orden < 0 ? 0.45 : 0.62);
      p.polvo.visible = p.uPolvo.uAlfa.value > 0.004;
      p.polvo.geometry = h > 120 * uU.value ? geoPolvo : geoPolvoChico;
      p.polvo.renderOrder = capa + 0.5;
    }

    mando.tocar = (x, y) => {
      let mejor: Pieza | null = null;
      for (const p of piezas.values()) {
        if (p.vista !== cuadro || p.presencia < 0.5 || p.pose.alfa < 0.4) continue;
        const [px, py, h] = p.uFoto.uLugar.value.toArray() as [number, number, number];
        const c = Math.cos(p.pose.giro), s = Math.sin(p.pose.giro), dx = x - px, dy = y - py;
        const margen = 8; // un dedo no es exacto
        if (Math.abs(dx * c + dy * s) > (h * p.aspecto) / 2 + margen || Math.abs(dy * c - dx * s) > h / 2 + margen) continue;
        if (!mejor || p.pose.orden > mejor.pose.orden) mejor = p;
      }
      return mejor && { lista: mejor.lista, lugar: mejor.lugar };
    };

    const galeria: Celebracion = {
      fuerza: 0.3,
      conPlanetas: false,
      avance: 2,
      desvio: [0, 0],
      ajustar(c, densidad) {
        comp = c;
        sitio = disponer(c);
        uTamano.value.set(c.ancho, c.alto);
        uPixel.value = densidad;
        uU.value = Math.max(c.u, 0.75);
        const { anillo, hilera } = sitio;
        uAnillo.value.set(anillo.x, anillo.y, anillo.rx, anillo.ry);
        uInclina.value = anillo.giro;
        uHilo.uHilera.value.set(c.ancho / 2, hilera.y, hilera.paso, hilera.onda);
        if (!posePlaneta) {
          const { anillos: fin } = sitio.planeta, { galeria: g } = c;
          // Desde Inicio, el planeta ya está a la vista y la cámara se acerca; si no, llega desde lejos.
          posePlaneta = desdeAnillos ? { x: g.x, y: g.y, r: g.r, giro: g.giro, plano: g.inclinacion, brillo: 1, alfa: 1 } : { ...fin, r: fin.r * 0.35, alfa: 0 };
        }
      },
      dibujar(dtReal, pintarCielo) {
        if (!comp || !sitio || !posePlaneta) return;
        const dt = Math.min(dtReal, 0.05);
        const hacia = (ritmo: number) => 1 - Math.exp(-dt * ritmo);
        t += dt;
        cuadro++;
        uTiempo.value = t;
        imagenes.ordenar();
        const { vista, album, abierta, meses, mes } = mando;

        const enMuro = vista === 'muro';
        const meta = { anillos: vista === 'anillos' && !album ? 1 : 0, album: album && vista === 'anillos' ? 1 : 0, abierta: abierta && !enMuro ? 1 : 0, agregar: vista === 'agregar' ? 1 : 0 };
        for (const k of Object.keys(ve) as (keyof typeof ve)[]) ve[k] += (meta[k] - ve[k]) * hacia(k === 'abierta' ? 5 : 3.2);
        if (meses.length) llegada = Math.min(1, llegada + dt / LLEGADA);

        /* Planeta */
        const fin = vista === 'agregar' ? sitio.planeta.agregar : enMuro ? sitio.planeta.muro : album ? sitio.planeta.album : sitio.planeta.anillos;
        for (const k of Object.keys(posePlaneta) as (keyof PosePlaneta)[]) posePlaneta[k] += (fin[k] - posePlaneta[k]) * hacia(2.6);
        // Al llegar, la cámara pasa un poco de largo y vuelve.
        const acerca = 1 + 0.16 * Math.sin(Math.PI * suave(t / 1.8));
        uPlaneta.uLugar.value.set(posePlaneta.x, posePlaneta.y, posePlaneta.r * acerca);
        uPlaneta.uInclinacion.value = posePlaneta.giro;
        uPlaneta.uPlano.value = posePlaneta.plano;
        destello *= Math.exp(-dt * 3);
        uPlaneta.uBrillo.value = posePlaneta.brillo * (1 - ve.abierta * 0.5) + destello * 0.7;
        uPlaneta.uGiro.value = 1.2 - t * 0.045 - mando.giro;
        uPlaneta.uAlfa.value = posePlaneta.alfa;
        planeta.visible = posePlaneta.alfa > 0.01;

        /* Anillo del mes y, mientras se pasa a otro, el siguiente */
        const base = Math.floor(mes), cambio = mes - base;
        const cuenta = { hay: 0, listas: 0 };
        anillos.forEach(({ u, capas }, i) => {
          const lista = meses[base + i];
          const v = i - cambio;
          const solo = !meses.length && i === 0; // mientras llega la lista, el anillo ya gira vacío
          const alfa = (lista || solo) && v < 0.98 ? ve.anillos : 0;
          const aleja = 1 + (1 - ve.anillos) * 1.4;
          u.uAbre.value = (v > 0 ? mezclar(1, 0.22, v) : 1 - v * 1.5) * aleja;
          u.uAlfa.value = alfa * (v > 0 ? 1 - suave(v, 0.3, 0.95) : 1 - suave(-v, 0.35, 0.95)) * (1 - ve.abierta * 0.6) * suave(t, 0.2, 1.6);
          u.uVuelta.value = t * 0.02 + (lista ? sitio!.vuelta(lista.pos, lista.total, lista.circular) : 0);
          capas.forEach(c => { c.visible = u.uAlfa.value > 0.005; });
          if (!lista || alfa < 0.02 || (vista !== 'anillos')) return;
          const s = sitio!;
          const k = mostrar(lista, (d, _, aspecto) => {
            const pose = s.enAnillo(d, v, lista.total, lista.circular, aspecto);
            pose.x = s.anillo.x + (pose.x - s.anillo.x) * aleja;
            pose.y = s.anillo.y + (pose.y - s.anillo.y) * aleja;
            pose.alfa *= ve.anillos;
            return pose;
          }, s.alcance(lista.total, lista.circular), dt, 1);
          if (Math.abs(v) < 0.5) Object.assign(cuenta, k);
        });

        /* Álbum abierto */
        if (album) hileraVista = album;
        uHilo.uAlfa.value = ve.album * (1 - ve.abierta * 0.7);
        hilo.forEach(h => { h.visible = uHilo.uAlfa.value > 0.01; });
        if (hileraVista) {
          uHilo.uPos.value = hileraVista.pos;
          uHilo.uFin.value = hileraVista.total - 1;
        }
        if (album && vista === 'anillos') {
          const s = sitio;
          const k = mostrar(album, s.enHilera.bind(s), comp.ancho / 2 / s.hilera.paso + 1, dt, 1, { x: s.anillo.x, y: s.anillo.y + s.anillo.ry, h: 60 * comp.u });
          Object.assign(cuenta, k);
        }

        piezas.forEach((p, clave) => pintarPieza(clave, p, dt));

        /* Avance de la carga */
        const parte = cuenta.hay ? cuenta.listas / cuenta.hay : meses.length ? 1 : 0;
        espera = parte < 1 ? espera + dt : 0;
        mando.reuniendo = espera > 0.35;
        avance = parte < avance - 0.3 ? parte : avance + (parte - avance) * hacia(3);
        uArco.uAvance.value = Math.max(0.02, avance) * Math.PI * 2;
        uArco.uAlfa.value += ((mando.reuniendo && !album ? ve.anillos : 0) - uArco.uAlfa.value) * hacia(mando.reuniendo ? 4 : 1.6);
        arcoCarga.visible = uArco.uAlfa.value > 0.01;

        uVelo.uAlfa.value = ve.abierta * 0.68;
        velo.visible = ve.abierta > 0.01;

        /* Luceros: dos esquinas de la foto abierta, la punta del arco o las estrellas que llevan fotos */
        luceros.forEach(l => { l.u.uAlfa.value = 0; });
        const poner = (i: number, x: number, y: number, r: number, alfa: number) => {
          luceros[i].u.uLugar.value.set(x, y, r);
          luceros[i].u.uAlfa.value = alfa;
        };
        for (const p of piezas.values()) {
          if (p.abre < 0.5 || p.yendo) continue;
          const { x, y, z: h } = p.uFoto.uLugar.value, w = h * p.uFoto.uAspecto.value, brilla = suave(p.abre, 0.75, 1) * p.uFoto.uAlfa.value;
          poner(0, x + w / 2, y - h / 2, 62 * uU.value * (1 + 0.12 * Math.sin(t * 1.3)), brilla);
          poner(1, x - w / 2, y + h / 2, 38 * uU.value, brilla * 0.9);
        }
        if (arcoCarga.visible) {
          const a = uArco.uAvance.value, { anillo } = sitio;
          poner(0, anillo.x + Math.cos(a) * anillo.rx * 1.19, anillo.y + (Math.sin(a) * anillo.ry + Math.cos(a) * anillo.giro * anillo.rx) * 1.19, 55 * uU.value, uArco.uAlfa.value);
        }

        /* Agregar */
        const { origen } = mando;
        if (origen) uCorriente.uDesde.value.lerp(new Vector2(origen.x, origen.y), uCorriente.uAlfa.value < 0.02 ? 1 : hacia(5));
        uCorriente.uHasta.value.set(posePlaneta.x, posePlaneta.y);
        const { uDesde: { value: de }, uHasta: { value: a } } = uCorriente;
        uCorriente.uCurva.value.set((de.x + a.x) / 2 + (comp.vertical ? comp.ancho * 0.12 : 0), Math.min(de.y, a.y) - comp.alto * 0.08);
        uCorriente.uAlfa.value += ((origen && vista === 'agregar' ? 1 : 0) - uCorriente.uAlfa.value) * hacia(2.5);
        corriente.visible = uCorriente.uAlfa.value > 0.01;
        const ahora = performance.now();
        mando.estrellas = mando.estrellas.filter(s => {
          if (ahora - s < VUELO * 1000) return true;
          destello = 1;
          return false;
        });
        mando.estrellas.slice(-3).forEach((s, i) => {
          const q = suave((ahora - s) / 1000 / VUELO), c = uCorriente.uCurva.value;
          poner(2 + i, (1 - q) ** 2 * de.x + 2 * q * (1 - q) * c.x + q * q * a.x, (1 - q) ** 2 * de.y + 2 * q * (1 - q) * c.y + q * q * a.y,
            mezclar(120, 50, q) * uU.value, suave(q, 0, 0.1));
        });
        luceros.forEach(l => { l.malla.visible = l.u.uAlfa.value > 0.01; });

        galeria.fuerza = mezclar(enMuro ? 0.34 : album ? 0.8 : vista === 'agregar' ? 0.55 : 0.72, 0.42, ve.abierta);
        galeria.desvio = [-mando.giro * 0.05, -mes * 0.16];

        pintarCielo();
        renderer.render(escena, camara);
      },
      destruir() {
        mando.tocar = null;
        [...piezas].forEach(([clave, p]) => quitarPieza(clave, p));
        escena.traverse(o => {
          if (o instanceof Mesh || o instanceof Points || o instanceof LineSegments) { o.geometry.dispose(); o.material.dispose(); }
        });
        [geoFoto, geoPolvo, geoPolvoChico].forEach(g => g.dispose());
        imagenes.destruir();
      },
    };
    return galeria;
  };
}
