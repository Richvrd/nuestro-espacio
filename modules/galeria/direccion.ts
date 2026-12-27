import type { Elemento } from './types';

const ORIGEN = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** La foto reducida. Las que todavía no tienen miniatura pasan por el servidor de imágenes. */
export function direccionChica(e: Elemento) {
  if (e.miniatura) return e.miniatura;
  return ORIGEN && e.url.startsWith(`${ORIGEN}/`) ? `/_next/image?url=${encodeURIComponent(e.url)}&w=640&q=75` : e.url;
}
