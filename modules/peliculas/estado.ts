import { COUPLE } from '@/lib/constants';
import { type Filtro, NOTAS, type Nota, type Opinion, type Titulo } from './types';

export const otraPersona = (nombre: string) => (nombre === COUPLE.name1 ? COUPLE.name2 : COUPLE.name1);
export const notaDe = (valor: Nota) => NOTAS.find(n => n.valor === valor)!;
const lugar = (valor: Nota) => NOTAS.findIndex(n => n.valor === valor);

/* ── Opiniones ── */

/** Cuánto coincidieron, de 0 a 100. */
export const afinidad = (a: Nota, b: Nota) => Math.round(100 * (1 - Math.abs(lugar(a) - lugar(b)) / (NOTAS.length - 1)));
export function fraseAfinidad(parte: number) {
  if (parte === 100) return 'Sintieron exactamente lo mismo';
  if (parte >= 80) return 'Casi en la misma sintonía';
  if (parte >= 50) return 'La vieron con ojos distintos';
  return 'Tienen mucho de qué hablar';
}
export const opinionesDe = (t: Titulo, opiniones: Opinion[]) => opiniones.filter(o => o.cine_id === t.id);
/** De 0 (F) a 1 (SSS), o null si no se conoce ninguna nota. */
export function valorDe(t: Titulo, opiniones: Opinion[]) {
  const suyas = opinionesDe(t, opiniones);
  return suyas.length ? suyas.reduce((n, o) => n + 1 - lugar(o.nota) / (NOTAS.length - 1), 0) / suyas.length : null;
}
/** Cuánto brilla su cometa: tenue si está por verse, y más cuanto mejor nota le dieron. */
export function brilloDe(t: Titulo, opiniones: Opinion[]) {
  if (t.estado === 'pendiente') return 0.3 + 0.12 * Math.min(2, t.quieren.length);
  if (t.estado === 'viendo') return 0.7;
  const valor = valorDe(t, opiniones);
  return valor === null ? 0.62 : 0.5 + 0.5 * valor;
}

/* ── Orden ── */
const ultimaVista = (t: Titulo) => t.vistas.reduce<string>((m, v) => (v && v > m ? v : m), '');
export const FILTRO_DE = { pendiente: 'pendientes', viendo: 'viendo', vista: 'vistas' } as const satisfies Record<Titulo['estado'], Filtro>;
/** Por ver: primero las que quieren los dos. Vistas: de la más reciente a la más antigua. */
export function ordenar(titulos: Titulo[]) {
  return [...titulos].sort((a, b) => b.quieren.length * +(b.estado === 'pendiente') - a.quieren.length * +(a.estado === 'pendiente')
    || ultimaVista(b).localeCompare(ultimaVista(a)) || b.creada_en.localeCompare(a.creada_en) || a.id.localeCompare(b.id));
}

/* ── Series ── */
export const capitulosVistos = (t: Titulo) => (t.estado === 'vista'
  ? t.temporadas.reduce((n, c) => n + c, 0)
  : t.temporadas.slice(0, t.temporada - 1).reduce((n, c) => n + c, 0) + t.capitulo);
/** El que sigue, o null si ya vieron el último que se conoce. */
export function siguienteCapitulo({ temporada, capitulo, temporadas }: Pick<Titulo, 'temporada' | 'capitulo' | 'temporadas'>) {
  const cuantos = temporadas[temporada - 1];
  if (cuantos === undefined || capitulo < cuantos) return { temporada, capitulo: capitulo + 1 };
  return temporada < temporadas.length ? { temporada: temporada + 1, capitulo: 1 } : null;
}

