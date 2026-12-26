/** Máximo de caracteres de un mensaje. */
export const LARGO = 400;

/** Mensajes para cuando no se quiere escribir uno propio. Sirven para los dos. */
export const MENSAJES = [
  'Entre tantas estrellas, hoy volví a pensar en ti.',
  'No pasó nada especial. Solo te extraño.',
  'Si miras al cielo ahora, estamos bajo la misma luna.',
  'Mi lugar favorito del universo es a tu lado.',
  'Me acordé de tu risa y se me arregló el día.',
  'Gracias por quedarte, incluso en los días nublados.',
  'Eres lo más bonito que me ha pasado.',
  'Ojalá estuvieras aquí para contarte todo.',
  'Te elegiría otra vez, en cualquier vida y en cualquier planeta.',
  'Guarda este mensaje como si fuera un abrazo.',
  'Contigo, hasta el silencio se siente como casa.',
  'Hoy el mundo giró un poco más lento sin ti.',
  'Escuché una canción y era de nosotros.',
  'Todo lo que imagino para mañana te incluye.',
  'Mi órbita siempre termina en ti.',
  'Solo quería que lo supieras: te amo.',
  'Cuento las horas para volver a verte.',
  'Tu voz es mi sonido favorito.',
  'Descansa. Yo cuido tus estrellas esta noche.',
  'Pienso en ti más veces de las que te digo.',
];

/** Un mensaje al azar distinto del que se está viendo. */
export function otroMensaje(actual = '') {
  const resto = MENSAJES.filter(m => m !== actual);
  return resto[Math.floor(Math.random() * resto.length)];
}
