/** Fase lunar: 0 nueva, 0,5 llena, 1 nueva otra vez. */
export function Luna({ fase }: { fase: number }) {
  const r = 8;
  const ancho = Math.cos(fase * Math.PI * 2) * r;
  const crece = fase <= 0.5;
  const terminador = crece ? (ancho > 0 ? 0 : 1) : ancho > 0 ? 1 : 0;
  const luz = `M0 ${-r}A${r} ${r} 0 0 ${crece ? 1 : 0} 0 ${r}A${Math.abs(ancho).toFixed(3)} ${r} 0 0 ${terminador} 0 ${-r}`;
  return (
    <svg className="luna" width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true">
      <circle r={r} />
      <path d={luz} />
    </svg>
  );
}
