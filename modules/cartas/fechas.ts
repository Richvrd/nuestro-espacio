/* Siempre con la hora de Chile, para que el servidor y el navegador escriban lo mismo. */
const formato = (valor: string, opciones: Intl.DateTimeFormatOptions) =>
  new Date(valor).toLocaleDateString('es-CL', { ...opciones, timeZone: 'America/Santiago' });

/** «20 de octubre de 2026» */
export const fechaLarga = (valor: string) => formato(valor, { day: 'numeric', month: 'long', year: 'numeric' });
/** «20 de octubre» */
export const diaYMes = (valor: string) => formato(valor, { day: 'numeric', month: 'long' });
/** «Octubre de 2026» */
export const mesYAnio = (valor: string) => {
  const t = formato(valor, { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
