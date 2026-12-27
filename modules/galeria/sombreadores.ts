import { A_PANTALLA } from '@/modules/cielo/sombreadores';

/* Sombreadores de la galería. Como en el resto del cielo, las posiciones van en
   píxeles de pantalla con el origen arriba a la izquierda. */

/* ── Foto ── "uLugar" es el centro y el alto. */
const LUGAR_FOTO = /* glsl */ `
  uniform vec3 uLugar;
  uniform float uAspecto, uGiro, uPerfil;
  ${A_PANTALLA}
  // Gira la foto sobre su eje vertical y la inclina, con perspectiva.
  vec4 ubicar(vec2 q) {
    vec2 p = q * uLugar.z;
    float w = 1.0 + p.x * sin(uPerfil) / (uLugar.z * 4.0);
    p = vec2(p.x * cos(uPerfil), -p.y) / w;
    float c = cos(uGiro), s = sin(uGiro);
    return vec4(aPantalla(uLugar.xy + mat2(c, s, -s, c) * p).xy * w, 0.0, w);
  }
`;
export const FOTO_VERT = /* glsl */ `
  varying vec2 vP;
  ${LUGAR_FOTO}
  void main() {
    vP = position.xy * (vec2(uAspecto, 1.0) * 0.5 + 0.42);
    gl_Position = ubicar(vP);
  }
`;
export const FOTO_FRAG = /* glsl */ `
  uniform sampler2D uFoto;
  uniform vec2 uRecorte;
  uniform vec3 uTono;
  uniform float uAspecto, uBorroso, uLuz, uHalo, uAlfa, uLuna;
  varying vec2 vP;
  float caja(vec2 q, vec2 h, float r) { q = abs(q) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 medida = vec2(uAspecto, 1.0);
    float d = uLuna > 0.5 ? length(vP) - 0.5 : caja(vP, medida * 0.5, 0.035);
    float e = fwidth(d) + uBorroso * 0.9;
    float dentro = smoothstep(e, -e, d);
    vec3 c = vec3(0.0);
    if (dentro > 0.0) {
      vec2 uv = vP / medida;
      // En la luna la imagen se curva hacia los bordes.
      if (uLuna > 0.5) uv *= 0.72 + 0.56 * dot(vP, vP);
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
      if (uLuna > 0.5) {
        // Un cuerpo redondo con su propia luz, del mismo lado que la del planeta.
        vec2 q = vP * 2.0;
        float z = sqrt(max(0.0, 1.0 - dot(q, q)));
        float dia = smoothstep(-0.35, 0.8, dot(vec3(q, z), normalize(vec3(-0.6, 0.45, 0.62))));
        c = c * (0.16 + 0.98 * dia) + uTono * pow(1.0 - z, 2.4) * (0.25 + 0.75 * dia);
      } else {
        // Un tono cálido común para que todas pertenezcan al mismo cielo.
        c = pow(mix(c, dot(c, vec3(0.3, 0.59, 0.11)) * vec3(1.08, 0.96, 0.86), 0.1), vec3(1.04)) * 0.92;
        c = mix(c, vec3(0.86, 0.79, 0.69), smoothstep(-0.02 - e * 0.6, -0.02 + e * 0.6, d) * 0.95);
      }
      c *= uLuz;
    }
    float fuera = max(d, 0.0);
    float halo = (exp(-fuera * 11.0) * 0.5 + exp(-fuera * 4.2) * 0.2) * uHalo * (1.0 - dentro) * smoothstep(0.42, 0.12, d);
    gl_FragColor = vec4(c * dentro + uTono * halo, dentro) * uAlfa;
  }
`;

