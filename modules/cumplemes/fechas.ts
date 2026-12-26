import { COUPLE } from '@/lib/constants';

/** El evento se puede ver desde el día en que se cumple el mes y los cuatro siguientes. */
const DIAS_VISIBLE = 5;
const DIA = 86_400_000;

/** Día del calendario en Chile, como 2027-01-07. */
export function diaEnChile(fecha: Date) {
  return fecha.toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });
}

const NUMEROS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez', 'Once'];

/** «Once meses de nosotros», «Un año y dos meses de nosotros» */
export function frase(meses: number) {
  const años = Math.floor(meses / 12), resto = meses % 12;
  const partes = [
    años > 0 && `${NUMEROS[años] ?? años} ${años === 1 ? 'año' : 'años'}`,
    resto > 0 && `${NUMEROS[resto]} ${resto === 1 ? 'mes' : 'meses'}`,
  ].filter((p): p is string => !!p);
  if (partes[1]) partes[1] = partes[1].toLowerCase();
  return `${partes.join(' y ')} de nosotros`;
}

/** El cumple mes que se celebra hoy o, si no hay, el próximo. Los días van de "desde" a "hasta". */
export function cumpleMesDe(ahora: Date) {
  const inicio = diaEnChile(COUPLE.startDate).split('-').map(Number);
  const hoy = diaEnChile(ahora);
  const dia = (numero: number) => new Date(Date.UTC(inicio[0], inicio[1] - 1 + numero, inicio[2]));
  const texto = (d: Date) => d.toISOString().slice(0, 10);
  let numero = 1;
  while (texto(new Date(dia(numero).getTime() + (DIAS_VISIBLE - 1) * DIA)) < hoy) numero++;
  const fecha = dia(numero);
  return {
    numero,
    esAhora: texto(fecha) <= hoy,
    desde: texto(dia(numero - 1)),
    hasta: texto(new Date(fecha.getTime() + (DIAS_VISIBLE - 1) * DIA)),
    fecha,
  };
}
