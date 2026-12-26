import { useState, useEffect } from 'react';
import { COUPLE } from '@/lib/constants';

export interface TiempoJuntos {
  years: number;
  months: number;
  /** Días completos después de los años y meses. */
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** Días completos desde el inicio. */
  totalDays: number;
  /** Días que tiene el mes en curso, contado de aniversario a aniversario. */
  daysInMonth: number;
}

const DIA = 86_400_000;

function sumarMeses(fecha: Date, meses: number) {
  const r = new Date(fecha);
  r.setMonth(r.getMonth() + meses);
  return r;
}

export function calcularTiempo(ahora: Date): TiempoJuntos {
  const inicio = COUPLE.startDate;
  let meses = (ahora.getFullYear() - inicio.getFullYear()) * 12 + ahora.getMonth() - inicio.getMonth();
  if (sumarMeses(inicio, meses) > ahora) meses--;
  const ancla = sumarMeses(inicio, meses);
  const resto = ahora.getTime() - ancla.getTime();
  const segundos = Math.floor(resto / 1000);
  return {
    years: Math.floor(meses / 12),
    months: meses % 12,
    days: Math.floor(resto / DIA),
    hours: Math.floor(segundos / 3600) % 24,
    minutes: Math.floor(segundos / 60) % 60,
    seconds: segundos % 60,
    totalDays: Math.floor((ahora.getTime() - inicio.getTime()) / DIA),
    daysInMonth: Math.round((sumarMeses(inicio, meses + 1).getTime() - ancla.getTime()) / DIA),
  };
}

/** null hasta montar en el navegador: el servidor no conoce la hora local. */
export function useCounter(): TiempoJuntos | null {
  const [tiempo, setTiempo] = useState<TiempoJuntos | null>(null);
  useEffect(() => {
    let id: number;
    const actualizar = () => {
      setTiempo(calcularTiempo(new Date()));
      // Se alinea con el cambio de segundo del reloj 3D.
      id = window.setTimeout(actualizar, 1000 - ((Date.now() - COUPLE.startDate.getTime()) % 1000));
    };
    id = window.setTimeout(actualizar, 0);
    return () => window.clearTimeout(id);
  }, []);
  return tiempo;
}
