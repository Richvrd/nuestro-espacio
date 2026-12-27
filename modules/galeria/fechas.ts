import type { Elemento, Mes } from './types';

const formato = (valor: string, opciones: Intl.DateTimeFormatOptions) =>
  new Date(`${valor}T00:00:00Z`).toLocaleDateString('es-CL', { ...opciones, timeZone: 'UTC' });
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** «19 de diciembre» */
export const diaYMes = (fecha: string) => formato(fecha, { day: 'numeric', month: 'long' });
/** «19 de diciembre de 2026» */
export const fechaLarga = (fecha: string) => formato(fecha, { day: 'numeric', month: 'long', year: 'numeric' });
/** «Diciembre» para 2026-12 */
export const nombreMes = (mes: string) => mayuscula(formato(`${mes}-01`, { month: 'long' }));
export const mesCorto = (mes: string) => formato(`${mes}-01`, { month: 'short' }).replace('.', '').slice(0, 3);
export const anio = (mes: string) => mes.slice(0, 4);

/** Hoy en el dispositivo, como 2026-12-19. */
export function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const cuantasFotos = (n: number) => contar(n, 'foto', 'fotos');

/** «24 fotos y 2 álbumes» */
export function resumen({ fotos, albumes }: Mes) {
  return [fotos > 0 && cuantasFotos(fotos), albumes > 0 && contar(albumes, 'álbum', 'álbumes')].filter(Boolean).join(' y ');
}

/** «del 3 al 9 de diciembre», «del 28 de noviembre al 2 de diciembre» o «19 de diciembre» */
export function periodo(desde: string, hasta: string) {
  if (desde === hasta) return `del ${diaYMes(hasta)}`;
  if (desde.slice(0, 7) === hasta.slice(0, 7)) return `del ${Number(desde.slice(8))} al ${diaYMes(hasta)}`;
  if (desde.slice(0, 4) === hasta.slice(0, 4)) return `del ${diaYMes(desde)} al ${diaYMes(hasta)}`;
  return `del ${fechaLarga(desde)} al ${fechaLarga(hasta)}`;
}

/** Los nombres de archivo que quedaron como título en la galería anterior no dicen nada. */
export function tituloDe({ titulo }: Pick<Elemento, 'titulo'>) {
  const t = titulo.trim();
  return !/\s/.test(t) && /[\d_]/.test(t) ? '' : t;
}

/** Cómo se nombra cuando hace falta decir algo, por ejemplo a un lector de pantalla. */
export function nombreDe(e: Elemento) {
  return tituloDe(e) || (e.tipo === 'album' ? 'Álbum sin título' : `Foto del ${fechaLarga(e.fecha)}`);
}
