/**
 * Fuera del sitio publicado las señales se guardan como pruebas: no aparecen en él
 * y se pueden recargar sin esperar. Solo para el servidor.
 */
export const EN_PRUEBAS = process.env.VERCEL_ENV !== 'production';
