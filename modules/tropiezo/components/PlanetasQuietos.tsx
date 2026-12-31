/** Los mismos planetas en CSS. Se ven sin WebGL, con movimiento reducido o si falló la página entera. */
export function PlanetasQuietos() {
  return (
    <div className="tropiezo-quietos" aria-hidden="true">
      {/* Las curvas son las de "disponer", en ../escena.ts */}
      <svg className="ancha" viewBox="0 0 1440 810"><path d="M430 262Q720 420 1010 236" pathLength={1} /></svg>
      <svg className="alta" viewBox="0 0 412 860"><path d="M118 226Q152 432 300 388" pathLength={1} /></svg>
      <i /><i />
    </div>
  );
}
