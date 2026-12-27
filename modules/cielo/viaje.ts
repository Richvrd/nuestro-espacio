import { Camera, Group, Mesh, Texture, Vector2, WebGLRenderer } from 'three';
import { PLANO, cuerpo, geometria, luz } from './base';
import { viaje } from './despegue';
import { TONOS } from './fondo';
import { ESTELAS_FRAG, ESTELAS_VERT, PANTALLA_VERT, TIERRA_FRAG, TUNEL_FRAG } from './sombreadores';

/** Cada estela es un rectángulo delgado: x va de la cola a la cabeza; y es el ancho. */
function crearEstelas(cantidad: number) {
  const esquinas = [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]];
  const total = cantidad * esquinas.length;
  const lugar = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const semilla = new Float32Array(total * 4);
  for (let i = 0; i < cantidad; i++) {
    const azares = [Math.random(), Math.random(), Math.random(), Math.random()];
    const tono = TONOS[Math.floor(Math.random() * TONOS.length)];
    esquinas.forEach(([x, y], j) => {
      const v = i * esquinas.length + j;
      lugar.set([x, y, 0], v * 3);
      tono.toArray(color, v * 3);
      semilla.set(azares, v * 4);
    });
  }
  return geometria({ position: [lugar, 3], color: [color, 3], semilla: [semilla, 4] });
}

/** El horizonte de la Tierra, las estrellas que pasan y las nubes que se atraviesan. */
export function crearViaje(renderer: WebGLRenderer, uTamano: { value: Vector2 }, uTiempo: { value: number }, mapa: Texture, movil: boolean) {
  const grupo = new Group();
  const uVelocidad = { value: 0 };
  const uAvance = { value: 0 };
  const uTierra = { value: 0 };
  const uMapa = { value: mapa };

  const tunel = new Mesh(PLANO(), luz(PANTALLA_VERT, TUNEL_FRAG, { uTamano, uTiempo, uMapa, uVelocidad, uAvance }));
  const estelas = new Mesh(crearEstelas(movil ? 420 : 800), luz(ESTELAS_VERT, ESTELAS_FRAG, { uTamano, uVelocidad, uAvance }));
  const tierra = new Mesh(PLANO(), cuerpo(PANTALLA_VERT, TIERRA_FRAG, { uTamano, uTiempo, uMapa, uTierra }));
  [tunel, estelas, tierra].forEach((objeto, i) => {
    objeto.frustumCulled = false;
    objeto.renderOrder = 4 + i;
    grupo.add(objeto);
  });
  // Se compila todo ahora, mientras está a la vista, para que el despegue no se trabe.
  renderer.compile(grupo, new Camera());

  return {
    grupo,
    /** De 0 (quieto) a 1 (a toda velocidad). */
    get velocidad() { return uVelocidad.value; },
    /** De 0 (lejos) a 1 (el horizonte a la vista). */
    get tierra() { return uTierra.value; },
    actualizar(dt: number, enTierra: boolean, quieto: boolean) {
      if (quieto) {
        uVelocidad.value = 0;
        uTierra.value = enTierra ? 1 : 0;
      } else {
        const sube = viaje.activo;
        // Despega con calma: si la contraseña no es correcta, apenas alcanzó a elevarse.
        uVelocidad.value = Math.max(0, Math.min(1, uVelocidad.value + (sube ? dt * (0.35 + uVelocidad.value * 1.3) : -dt * (0.12 + uVelocidad.value * 1.1))));
        uAvance.value += dt * uVelocidad.value ** 1.5 * 0.55;
        const ritmo = enTierra && !sube ? 1.5 : 0.3 + uVelocidad.value * 4;
        uTierra.value += ((enTierra && !sube ? 1 : 0) - uTierra.value) * (1 - Math.exp(-dt * ritmo));
      }
      tunel.visible = estelas.visible = uVelocidad.value > 0.002;
      tierra.visible = uTierra.value > 0.004;
    },
  };
}
