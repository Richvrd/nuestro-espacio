'use client';

import { ModuloFallido } from '@/modules/tropiezo/components/ModuloFallido';

export default function GaleriaError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ModuloFallido id="page-galeria" clases="" frase="No pudimos reunir sus recuerdos. Siguen guardados." error={error} reintentar={unstable_retry} />;
}
