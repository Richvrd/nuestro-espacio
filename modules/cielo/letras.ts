/** Puntos dentro del trazo de una palabra, en píxeles y medidos desde su centro. */
export function puntosDeLetras(texto: string, tamano: number, familia: string, paso = 1): [number, number][] {
  const lienzo = document.createElement('canvas');
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const fuente = `${tamano}px ${familia}`;
  ctx.font = fuente;
  const medida = ctx.measureText(texto);
  // Los rizos de la caligrafía se salen de la caja de la letra.
  const ancho = (lienzo.width = Math.ceil(medida.width + tamano));
  const alto = (lienzo.height = Math.ceil(tamano * 2.4));
  ctx.font = fuente;
  ctx.textAlign = 'center';
  ctx.fillText(texto, ancho / 2, alto / 2 + (medida.fontBoundingBoxAscent - medida.fontBoundingBoxDescent) / 2);
  const { data } = ctx.getImageData(0, 0, ancho, alto);
  const puntos: [number, number][] = [];
  for (let y = 0; y < alto; y += paso) {
    for (let x = 0; x < ancho; x += paso) {
      if (data[(y * ancho + x) * 4 + 3] > 140) puntos.push([x - ancho / 2, y - alto / 2]);
    }
  }
  return puntos;
}

/** Estrellas de la constelación de un nombre: alternan entre lo alto y lo bajo de las letras. */
export function estrellasDeLetras(puntos: [number, number][], cantidad: number): [number, number][] {
  if (!puntos.length) return [];
  let min = Infinity, max = -Infinity;
  for (const [x] of puntos) { min = Math.min(min, x); max = Math.max(max, x); }
  const estrellas: [number, number][] = [];
  for (let i = 0; i < cantidad; i++) {
    const x = min + ((max - min) * (i + 0.5)) / cantidad;
    const columna = puntos.filter(p => Math.abs(p[0] - x) < 3).sort((a, b) => a[1] - b[1]);
    if (columna.length) estrellas.push(columna[i % 2 ? columna.length - 1 : 0]);
  }
  return estrellas;
}
