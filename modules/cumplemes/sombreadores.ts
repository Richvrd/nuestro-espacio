/* Sombreadores del cumple mes. El color puede pasar de 1: REVELAR_FRAG lo devuelve
   al rango de la pantalla sin quemarlo. La luz se suma con opacidad 0. */
import { A_PANTALLA, RUIDO3 } from '@/modules/cielo/sombreadores';

/* ── Cintas ── estrellas que caen en espiral hacia el centro y, al estallar, salen disparadas. */
export const CINTAS_VERT = /* glsl */ `
  attribute vec4 rasgos; // ángulo, distancia, demora, brillo
  attribute vec3 color;
  uniform vec2 uCentro;
  uniform float uCae, uEstalla, uAlcance, uU;
  varying vec4 vColor;
  varying float vLado;
  ${A_PANTALLA}
  vec2 lugar(float r, float espiral) {
    float a = rasgos.x - espiral * 0.62 * log(max(r, 2.0) / (40.0 * uU));
    return uCentro + vec2(cos(a), sin(a)) * r;
  }
  void main() {
    float r, largo, luz, espiral = 1.0;
    if (uEstalla < 0.0) {
      float q = clamp((uCae - rasgos.z * 3.9) / 2.3, 0.0, 1.0);
      r = uAlcance * (0.12 + 0.95 * rasgos.y) * (1.0 - q * q);
      largo = min(r * 0.42, uAlcance * 0.30) * q;
      luz = smoothstep(0.0, 0.18, q) * (1.0 - smoothstep(0.97, 1.0, q));
    } else {
      espiral = 0.0;
      float q = 1.0 - exp(-uEstalla * (1.1 + rasgos.z * 1.5));
      r = uAlcance * (0.15 + 1.1 * rasgos.y) * q;
      largo = -min(r, uAlcance * (0.05 + 0.22 * rasgos.z) * exp(-uEstalla * 0.9));
      luz = exp(-uEstalla * 0.75) * smoothstep(0.0, 0.08, uEstalla);
    }
    float d = max(r + largo * position.x, 1.0);
    vec2 p = lugar(d, espiral), t = lugar(d + 1.0, espiral) - p;
    p += normalize(vec2(-t.y, t.x)) * position.y * (0.7 + rasgos.w * 1.7) * max(uU, 0.8) * (1.0 - position.x * 0.6);
    vLado = position.y;
    vColor = vec4(color, luz * (0.25 + 0.75 * rasgos.w) * pow(1.0 - position.x, 1.5));
    gl_Position = aPantalla(p);
  }
`;
export const CINTAS_FRAG = /* glsl */ `
  varying vec4 vColor;
  varying float vLado;
  void main() { gl_FragColor = vec4(vColor.rgb * vColor.a * (1.0 - vLado * vLado), 0.0); }
`;

/* ── Caudal ── el polvo que cada planeta entrega al punto de luz. */
export const CAUDAL_VERT = /* glsl */ `
  attribute vec4 rasgos; // avance, desvío x, desvío y, tamaño
  uniform vec2 uCentro;
  uniform vec3 uPlanetas[2];
  uniform float uTiempo, uAlfa, uPixel, uU;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    int cual = position.x < 0.5 ? 0 : 1;
    vec3 planeta = cual == 0 ? uPlanetas[0] : uPlanetas[1];
    float f = fract(rasgos.x + uTiempo * (0.10 + 0.06 * rasgos.w));
    f = f * f * 0.45 + f * 0.55;
    vec2 desde = planeta.xy - uCentro;
    float lejos = length(desde), r = mix(lejos - planeta.z * 0.85, 2.0, f);
    float a = atan(desde.y, desde.x) + 1.9 * pow(1.0 - r / lejos, 1.35);
    float abre = (3.0 + 26.0 * sin(f * 3.14159) * step(0.0, f)) * uU * 0.55;
    vec2 p = uCentro + vec2(cos(a), sin(a)) * r + rasgos.yz * abre;
    float llega = smoothstep(f * 0.55, f * 0.55 + 0.25, uAlfa);
    vColor = vec4(cual == 0 ? vec3(1.0, 0.60, 0.55) : vec3(1.0, 0.80, 0.50), llega * smoothstep(0.0, 0.08, f) * (0.35 + 0.6 * rasgos.w));
    vTam = (1.6 + pow(rasgos.w, 5.0) * 5.0) * uPixel * max(uU, 0.8);
    gl_PointSize = vTam;
    gl_Position = aPantalla(p);
  }
`;

