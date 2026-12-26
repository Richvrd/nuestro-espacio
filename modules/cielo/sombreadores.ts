/* Sombreadores GLSL del cielo. Los colores se escriben directo en sRGB. */

const RUIDO = /* glsl */ `
  float azar(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float ruido(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(azar(i), azar(i + vec3(1,0,0)), f.x), mix(azar(i + vec3(0,1,0)), azar(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(azar(i + vec3(0,0,1)), azar(i + vec3(1,0,1)), f.x), mix(azar(i + vec3(0,1,1)), azar(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float nubes(vec3 p) {
    return ruido(p) * 0.55 + ruido(p * 2.1) * 0.3 + ruido(p * 4.3) * 0.15;
  }
`;

/* Estrellas en espacio de pantalla: position.xy es la semilla y position.z la
   cercanía (0 lejos, 1 cerca). Al salir por un borde vuelven por el otro, así
   que todas las estrellas dibujadas son siempre visibles. */
export const ESTRELLAS_VERT = /* glsl */ `
  attribute vec3 color;
  attribute float fase;
  uniform vec2 uDesvio;
  uniform float uTiempo, uPixel, uBrillo;
  varying vec4 vColor;
  void main() {
    float cerca = position.z;
    vec2 p = fract(position.xy + uDesvio * (0.12 + cerca * cerca)) * 2.1 - 1.05;
    gl_Position = vec4(p, 0.0, 1.0);
    float titileo = 0.65 + 0.35 * sin(uTiempo * (0.5 + fase) + fase * 40.0);
    gl_PointSize = (1.3 + cerca * cerca * cerca * 3.2) * uPixel * (1.0 + uBrillo);
    vColor = vec4(color, (0.16 + 0.7 * cerca * cerca) * titileo * (1.0 + uBrillo));
  }
`;

export const PUNTO_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(1.0, 0.15, d));
  }
`;

/* Polvo de la órbita: estela de los soles que se transforma en corazón. */
export const POLVO_VERT = /* glsl */ `
  attribute vec3 azarPolvo;
  attribute vec2 corazon;
  uniform vec3 uRadios, uRosa, uOro;
  uniform float uAngulo, uCorazon, uLatido, uPixel, uTiempo, uEscala;
  varying vec4 vColor;
  const float VUELTA = 6.2831853;
  void main() {
    float a = position.x;
    vec3 orbita = vec3(cos(a) * uRadios.x, sin(a) * uRadios.y, sin(a + 0.7) * uRadios.z)
      * (1.0 + (azarPolvo.x - 0.5) * 0.05);
    orbita.z += (azarPolvo.y - 0.5) * 0.25;
    vec3 enCorazon = vec3(corazon * uRadios.x * uLatido, (azarPolvo.y - 0.5) * 0.5);
    vec4 mv = modelViewMatrix * vec4(mix(orbita, enCorazon, uCorazon), 1.0);
    gl_Position = projectionMatrix * mv;

    float estelaRosa = exp(-mod(uAngulo - a, VUELTA) * 1.7);
    float estelaOro = exp(-mod(uAngulo + 3.1415927 - a, VUELTA) * 1.7);
    float titileo = 0.7 + 0.3 * sin(uTiempo * 1.5 + azarPolvo.z * VUELTA);
    vec3 enOrbita = mix(uOro, uRosa, estelaRosa / (estelaRosa + estelaOro));
    vec3 mezcla = mix(uRosa, uOro, step(0.6, azarPolvo.z));
    float alfa = mix(0.09 + 0.9 * max(estelaRosa, estelaOro), 0.7, uCorazon) * titileo;
    vColor = vec4(mix(enOrbita, mezcla, uCorazon), alfa);
    gl_PointSize = (1.2 + azarPolvo.x * 2.0) * uPixel * uEscala / -mv.z;
  }
`;

/* Cuadro que siempre mira a la cámara. */
export const CUADRO_VERT = /* glsl */ `
  uniform float uTamano;
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 2.0;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * 2.0 * uTamano;
    gl_Position = projectionMatrix * mv;
  }
`;

/* El disco ocupa 1/6 del cuadro; el resto es resplandor. */
export const SOL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTiempo, uBrillo;
  varying vec2 vUv;
  ${RUIDO}
  void main() {
    float r = length(vUv) * 6.0;
    float halo = exp(-r * 0.95) * 0.95 * smoothstep(6.0, 3.0, r) * (1.0 + uBrillo);
    vec3 n = vec3(vUv * 6.0, sqrt(max(0.0, 1.0 - r * r)));
    float superficie = nubes(n * 2.6 + vec3(0.0, 0.0, uTiempo * 0.18));
    vec3 disco = mix(uColor * 1.15, vec3(1.0, 0.96, 0.88), clamp(n.z * n.z * 0.75 + (superficie - 0.5) * 0.35, 0.0, 1.0));
    float borde = smoothstep(1.03, 0.94, r);
    gl_FragColor = vec4(mix(uColor, disco, borde), max(halo, borde));
  }
`;

/* Planeta calculado por píxel. Con uAnillo = 1 dibuja un anillo inclinado. */
export const PLANETA_FRAG = /* glsl */ `
  uniform vec3 uColorA, uColorB;
  uniform float uTiempo, uGiro, uAnillo, uBandas, uOpacidad;
  varying vec2 vUv;
  ${RUIDO}
  void main() {
    vec2 p = vUv * 2.2;
    float r = length(p);
    vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
    float g = uTiempo * 0.05 + uGiro;
    vec3 q = vec3(n.x * cos(g) + n.z * sin(g), n.y, n.z * cos(g) - n.x * sin(g));
    float textura = nubes(q * vec3(2.4, mix(2.4, 7.0, uBandas), 2.4) + 7.0);
    vec3 superficie = mix(uColorA, uColorB, smoothstep(0.3, 0.7, textura));
    float luz = smoothstep(-0.25, 0.95, dot(n, normalize(vec3(-0.65, 0.55, 0.5))));
    float contorno = pow(1.0 - n.z, 3.0);
    vec3 color = superficie * (0.06 + luz) + uColorB * contorno * luz * 0.7;
    float disco = smoothstep(1.01, 0.985, r);
    float halo = exp(-max(r - 1.0, 0.0) * 9.0) * 0.22 * smoothstep(0.7, -0.7, dot(p, vec2(0.65, -0.55)));
    float alfa = max(disco, halo);
    color = mix(uColorB, color, disco);

    if (uAnillo > 0.5) {
      vec2 a = mat2(0.94, 0.34, -0.34, 0.94) * p;
      float ra = length(vec2(a.x, a.y * 3.6));
      float franja = smoothstep(1.35, 1.42, ra) * smoothstep(2.05, 1.95, ra);
      franja *= 0.35 + 0.65 * ruido(vec3(ra * 16.0, 0.0, 0.0));
      franja *= max(1.0 - disco, step(a.y, 0.0)) * 0.7;
      color = mix(color, uColorB * 1.1, franja);
      alfa = max(alfa, franja);
    }
    gl_FragColor = vec4(color, alfa * uOpacidad);
  }
`;
