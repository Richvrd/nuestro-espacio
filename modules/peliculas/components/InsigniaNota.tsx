import type { CSSProperties } from 'react';
import { notaDe } from '../estado';
import type { Nota } from '../types';

export function InsigniaNota({ nota }: { nota: Nota }) {
  const { color, dice } = notaDe(nota);
  return <span className="cin-nota" style={{ '--tono': color } as CSSProperties} title={dice}>{nota}</span>;
}