/* ── Puntos ── estrellas de la galaxia. Las grandes tienen destello. */
export const PUNTO_FRAG = /* glsl */ `
  varying vec4 vColor;
  varying float vTam;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float d = length(p);
    float luz = vTam < 9.0 ? smoothstep(1.0, 0.1, d) : exp(-d * d * 60.0) * 1.2 + exp(-d * 5.5) * 0.4 * smoothstep(1.0, 0.5, d);
    if (vTam > 30.0) {
      vec2 a = abs(p);
      luz = exp(-d * d * 260.0) * 1.3 + exp(-d * 7.0) * 0.35;
      luz += 0.8 * (exp(-a.x * 60.0) * exp(-a.y * 5.0) + exp(-a.y * 60.0) * exp(-a.x * 5.0));
      luz *= smoothstep(1.0, 0.55, d);
    }
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0, 0.98, 0.94), min(luz, 1.0) * 0.45) * luz * vColor.a, 0.0);
  }
`;
export const GALAXIA_VERT = /* glsl */ `
  attribute vec4 rasgos; // tamaño, brillo, fase, tono
  attribute vec3 color;
  uniform float uNace, uEscala, uPixel, uTiempo, uAlfa;
  varying vec4 vColor;
  varying float vTam;
  void main() {
    // Nace enroscada en el centro y se abre girando.
    float g = (1.0 - uNace) * 2.6;
    vec3 p = vec3(cos(g) * position.x - sin(g) * position.z, position.y, sin(g) * position.x + cos(g) * position.z) * uNace;
    vec4 m = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * m;
    float tam = rasgos.x * uEscala / max(-m.z, 0.1), minimo = 1.6 * uPixel;
    float luz = rasgos.y * uAlfa * smoothstep(0.3, 2.0, -m.z) * (0.75 + 0.25 * sin(uTiempo * (1.0 + rasgos.z * 2.0) + rasgos.z * 60.0));
    if (tam < minimo) { luz *= max(0.12, tam * tam / (minimo * minimo)); tam = minimo; }
    vTam = min(tam, 300.0);
    vColor = vec4(color, luz);
    gl_PointSize = vTam;
  }
`;

/* ── Disco ── los dos brazos, uno rosa y uno dorado. Se hornea una vez. */
export const DISCO_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uEnrosca;
  ${RUIDO3}
  void main() {
    vec2 w = vec2(vUv.x - 0.5, 0.5 - vUv.y) * 3.2;
    float r = length(w);
    float a = atan(w.y, w.x) - uEnrosca * log(r + 0.06);
    vec2 e = vec2(cos(a), sin(a));
    vec3 q = vec3(w * 4.0, 1.0) + 20.0;
    float n1 = nubes3(q * 1.4), n2 = nubes3(q * 3.2 + n1 * 2.0), n3 = nubes3(vec3(e * 2.2, r * 7.0) + 20.0 + n1 * 1.5);
    float fase = a + (n1 - 0.5) * 1.5, lado = cos(fase), brazo = pow(abs(lado), 2.6);
    float cae = exp(-r * 1.9) * smoothstep(1.5, 0.75, r + (n1 - 0.5) * 0.5);
    vec3 tono = lado > 0.0 ? vec3(1.0, 0.47, 0.44) : vec3(1.0, 0.72, 0.38);
    tono = mix(tono, vec3(0.36, 0.66, 0.74), smoothstep(0.5, 0.72, n2) * smoothstep(0.35, 1.0, r) * 0.55);
    vec3 c = tono * brazo * cae * (0.25 + 2.1 * smoothstep(0.3, 0.75, n2)) * 1.05 + vec3(0.42, 0.20, 0.30) * cae * 0.35 * (0.4 + n1);
    c *= 1.0 - 0.82 * smoothstep(0.5, 0.66, n3) * smoothstep(0.08, 0.3, r) * pow(abs(cos(fase + 0.55)), 2.0);
    c += vec3(1.0, 0.42, 0.46) * pow(smoothstep(0.6, 0.78, n2), 2.0) * brazo * 2.1 * smoothstep(0.12, 0.3, r) * cae;
    c += vec3(1.0, 0.80, 0.58) * exp(-r * 6.5) * 0.95 + vec3(1.0, 0.93, 0.82) * exp(-r * r * 190.0) * 1.1;
    gl_FragColor = vec4(c * smoothstep(1.55, 1.3, r) * 0.45, 1.0);
  }
