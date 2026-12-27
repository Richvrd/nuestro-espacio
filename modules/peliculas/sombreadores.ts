import { A_PANTALLA, RUIDO3 } from '@/modules/cielo/sombreadores';

/* Sombreadores de las películas. Como en el resto del cielo, las posiciones van en
   píxeles de pantalla con el origen arriba a la izquierda. El afiche usa los de la galería. */

const COLA = /* glsl */ `
  uniform vec4 uCometa; // centro, ángulo y largo de la cola
  uniform float uAncho; // mitad del ancho de la cola
  ${A_PANTALLA}
  vec2 enCola(vec2 q) {
    vec2 a = vec2(cos(uCometa.z), sin(uCometa.z));
    return uCometa.xy + a * q.x * uCometa.w + vec2(-a.y, a.x) * q.y * uAncho;
  }
`;

/* ── Cola y resplandor ── "vP": a lo largo (0 es el afiche, 1 la punta) y a lo ancho. */
export const COLA_VERT = /* glsl */ `
  varying vec2 vP;
  ${COLA}
  void main() {
    vP = vec2(mix(-0.55, 1.0, position.x * 0.5 + 0.5), position.y * 1.5);
    gl_Position = aPantalla(enCola(vP));
  }
`;
export const COLA_FRAG = /* glsl */ `
  uniform vec4 uCometa;
  uniform float uAncho, uAlfa, uTiempo, uSuerte, uAlto;
  uniform vec3 uTono;
  varying vec2 vP;
  ${RUIDO3}
  const vec3 CREMA = vec3(1.0, 0.92, 0.79);
  void main() {
    float s = max(vP.x, 0.0), t = uTiempo, azar = uSuerte * 30.0;
    float nace = smoothstep(-0.12, 0.1, vP.x);
    // Polvo: ancho, curvo y del color del afiche.
    float centro = 0.42 * s * s, ancho = 0.2 + 0.5 * s;
    float y = (vP.y - centro) / ancho;
    float hebras = ruido3(vec3(y * 5.0 + 30.0, s * 3.4 - t * 0.22 + 60.0, azar)) * 0.6 + ruido3(vec3(y * 15.0 + 50.0, s * 6.0 - t * 0.34 + 80.0, azar + 7.0)) * 0.55;
    float polvo = exp(-y * y * 2.6) * pow(1.0 - s, 1.7) * (0.25 + 1.1 * hebras * hebras) * nace;
    // Gas: angosto, recto y azulado.
    float g = (vP.y + 0.16 * s) / (0.05 + 0.09 * s);
    float rayas = ruido3(vec3(g * 2.6 + 20.0, s * 7.0 - t * 0.7 + 90.0, azar + 3.0));
    float gas = exp(-g * g) * pow(1.0 - s, 1.25) * (0.25 + 0.95 * rayas) * nace;
    // Resplandor alrededor del afiche.
    vec2 q = vec2(vP.x * uCometa.w, vP.y * uAncho) / uAlto;
    float d = length(q);
    float aura = exp(-d * d * 3.4) * 0.3 + exp(-d * 2.6) * 0.13;
    vec3 c = mix(uTono, CREMA, 0.55 * exp(-s * 4.0)) * polvo * 0.85 + vec3(0.55, 0.74, 0.86) * gas * 0.5 + mix(uTono, CREMA, 0.2) * aura;
    float marco = smoothstep(1.5, 1.05, abs(vP.y)) * smoothstep(-0.55, -0.3, vP.x);
    gl_FragColor = vec4(c * marco * uAlfa, 1.0);
  }
`;

/* ── Granos que se sueltan del cometa ── "position": lugar en la cola, desvío y tamaño. */
export const GRANOS_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform float uAlfa, uPixel, uU, uTiempo;
  uniform vec3 uTono;
  varying vec4 vColor;
  varying float vTam;
  ${COLA}
  void main() {
    float s = fract(position.x + uTiempo * (0.03 + 0.05 * tono.a));
    float y = 0.42 * s * s + position.y * (0.16 + 0.55 * s);
    gl_Position = aPantalla(enCola(vec2(s, y)));
    float titila = 0.7 + 0.3 * sin(uTiempo * 2.0 + position.x * 70.0);
    vColor = vec4(mix(tono.rgb, uTono, 0.4), uAlfa * titila * (0.25 + 0.75 * tono.a) * smoothstep(0.0, 0.1, s) * pow(1.0 - s, 1.1));
    vTam = position.z * uU * uPixel;
    gl_PointSize = max(vTam, 1.3 * uPixel);
  }
`;
