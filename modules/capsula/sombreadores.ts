import { A_PANTALLA, RUIDO3 } from '@/modules/cielo/sombreadores';

/* Sombreadores de las cápsulas. Como en el resto del cielo, las posiciones van en
   píxeles de pantalla con el origen arriba a la izquierda. */

/* ── Eclipse ── "vP" va en radios del disco. */
export const ECLIPSE_VERT = /* glsl */ `
  uniform vec3 uLugar; // centro y radio
  varying vec2 vP;
  ${A_PANTALLA}
  void main() { vP = position.xy * 2.9; gl_Position = aPantalla(uLugar.xy + vP * uLugar.z); }
`;
export const ECLIPSE_FRAG = /* glsl */ `
  uniform vec3 uLugar, uTono;
  uniform float uTiempo, uAlfa, uSuerte;
  uniform float uLuz;    // cuánta luz asoma
  uniform float uAnular; // 1: la luz rodea todo el disco (se abre en un momento)
  uniform float uAbre;   // 1: el disco terminó de pasar
  uniform float uCarga;  // fuerza con que se rompe el sello
  varying vec2 vP;
  ${RUIDO3}
  const vec3 CREMA = vec3(1.0, 0.92, 0.79);
  void main() {
    float borde = 1.6 / uLugar.z, d = length(vP);
    if (d > 2.85) discard;
    vec2 a = vP / max(d, 0.001);
    float fuera = max(d - 1.0, 0.0);
    float viva = clamp(uLuz + uCarga * 0.6, 0.0, 1.4);

    // La luz es un astro; el disco oscuro pasa por delante y se corre al abrirla.
    float giro = 0.77 + sin(uSuerte * 9.0) * 0.5;
    vec2 rumbo = vec2(cos(giro), -sin(giro));
    float corre = (1.0 - uAnular) * uLuz * 0.13 + uCarga * 0.05 * sin(uTiempo * 47.0) * uCarga;
    vec2 q = vP + rumbo * (corre + smoothstep(0.0, 1.0, uAbre) * 2.7);
    float tapa = smoothstep(1.0 + borde, 1.0 - borde, length(q)) * (1.0 - smoothstep(0.55, 1.0, uAbre));
    float radio = 1.0 + 0.05 * uAnular * (1.0 - uAbre);
    float astro = smoothstep(radio + borde, radio - borde, d);

    // Corona
    float t = uTiempo * (1.0 + uCarga * 3.0) + uSuerte * 40.0;
    float rayos = ruido3(vec3(a * 8.0 + 20.0, t * 0.1)) * 0.5 + ruido3(vec3(a * 24.0 + 60.0, t * 0.16)) * 0.4 + ruido3(vec3(a * 62.0 + 90.0, t * 0.2)) * 0.28;
    float largo = 0.16 + 0.42 * ruido3(vec3(a * 2.2 + 5.0, t * 0.06)) + uCarga * 0.3;
    float corona = (exp(-fuera * 8.0) * 0.6 + pow(rayos, 2.2) * exp(-fuera / largo) * 1.05 + exp(-fuera * 2.4) * 0.12) * mix(0.35, 1.0, min(viva, 1.0)) * (1.0 + uCarga * 0.9);
    // Se concentra del lado por donde asoma la luz.
    float lado = mix(0.45 + 0.75 * smoothstep(-0.7, 1.0, dot(a, rumbo)), 0.85, max(uAnular, uAbre));
    vec3 c = mix(uTono, CREMA, exp(-fuera * 5.5) * 0.75) * corona * lado * (1.0 - astro);
    c *= smoothstep(2.85, 1.9, d);

    // El astro que se guarda
    if (astro > 0.0) {
      float z = sqrt(max(0.0, 1.0 - min(d * d, 1.0)));
      vec3 n = vec3(vP, z);
      // Velos de luz: el ruido se deforma con otro para que no se note su cuadrícula.
      vec3 m = n * 1.7 + vec3(uSuerte * 9.0, 11.0, t * 0.03);
      vec3 w = vec3(nubes3(m), nubes3(m.yzx + 17.0), nubes3(m.zxy + 31.0));
      float g = nubes3(n * 1.5 + w * 3.2 + vec3(0.0, t * 0.02, 5.0));
      vec3 s = mix(uTono * 0.7, mix(uTono, CREMA, 0.75), smoothstep(0.3, 0.66, g));
      s = s * (0.62 + 0.5 * z) + uTono * pow(1.0 - z, 3.0) * 0.4;
      // Visto apenas por el borde es solo un resplandor.
      s = mix(CREMA * 1.05, s, smoothstep(0.15, 0.8, uAbre));
      c = mix(c, s, astro);
    }
    // El disco: casi negro, con un brillo mínimo de luz reflejada.
    float dq = length(q);
    vec3 disco = vec3(0.030, 0.022, 0.034) + uTono * (0.05 * pow(min(dq, 1.0), 6.0) + 0.3 * uCarga * pow(min(dq, 1.0), 9.0));
    disco *= 0.75 + 0.5 * ruido3(vec3(q * 3.0, uSuerte * 20.0));
    c = mix(c, disco, tapa);

    // El hilo de luz y su destello
    float hilo = exp(-pow((d - 1.0) * uLugar.z / 1.9, 2.0)) * (1.0 - uAbre) * smoothstep(1.0 - borde * 5.0, 1.0 - borde * 1.5, dq);
    c += CREMA * hilo * lado * (0.3 + 0.55 * min(viva, 1.0));
    vec2 e = vP - rumbo;
    vec2 b = abs(e);
    float late = 0.92 + 0.08 * sin(uTiempo * 1.7 + uSuerte * 20.0);
    float diamante = (exp(-dot(e, e) * 60.0) * 1.2 + exp(-length(e) * 6.5) * 0.5 + (exp(-b.x * 60.0) * exp(-b.y * 3.8) + exp(-b.y * 60.0) * exp(-b.x * 3.8)) * 0.7) * late;
    c += CREMA * diamante * (1.0 - uAnular) * (1.0 - smoothstep(0.0, 0.5, uAbre)) * pow(uLuz, 1.3);

    float cuerpo = max(astro, tapa * step(d, 2.4));
    gl_FragColor = vec4(c, cuerpo) * uAlfa;
  }
`;

/* ── Lo que se guarda: polvo que cae en espiral hacia la luz ── "position": ángulo, demora y tamaño. */
export const ENTRA_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform vec3 uLugar;
  uniform float uEdad, uPixel, uU;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float t = clamp((uEdad - position.y * 0.7) / 1.1, 0.0, 1.0);
    float r = mix(3.4 + tono.a * 1.6, 0.35, t * t * (3.0 - 2.0 * t));
    float a = position.x + t * 2.6;
    gl_Position = aPantalla(uLugar.xy + vec2(cos(a), sin(a) * 0.86) * r * uLugar.z);
    vColor = vec4(tono.rgb, (0.4 + 0.6 * tono.a) * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.8, t));
    vTam = position.z * uU * uPixel;
    gl_PointSize = max(vTam, 1.3 * uPixel);
  }
`;