`;
export const DISCO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const TEXTURA_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform float uAlfa;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(texture2D(uMapa, vUv).rgb * uAlfa, 0.0); }
`;

/* ── Estallido ── nube de filamentos que crece, rayos y ondas de choque. */
export const ESTALLIDO_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec2 uTamano, uCentro;
  uniform float uT, uRadio;
  varying vec2 vUv;
  float anillo(float d, float r, float ancho) { float x = (d - r) / ancho; return exp(-x * x); }
  void main() {
    vec2 p = (vec2(vUv.x, 1.0 - vUv.y) * uTamano - uCentro) / uRadio;
    float d = length(p);
    vec2 n = p / max(d, 0.0001);
    float crece = 0.10 + 0.95 * (1.0 - exp(-uT * 1.35));
    float vida = 1.0 - smoothstep(1.3, 3.8, uT);
    // Las formas se estiran al crecer, como humo que se abre.
    vec4 a = texture2D(uMapa, n * 0.16 + p / crece * 0.045 + 0.31);
    vec4 b = texture2D(uMapa, p / crece * 0.23 + (a.gb - 0.5) * 0.10 + 0.67);
    vec4 f = texture2D(uMapa, n * 0.34 - d / crece * n * 0.12 + (b.rg - 0.5) * 0.06);
    float x = d / (crece * (0.62 + (a.g - 0.5) * 0.9));
    float dentro = smoothstep(1.15, 0.30, x), capa = exp(-pow((x - 0.9) / 0.17, 2.0));
    vec3 tono = mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.40, 0.42), smoothstep(0.25, 0.95, x + (b.g - 0.5) * 0.9));
    tono = mix(tono, vec3(0.62, 0.28, 0.44), smoothstep(0.8, 1.25, x));
    vec3 c = tono * dentro * (0.10 + 0.75 * b.r + 1.5 * f.b + 1.3 * b.b);
    c += mix(vec3(1.0, 0.55, 0.46), vec3(0.42, 0.74, 0.80), smoothstep(0.5, 0.7, b.a) * 0.7) * capa * (0.12 + 1.1 * f.b + 0.35 * b.r);
    float rayos = pow(texture2D(uMapa, n * 0.42 + 0.13).g, 2.4) * 2.2 + pow(texture2D(uMapa, n * 0.9 + 0.5).g, 4.0) * 3.0;
    c += vec3(1.0, 0.76, 0.55) * rayos * exp(-d / crece * 2.4) * 0.9;
    c += vec3(1.0, 0.90, 0.74) * (exp(-d / crece * 7.5) * 1.05 + exp(-d * d / (crece * crece) * 150.0) * 1.5);
    c *= vida;
    float opaco = min(0.75, dentro * 0.55) * vida;
    for (int i = 0; i < 3; i++) {
      float s = uT - float(i) * 0.42;
      if (s <= 0.0) continue;
      float r = 2.6 * (1.0 - exp(-s * 0.75)), fuerza = exp(-s * 1.3) * (1.0 - float(i) * 0.22);
      c += vec3(1.0, 0.70, 0.58) * (anillo(d, r, 0.012) * 0.75 + anillo(d, r, 0.09) * 0.22) * fuerza;
    }
    // El destello llena la pantalla un instante.
    c += vec3(1.0, 0.80, 0.66) * exp(-uT * 6.5) * (0.35 + 1.1 * exp(-d * 1.1));
    gl_FragColor = vec4(c, opaco);
  }