/* ── Foto hecha polvo de sus propios colores ── "position" es el lugar en la foto y dos números al azar. */
export const POLVO_VERT = /* glsl */ `
  attribute float suerte;
  uniform sampler2D uFoto;
  uniform vec2 uRecorte;
  uniform float uEsparce, uAlfa, uPixel, uTiempo, uSube;
  varying vec4 vColor;
  varying float vTam;
  ${LUGAR_FOTO}
  void main() {
    vec2 q = position.xy - 0.5;
    float a = suerte * 6.2831853, lejos = uEsparce * pow(position.z, 1.6) * 1.15;
    vec2 aire = vec2(cos(a + uTiempo * 0.5), sin(a * 1.7 + uTiempo * 0.4)) * lejos;
    aire.y += uSube * (0.25 + position.z) * uEsparce;
    gl_Position = ubicar(q * vec2(uAspecto, 1.0) + aire);
    vec3 c = textureLod(uFoto, q * uRecorte + 0.5, 0.0).rgb;
    vColor = vec4(mix(c, vec3(1.0, 0.72, 0.52), 0.2), (0.4 + 0.45 * suerte) * uAlfa);
    vTam = clamp(uLugar.z * 0.022 * (0.6 + suerte), 1.6, 9.0) * uPixel;
    gl_PointSize = vTam;
  }
`;
export const PUNTO_FRAG = /* glsl */ `
  varying vec4 vColor;
  varying float vTam;
  void main() {
    float d = length((gl_PointCoord - 0.5) * 2.0);
    float luz = vTam < 14.0 ? smoothstep(1.0, 0.1, d) : exp(-d * d * 60.0) * 1.2 + exp(-d * 5.5) * 0.4 * smoothstep(1.0, 0.5, d);
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0, 0.98, 0.94), min(luz, 1.0) * 0.14), luz * vColor.a);
  }
`;

/* ── Anillo ── "position": ángulo, distancia al centro (1 es el recorrido de las fotos) y tamaño. */
export const ANILLO_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform vec4 uAnillo; // centro y radios
  uniform float uInclina, uVuelta, uAbre, uAlfa, uCara, uPixel, uU, uAvance;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float a = position.x + (uAvance < 0.0 ? uVuelta : 0.0), k = position.y * uAbre, c = cos(a), s = sin(a);
    gl_Position = aPantalla(uAnillo.xy + vec2(c * uAnillo.z, s * uAnillo.w + c * uInclina * uAnillo.z) * k);
    float ve = step(0.0, s * uCara);
    // El arco de avance solo se ve hasta donde va la carga.
    if (uAvance >= 0.0) ve = step(position.x, uAvance);
    vColor = vec4(tono.rgb, tono.a * uAlfa * (0.75 + 0.25 * s) * ve);
    vTam = position.z * uU * uPixel;
    gl_PointSize = ve * max(vTam, 1.3 * uPixel);
  }
`;
export const LINEA_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() { gl_FragColor = vColor; }
`;

/* ── Hilo del álbum ── "position": lugar en la pantalla (0 a 1), desvío y tamaño. */
export const HILO_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform vec4 uHilera; // centro, altura, separación y onda
  uniform float uPos, uFin, uAlfa, uPixel, uU, uTiempo;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float x = (position.x * 1.1 - 0.05) * uTamano.x;
    float lugar = (x - uHilera.x) / uHilera.z + uPos;
    float y = uHilera.y + cos(lugar * 3.14159265) * uHilera.w;
    float brisa = sin(uTiempo * 0.6 + position.x * 40.0) * 3.0;
    gl_Position = aPantalla(vec2(x + position.y * 0.6 * uU, y + (position.y + brisa * step(0.01, abs(position.y))) * uU));
    // El hilo se desvanece un poco más allá de la primera y la última foto.
    float cabe = smoothstep(-0.9, -0.1, lugar) * smoothstep(uFin + 0.9, uFin + 0.1, lugar);
    vColor = vec4(tono.rgb, tono.a * uAlfa * cabe);
    vTam = position.z * uU * uPixel;
    gl_PointSize = max(vTam, 1.3 * uPixel);
  }
`;

/* ── Corriente de polvo desde la foto elegida hasta el planeta ── */
export const CORRIENTE_VERT = /* glsl */ `
  attribute vec4 tono;
  uniform vec2 uDesde, uCurva, uHasta;
  uniform float uAlfa, uPixel, uU, uTiempo;
  varying vec4 vColor;
  varying float vTam;
  ${A_PANTALLA}
  void main() {
    float t = fract(position.x + uTiempo * (0.05 + 0.05 * tono.a));
    vec2 p = mix(mix(uDesde, uCurva, t), mix(uCurva, uHasta, t), t);
    float ancho = mix(34.0, 3.0, t) * uU;
    gl_Position = aPantalla(p + vec2(cos(position.y), sin(position.y)) * ancho * tono.a);
    vColor = vec4(tono.rgb, uAlfa * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.9, t) * (0.3 + 0.6 * tono.a));
    vTam = position.z * uU * uPixel;
    gl_PointSize = max(vTam, 1.3 * uPixel);
  }
`;
