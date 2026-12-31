'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { musica } from '@/components/layout/musica';
import { anotarReproduccion, enlazar, listar, quitar as quitarDatos } from '../datos';
import { crearEscucha } from '../escucha';
import type { Cancion } from '../types';

export const planetaDe = (i: number) => `/musica/planeta-${((i % 8) + 8) % 8}.webp`;

/** Una sola canción a la vez, en un <audio> que vive en la barra y no se corta al cambiar de página. */
export function useReproductor() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const enlacesRef = useRef<Record<string, string>>({});
  /** Canción cuya dirección ya se renovó, para no insistir sin fin. */
  const renovadaRef = useRef('');
  const [canciones, setCanciones] = useState<Cancion[] | null>(null);
  const [indice, setIndice] = useState(-1);
  const [sonando, setSonando] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [error, setError] = useState('');
  const [escuchar] = useState(() => crearEscucha(anotarReproduccion));
  const actual = canciones?.[indice] ?? null;

  const cargar = useCallback(async () => {
    setError('');
    try {
      const lista = await listar();
      enlacesRef.current = await enlazar(lista.map(c => c.archivo));
      setCanciones(lista);
      setIndice(i => (i < 0 && lista.length ? Math.floor(Math.random() * lista.length) : i));
    } catch {
      setError('No se pudo cargar la música.');
    }
  }, []);

  const tocar = useCallback((i: number) => {
    const el = audioRef.current;
    const cancion = canciones?.[i];
    if (!el || !cancion) return;
    const url = enlacesRef.current[cancion.archivo];
    if (el.dataset.id !== cancion.id) {
      el.dataset.id = cancion.id;
      renovadaRef.current = '';
      el.src = url ?? '';
      setTiempo(0);
    }
    setError('');
    setIndice(i);
    el.play().catch(() => {});
  }, [canciones]);

  const alternar = useCallback(() => {
    const el = audioRef.current;
    if (el && !el.paused) el.pause();
    else tocar(indice);
  }, [indice, tocar]);

  const total = canciones?.length ?? 0;
  const siguiente = useCallback(() => {
    if (total === 1 && audioRef.current) audioRef.current.currentTime = 0;
    if (total) tocar((indice + 1) % total);
  }, [indice, total, tocar]);

  const anterior = useCallback(() => {
    const el = audioRef.current;
    if (el && (el.currentTime > 3 || total === 1)) el.currentTime = 0;
    else if (total) tocar((indice - 1 + total) % total);
  }, [indice, total, tocar]);

  const irA = useCallback((segundos: number) => {
    const el = audioRef.current;
    if (!el || !el.dataset.id) return;
    el.currentTime = segundos;
    setTiempo(segundos);
  }, []);

  /** La dirección pudo vencer con la página abierta: se pide otra una vez. */
  const alFallar = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !actual || el.dataset.id !== actual.id) return;
    const desde = el.currentTime;
    if (renovadaRef.current !== actual.id) {
      renovadaRef.current = actual.id;
      try {
        Object.assign(enlacesRef.current, await enlazar([actual.archivo], true));
        if (el.dataset.id !== actual.id) return;
        el.src = enlacesRef.current[actual.archivo] ?? '';
        el.currentTime = desde;
        await el.play();
        return;
      } catch { /* sigue abajo */ }
      if (el.dataset.id !== actual.id) return;
    }
    el.dataset.id = '';
    setSonando(false);
    setError('No se pudo reproducir esta canción.');
  }, [actual]);

  const agregar = useCallback(async (nueva: Cancion) => {
    setCanciones(lista => [...(lista ?? []), nueva]);
    setIndice(i => Math.max(i, 0));
    try { Object.assign(enlacesRef.current, await enlazar([nueva.archivo], true)); } catch { /* se pedirá al tocarla */ }
  }, []);

  const quitar = useCallback(async (cancion: Cancion) => {
    await quitarDatos(cancion);
    const el = audioRef.current;
    const i = canciones?.indexOf(cancion) ?? -1;
    if (el?.dataset.id === cancion.id) {
      el.pause();
      el.dataset.id = '';
      el.removeAttribute('src');
      setTiempo(0);
    }
    setCanciones(lista => lista?.filter(c => c.id !== cancion.id) ?? null);
    setIndice(j => (i < j || j === total - 1 ? j - 1 : j));
  }, [canciones, total]);

  // El evento de cumple mes calla la música y la devuelve al terminar.
  useEffect(() => {
    let callada = false;
    musica.callar = () => {
      const el = audioRef.current;
      if (el && !el.paused) { el.pause(); callada = true; }
    };
    musica.volver = () => {
      if (callada) audioRef.current?.play().catch(() => {});
      callada = false;
    };
    return () => { musica.callar = musica.volver = () => {}; };
  }, []);

  // Controles en la pantalla de bloqueo y en los audífonos.
  useEffect(() => {
    if (!('mediaSession' in navigator) || !actual) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: actual.titulo,
      artist: actual.artista,
      album: 'Nuestro Espacio',
      artwork: [{ src: planetaDe(indice), sizes: '440x440', type: 'image/webp' }],
    });
  }, [actual, indice]);
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const acciones: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['previoustrack', anterior],
      ['nexttrack', siguiente],
      ['seekto', d => { if (d.seekTime !== undefined) irA(d.seekTime); }],
    ];
    acciones.forEach(([a, fn]) => { try { navigator.mediaSession.setActionHandler(a, fn); } catch { /* acción sin soporte */ } });
    return () => acciones.forEach(([a]) => { try { navigator.mediaSession.setActionHandler(a, null); } catch { /* igual */ } });
  }, [anterior, siguiente, irA]);

  const audio = {
    ref: audioRef,
    preload: 'auto' as const,
    onPlay: () => setSonando(true),
    onPause: () => setSonando(false),
    onTimeUpdate: (e: React.SyntheticEvent<HTMLAudioElement>) => {
      const { dataset: { id }, currentTime, duration } = e.currentTarget;
      if (!id) return;
      setTiempo(currentTime);
      escuchar(id, currentTime, duration);
    },
    onEnded: siguiente,
    onError: alFallar,
  };

  return { audio, canciones, indice, actual, sonando, tiempo, error, cargar, tocar, alternar, siguiente, anterior, irA, agregar, quitar };
}
