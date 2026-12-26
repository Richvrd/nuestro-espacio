/** Lo que se hace con los nombres y los planetas. El HTML escribe y el cielo 3D lee en cada cuadro. */
export const pareja = {
  /** Planeta de quien inició sesión. */
  yo: 1 as 0 | 1,
  /** Nombre encendido: 0, 1 o -1 si ninguno. */
  encendido: -1,
  /** Planeta que se está arrastrando, con su centro en píxeles. */
  arrastre: null as { cual: 0 | 1; x: number; y: number } | null,
  /** Los planetas se encontraron: la órbita forma un corazón. */
  juntos: false,
};

export function cambiarPareja(cambios: Partial<typeof pareja>) {
  Object.assign(pareja, cambios);
}
