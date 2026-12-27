import { COUPLE } from '@/lib/constants';

/* Todo se muestra y se elige según la hora de Chile, sin importar el dispositivo. */
const ZONA = 'America/Santiago';

const formato = (valor: string | Date, opciones: Intl.DateTimeFormatOptions) => new Date(valor).toLocaleString('es-CL', { ...opciones, timeZone: ZONA });
/** «7 de febrero de 2027» */
export const diaLargo = (v: string | Date) => formato(v, { day: 'numeric', month: 'long', year: 'numeric' });
/** «7 de febrero» */
export const diaCorto = (v: string | Date) => formato(v, { day: 'numeric', month: 'long' });
/** «16:45» */
export const hora = (v: string | Date) => formato(v, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** «domingo, 7 de febrero de 2027 a las 16:45» */
export const cuando = (v: string | Date) => `${formato(v, { weekday: 'long' })} ${diaLargo(v)} a las ${hora(v)}`;

/** El día en Chile, como 2027-02-07. */
export const diaEnChile = (v: Date) => v.toLocaleDateString('en-CA', { timeZone: ZONA });

/** Cuánto hay que sumarle a la hora de Chile para tener la universal. */
const desfase = (ms: number) => ms - Date.parse(`${new Date(ms).toLocaleString('sv-SE', { timeZone: ZONA }).replace(' ', 'T')}Z`);
/** El instante en que en Chile son esa fecha y esa hora. */
export function enChile(fecha: string, horaDelDia: string): Date {
  const ms = Date.parse(`${fecha}T${horaDelDia || '00:00'}:00Z`);
  return new Date(ms + desfase(ms + desfase(ms)));
}

/** El mismo día, meses después; si ese mes es más corto, su último día. */
function masMeses(fecha: string, meses: number) {
  const [a, m, d] = fecha.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo))).toISOString().slice(0, 10);
}
export function proximoAniversario(hoy: string) {
  const dia = diaEnChile(COUPLE.startDate).slice(5), anio = Number(hoy.slice(0, 4));
  return `${hoy.slice(5) < dia ? anio : anio + 1}-${dia}`;
}
export const atajos = (hoy: string): [string, string][] => [
  ['En un mes', masMeses(hoy, 1)], ['Nuestro aniversario', proximoAniversario(hoy)], ['En seis meses', masMeses(hoy, 6)], ['En un año', masMeses(hoy, 12)],
];

/** Lo que falta, en días, horas, minutos y segundos. */
export function faltan(hasta: string, ahora: number) {
  const s = Math.max(0, Math.ceil((Date.parse(hasta) - ahora) / 1000));
  return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60] as const;
}

/** «1:05» */
export const reloj = (segundos: number) => `${Math.floor(segundos / 60)}:${String(Math.floor(segundos) % 60).padStart(2, '0')}`;
