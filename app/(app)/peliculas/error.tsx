'use client';

import { ModuloFallido } from '@/modules/tropiezo/components/ModuloFallido';

export default function PeliculasError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ModuloFallido id="page-cine" clases="cartas momentos cine" frase="No pudimos traer sus películas. Siguen guardadas." error={error} reintentar={unstable_retry} />;
}
