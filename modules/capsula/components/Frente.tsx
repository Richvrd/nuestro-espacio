'use client';

import { type ComponentProps } from 'react';
import { useResumen } from '@/modules/galeria/hooks/useResumen';
import { Detalle } from './Detalle';

/** La cápsula que está al frente de la órbita. Se resume hasta caber entre el título y los controles. */
export function Frente(props: ComponentProps<typeof Detalle>) {
  const ref = useResumen<HTMLDivElement>(4, props.capsula);
  return <div ref={ref} className="car-frente cap-frente" data-tipo={props.capsula.abre_en ? 'fecha' : 'momento'}><Detalle {...props} /></div>;
}
