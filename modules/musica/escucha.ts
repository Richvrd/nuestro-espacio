/** Segundos escuchados para que cuente como una reproducción. En una canción de menos de un minuto, la mitad. */
const CUENTA = 30;
/** Un salto mayor entre dos avisos del reproductor es alguien moviendo el arco, no escuchando. Con la pantalla apagada llegan cada vez más espaciados. */
const SALTO = 5;

/** Avisa una vez por cada reproducción de verdad. Se llama en cada avance del reproductor. */
export function crearEscucha(alContar: (id: string) => void) {
  let cancion = '', antes = 0, oido = 0, contada = false;
  return (id: string, tiempo: number, duracion: number) => {
    // Otra canción, o la misma que vuelve a empezar después de contar.
    if (id !== cancion || (contada && tiempo < 1 && antes > tiempo)) {
      cancion = id; antes = tiempo; oido = 0; contada = false;
    }
    const paso = tiempo - antes;
    antes = tiempo;
    if (paso > 0 && paso <= SALTO) oido += paso;
    if (!contada && oido >= Math.min(CUENTA, (duracion || Infinity) / 2)) {
      contada = true;
      alContar(id);
    }
  };
}
