'use client';

export default function CartasError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div id="page-cartas" className="page active">
      <div className="escenario galeria cartas">
        <div className="gal-vacia">
          <p>No pudimos traer las cartas. Siguen guardadas.</p>
          <button type="button" className="gal-boton" onClick={() => reset()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
