import { useSyncExternalStore } from 'react';

/**
 * cargando: three.js todavía no llega (el fondo queda liso y el cielo aparece con un fundido).
 * activo:   la escena 3D está dibujando.
 * respaldo: sin WebGL o falló la carga; se usan StarField y planetas en CSS.
 */
export type EstadoCielo = 'cargando' | 'activo' | 'respaldo';

let estado: EstadoCielo = 'cargando';
const suscriptores = new Set<() => void>();

export function setEstadoCielo(nuevo: EstadoCielo) {
  if (nuevo === estado) return;
  estado = nuevo;
  suscriptores.forEach(fn => fn());
}

function suscribir(fn: () => void) {
  suscriptores.add(fn);
  return () => { suscriptores.delete(fn); };
}

export function useEstadoCielo(): EstadoCielo {
  return useSyncExternalStore(suscribir, () => estado, () => 'cargando');
}
