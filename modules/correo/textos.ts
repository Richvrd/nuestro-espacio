const FECHA = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'America/Santiago' });
const HORA = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Santiago' });

/** «26 de diciembre a las 18:40», en hora de Chile. */
export const diaYHora = (valor: string) => {
  const fecha = new Date(valor);
  return `${FECHA.format(fecha)} a las ${HORA.format(fecha)}`;
};

/** Dirección para el botón. En la vista previa, vuelve a la misma vista previa. */
export const enlace = (ruta: string) => `https://${process.env.VERCEL_BRANCH_URL ?? 'nuestro-espacio.space'}${ruta}`;

/** Solo se avisa de lo recién creado: pedir el aviso de algo antiguo no envía nada. */
export const reciente = (creada: string) => Date.now() - Date.parse(creada) < 3600_000;
