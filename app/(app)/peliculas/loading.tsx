/** Mientras llegan las películas, el cielo ya está listo (ver layout.tsx). */
export default function PeliculasLoading() {
  return (
    <div id="page-cine" className="page active">
      <div className="escenario galeria cartas momentos cine">
        <div className="gal-pie gal-pie-centro" role="status"><strong>Buscando sus películas</strong></div>
      </div>
    </div>
  );
}
