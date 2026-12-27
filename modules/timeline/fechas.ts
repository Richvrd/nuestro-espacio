import { COUPLE } from '@/lib/constants';

export { diaYMes, fechaLarga, hoy } from '@/modules/galeria/fechas';

/** Día en que empezaron a estar juntos, según la hora de Chile. */
const INICIO = new Date(COUPLE.startDate).toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });

const enMs = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`);
export const diasEntre = (desde: string, hasta: string) => Math.round((enMs(hasta) - enMs(desde)) / 86_400_000);
const cuantos = (n: number, uno: string, varios: string) => (n ? `${n} ${n === 1 ? uno : varios}` : '');

/** Años, meses y días completos entre dos fechas. */
function lapso(desde: string, hasta: string) {
  const [a1, m1, d1] = desde.split('-').map(Number), [a2, m2, d2] = hasta.split('-').map(Number);
  let meses = (a2 - a1) * 12 + m2 - m1, dias = d2 - d1;
  if (dias < 0) {
    meses--;
    // Días que pasaron desde el mismo día del mes anterior, o desde su último día si es más corto.
    const largo = new Date(Date.UTC(a2, m2 - 1, 0)).getUTCDate();
    dias = d2 + largo - Math.min(d1, largo);
  }
  return [cuantos(Math.floor(meses / 12), 'año', 'años'), cuantos(meses % 12, 'mes', 'meses'), cuantos(dias, 'día', 'días')].filter(Boolean);
}

/** Lo que ese día significaba en su historia: «Llevaban 4 meses y 1 día juntos». */
export function enSuHistoria(fecha: string) {
  const dias = diasEntre(INICIO, fecha);
  if (!dias) return 'El día en que empezó todo';
  if (dias < 0) return dias === -1 ? 'Faltaba 1 día para estar juntos' : `Faltaban ${-dias} días para estar juntos`;
  const partes = lapso(INICIO, fecha);
  const ultima = partes.pop();
  return `Llevaban ${partes.length ? `${partes.join(', ')} y ` : ''}${ultima} juntos`;
}