`;

/* ── Foto ── con marco claro, halo y desenfoque según su distancia. */
export const FOTO_VERT = /* glsl */ `
  uniform float uAspecto;
  varying vec2 vP;
  void main() {
    vP = position.xy * vec2(uAspecto + 1.0, 2.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0);
  }
`;
export const FOTO_FRAG = /* glsl */ `
  uniform sampler2D uFoto;
  uniform vec2 uRecorte;
  uniform vec3 uTono;
  uniform float uAspecto, uBorroso, uLuz, uHalo, uAlfa;
  varying vec2 vP;
  float caja(vec2 q, vec2 h, float r) { q = abs(q) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 medida = vec2(uAspecto, 1.0);
    float d = caja(vP, medida * 0.5, 0.035), e = fwidth(d) + uBorroso * 0.9;
    float dentro = smoothstep(e, -e, d);
    vec3 c = vec3(0.0);
    if (dentro > 0.0) {
      vec2 uv = vP / medida;
      if (uBorroso < 0.002) c = texture2D(uFoto, uv * uRecorte + 0.5).rgb;
      else {
        float suma = 0.0;
        for (int i = 0; i < 14; i++) {
          float f = float(i), r = sqrt((f + 0.5) / 14.0), peso = 1.0 - r * 0.4;
          vec2 o = vec2(cos(f * 2.39996), sin(f * 2.39996)) * r * uBorroso;
          c += textureLod(uFoto, clamp(uv + o, -0.5, 0.5) * uRecorte + 0.5, log2(max(1.0, uBorroso * 420.0))).rgb * peso;
          suma += peso;
        }
        c /= suma;
      }
      // Un tono cálido común para que todas pertenezcan al mismo cielo.
      c = pow(mix(c, dot(c, vec3(0.3, 0.59, 0.11)) * vec3(1.08, 0.96, 0.86), 0.14), vec3(1.06)) * 0.88;
      c = mix(c, vec3(0.86, 0.79, 0.69), smoothstep(-0.026 - e * 0.6, -0.026 + e * 0.6, d) * 0.95);
      c *= uLuz;
    }
    float fuera = max(d, 0.0);
    float halo = (exp(-fuera * 9.0) * 0.55 + exp(-fuera * 3.4) * 0.22) * uHalo * (1.0 - dentro) * smoothstep(0.5, 0.18, d);
    gl_FragColor = vec4(c * dentro + uTono * halo, dentro) * uAlfa;
  }
