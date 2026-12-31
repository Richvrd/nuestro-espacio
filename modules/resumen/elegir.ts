import type { Clase, Dato, Resumen } from './types';

/** Con menos que esto, un dato se ve pobre dentro del evento y se omite. */
const MINIMOS: Record<Clase, number> = { cartas: 3, cancion: 5, senales: 5, mes: 3, momentos: 3, cine: 3, capsulas: 2 };
/** Los que caben en el evento, de 4 segundos cada uno. */
export const EN_EVENTO = 4;

const cuantas = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;
const fecha = (dia: string, forma: Intl.DateTimeFormatOptions) => new Date(`${dia}T00:00:00Z`).toLocaleDateString('es-CL', { ...forma, timeZone: 'UTC' });
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Todos los datos que existen, del más bonito al más simple. "minimos" deja solo los que lucen en el evento. */
export function datosDe(r: Resumen, desde: string, minimos: boolean): Dato[] {
  const datos: Dato[] = [];
  const agregar = (clase: Clase, cantidad: number, destacado: string, frase: string, detalle = '') => {
    if (cantidad >= (minimos ? MINIMOS[clase] : 1)) datos.push({ clase, destacado, frase, detalle });
  };
  const { cartas, canciones, senales, fotos, cine, capsulas } = r;

  agregar('cartas', cartas.total, `${cartas.total}`, cartas.total === 1 ? 'carta escrita' : 'cartas escritas',
    cartas.larga ? `La más larga tiene ${cuantas(cartas.larga.palabras, 'palabra', 'palabras')}` : '');
  if (canciones.favorita) {
    // Si se empezó a contar con el año ya avanzado, no se puede decir «del año».
    const parcial = canciones.desde && canciones.desde > desde;
    agregar('cancion', canciones.favorita.veces, canciones.favorita.titulo,
      parcial ? `La más escuchada desde ${fecha(canciones.desde!, { month: 'long' })}` : 'La más escuchada del año',
      `Sonó ${cuantas(canciones.favorita.veces, 'vez', 'veces')}`);
  }
  agregar('senales', senales.total, `${senales.total}`, senales.total === 1 ? 'vez pensaron en el otro' : 'veces pensaron en el otro',
    senales.a_la_vez ? `${cuantas(senales.a_la_vez, 'vez', 'veces')}, casi al mismo tiempo` : '');
  if (fotos.mes) {
    agregar('mes', fotos.mes.fotos, mayuscula(fecha(`${fotos.mes.mes}-01`, { month: 'long' })), 'Su mes con más recuerdos', cuantas(fotos.mes.fotos, 'foto', 'fotos'));
  }
  agregar('momentos', r.momentos, `${r.momentos}`, r.momentos === 1 ? 'momento guardado' : 'momentos guardados');
  const titulos = cine.peliculas + cine.series;
  agregar('cine', titulos, `${titulos}`, cine.series ? (titulos === 1 ? 'serie vista' : 'películas y series vistas') : (titulos === 1 ? 'película vista' : 'películas vistas'),
    cine.mejor ? `Su favorita: ${cine.mejor.titulo}` : '');
  agregar('capsulas', capsulas.selladas, `${capsulas.selladas}`, capsulas.selladas === 1 ? 'cápsula sellada' : 'cápsulas selladas');
  return datos;
}

/** Los que aparecen dentro del evento. Si no hay al menos dos que luzcan, el evento sigue sin esta parte. */
export function paraElEvento(r: Resumen, desde: string): Dato[] {
  const datos = datosDe(r, desde, true).slice(0, EN_EVENTO);
  return datos.length > 1 ? datos : [];
}
