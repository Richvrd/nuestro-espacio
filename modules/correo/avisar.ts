export type Aviso = 'carta' | 'capsula';

/** Desde el navegador: pide el correo de algo recién guardado. No se espera ni se informa si falla, porque lo guardado ya está a salvo. */
export function avisar(tipo: Aviso, id: string) {
  // keepalive: el pedido sale aunque se cierre la página.
  fetch('/api/avisos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo, id }), keepalive: true }).catch(() => {});
}
