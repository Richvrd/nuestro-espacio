/** Mientras llegan las cápsulas, el eclipse ya se forma (ver layout.tsx). */
export default function CapsulaLoading() {
  return (
    <div id="page-capsulas" className="page active">
      <div className="escenario galeria cartas momentos capsulas">
        <div className="gal-pie gal-pie-centro" role="status"><strong>Buscando sus cápsulas</strong></div>
      </div>
    </div>
  );
}
