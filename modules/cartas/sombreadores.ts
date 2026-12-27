import { A_PANTALLA, RUIDO3 } from '@/modules/cielo/sombreadores';

/* Sombreadores de las cartas. Como en el resto del cielo, las posiciones van en
   píxeles de pantalla con el origen arriba a la izquierda. */

/* ── Pétalo ── "vP" va de lado a lado (x) y de la base a la punta (y), en largos del pétalo. */
export const PETALO_VERT = /* glsl */ `
  uniform vec4 uLugar; // base, ángulo y largo
  varying vec2 vP;
  ${A_PANTALLA}
  void main() {
    vP = vec2(position.x * 0.85, position.y * 0.85 + 0.6);
    float c = cos(uLugar.z), s = sin(uLugar.z);
    gl_Position = aPantalla(uLugar.xy + (vec2(c, s) * vP.y + vec2(-s, c) * vP.x) * uLugar.w);
  }
`;
export const PETALO_FRAG = /* glsl */ `
  uniform vec3 uTono, uAnimo;
  uniform float uSuerte, uCierra, uVacio, uAbre, uLuz, uHalo, uAlfa, uDeshace;
  varying vec2 vP;
  ${RUIDO3}
  void main() {
    float azar = uSuerte * 20.0 + 3.0;
    float n = ruido3(vec3(vP * vec2(5.0, 4.0) + 20.0, azar));
    float x = vP.x + 0.05 * sin(vP.y * 3.0 + uSuerte * 6.3) * vP.y;
    float s = vP.y + 0.1 * exp(-x * x * 90.0) * smoothstep(0.6, 1.0, vP.y) * (1.0 - uCierra) + (n - 0.5) * 0.05;
    float q = clamp(s, 0.0, 1.0);
    float ancho = 0.47 * pow(q, 0.8) * sqrt(max(0.0, 1.0 - pow(q, 4.0))) * mix(1.0, 0.42, uCierra);
    float d = s > 1.0 ? length(vec2(x, s - 1.0)) : s < 0.0 ? length(vec2(x, s)) : abs(x) - ancho;
    float e = 0.006 + fwidth(vP.y);
    float dentro = smoothstep(e, -e, d);

    float fibra = 0.0, fino = 0.0;
    // Fuera del pétalo solo hay halo: no hace falta calcular su textura.
    if (d < e) {
      fibra = ruido3(vec3(x * 24.0 / (0.3 + q) + 50.0, q * 3.0, azar + 5.0));
      vec3 grano = vec3(vP * 9.0 + 40.0, azar);
      fino = ruido3(grano) * 0.6 + ruido3(grano * 2.1) * 0.35;
    }
    // El canto enroscado se enciende sobre todo en la punta, como en los pétalos de la rosa.
    float borde = pow(smoothstep(-0.15, -0.006, d + (fino - 0.5) * 0.05), 2.4) * mix(0.35, 1.0, smoothstep(0.35, 0.95, q));
    vec3 fondo = mix(vec3(0.36, 0.11, 0.13), uTono * 0.42, 0.45);
    vec3 c = fondo * (0.35 + 0.75 * fibra * smoothstep(0.0, 0.9, q)) * (0.55 + 0.9 * fino);
    c += uTono * borde * (0.35 + 0.65 * fibra) * (0.6 + 0.75 * fino);
    // El ánimo de la carta es la luz que guarda adentro.
    c += uAnimo * exp(-x * x * 30.0) * exp(-(q - 0.6) * (q - 0.6) * 9.0) * (0.1 + 0.55 * fibra * fino) * (1.0 - uVacio);
    // En el capullo se ve la vuelta del pétalo sobre sí mismo.
    float pliegue = (x - 0.05 * sin(q * 7.0 + 1.0)) * 34.0;
    c += uTono * exp(-pliegue * pliegue) * 0.6 * uCierra * smoothstep(0.1, 0.5, q);
    c *= uLuz * mix(1.0, 0.36, uVacio);
    c = mix(c, uTono * 0.25 + vec3(0.70, 0.62, 0.52), uAbre * 0.85);

    // Al borrarla se deshace desde la punta, con el borde encendido.
    float resto = 1.0;
    if (uDeshace > 0.0) {
      float corte = n * 0.45 + (1.0 - q) * 0.55 - uDeshace * 1.15 + 0.06;
      resto = smoothstep(0.0, 0.05, corte);
      c += vec3(1.0, 0.72, 0.45) * exp(-max(corte, 0.0) * 18.0) * 0.9;
    }
    float opaco = dentro * mix(0.95, 0.42, uVacio) * resto;
    float marco = smoothstep(0.85, 0.6, abs(vP.x)) * smoothstep(-0.25, 0.0, vP.y) * smoothstep(1.45, 1.2, vP.y);
    float halo = exp(-max(d, 0.0) * 8.0) * 0.4 * uHalo * (1.0 - dentro) * marco * resto;
    gl_FragColor = vec4(c * opaco + uTono * halo, opaco) * uAlfa;
  }
`;

/* ── Polen que sube en espiral ── "position": ángulo, distancia de partida y tamaño. */
export const POLEN_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform vec3 uRosa, uAnimo;
  uniform float uAlfa, uPixel, uU, uTiempo, uVuelta;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float f = fract(position.y + uTiempo * (0.008 + 0.014 * tono.a));
    float a = position.x + uVuelta + f * 2.4 + uTiempo * 0.03, r = mix(0.25, 2.5, f) * uRosa.z;
    gl_Position = aPantalla(uRosa.xy + vec2(cos(a), sin(a) * 0.94) * r);
    float titila = 0.7 + 0.3 * sin(uTiempo * 1.7 + position.x * 9.0);
    vColor = vec4(mix(tono.rgb, uAnimo * 1.35, 0.35), uAlfa * tono.a * titila * smoothstep(0.0, 0.15, f) * smoothstep(1.0, 0.45, f));
    vTam = position.z * uU * uPixel;
    gl_PointSize = max(vTam, 1.3 * uPixel);
  }
`;

/* ── Estallido: polvo de luz que salta de un pétalo ── "position": ángulo, rapidez y tamaño. */
export const ESTALLIDO_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform vec2 uOrigen;
  uniform float uEdad, uAlcance, uPixel, uU;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float lejos = (1.0 - exp(-uEdad * 1.9)) * position.y * uAlcance;
    vec2 p = uOrigen + vec2(cos(position.x), sin(position.x)) * lejos;
    p += vec2(sin(uEdad * 1.4 + position.x * 5.0) * 9.0, -uEdad * uEdad * 9.0) * uU;
    gl_Position = aPantalla(p);
    vColor = vec4(tono.rgb, tono.a * smoothstep(0.0, 0.12, uEdad) * smoothstep(2.6, 0.5 + position.y, uEdad));
    vTam = position.z * uU * uPixel;
    gl_PointSize = max(vTam, 1.3 * uPixel);
  }
`;
