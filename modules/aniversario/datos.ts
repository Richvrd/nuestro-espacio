import { createClient } from '@/lib/supabase/client';
import type { Elemento } from '@/modules/galeria/types';
import { subirArchivo } from '@/modules/musica/datos';
import { periodoDe } from '@/modules/resumen/datos';
import { type Aniversario, type Marca, vacio } from './types';

/* Todo pasa por los permisos de la base: solo ricardo escribe, y Sarai no lee nada antes de la fecha. */

const DEPOSITO = 'aniversarios';
/** Segundos que valen las direcciones de los archivos. */
const VIGENCIA = 6 * 3600;
const PAGINA = 1000;

export async function traerAniversario(numero: number): Promise<Aniversario> {
  const { data, error } = await createClient().from('aniversarios').select('*').eq('numero', numero).maybeSingle();
  if (error) throw error;
  return { ...vacio(numero), ...data };
}

/** Guarda solo lo que cambió. La primera vez crea la fila. */
export async function guardarAniversario(numero: number, cambios: Partial<Aniversario>) {
  const { error } = await createClient().from('aniversarios').upsert({ ...cambios, numero });
  if (error) throw error;
}

export async function traerMarcas(numero: number): Promise<Marca[]> {
  const { data, error } = await createClient().from('aniversario_fotos').select('foto_id, papel, texto').eq('numero', numero);
  if (error) throw error;
  return data as Marca[];
}

/** Una foto sin papel ni texto vuelve a la selección automática. */
export async function marcarFoto(numero: number, { foto_id, papel, texto }: Marca) {
  const supabase = createClient();
  if (!papel && !texto.trim()) {
    const { error } = await supabase.from('aniversario_fotos').delete().eq('numero', numero).eq('foto_id', foto_id);
    if (error) throw error;
    return;
  }
  await guardarAniversario(numero, {});
  const { error } = await supabase.from('aniversario_fotos').upsert({ numero, foto_id, papel, texto: texto.trim() });
  if (error) throw error;
}

/** Las fotos con fecha dentro del año que se celebra, incluidas las de los álbumes. */
export async function traerFotosDelAnio(numero: number): Promise<Elemento[]> {
  const { desde, hasta } = periodoDe(numero);
  const fotos: Elemento[] = [];
  for (;;) {
    const { data, error } = await createClient().from('galeria').select('*').eq('tipo', 'foto').gte('fecha', desde).lt('fecha', hasta)
      .order('fecha').order('id').range(fotos.length, fotos.length + PAGINA - 1);
    if (error) throw error;
    fotos.push(...data);
    if (data.length < PAGINA) return fotos;
  }
}

/** Dirección temporal de un archivo privado. */
export async function firmar(archivo: string): Promise<string> {
  const { data, error } = await createClient().storage.from(DEPOSITO).createSignedUrl(archivo, VIGENCIA);
  if (error) throw error;
  return data.signedUrl;
}

/** Devuelve el nombre con el que quedó guardado. */
export async function subir(numero: number, datos: Blob, extension: string, tipo: string, senal: AbortSignal, alAvanzar: (parte: number) => void) {
  const archivo = `${numero}/${crypto.randomUUID()}.${extension}`;
  await subirArchivo(datos, archivo, tipo, senal, alAvanzar, DEPOSITO);
  return archivo;
}

/** Si falla, queda como «archivo sin uso» y se puede borrar desde Mantenimiento. */
export async function borrar(archivo: string | null) {
  if (archivo) await createClient().storage.from(DEPOSITO).remove([archivo]).catch(() => {});
}
