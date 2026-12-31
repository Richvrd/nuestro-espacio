'use client';

import { type KeyboardEvent, useState, useSyncExternalStore } from 'react';
import { COUPLE } from '@/lib/constants';
import { diaEnChile } from '@/modules/cumplemes/fechas';
import { Mantenimiento } from './Mantenimiento';
import { Preparar } from './Preparar';
import { Resumen } from './Resumen';

const PESTAÑAS = ['aniversarios', 'resumen', 'mantenimiento'] as const;
type Pestaña = (typeof PESTAÑAS)[number];
const NOMBRES: Record<Pestaña, string> = { aniversarios: 'Aniversarios', resumen: 'Resumen', mantenimiento: 'Mantenimiento' };
/** Días que un aniversario sigue siendo el actual después de su fecha. */
const DIAS = 5;

/** El aniversario que se prepara o se celebra hoy. */
function actual() {
  const inicio = diaEnChile(COUPLE.startDate);
  const dia = diaEnChile(new Date(Date.now() - (DIAS - 1) * 86_400_000));
  return Math.max(1, Number(dia.slice(0, 4)) - Number(inicio.slice(0, 4)) + (dia.slice(5) > inicio.slice(5) ? 1 : 0));
}
// La pestaña va en la dirección, para volver a la misma al recargar.
const suscribir = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };
const leer = () => window.location.hash.slice(1);

export function Panel() {
  const almohadilla = useSyncExternalStore(suscribir, leer, () => '');
  const pestaña = PESTAÑAS.find(p => p === almohadilla) ?? 'aniversarios';
  const [proximo] = useState(actual);
  const [numero, setNumero] = useState(proximo);
  const ir = (p: Pestaña) => { window.history.replaceState(null, '', `#${p}`); window.dispatchEvent(new HashChangeEvent('hashchange')); };
  function alTeclear(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    const n = (i + paso + PESTAÑAS.length) % PESTAÑAS.length;
    ir(PESTAÑAS[n]);
    (e.currentTarget.parentElement?.children[n] as HTMLElement).focus();
  }
  return (
    <div className="panel">
      <div className="pan-barra">
        <div role="tablist" aria-label="Partes del panel">
          {PESTAÑAS.map((p, i) => <button key={p} type="button" role="tab" id={`pan-${p}`} aria-controls="pan-contenido" aria-selected={p === pestaña} tabIndex={p === pestaña ? 0 : -1} onClick={() => ir(p)} onKeyDown={e => alTeclear(e, i)}>{NOMBRES[p]}</button>)}
        </div>
        <p>Solo tú puedes ver este panel</p>
      </div>
      <div id="pan-contenido" role="tabpanel" aria-labelledby={`pan-${pestaña}`}>
        {pestaña === 'aniversarios' && (
          <>
            {proximo > 1 && <div className="pan-anios">{Array.from({ length: proximo }, (_, i) => proximo - i).map(n => <button key={n} type="button" className="pan-enlace" aria-pressed={n === numero} onClick={() => setNumero(n)}>{Number(diaEnChile(COUPLE.startDate).slice(0, 4)) + n}</button>)}</div>}
            <Preparar key={numero} numero={numero} />
          </>
        )}
        {pestaña === 'resumen' && <Resumen numero={proximo} />}
        {pestaña === 'mantenimiento' && <Mantenimiento />}
      </div>
    </div>
  );
}
