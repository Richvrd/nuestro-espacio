'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { completarFoto, traerElementos, traerMeses } from '../datos';
import { Lista } from '../lista';
import type { Elemento, Filtro, GaleriaInicial, Mes } from '../types';

export interface Coleccion {
  filtro: Filtro;
  busca: string;
  meses: Mes[];
  /** Una por mes, en el mismo orden. */
  listas: Lista[];
}

const PUBLICAS = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/`;
/** Las que ya se intentó completar en esta visita. */
const intentadas = new Set<string>();

/** Los meses y sus fotos. Se pide primero el índice y después, de a poco, lo que se mira. */
export function useColeccion(inicial: GaleriaInicial) {
  const [, avisar] = useReducer((n: number) => n + 1, 0);
  const crear = useCallback((filtro: Filtro, busca: string, meses: Mes[], primeros: Elemento[] = []): Coleccion => ({
    filtro, busca, meses,
    listas: meses.map((m, i) => new Lista(`mes:${m.mes}`, m.fotos + m.albumes, desde => traerElementos(m.mes, desde, filtro, busca), avisar, i ? [] : primeros)),
  }), []);
  const [coleccion, setColeccion] = useState(() => crear('todo', '', inicial.meses, inicial.primeros));
  const [ocupada, setOcupada] = useState(false);
  const [fallo, setFallo] = useState(false);
  const pedido = useRef(0);

  /**
   * Vuelve a pedir el índice. Lo que estaba a la vista se conserva hasta que llega lo nuevo.
   * Con "foto", ella (o el álbum en que quedó) pasa al frente.
   * Devuelve el mes en que conviene quedarse, o null si algo falló o ya se pidió otra cosa.
   */
  const cargar = useCallback(async (cambios: { filtro?: Filtro; busca?: string; mes?: string; foto?: string; album?: string | null } = {}): Promise<number | null> => {
    const turno = ++pedido.current;
    const filtro = cambios.filtro ?? coleccion.filtro, busca = cambios.busca ?? coleccion.busca;
    setOcupada(true);
    try {
      const nueva = crear(filtro, busca, await traerMeses(filtro, busca));
      for (const lista of nueva.listas) {
        const antes = coleccion.listas.find(l => l.clave === lista.clave);
        if (antes) lista.irA(Math.min(antes.frente, lista.total - 1), true);
      }
      // El mismo mes o, si ya no tiene nada, el anterior más cercano.
      const exacto = nueva.meses.findIndex(m => m.mes <= (cambios.mes ?? '9999'));
      const quedarse = exacto < 0 ? Math.max(0, nueva.meses.length - 1) : exacto;
      const visible = nueva.listas[quedarse];
      if (visible) {
        if (cambios.foto) await visible.pedir(0);
        const nuevo = visible.elementos.findIndex(e => e && (e.id === cambios.foto || (e.tipo === 'album' && e.id === cambios.album)));
        if (nuevo >= 0) visible.irA(nuevo, true);
        await visible.pedir(visible.frente);
      }
      if (turno !== pedido.current) return null;
      setColeccion(nueva);
      setFallo(false);
      return quedarse;
    } catch {
      if (turno === pedido.current) setFallo(true);
      return null;
    } finally {
      if (turno === pedido.current) setOcupada(false);
    }
  }, [coleccion, crear]);

  /* Las fotos subidas desde la galería anterior no tienen miniatura: se crea la primera vez que se ven. */
  const completando = useRef(false);
  useEffect(() => {
    if (completando.current) return;
    const lista = coleccion.listas.find(l => l.elementos.some(falta));
    const foto = lista?.elementos.find(falta);
    if (!lista || !foto) return;
    intentadas.add(foto.id);
    completando.current = true;
    completarFoto(foto).then(cambios => lista.corregir(foto.id, cambios), () => {}).finally(() => {
      completando.current = false;
      avisar();
    });
  });

  return { ...coleccion, ocupada, fallo, cargar, avisar };
}

function falta(e: Elemento | undefined): e is Elemento {
  return !!e && e.tipo === 'foto' && !e.miniatura && e.url.startsWith(PUBLICAS) && !intentadas.has(e.id);
}
