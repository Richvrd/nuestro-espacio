import { A_PANTALLA } from '@/modules/cielo/sombreadores';

/* Sombreadores de la línea de tiempo. Como en el resto del cielo, las posiciones van en
   píxeles de pantalla con el origen arriba a la izquierda. */

/** Lo que baja la profundidad por cada unidad del hilo. */
export const HONDO = 0.27;

/** Curva del hilo. Debe coincidir con "curva" en escena.ts. */
const CURVA = /* glsl */ `
  vec2 curva(float s) { return vec2(sin(s * 0.8) * 0.75 + sin(s * 0.31 + 1.1) * 0.6, sin(s * 0.55 + 2.0) * 0.6 + sin(s * 1.07) * 0.25); }
`;

/* ── Polvo del hilo ── "position": lugar en el hilo (0 a 1), ángulo y tamaño. */
export const RIO_VERT = /* glsl */ `
  attribute vec4 tono;
  attribute float lejos; // distancia al hilo
  uniform vec2 uFrente, uFuga, uOnda;
  uniform vec3 uCorazon; // de donde salen las estrellas al llegar
  uniform float uCamara, uFin, uAlfa, uPixel, uU, uTiempo, uForma, uRadio, uTexto;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  ${CURVA}
  const float LARGO = 34.0;
  void main() {
    // El polvo está fijo en el hilo; el que queda atrás reaparece al fondo.
    float s = uCamara - 3.4 + fract(position.x - uCamara / LARGO) * LARGO;
    float z = max(1.0 + (s - uCamara) * ${HONDO.toFixed(2)}, 0.05);
    float a = position.y + uTiempo * 0.12 * (0.4 + tono.a);
    vec2 aire = vec2(cos(a), sin(a) * 0.8) * lejos * uRadio;
    vec2 p = uFuga + (uFrente - uFuga + (curva(s) - curva(uCamara)) * uOnda + aire) / z;

    float t = position.x * 6.2831853 * 7.0;
    vec2 cor = uCorazon.xy + vec2(pow(sin(t), 3.0), -(13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t)) / 16.0) * uCorazon.z;
    cor += vec2(cos(position.y), sin(position.y)) * lejos * uRadio * 0.1;
    float forma = smoothstep(0.0, 1.0, clamp(uForma * 1.6 - tono.a * 0.6, 0.0, 1.0));
    p = mix(cor, p, forma);
    gl_Position = aPantalla(p);

    float ve = smoothstep(0.12, 0.6, z) * smoothstep(LARGO * 0.25, LARGO * 0.15, z) * smoothstep(uFin + 2.0, uFin, s);
    // A la izquierda hay texto.
    ve *= smoothstep(uTexto - 140.0, uTexto + 40.0, p.x);
    float titila = 0.7 + 0.3 * sin(uTiempo * 1.6 + position.y * 9.0);
    vColor = vec4(tono.rgb, tono.a * uAlfa * titila * mix(0.7, ve, forma));
    vTam = position.z * uU * uPixel * mix(1.0, clamp(1.6 / z, 0.35, 3.0), forma);
    gl_PointSize = max(vTam, 1.2 * uPixel);
  }
`;

/* ── Estrellas, brillos, aros y trazos ── todos en una sola malla que se rehace en cada cuadro.
   "rasgos": lugar dentro de la figura (x, y), clase y suerte. */
export const LUCES_VERT = /* glsl */ `
  attribute vec4 rasgos, tono;
  varying vec4 vRasgos, vTono;
  ${A_PANTALLA}
  void main() { vRasgos = rasgos; vTono = tono; gl_Position = aPantalla(position.xy); }
`;
export const LUCES_FRAG = /* glsl */ `
  varying vec4 vRasgos, vTono;
  void main() {
    vec2 p = vRasgos.xy;
    float d = length(p), luz;
    vec3 c = vTono.rgb;
    if (vRasgos.z < 0.5) { // estrella
      vec2 a = abs(p), g = abs(mat2(0.707, 0.707, -0.707, 0.707) * p);
      float cruz = exp(-a.x * 60.0) * exp(-a.y * 5.0) + exp(-a.y * 60.0) * exp(-a.x * 5.0);
      cruz += 0.35 * (exp(-g.x * 70.0) * exp(-g.y * 11.0) + exp(-g.y * 70.0) * exp(-g.x * 11.0));
      luz = (exp(-d * d * 260.0) * 1.6 + exp(-d * 6.0) * 0.34 + cruz * 0.7) * smoothstep(1.0, 0.5, d);
      c = mix(c, vec3(1.0, 0.98, 0.94), min(luz, 1.0) * 0.85);
    } else if (vRasgos.z < 1.5) { // brillo
      luz = exp(-d * d * 4.5) * smoothstep(1.0, 0.6, d);
    } else if (vRasgos.z < 2.5) { // aro
      float a = atan(p.y, p.x), x = (d - 0.92) / max(fwidth(d) * 1.1, 0.0035);
      float grano = 0.6 + 0.4 * sin(a * 3.0 + vRasgos.w) * sin(a * 7.0 - vRasgos.w * 0.7);
      luz = (exp(-x * x) + exp(-abs(d - 0.92) * 42.0) * 0.28) * grano * smoothstep(1.0, 0.97, d);
    } else { // trazo: x va de punta a punta
      luz = exp(-p.y * p.y * 9.0) + exp(-p.y * p.y * 2.6) * 0.22;
      luz *= smoothstep(1.0, 0.7, abs(p.y));
    }
    gl_FragColor = vec4(c, luz * vTono.a);
  }
`;

/* ── Número del año ── */
export const ANIO_VERT = /* glsl */ `
  uniform vec4 uLugar; // centro y medio ancho y alto
  varying vec2 vUv;
  ${A_PANTALLA}
  void main() { vUv = position.xy * vec2(0.5, -0.5) + 0.5; gl_Position = aPantalla(uLugar.xy + position.xy * uLugar.zw); }
`;
export const ANIO_FRAG = /* glsl */ `
  uniform sampler2D uTexto;
  uniform float uAlfa;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(1.0, 0.86, 0.72, texture2D(uTexto, vUv).a * uAlfa); }
`;