`;

/* ── Texto ── la firma aparece de izquierda a derecha mientras llegan sus estrellas. */
export const FIRMA_VERT = /* glsl */ `
  uniform vec4 uCaja; // centro y tamaño
  varying vec2 vUv;
  ${A_PANTALLA}
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = aPantalla(uCaja.xy + position.xy * uCaja.zw * 0.5); }
`;
export const FIRMA_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform float uLlega, uSale;
  varying vec2 vUv;
  void main() {
    float ve = smoothstep(vUv.x - 0.06, vUv.x + 0.10, uLlega * 1.2 - 0.08) * (1.0 - uSale);
    vec4 c = texture2D(uMapa, vUv) * ve;
    // El trazo recién escrito todavía brilla.
    float reciente = exp(-pow((uLlega * 1.2 - 0.08 - vUv.x) * 7.0, 2.0));
    gl_FragColor = vec4(c.rgb * (1.12 + reciente * 0.8), c.a);
  }
`;
export const PENUMBRA_FRAG = /* glsl */ `
  uniform float uAlfa;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 4.6;
    float a = min(0.88, exp(-dot(p, p) * 1.1) * 1.25) * uAlfa * smoothstep(2.3, 1.7, length(p));
    gl_FragColor = vec4(vec3(0.033, 0.030, 0.044) * a, a);
  }
`;
export const LETRAS_VERT = /* glsl */ `
  attribute vec4 rasgos; // desde x, desde y, orden de llegada, suerte
  uniform float uLlega, uSale, uTiempo, uPixel, uU;
  uniform vec2 uCentro;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float f = smoothstep(rasgos.z * 0.72, rasgos.z * 0.72 + 0.28, uLlega);
    vec2 meta = uCentro + position.xy, inicio = meta + rasgos.xy;
    vec2 p = mix(inicio, meta, f);
    // Al irse suben como chispas.
    p += vec2(sin(rasgos.w * 40.0) * 60.0, -260.0 * (0.4 + rasgos.w)) * uU * uSale * uSale;
    float grande = position.z;
    float titila = 0.7 + 0.3 * sin(uTiempo * (1.5 + rasgos.w * 3.0) + rasgos.w * 50.0);
    vTam = (grande > 0.0 ? grande : (1.3 + pow(rasgos.w, 5.0) * 4.5) * max(uU, 0.8)) * uPixel;
    gl_PointSize = vTam;
    float luz = grande > 0.0 ? smoothstep(0.8, 1.0, f) * titila : (0.25 + 0.65 * rasgos.w) * mix(0.55, 1.0, titila);
    vColor = vec4(mix(vec3(1.0, 0.84, 0.74), vec3(1.0, 0.92, 0.80), rasgos.w), luz * smoothstep(0.0, 0.12, f) * (1.0 - uSale));
    gl_Position = aPantalla(p);
  }
`;

