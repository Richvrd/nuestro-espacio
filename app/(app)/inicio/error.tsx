'use client';

import { Tropiezo } from '@/modules/tropiezo/components/Tropiezo';

export default function InicioError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <Tropiezo error={error} reintentar={unstable_retry} />;
}