/* ── Textos ── */
export function duracion(minutos: number) {
  const h = Math.floor(minutos / 60), m = minutos % 60;
  return !h ? `${m} min` : m ? `${h} h ${m} min` : `${h} h`;
}
export function clase(t: Pick<Titulo, 'tipo' | 'anio' | 'minutos' | 'temporadas'>) {
  const partes = [`${t.tipo === 'serie' ? 'Serie' : 'Película'}${t.anio ? ` de ${t.anio}` : ''}`];
  if (t.temporadas.length) partes.push(t.temporadas.length === 1 ? 'una temporada' : `${t.temporadas.length} temporadas`);
  if (t.minutos) partes.push(t.tipo === 'serie' ? `capítulos de ${duracion(t.minutos)}` : duracion(t.minutos));
  return partes.join(', ');
}
export function quienesQuieren(t: Titulo, yo: { id: string; nombre: string }) {
  const mia = t.quieren.includes(yo.id), suya = t.quieren.some(q => q !== yo.id), otra = otraPersona(yo.nombre);
  return mia && suya ? 'Los dos la quieren ver' : mia ? 'Tú la quieres ver' : suya ? `${otra} la quiere ver` : '';
}
const enPalabras = (dia: string, opciones: Intl.DateTimeFormatOptions) => new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-CL', { ...opciones, timeZone: 'UTC' });
/** «3 de mayo de 2026» */
export const diaLargo = (dia: string) => enPalabras(dia, { day: 'numeric', month: 'long', year: 'numeric' });
/** «La vieron el 3 de mayo de 2026», «La han visto 3 veces, la última el…» */
export function cuandoLaVieron(t: Titulo) {
  const ultima = ultimaVista(t), n = t.vistas.length;
  if (n <= 1) return ultima ? `La vieron el ${diaLargo(ultima)}` : 'La vieron juntos';
  return `La han visto ${n} veces${ultima ? `, la última el ${diaLargo(ultima)}` : ''}`;
}
/** Para buscar sin distinguir tildes ni mayúsculas. */
export const simple = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/* ── ¿Qué vemos hoy? ── */
export interface Gustos { tiempo: number; genero: string; tipo: '' | Titulo['tipo'] }
export const TIEMPOS: [number, string][] = [[0, 'El que sea'], [60, 'Una hora'], [100, 'Hora y media'], [130, 'Dos horas']];
/** Las que se pueden sortear: por ver y las series que van viendo. */
export const candidatas = (titulos: Titulo[], g: Gustos) => titulos.filter(t => t.estado !== 'vista'
  && (!g.tiempo || (t.minutos !== null && t.minutos <= g.tiempo)) && (!g.genero || t.generos.includes(g.genero)) && (!g.tipo || t.tipo === g.tipo));
/** Las que quieren los dos tienen el triple de posibilidades. "azar" va de 0 a 1. */
export function sortear(lista: Titulo[], azar: number): Titulo | null {
  const peso = (t: Titulo) => (t.quieren.length > 1 ? 3 : 1);
  let resto = azar * lista.reduce((n, t) => n + peso(t), 0);
  for (const t of lista) { resto -= peso(t); if (resto < 0) return t; }
  return lista.at(-1) ?? null;
}
export function generosDe(titulos: Titulo[]) {
  const veces = new Map<string, number>();
  for (const t of titulos) for (const g of t.generos) veces.set(g, (veces.get(g) ?? 0) + 1);
  return [...veces].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
}

/* ── Su historia de cine ── */
export function resumir(titulos: Titulo[], opiniones: Opinion[]) {
  const vistas = titulos.filter(t => t.estado === 'vista');
  const minutos = titulos.reduce((n, t) => n + (t.minutos ?? 0) * (t.tipo === 'serie' ? capitulosVistos(t) : t.vistas.length), 0);
  const juntas = vistas.flatMap(titulo => {
    const [a, b] = opinionesDe(titulo, opiniones);
    return a && b ? [{ titulo, parte: afinidad(a.nota, b.nota), valor: valorDe(titulo, opiniones)! }] : [];
  });
  const porParte = [...juntas].sort((a, b) => b.parte - a.parte || b.valor - a.valor);
  return {
    peliculas: vistas.filter(t => t.tipo === 'pelicula').length,
    series: vistas.filter(t => t.tipo === 'serie').length,
    minutos,
    /** Hay títulos vistos de los que no se sabe cuánto duran. */
    sinDuracion: vistas.filter(t => !t.minutos).length,
    generos: generosDe(vistas).slice(0, 5),
    afinidad: juntas.length ? Math.round(juntas.reduce((n, j) => n + j.parte, 0) / juntas.length) : null,
    favoritas: [...juntas].filter(j => j.valor >= 0.8).sort((a, b) => b.valor - a.valor).slice(0, 4),
    coinciden: porParte.filter(j => j.parte === 100).slice(0, 4),
    discrepan: porParte.filter(j => j.parte <= 67).reverse().slice(0, 4),
    faltan: vistas.filter(t => t.opinaron.length < 2).length,
    repetidas: vistas.filter(t => t.tipo === 'pelicula' && t.vistas.length > 1).sort((a, b) => b.vistas.length - a.vistas.length).slice(0, 3),
  };
}