/* ── Farol ── papel encendido por dentro, con la foto al frente. */
export const FAROL_VERT = /* glsl */ `
  varying vec3 vP, vN, vO;
  void main() {
    vP = position;
    vN = normalMatrix * normal;
    vec4 m = modelViewMatrix * vec4(position, 1.0);
    vO = -m.xyz;
    gl_Position = projectionMatrix * m;
  }
`;
export const FAROL_FRAG = /* glsl */ `
  uniform sampler2D uFoto;
  uniform vec2 uRecorte;
  uniform float uConFoto, uAlfa, uLejos, uLlama;
  varying vec3 vP, vN, vO;
  void main() {
    float f = vP.y + 0.5, luz = exp(-f * 2.6) * uLlama;
    vec3 c;
    if (!gl_FrontFacing) c = vec3(1.0, 0.66, 0.32) * (0.55 + 0.6 * exp(-f * 3.0)) * uLlama;
    else {
      float borde = pow(max(0.0, dot(normalize(vN), normalize(vO))), 0.6);
      c = mix(vec3(0.98, 0.52, 0.40), vec3(1.0, 0.83, 0.56), pow(luz, 0.75)) * (0.62 + 0.50 * luz) * (0.62 + 0.38 * borde);
      vec2 u = vec2(vP.x / 0.50, (f - 0.20) / 0.545 - 0.5);
      float d = max((abs(u.x) - 0.5) * 0.50, (abs(u.y) - 0.5) * 0.545);
      if (uConFoto > 0.5 && vP.z > 0.0 && d < 0.01) {
        vec3 foto = texture2D(uFoto, clamp(u, -0.5, 0.5) * uRecorte + 0.5).rgb;
        foto = mix(foto, dot(foto, vec3(0.3, 0.59, 0.11)) * vec3(1.15, 0.92, 0.70), 0.20);
        foto = foto * (0.60 + 0.62 * luz) * vec3(1.08, 0.96, 0.84) + vec3(1.0, 0.55, 0.22) * (0.10 + 0.62 * pow(luz, 1.7)) * (0.45 + 0.75 * foto);
        foto = mix(foto * (0.7 + 0.3 * borde), vec3(1.0, 0.88, 0.68) * (0.62 + 0.4 * luz), smoothstep(-0.014, -0.010, d));
        c = mix(foto, c, smoothstep(-0.002, 0.003, d));
      }
      c = mix(c, vec3(1.0, 0.78, 0.48) * (0.55 + 0.5 * luz), smoothstep(0.022, 0.016, f));
      c = mix(c, vec3(0.95, 0.52, 0.34) * (0.5 + luz * 0.5), uLejos * 0.35);
    }
    gl_FragColor = vec4(c, 1.0) * uAlfa;
  }
`;
/* Resplandor de cada farol: halo ancho y llama en la boca. */
export const RESPLANDOR_FRAG = /* glsl */ `
  uniform float uAlfa;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float d = length(p), l = length(p + vec2(0.0, 0.36));
    vec3 c = vec3(1.0, 0.45, 0.25) * pow(max(0.0, 1.0 - d), 2.0) * 0.24;
    c += vec3(1.0, 0.56, 0.26) * pow(max(0.0, 1.0 - l * 2.1), 2.0) * 0.55;
    gl_FragColor = vec4(c * uAlfa, 0.0);
  }
`;
export const LLAMA_FRAG = /* glsl */ `
  uniform float uAlfa;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0, a = abs(p);
    float d = length(p);
    float luz = exp(-d * d * 200.0) * 1.3 + exp(-d * 7.0) * 0.35 + 0.6 * (exp(-a.x * 60.0) * exp(-a.y * 6.0) + exp(-a.y * 60.0) * exp(-a.x * 6.0));
    gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * luz * smoothstep(1.0, 0.55, d) * uAlfa, 0.0);
  }
`;
/* Faroles lejanos y chispas: puntos que suben sin fin. */
export const LEJANOS_VERT = /* glsl */ `
  attribute vec4 rasgos; // tamaño, velocidad, vaivén, 1 si es farol
  uniform float uSube, uAlfa, uPixel, uU, uTiempo;
  uniform vec2 uAlto;
  varying vec2 vTipo;
  ${A_PANTALLA}
  void main() {
    float y = fract(position.y - uSube * rasgos.y);
    vec2 p = vec2(position.x * uTamano.x + sin(uTiempo * 0.5 + rasgos.z * 40.0) * 8.0 * uU, y * uAlto.x * 1.1 - uAlto.x * 0.05);
    vTipo = vec2(rasgos.w, uAlfa * (rasgos.w > 0.5 ? 1.0 : 0.55 * rasgos.z) * smoothstep(1.0, 0.86, y));
    gl_PointSize = rasgos.x * uPixel * uU;
    gl_Position = aPantalla(p);
  }
`;
export const LEJANOS_FRAG = /* glsl */ `
  varying vec2 vTipo;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float d = length(p);
    if (vTipo.x < 0.5) { gl_FragColor = vec4(vec3(1.0, 0.72, 0.44) * smoothstep(1.0, 0.1, d) * vTipo.y, 0.0); return; }
    vec2 q = abs(p * vec2(1.0 + p.y * 0.10, 1.0)) - vec2(0.13, 0.22);
    float caja = length(max(q, 0.0)) - 0.13, dentro = smoothstep(0.05, -0.05, caja);
    vec3 papel = mix(vec3(0.80, 0.38, 0.26), vec3(1.0, 0.76, 0.46), smoothstep(-0.35, 0.35, p.y));
    vec3 halo = vec3(1.0, 0.5, 0.26) * pow(max(0.0, 1.0 - d), 2.0) * 0.5;
    gl_FragColor = vec4(papel * dentro + halo * (1.0 - dentro), dentro) * vTipo.y;
  }
`;

