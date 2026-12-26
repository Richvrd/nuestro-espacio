import { createContext } from 'react';
import type { Composicion } from '@/modules/cielo/composicion';

/** Medidas de Inicio para las escenas que se dibujan sobre el cielo. null hasta medir la pantalla. */
export const ComposicionContext = createContext<Composicion | null>(null);
