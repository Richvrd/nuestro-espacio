import { buscarEnTmdb, esLaPareja } from '@/modules/peliculas/tmdb';

export async function GET(request: Request) {
  const texto = new URL(request.url).searchParams.get('q')?.trim().slice(0, 100) ?? '';
  if (!await esLaPareja()) return Response.json({ error: 'Sin sesión' }, { status: 401 });
  if (texto.length < 2) return Response.json([]);
  try { return Response.json(await buscarEnTmdb(texto)); } catch (e) {
    console.error('Cine: falló la búsqueda', (e as Error).message);
    return Response.json({ error: 'TMDB no respondió' }, { status: 502 });
  }
}