/* ── Final ── brillo suave alrededor de lo más luminoso, tono y penumbra en los bordes. */
export const BRILLO_FRAG = /* glsl */ `
  uniform sampler2D uImagen;
  uniform vec2 uPaso;
  uniform float uCorte;
  varying vec2 vUv;
  vec3 leer(vec2 uv) {
    vec3 c = max(texture2D(uImagen, uv).rgb, 0.0);
    return uCorte > 0.0 ? min(max(c - uCorte, 0.0), vec3(0.6)) : c;
  }
  void main() {
    vec3 c = leer(vUv) * 0.1964;
    for (int i = 1; i < 4; i++) {
      float peso = i == 1 ? 0.2969 : i == 2 ? 0.0945 : 0.0104, lejos = i == 1 ? 1.4118 : i == 2 ? 3.2941 : 5.1765;
      c += (leer(vUv + uPaso * lejos) + leer(vUv - uPaso * lejos)) * peso;
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;
export const REVELAR_FRAG = /* glsl */ `
  uniform sampler2D uImagen, uBrilloA, uBrilloB;
  uniform float uFuerza;
  varying vec2 vUv;
  float grano(vec2 p) { p = fract(p * vec2(0.1234, 0.3456)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  void main() {
    vec3 cruda = max(texture2D(uImagen, vUv).rgb, 0.0), c = cruda;
    c += texture2D(uBrilloA, vUv).rgb * 0.45 + texture2D(uBrilloB, vUv).rgb * 0.60;
    // Baja la intensidad sin cambiar el color.
    float m = max(c.r, max(c.g, c.b));
    if (m > 0.86) c *= (0.86 + 0.42 * (1.0 - exp(-(m - 0.86) / 0.6))) / m;
    c = min(c, 0.84) + 0.16 * (1.0 - exp(-max(c - 0.84, 0.0) / 0.16));
    vec2 p = vUv - 0.5;
    c *= 1.0 - dot(p, p) * 0.42;
    c = mix(cruda, c, uFuerza);
    c += (grano(gl_FragCoord.xy) - 0.5) / 150.0;
    gl_FragColor = vec4(c, 1.0);
  }
`;

/* ── Fotos pequeñas ── todas las que no caben en grande, desde una sola textura. */
const CELDA = /* glsl */ `
  uniform float uCeldas;
  vec2 celda(float numero, vec2 uv) {
    float n = floor(numero + 0.5), fila = floor((n + 0.5) / uCeldas);
    return (vec2(n - uCeldas * fila, fila) + clamp(uv, 0.02, 0.98)) / uCeldas;
  }
`;
/* En la galaxia: salen del centro y giran con su brazo, siempre de frente. */
export const TESELA_VERT = /* glsl */ `
  attribute vec3 orbita;
  attribute vec4 rasgos; // casilla, alto, demora y giro
  uniform float uSale, uAlfa;
  varying vec2 vP;
  varying float vN, vAlfa;
  void main() {
    float sale = max(0.0, uSale - 0.05 - rasgos.z * 0.9), abre = 1.0 - exp(-sale), a = (1.0 - abre) * 2.2;
    vec3 p = vec3(cos(a) * orbita.x - sin(a) * orbita.z, orbita.y, cos(a) * orbita.z + sin(a) * orbita.x) * abre;
    vec4 v = modelViewMatrix * vec4(p, 1.0);
    vec2 q = vec2(position.x * cos(rasgos.w) - position.y * sin(rasgos.w), position.x * sin(rasgos.w) + position.y * cos(rasgos.w));
    v.xy += q * rasgos.y * mix(0.25, 1.0, abre);
    vP = position.xy; vN = rasgos.x;
    // Las que quedan muy cerca durante el vuelo se desvanecen.
    vAlfa = uAlfa * smoothstep(0.0, 0.35, sale) * smoothstep(2.2, 4.8, -v.z);
    gl_Position = projectionMatrix * v;
  }
`;
export const TESELA_FRAG = /* glsl */ `
  uniform sampler2D uMosaico;
  uniform float uLuz;
  varying vec2 vP;
  varying float vN, vAlfa;
  ${CELDA}
  void main() {
    vec4 foto = texture2D(uMosaico, celda(vN, vec2(vP.x, -vP.y) / 0.88 + 0.5));
    float d = max(abs(vP.x), abs(vP.y)), e = fwidth(d);
    vec3 c = mix(foto.rgb, dot(foto.rgb, vec3(0.3, 0.59, 0.11)) * vec3(1.08, 0.96, 0.86), 0.14) * 0.92;
    c = mix(c, vec3(0.86, 0.79, 0.69), smoothstep(0.44 - e, 0.44 + e, d));
    float cubre = smoothstep(0.5, 0.5 - e * 1.5, d) * foto.a * vAlfa;
    gl_FragColor = vec4(c * uLuz, 1.0) * cubre;
  }
`;
/* En el final: un río de faroles que sube desde los planetas, cada uno con su foto. */
export const FAROLITOS_VERT = /* glsl */ `
  attribute vec4 rasgos; // casilla, lugar a lo ancho, lugar en el río y tamaño
  uniform float uPasa, uDespega, uTiempo;
  uniform vec3 uRio; // alto en pantallas, tamaño y escala del diseño
  varying vec2 vP;
  varying float vN, vCerca;
  ${A_PANTALLA}
  void main() {
    float s = 1.0 - pow(1.0 - clamp((uPasa - 0.8) / 11.5, 0.0, 1.0), 1.5);
    float y = 1.1 + rasgos.z * uRio.x - (uRio.x + 0.22) * s - max(uPasa, 0.0) * 0.004 * rasgos.w - uDespega * (1.3 + rasgos.w * 0.4);
    float fase = rasgos.x * 2.4;
    vec2 p = vec2(rasgos.y * uTamano.x + sin(uTiempo * 0.5 + fase) * 7.0 * uRio.z, y * uTamano.y);
    float ladeo = sin(uTiempo * 0.7 + fase) * 0.06;
    vec2 q = vec2(position.x, -position.y) * 2.2;
    q = vec2(q.x * cos(ladeo) - q.y * sin(ladeo), q.x * sin(ladeo) + q.y * cos(ladeo));
    vP = position.xy * 2.2; vN = rasgos.x; vCerca = rasgos.w;
    gl_Position = aPantalla(p + q * uRio.y * rasgos.w);
  }
`;
export const FAROLITOS_FRAG = /* glsl */ `
  uniform sampler2D uMosaico;
  uniform float uAlfa;
  varying vec2 vP;
  varying float vN, vCerca;
  ${CELDA}
  void main() {
    // El papel mide 1 de alto y se abre un poco hacia arriba.
    float f = vP.y + 0.5;
    vec2 q = abs(vec2(vP.x / (0.86 + 0.14 * f), vP.y)) - vec2(0.20, 0.32);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.17, e = max(fwidth(d), 0.001), dentro = smoothstep(e, -e, d);
    float luz = exp(-max(f, 0.0) * 2.4);
    vec3 c = mix(vec3(0.90, 0.46, 0.35), vec3(1.0, 0.83, 0.56), pow(luz, 0.75)) * (0.62 + 0.5 * luz);
    vec2 u = vec2(vP.x, -(vP.y - 0.03)) / 0.58;
    float m = max(abs(u.x), abs(u.y));
    vec4 foto = texture2D(uMosaico, celda(vN, u + 0.5));
    foto.rgb = foto.rgb * (0.78 + 0.5 * luz) * vec3(1.08, 0.96, 0.84) + vec3(1.0, 0.55, 0.22) * 0.10;
    c = mix(c, foto.rgb, foto.a * smoothstep(0.5, 0.5 - fwidth(m) * 1.5, m));
    float r = length(vP), boca = length(vP + vec2(0.0, 0.46));
    vec3 halo = vec3(1.0, 0.48, 0.25) * (pow(max(0.0, 1.0 - r / 1.05), 2.0) * 0.30 + pow(max(0.0, 1.0 - boca * 2.0), 2.0) * 0.5);
    gl_FragColor = vec4(c * dentro * mix(0.8, 1.0, smoothstep(0.8, 1.2, vCerca)) + halo * (1.0 - dentro * 0.7), dentro) * uAlfa;
  }
`;
