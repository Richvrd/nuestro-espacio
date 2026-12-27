import { esLaPareja, fichaDeTmdb } from '@/modules/peliculas/tmdb';

export async function GET(request: Request) {
  const parametros = new URL(request.url).searchParams;
  const tipo = parametros.get('tipo'), id = Number(parametros.get('id'));
  if (!await esLaPareja()) return Response.json({ error: 'Sin sesión' }, { status: 401 });
  if ((tipo !== 'pelicula' && tipo !== 'serie') || !Number.isInteger(id) || id <= 0) return Response.json({ error: 'Título desconocido' }, { status: 400 });
  try { return Response.json(await fichaDeTmdb(tipo, id)); } catch (e) {
    console.error('Cine: falló la ficha', (e as Error).message);
    return Response.json({ error: 'TMDB no respondió' }, { status: 502 });
  }
}
