/** Mientras llegan las cartas, la rosa ya se abre (ver layout.tsx). */
export default function CartasLoading() {
  return (
    <div id="page-cartas" className="page active">
      <div className="escenario galeria cartas">
        <div className="gal-pie gal-pie-centro" role="status"><strong>Abriendo la rosa</strong></div>
      </div>
    </div>
  );
}
