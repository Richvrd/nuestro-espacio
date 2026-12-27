import type { ReactNode } from 'react';
import { CieloPeliculas } from '@/modules/peliculas/components/CieloPeliculas';

export default function PeliculasLayout({ children }: { children: ReactNode }) {
  return <><CieloPeliculas />{children}</>;
}
