/* Sombreadores GLSL del cielo. Los colores se escriben directo en sRGB y las
   posiciones, en píxeles de pantalla con el origen arriba a la izquierda. */

const AZAR = /* glsl */ `
  float azar(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float azar2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

/* La paleta del sitio */
const PALETA = /* glsl */ `
  const vec3 NOCHE = vec3(0.047, 0.043, 0.063);
  const vec3 ROSA = vec3(0.722, 0.459, 0.416);
  const vec3 ORO = vec3(0.788, 0.663, 0.431);
  const vec3 TURQUESA = vec3(0.353, 0.608, 0.647);
`;

export const RUIDO3 = /* glsl */ `
  float azar3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float ruido3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(mix(azar3(i), azar3(i + vec3(1, 0, 0)), f.x), mix(azar3(i + vec3(0, 1, 0)), azar3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(azar3(i + vec3(0, 0, 1)), azar3(i + vec3(1, 0, 1)), f.x), mix(azar3(i + vec3(0, 1, 1)), azar3(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float nubes3(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 6; i++) { s += a * ruido3(p); p = p * 2.03 + vec3(7.1, 3.7, 1.3); a *= 0.5; }
    return s;
  }
`;

export const A_PANTALLA = /* glsl */ `
  uniform vec2 uTamano;
  vec4 aPantalla(vec2 p) { return vec4(p.x / uTamano.x * 2.0 - 1.0, 1.0 - p.y / uTamano.y * 2.0, 0.0, 1.0); }
`;

export const PANTALLA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/* ── Nebulosa ──
   Se calcula una vez en una textura que se repite sin costuras. Guarda formas,
   no colores: nube, polvo de luz, filamentos y zonas oscuras. */
export const NEBULOSA_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uCeldas;
  ${AZAR}
  float ruido(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    // Sin mod(): en algunas GPU de celular mod(3.0, 3.0) da 3.0 y la nube sale cortada.
    vec2 a = i - per * step(per - 0.5, i), b = i + 1.0 - per * step(per - 1.5, i);
    return mix(mix(azar2(a + 0.5), azar2(vec2(b.x, a.y) + 0.5), f.x), mix(azar2(vec2(a.x, b.y) + 0.5), azar2(b + 0.5), f.x), f.y);
  }
  float nubes(vec2 p, float per) {
    float s = 0.0, a = 0.5;
    p = fract(p);
    for (int i = 0; i < 6; i++) { s += a * ruido(p * per, per); per *= 2.0; a *= 0.5; }
    return s;
  }
  void main() {
    float n = uCeldas;
    vec2 w = vec2(nubes(vUv, n), nubes(vUv + vec2(0.37, 0.61), n));
    vec2 q = vUv + (w - 0.5) * 1.5 / n;
    float a = nubes(q, n);
    float b = nubes(vUv - (w.yx - 0.5) * 1.2 / n + vec2(0.23, 0.71), n * 2.0);
    float f = pow(1.0 - abs(2.0 * nubes(q + vec2(0.55, 0.12), n * 2.0) - 1.0), 5.0);
    gl_FragColor = vec4(smoothstep(0.36, 0.84, a), b, f, nubes(q + vec2(0.8, 0.4), n));
  }
`;

/* Ondas que salen del corazón con cada latido: radio y fuerza de cada una. */
const ONDAS = /* glsl */ `
  uniform vec2 uCentro, uOnda0, uOnda1, uOnda2;
  uniform float uAnchoOnda;
  float cresta(float d, vec2 onda, float ancho) { float x = (d - onda.x) / ancho; return exp(-x * x) * onda.y; }
  float ondas(float d, float ancho) { return cresta(d, uOnda0, ancho) + cresta(d, uOnda1, ancho) + cresta(d, uOnda2, ancho); }
`;

export const FONDO_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec2 uDesvio, uAspecto, uTamano;
  uniform vec4 uFoco;     // centro y radios de la nube principal
  uniform vec3 uFoco2;    // centro y radio de la segunda
  uniform float uFuerza;
  varying vec2 vUv;
  ${AZAR}
  ${PALETA}
  ${ONDAS}
  void main() {
    vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uTamano;
    vec2 uv = (vUv - 0.5) * uAspecto + 0.5 + uDesvio * 0.12;
    // La onda empuja la nebulosa como si el espacio fuera agua.
    vec2 afuera = px - uCentro;
    float lejos = length(afuera), onda = ondas(lejos, uAnchoOnda);
    uv -= vec2(afuera.x, -afuera.y) / max(lejos, 1.0) * onda * 0.035;
    vec4 m = texture2D(uMapa, uv);
    vec2 d1 = (px - uFoco.xy) / uFoco.zw;
    vec2 d2 = (px - uFoco2.xy) / uFoco2.z;
    float f1 = exp(-dot(d1, d1)), f2 = exp(-dot(d2, d2));
    float nube = m.r, i = uFuerza;
    vec3 c = NOCHE;
    c += vec3(0.085, 0.055, 0.085) * nube * (0.35 + f1 + 0.6 * f2);
    c += ROSA * nube * nube * (f1 * 0.95 + 0.10) * smoothstep(0.38, 0.66, m.g) * i;
    c += vec3(0.86, 0.50, 0.44) * m.b * f1 * nube * 0.42 * i;
    c += vec3(0.84, 0.60, 0.40) * pow(smoothstep(0.34, 0.78, m.g), 1.5) * (f1 * 0.62 + f2 * 0.42) * i;
    c += TURQUESA * smoothstep(0.45, 0.8, m.a) * f2 * 0.30 * i;
    c *= mix(1.0, 0.45, smoothstep(0.5, 0.72, m.a) * 0.8);
    c = c * (1.0 + onda * 0.9) + vec3(0.92, 0.55, 0.46) * (onda * 0.07 + ondas(lejos, uAnchoOnda * 0.09) * 0.20);
    c += (azar2(gl_FragCoord.xy * 0.01) - 0.5) / 140.0; // evita bandas en los degradados
    gl_FragColor = vec4(c, 1.0);
  }
`;

/* ── Estrellas ──
   position.xy es la semilla en pantalla y position.z la cercanía. Al salir por
   un borde, cada estrella vuelve por el otro. */
export const ESTRELLAS_VERT = /* glsl */ `
  attribute vec3 color;
  attribute vec3 rasgos; // magnitud, ritmo del parpadeo, fase
  uniform vec2 uDesvio, uAspecto;
  uniform float uTiempo, uPixel, uViaje;
  uniform vec2 uTamano;
  varying vec4 vColor;
  varying float vGrande;
  ${AZAR}
  ${ONDAS}
  void main() {
    vec2 p = fract((position.xy + uDesvio * (0.12 + position.z * 0.5) - 0.5) / uAspecto + 0.5);
    vec2 afuera = vec2(p.x * 1.05 - 0.025, 1.025 - p.y * 1.05) * uTamano - uCentro;
    float lejos = length(afuera), onda = ondas(lejos, uAnchoOnda);
    vec2 empuje = afuera / max(lejos, 1.0) * onda * uAnchoOnda * 0.22;
    gl_Position = vec4(p * 2.1 - 1.05 + vec2(empuje.x, -empuje.y) / uTamano * 2.0, 0.0, 1.0);
    // Parpadeo irregular: cada estrella salta entre brillos al azar, sin compás.
    float t = uTiempo * rasgos.y + rasgos.z * 100.0;
    float i = floor(t), f = smoothstep(0.0, 1.0, fract(t));
    float titileo = mix(azar(i + rasgos.z * 917.0), azar(i + 1.0 + rasgos.z * 917.0), f);
    float hondo = 0.25 + 0.65 * step(0.72, rasgos.z);
    float m = rasgos.x;
    vGrande = smoothstep(0.55, 0.9, m);
    float brillo = (0.2 + m * 1.1) * (1.0 - hondo * titileo) * (1.0 + onda * 2.0) * (1.0 - 0.85 * uViaje);
    gl_PointSize = (1.4 + m * 2.8 + vGrande * 22.0) * uPixel;
    vColor = vec4(color, min(brillo, 1.0));
  }
`;

export const ESTRELLAS_FRAG = /* glsl */ `
  varying vec4 vColor;
  varying float vGrande;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float d = length(p);
    float chica = smoothstep(1.0, 0.1, d);
    vec2 a = abs(p);
    float cruz = exp(-a.x * 26.0) * exp(-a.y * 4.5) + exp(-a.y * 26.0) * exp(-a.x * 4.5);
    float grande = (exp(-d * d * 90.0) * 1.3 + exp(-d * 7.0) * 0.4 + cruz * 0.45) * smoothstep(1.0, 0.6, d);
    float luz = mix(chica, grande, step(0.01, vGrande));
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0), luz * 0.35), vColor.a * luz);
  }
`;

/* Destellos: cada uno espera, aparece en otro lugar, brilla un instante y se apaga. */
export const DESTELLOS_VERT = /* glsl */ `
  uniform float uTiempo, uPixel;
  varying vec4 vColor;
  ${AZAR}
  void main() {
    float n = position.x;
    float periodo = 6.5 + n * 2.3;
    float t = uTiempo / periodo + n * 0.37;
    float ciclo = floor(t) + n * 31.0;
    float f = (fract(t) - 0.5) * periodo;
    float brillo = exp(-f * f * 5.0) * (0.45 + 0.55 * azar(ciclo + 0.3));
    gl_Position = vec4(azar(ciclo) * 1.9 - 0.95, azar(ciclo + 7.7) * 1.9 - 0.95, 0.0, 1.0);
    gl_PointSize = brillo < 0.01 ? 0.0 : (50.0 + 60.0 * azar(ciclo + 3.1)) * uPixel;
    vColor = vec4(mix(vec3(1.0, 0.78, 0.70), vec3(1.0, 0.88, 0.70), step(0.5, azar(ciclo + 5.0))), brillo);
  }
`;
const DESTELLO = /* glsl */ `
  float destello(vec2 p) {
    vec2 a = abs(p);
    float d = length(p);
    float cruz = exp(-a.x * 60.0) * exp(-a.y * 5.0) + exp(-a.y * 60.0) * exp(-a.x * 5.0);
    vec2 g = abs(mat2(0.707, 0.707, -0.707, 0.707) * p);
    cruz += 0.35 * (exp(-g.x * 70.0) * exp(-g.y * 11.0) + exp(-g.y * 70.0) * exp(-g.x * 11.0));
    return (exp(-d * d * 260.0) * 1.2 + exp(-d * 6.0) * 0.28 + cruz * 0.7) * smoothstep(1.0, 0.55, d);
  }
`;
export const DESTELLOS_FRAG = /* glsl */ `
  varying vec4 vColor;
  ${DESTELLO}
  void main() {
    float luz = destello((gl_PointCoord - 0.5) * 2.0);
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0), min(luz, 1.0) * 0.5), luz * vColor.a);
  }
`;

/* Un lucero fijo: el cruce de la órbita y la punta de luz que escribe los nombres. */
export const LUCERO_VERT = /* glsl */ `
  uniform vec3 uLugar; // centro y radio
  varying vec2 vP;
  ${A_PANTALLA}
  void main() { vP = position.xy; gl_Position = aPantalla(uLugar.xy + position.xy * uLugar.z); }
`;
export const LUCERO_FRAG = /* glsl */ `
  uniform float uAlfa;
  varying vec2 vP;
  ${DESTELLO}
  void main() {
    float luz = destello(vP) + exp(-dot(vP, vP) * 900.0);
    gl_FragColor = vec4(mix(vec3(1.0, 0.80, 0.64), vec3(1.0, 0.98, 0.92), min(luz, 1.0)), luz * uAlfa);
  }
`;

/* Estrellas fugaces: position.x avanza por la estela (0 cola, 1 cabeza),
   position.y es el ancho y position.z el número de la estrella. */
export const FUGACES_VERT = /* glsl */ `
  uniform float uTiempo;
  uniform vec2 uTamano;
  varying vec2 vLugar;
  varying vec3 vVida; // avance, brillo, tono
  ${AZAR}
  void main() {
    float n = position.z;
    float periodo = 8.0 + n * 5.3;
    float t = uTiempo / periodo + azar(n * 3.7);
    float ciclo = floor(t) + n * 57.0;
    float dura = 0.75 + azar(ciclo + 1.0) * 0.7;
    float f = fract(t) * periodo / dura;
    float activa = step(f, 1.0);
    float lado = azar(ciclo + 2.0) < 0.5 ? -1.0 : 1.0;
    float angulo = 0.3 + azar(ciclo + 3.0) * 0.5;
    vec2 dir = vec2(lado * cos(angulo), -sin(angulo));
    vec2 inicio = vec2((azar(ciclo + 4.0) - 0.5 - lado * 0.2) * uTamano.x, (0.12 + azar(ciclo + 5.0) * 0.4) * uTamano.y);
    float viaje = min(uTamano.x, uTamano.y) * (0.45 + azar(ciclo + 6.0) * 0.5);
    float avance = 1.0 - (1.0 - f) * (1.0 - f); // frena al quemarse
    float estela = viaje * 0.5 * sin(min(f * 1.15, 1.0) * 3.14159);
    vec2 cabeza = inicio + dir * viaje * avance;
    vec2 punto = cabeza - dir * estela * (1.0 - position.x) + vec2(-dir.y, dir.x) * position.y * 7.0;
    gl_Position = activa > 0.0 ? vec4(punto / uTamano * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    vLugar = position.xy;
    vVida = vec3(f, (0.45 + 0.55 * azar(ciclo + 8.0)) * activa, azar(ciclo + 9.0));
  }
`;
export const FUGACES_FRAG = /* glsl */ `
  varying vec2 vLugar;
  varying vec3 vVida;
  void main() {
    float x = vLugar.x, y = abs(vLugar.y);
    float ancho = 0.05 + 0.2 * x * x;
    float estela = pow(x, 2.6) * exp(-y * y / (ancho * ancho));
    float cabeza = exp(-(pow((1.0 - x) * 22.0, 2.0) + y * y * 14.0)) * 1.2;
    float entrada = smoothstep(0.0, 0.12, vVida.x);
    float final = 1.0 - smoothstep(0.62, 1.0, vVida.x);
    float estallido = exp(-pow((vVida.x - 0.6) * 14.0, 2.0)) * 0.7;
    vec3 cola = mix(vec3(0.93, 0.76, 0.48), vec3(0.93, 0.56, 0.50), step(0.45, vVida.z));
    vec3 color = mix(cola, vec3(1.0, 0.98, 0.94), smoothstep(0.55, 1.0, x));
    gl_FragColor = vec4(color, (estela * 0.8 + cabeza * (1.0 + estallido)) * entrada * final * vVida.y);
  }
`;

/* ── Planetas ──
   La superficie se hornea en un mapa (longitud, latitud) y en cada cuadro solo
   se calculan la esfera, la luz, la atmósfera y los anillos. */
export const SUPERFICIE_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uTipo; // 0 rosa, 1 dorado
  ${RUIDO3}
  ${PALETA}
  void main() {
    float lon = vUv.x * 6.2831853, lat = (vUv.y - 0.5) * 3.14159265;
    vec3 q = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
    float w = nubes3(q * 2.6 + uTipo * 5.0 + 10.0);
    float w2 = nubes3(vec3(q.x * 3.0, q.y * 7.0, q.z * 3.0) + w * 2.4 + 20.0);
    float t = nubes3(vec3(q.x * 0.9, q.y * 5.2 + w * 1.7 + w2 * 0.7, q.z * 0.9) + uTipo * 13.0 + 30.0);
    t = clamp((t - 0.5) * 1.75 + 0.5 + (w2 - 0.5) * 0.32, 0.0, 1.0);
    vec3 c;
    if (uTipo < 0.5) {
      c = mix(vec3(0.30, 0.12, 0.13), ROSA, smoothstep(0.15, 0.45, t));
      c = mix(c, vec3(0.93, 0.72, 0.64), smoothstep(0.42, 0.64, t));
      c = mix(c, vec3(0.97, 0.84, 0.74), smoothstep(0.66, 0.88, t));
    } else {
      float mar = smoothstep(0.52, 0.66, nubes3(q * vec3(1.5, 3.2, 1.5) + w * 1.2 + 21.0));
      c = mix(vec3(0.27, 0.14, 0.09), vec3(0.80, 0.62, 0.38), smoothstep(0.15, 0.46, t));
      c = mix(c, vec3(0.93, 0.77, 0.54), smoothstep(0.46, 0.72, t));
      c = mix(c, TURQUESA * 0.92, mar * 0.6);
      c = mix(c, vec3(0.98, 0.88, 0.68), smoothstep(0.72, 0.92, t));
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;
export const PLANETA_VERT = /* glsl */ `
  uniform vec3 uLugar;
  uniform float uAnillo;
  varying vec2 vD;
  ${A_PANTALLA}
  void main() {
    vD = position.xy * uLugar.z * (uAnillo > 0.0 ? 2.45 : 1.75);
    gl_Position = aPantalla(uLugar.xy + vD);
  }
`;
export const PLANETA_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec3 uLugar, uLuz, uAire;
  uniform float uBrillo, uInclinacion, uGiro, uAnillo, uPlano, uAlfa;
  varying vec2 vD;
  ${RUIDO3}
  vec4 anillo(vec2 p, float r, vec3 l, bool frente) {
    if (frente != (p.y > 0.0)) return vec4(0.0);
    float y = p.y / uPlano, d = length(vec2(p.x, y)) / r;
    float an = smoothstep(1.32, 1.38, d) * smoothstep(2.35, 2.2, d) * uAnillo;
    if (an <= 0.0) return vec4(0.0);
    float k = (0.35 + 0.65 * ruido3(vec3(d * 22.0, 1.0, 1.0))) * (0.55 + 0.6 * ruido3(vec3(d * 75.0, 4.0, 2.0)));
    k *= 1.0 - 0.9 * smoothstep(0.035, 0.0, abs(d - 1.93));
    // El brillo de los trozos de hielo gira con el anillo.
    float a = atan(y, p.x) + uGiro;
    k *= 0.8 + 0.45 * ruido3(vec3(cos(a) * 14.0, sin(a) * 14.0, d * 30.0));
    vec3 q = vec3(p.x, p.y, y * sqrt(1.0 - uPlano * uPlano));
    float b = dot(q, l);
    float s = b < 0.0 ? smoothstep(0.93, 1.03, length(q - b * l) / r) : 1.0; // sombra del planeta
    vec3 c = mix(vec3(0.80, 0.52, 0.46), vec3(0.96, 0.86, 0.68), ruido3(vec3(d * 9.0, 2.0, 7.0)));
    return vec4(c * k * (0.12 + 0.98 * s) * 1.05, 1.0) * an * min(1.0, k * 1.25);
  }
  void main() {
    vec4 o = vec4(0.0);
    float r = uLugar.z, D = length(vD);
    vec3 l = normalize(uLuz);
    float ca = cos(uInclinacion), sa = sin(uInclinacion);
    mat2 m = mat2(ca, -sa, sa, ca);
    vec2 e = m * vD;
    vec3 le = vec3(m * l.xy, l.z);
    if (uAnillo > 0.0) o = anillo(e, r, le, false);
    // Luz que se escapa por el lado iluminado
    float hal = exp(-max(D - r, 0.0) / (r * 0.13)) * smoothstep(-0.5, 1.0, dot(vD / max(D, 0.01), l.xy / max(length(l.xy), 0.01)));
    o.rgb += uAire * hal * 0.42 * uBrillo * step(r - 1.0, D) * (1.0 - smoothstep(r, r * 1.7, D));
    float cubre = smoothstep(r + 0.6, r - 0.6, D);
    if (cubre > 0.0) {
      vec2 u = vD / r;
      float z = sqrt(max(0.0, 1.0 - dot(u, u)));
      vec3 n = vec3(u, z);
      vec2 g = e / r;
      vec2 mapa = vec2(atan(g.x, z) / 6.2831853 + uGiro / 6.2831853, 0.5 - asin(clamp(g.y, -1.0, 1.0)) / 3.14159265);
      vec3 c = texture2D(uMapa, mapa).rgb;
      float dl = dot(n, l);
      float dia = pow(smoothstep(-0.22, 0.95, dl), 1.25);
      c *= dia * mix(vec3(1.0, 0.62, 0.5), vec3(1.0), smoothstep(0.0, 0.45, dia));
      c += uAire * pow(1.0 - z, 2.6) * smoothstep(-0.35, 0.7, dl) * 0.75;
      c = (c + vec3(0.05, 0.03, 0.045) * pow(1.0 - z, 2.0)) * uBrillo + vec3(0.022, 0.018, 0.028) * z;
      o = vec4(c, 1.0) * cubre + o * (1.0 - cubre);
    }
    if (uAnillo > 0.0) { vec4 a = anillo(e, r, le, true); o = a + o * (1.0 - a.a); }
    gl_FragColor = o * uAlfa;
  }
`;

/* ── Rosa ── una nebulosa con pétalos, horneada; al llegar se abre girando. */
export const ROSA_FRAG = /* glsl */ `
  varying vec2 vUv;
  ${RUIDO3}
  void main() {
    vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * 3.0;
    vec3 s = vec3(p * 2.1, 1.0) + 10.0;
    vec2 w = vec2(nubes3(s), nubes3(s + 8.0)) - 0.5;
    float fino = nubes3(vec3(p * 6.0 + w * 3.0, 2.0) + 30.0);
    p += w * 0.20;
    p.y *= 1.06;
    vec3 c = vec3(0.0);
    float al = 0.0;
    for (int i = 26; i >= 0; i--) {
      float f = float(i), an = f * 2.39996 + 0.5, t = f / 26.0;
      float ra = min(0.17 + 0.0291 * f + 0.02 * sin(f * 5.0), 0.56);
      vec2 dir = vec2(cos(an), sin(an));
      vec2 u = p - dir * 0.152 * sqrt(f);
      float ex = dot(u, dir), la = dot(u, vec2(-dir.y, dir.x));
      float rr = length(vec2(ex * 1.12, la * 0.86)) + (fino - 0.5) * 0.05;
      float borde = smoothstep(ra - 0.20, ra - 0.012, rr) * smoothstep(-0.25, 0.35, ex / ra + 0.1);
      float fibra = 0.75 + 0.5 * ruido3(vec3(atan(la, ex) * 14.0 + 50.0, f, rr * 3.0));
      vec3 base = mix(vec3(0.36, 0.11, 0.13), vec3(0.22, 0.085, 0.13), t);
      vec3 filo = mix(vec3(1.0, 0.80, 0.62), vec3(0.86, 0.50, 0.46), smoothstep(0.0, 0.55, t));
      vec3 k = base * (0.30 + 0.55 * fibra * smoothstep(0.0, ra, rr)) + filo * pow(borde, 2.6) * 0.78 * fibra;
      k *= mix(0.75, 1.05, fino * 1.3);
      float o = smoothstep(ra, ra - 0.035, rr) * mix(0.96, 0.62, t);
      c = mix(c, k, o);
      al = mix(al, 1.0, o);
    }
    float D = length(p);
    float cae = smoothstep(1.32, 0.62, D + (fino - 0.5) * 0.55);
    c += vec3(1.0, 0.78, 0.5) * exp(-D * D * 42.0) * 0.55;
    vec3 aura = vec3(0.62, 0.32, 0.30) * exp(-D * D * 1.5) * 0.32 * (0.5 + fino) * smoothstep(1.5, 1.1, D);
    gl_FragColor = vec4(c * cae + aura, al * cae * 0.94);
  }
`;
export const FLOR_VERT = /* glsl */ `
  uniform vec3 uLugar;
  varying vec2 vP;
  ${A_PANTALLA}
  void main() { vP = position.xy * 1.5; gl_Position = aPantalla(uLugar.xy + vP * uLugar.z); }
`;
export const FLOR_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform float uAbre, uTiempo;
  uniform vec2 uPuntero;
  varying vec2 vP;
  void main() {
    float d = length(vP);
    // Cerrada, los pétalos de afuera están recogidos hacia el centro y torcidos.
    float abre = clamp(uAbre * 1.35 - d * 0.3, 0.0, 1.0);
    float giro = (1.0 - abre) * (1.4 + d) + sin(uTiempo * 0.22 - d * 1.6) * 0.045;
    vec2 p = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * vP;
    p *= mix(2.6, 1.0, abre) * (1.0 + 0.018 * sin(uTiempo * 0.7 - d * 3.0));
    p += uPuntero * 0.05 * (1.0 - d); // el centro queda más hondo
    vec2 uv = vec2(p.x, -p.y) / 3.0 + 0.5;
    vec4 c = texture2D(uMapa, clamp(uv, 0.0, 1.0));
    gl_FragColor = c * smoothstep(0.0, 0.35, uAbre) * smoothstep(1.5, 1.35, d);
  }
`;

/* ── Eclipse ── corona, borde encendido y anillo de diamante. */
export const CORONA_VERT = /* glsl */ `
  uniform vec3 uLugar;
  varying vec2 vP;
  ${A_PANTALLA}
  void main() { vP = position.xy * 2.6; gl_Position = aPantalla(uLugar.xy + vP * uLugar.z); }
`;
export const CORONA_FRAG = /* glsl */ `
  uniform float uAlfa, uTiempo;
  uniform vec3 uLugar;
  varying vec2 vP;
  ${RUIDO3}
  void main() {
    float d = length(vP), fuera = max(d - 1.0, 0.0);
    vec2 a = vP / max(d, 0.001);
    float rayos = ruido3(vec3(a * 9.0 + 20.0, uTiempo * 0.10)) * 0.5 + ruido3(vec3(a * 26.0 + 60.0, uTiempo * 0.16)) * 0.35 + ruido3(vec3(a * 70.0 + 90.0, uTiempo * 0.2)) * 0.3;
    float largo = 0.18 + 0.5 * ruido3(vec3(a * 2.2 + 5.0, uTiempo * 0.06));
    float borde = smoothstep(1.0 - 1.0 / uLugar.z, 1.0 + 1.0 / uLugar.z, d);
    float corona = exp(-fuera * 7.5) * 0.65 + pow(rayos, 2.2) * exp(-fuera / largo) * 1.05 + exp(-fuera * 2.2) * 0.13;
    vec3 c = mix(vec3(0.90, 0.56, 0.45), vec3(1.0, 0.88, 0.72), exp(-fuera * 6.0)) * corona * borde;
    c += vec3(1.0, 0.92, 0.80) * exp(-pow((d - 1.0) * uLugar.z / 1.8, 2.0)) * 0.75;
    vec2 q = vP - vec2(0.72, -0.694);
    float e = length(q);
    vec2 b = abs(q);
    float late = 0.94 + 0.06 * sin(uTiempo * 1.7);
    c += vec3(1.0, 0.88, 0.70) * (exp(-e * e * 90.0) * 1.3 + exp(-e * 7.0) * 0.55) * late;
    c += vec3(1.0, 0.90, 0.76) * (exp(-b.x * 70.0) * exp(-b.y * 3.6) + exp(-b.y * 70.0) * exp(-b.x * 3.6)) * 0.8 * late;
    gl_FragColor = vec4(c * smoothstep(2.6, 1.9, d), uAlfa);
  }
`;

/* ── Fusión ──
   Un volumen definido por una función: dos esferas que se unen como gotas y
   terminan en un corazón. Se recorre en profundidad y se ilumina como un planeta.
   Aquí el eje vertical apunta hacia arriba. */
export const FUSION_VERT = /* glsl */ `
  uniform vec3 uLugar;
  varying vec2 vP;
  ${A_PANTALLA}
  void main() { vP = position.xy * vec2(2.4, -2.4); gl_Position = aPantalla(uLugar.xy + position.xy * 2.4 * uLugar.z); }
`;
export const FUSION_FRAG = /* glsl */ `
  uniform sampler2D uMapaA, uMapaB;
  uniform vec3 uLugar, uA, uB;
  uniform float uForma, uAlfa, uLatido, uTiempo;
  varying vec2 vP;
  float esfera(vec3 p, vec3 c) { p.xy -= c.xy; return dot(p, p) / (c.z * c.z) - 1.0; }
  float campo(vec3 p) {
    float a = esfera(p, uA), b = esfera(p, uB);
    float h = clamp(0.5 + 0.5 * (b - a) / 0.7, 0.0, 1.0);
    float gotas = mix(b, a, h) - 0.7 * h * (1.0 - h);
    vec3 q = p; q.y += 0.12;
    float corazon = dot(q, q * vec3(1.0, 1.0, 2.25)) - 1.0 - q.y * pow(q.x * q.x + 0.1125 * q.z * q.z + 0.0004, 1.0 / 3.0);
    return mix(gotas, corazon, uForma);
  }
  vec3 leer(sampler2D mapa, vec3 d, float giro) {
    return texture2D(mapa, vec2(atan(d.x, d.z) / 6.2831853 + giro, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265)).rgb;
  }
  void main() {
    float f0 = campo(vec3(vP, 0.0));
    float cubre = clamp(0.5 - f0 / max(fwidth(f0), 0.0001), 0.0, 1.0);
    float halo = exp(-max(f0, 0.0) * 2.6) * (0.30 + 0.45 * uLatido) + exp(-max(f0, 0.0) * 0.8) * (0.05 + 0.13 * uLatido);
    vec4 o = vec4(vec3(1.0, 0.62, 0.50) * halo * smoothstep(2.4, 1.5, length(vP)), 0.0) * (1.0 - cubre);
    if (cubre > 0.0) {
      // Avanza hasta la superficie y afina a la mitad.
      float z = 0.9, paso = 0.9 / 18.0;
      for (int i = 0; i < 18; i++) { if (campo(vec3(vP, z)) < 0.0) break; z -= paso; }
      float d = paso;
      for (int i = 0; i < 6; i++) { d *= 0.5; z += campo(vec3(vP, z + d)) < 0.0 ? d : 0.0; }
      vec3 p = vec3(vP, max(z, 0.0));
      vec2 e = vec2(0.012, 0.0);
      vec3 n = normalize(vec3(campo(p + e.xyy) - campo(p - e.xyy), campo(p + e.yxy) - campo(p - e.yxy), campo(p + e.yyx) - campo(p - e.yyx)) + vec3(0.0, 0.0, 0.0001));
      // Cada mitad conserva la superficie de su planeta y se mezclan en remolino.
      vec3 dir = normalize(p * vec3(1.0, 1.0, 1.5) + vec3(0.0, 0.0, 0.25));
      vec3 da = normalize(mix((p - vec3(uA.xy, 0.0)) / uA.z, dir, uForma)), db = normalize(mix((p - vec3(uB.xy, 0.0)) / uB.z, dir, uForma));
      vec3 ca = leer(uMapaA, da, uTiempo * 0.012 + 0.1), cb = leer(uMapaB, db, uTiempo * 0.012 + 0.3);
      float onda = 0.20 * sin(p.y * 4.2 + uTiempo * 0.5) + 0.10 * sin(p.y * 9.0 - uTiempo * 0.7) + (ca.r - 0.6) * 0.35;
      float lado = mix((esfera(p, uA) - esfera(p, uB)) * 0.4, p.x + onda, uForma);
      vec3 c = mix(ca, cb, smoothstep(-0.32, 0.32, lado));
      vec3 l = normalize(vec3(0.45, 0.5, 0.74));
      float dia = pow(smoothstep(-0.35, 0.95, dot(n, l)), 1.15);
      c *= mix(vec3(0.30, 0.13, 0.15), vec3(1.12), dia);
      c += vec3(1.0, 0.86, 0.74) * pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 26.0) * 0.16;
      c += vec3(1.0, 0.64, 0.52) * pow(1.0 - max(n.z, 0.0), 2.4) * (0.55 + 0.5 * uLatido);
      // La unión guarda luz y se enciende al latir.
      c += vec3(1.0, 0.76, 0.56) * exp(-lado * lado * 26.0) * (0.12 + 0.26 * uLatido) * uForma;
      c *= 1.0 + 0.10 * uLatido;
      o += vec4(c, 1.0) * cubre;
    }
    gl_FragColor = o * uAlfa;
  }
`;

/* ── Cometa de la señal ── position.x recorre la estela y position.y es el ancho. */
export const COMETA_VERT = /* glsl */ `
  uniform vec2 uDesde, uCurva, uHasta;
  uniform float uCabeza, uAncho;
  varying vec3 vLugar; // estela, ancho y si ya llegó
  ${A_PANTALLA}
  void main() {
    float s = uCabeza - (1.0 - position.x) * 0.42, t = clamp(s, 0.0, 1.0), q = 1.0 - t;
    vec2 p = q * q * uDesde + 2.0 * q * t * uCurva + t * t * uHasta;
    vec2 d = normalize(q * (uCurva - uDesde) + t * (uHasta - uCurva) + 0.0001);
    vLugar = vec3(position.xy, step(0.0, s) * step(s, 1.0));
    gl_Position = aPantalla(p + vec2(-d.y, d.x) * position.y * uAncho);
  }
`;
export const COMETA_FRAG = /* glsl */ `
  varying vec3 vLugar;
  void main() {
    float x = vLugar.x, y = abs(vLugar.y), ancho = 0.08 + 0.4 * x * x;
    float estela = pow(x, 2.2) * exp(-y * y / (ancho * ancho));
    vec3 c = mix(vec3(0.93, 0.56, 0.50), vec3(1.0, 0.94, 0.84), smoothstep(0.4, 1.0, x));
    gl_FragColor = vec4(c, estela * vLugar.z);
  }
`;

/* ── Polvo de estrellas ──
   Las mismas partículas escriben los nombres, recorren la órbita en forma de
   infinito y toman otra forma en cada escena: 0 órbita o corazón, 1 corazón de
   momentos, 2 anillos, 3 polen de la rosa, 4 camino de la señal,
   5 viento del eclipse. */
const FORMAS = /* glsl */ `
  uniform float uDesde, uHacia, uMezcla, uTiempo, uPixel, uU, uCorazon, uEntrada, uCara, uGiro, uLatido;
  uniform vec4 uOrbita; // centro, semieje y proporción
  uniform float uGiroOrbita;
  uniform vec3 uCor, uConstelacion, uRosa, uEclipse;
  uniform vec4 uAnillos; // centro, radio e inclinación
  uniform float uGiroAnillos;
  uniform vec3 uMia, uSuya; // planetas de la señal
  uniform vec2 uCurva, uSenal; // codo del camino; carga y fusión
  uniform vec3 uFundido; // corazón que forman los planetas
  uniform vec2 uPuntero;
  uniform vec4 uRonda; // anillo de la estrella: radio, avance, brillo y giro
  ${A_PANTALLA}
  const float VUELTA = 6.2831853;
  vec2 rotar(vec2 p, float a) { return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
  vec2 corazon(float t, vec3 c) {
    float s = t * VUELTA, n = sin(s);
    return c.xy + vec2(n * n * n, -(13.0 * cos(s) - 5.0 * cos(2.0 * s) - 2.0 * cos(3.0 * s) - cos(4.0 * s)) / 16.0) * c.z;
  }
  /* z > 0 pasa por delante de los planetas. "ronda" destuerce el infinito hasta dejarlo como un anillo. */
  vec3 orbita(float t, float ronda) {
    float s = t * VUELTA, d = 1.0 + sin(s) * sin(s);
    vec2 p = vec2(cos(s), uOrbita.w * sin(s) * cos(s)) * uOrbita.z / d;
    float z = mix(p.y / (uOrbita.z * 0.4), 1.0, ronda);
    p = mix(p, vec2(cos(s), sin(s)) * uRonda.x, ronda);
    p = rotar(p, uGiroOrbita + uRonda.w) + uOrbita.xy + uPuntero * z * 14.0 * uU * (1.0 - ronda);
    return vec3(p, z);
  }
  vec3 curva(float t, float ronda) {
    vec3 o = orbita(t, ronda);
    vec3 c = vec3(corazon(t + 0.25, vec3(uCor.xy, uCor.z * uLatido)), -1.0);
    return mix(o, c, uCorazon);
  }
`;

export const POLVO_VERT = /* glsl */ `
  attribute float lugar;       // sitio en la curva, de 0 a 1
  attribute vec2 dispersion;   // campana centrada en 0
  attribute vec4 suerte;
  attribute vec3 letra;        // punto en los nombres y su turno al escribirse
  varying vec4 vColor;
  ${FORMAS}

  vec4 forma(float k) { // xy, profundidad y brillo
    if (k < 0.5) {
      // Cada estrella llega al anillo a su tiempo.
      float ronda = smoothstep(suerte.x * 0.22, 0.78 + suerte.x * 0.22, uRonda.y);
      vec3 c = curva(lugar + uTiempo * 0.006, ronda);
      float ancho = (0.75 + 0.5 * pow(sin(lugar * 19.0), 2.0)) * mix(6.0, 8.0, uCorazon) * uU;
      return vec4(c.xy + dispersion * ancho * mix(1.0, 0.75, ronda), c.z, uRonda.z);
    }
    if (k < 1.5) return vec4(corazon(lugar, uConstelacion) + dispersion * 13.0 * uU, 1.0, 0.42);
    if (k < 2.5) {
      float a = lugar * VUELTA + uGiro + uTiempo * 0.05;
      float r = uAnillos.z * (1.4 + 0.95 * suerte.x);
      vec2 p = vec2(cos(a), sin(a) * uAnillos.w) * r;
      p.y += dispersion.y * 3.0 * uU;
      return vec4(uAnillos.xy + rotar(p, uGiroAnillos), sin(a), 0.6);
    }
    if (k < 3.5) {
      float a = lugar * VUELTA + uTiempo * 0.03;
      float r = uRosa.z * (0.25 + 1.2 * suerte.x) + dispersion.x * 20.0 * uU;
      return vec4(uRosa.xy + vec2(cos(a), sin(a)) * r, 1.0, 0.75);
    }
    if (k < 4.5) {
      // Un tercio rodea el planeta propio y se junta al cargar; el resto marca el camino. En la fusión, todo rodea el corazón.
      vec4 o;
      if (suerte.y < 0.34) {
        float a = lugar * VUELTA + uTiempo * (0.10 + uSenal.x * 0.5) * (0.5 + suerte.x);
        float r = uMia.z * mix(1.3 + 0.75 * suerte.x, 1.08 + 0.12 * suerte.x, uSenal.x);
        o = vec4(uMia.xy + vec2(cos(a), sin(a)) * r, 1.0, 0.55 + uSenal.x * 0.8);
      } else {
        float t = fract(lugar + uTiempo * 0.012), q = 1.0 - t;
        vec2 p = q * q * uMia.xy + 2.0 * q * t * uCurva + t * t * uSuya.xy;
        float fuera = smoothstep(uMia.z * 1.1, uMia.z * 1.4, distance(p, uMia.xy)) * smoothstep(uSuya.z * 1.1, uSuya.z * 1.6, distance(p, uSuya.xy));
        o = vec4(p + dispersion * (5.0 + 22.0 * t * q) * uU, 1.0, 0.7 * fuera);
      }
      if (uSenal.y > 0.0) {
        vec2 h = corazon(lugar + uTiempo * 0.01, vec3(uFundido.x, uFundido.y - uFundido.z * 0.34, uFundido.z * (1.5 + 0.35 * suerte.x)));
        o = mix(o, vec4(h + dispersion * 7.0 * uU, 1.0, 0.75), uSenal.y);
      }
      return o;
    }
    float a = lugar * VUELTA + dispersion.x * 0.02;
    float v = fract(suerte.x + uTiempo * 0.035);
    return vec4(uEclipse.xy + vec2(cos(a), sin(a)) * uEclipse.z * (1.02 + v * 1.25), 1.0, (1.0 - v) * smoothstep(0.0, 0.08, v));
  }

  void main() {
    float f = smoothstep(suerte.w * 0.4, suerte.w * 0.4 + 0.6, uMezcla);
    vec4 p = mix(forma(uDesde), forma(uHacia), f);
    // Al viajar entre formas se abren como un suspiro.
    float viaje = sin(f * 3.14159);
    p.xy += rotar(normalize(suerte.xy - 0.5 + 0.001), viaje * 1.6) * viaje * (40.0 + 110.0 * suerte.z) * uU;

    // Entrada: primero se reúnen en los nombres y, al pasar la luz, salen a la órbita.
    float turno = letra.z;
    float junta = smoothstep(0.0, 1.0, clamp(uEntrada / turno, 0.0, 1.0));
    vec2 nombre = letra.xy + rotar(dispersion, (1.0 - junta) * 2.5) * (1.0 - junta) * 95.0 * uU;
    float sale = smoothstep(turno + 0.02, turno + 0.36, uEntrada + suerte.w * 0.02);
    float arco = sin(sale * 3.14159);
    p.xy = mix(nombre, p.xy, sale) + rotar(suerte.xy - 0.5, arco * 2.0) * arco * 120.0 * uU;
    p.z = mix(1.0, p.z, smoothstep(0.6, 1.0, sale));
    p.w = mix(1.25, p.w, sale);

    float cara = step(0.0, p.z) * 2.0 - 1.0;
    gl_Position = cara == uCara ? aPantalla(p.xy) : vec4(2.0, 2.0, 2.0, 1.0);

    float m = pow(suerte.z, 5.0);
    float titileo = 0.6 + 0.4 * sin(uTiempo * (0.8 + suerte.x * 2.6) + suerte.y * 40.0);
    vec3 c = suerte.w < 0.25 ? vec3(0.79, 0.66, 0.43) : suerte.w < 0.5 ? vec3(0.91, 0.66, 0.59) : suerte.w < 0.8 ? vec3(1.0, 0.89, 0.74) : vec3(0.82, 0.52, 0.47);
    float alfa = (0.35 + suerte.y * 0.5) * mix(0.62, 1.0, step(0.0, p.z)) * p.w * titileo * smoothstep(0.0, 0.12, uEntrada);
    vColor = vec4(c, alfa * (1.0 + uCorazon * 0.4));
    gl_PointSize = (3.6 + m * 11.0) * uPixel * clamp(uU, 0.75, 1.4);
  }
`;
export const POLVO_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float nucleo = smoothstep(0.42, 0.0, d);
    float luz = nucleo + exp(-d * 4.5) * 0.45 * smoothstep(1.0, 0.6, d);
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0, 0.98, 0.94), nucleo * 0.7), luz * vColor.a);
  }
`;
/* El hilo de luz de la órbita. */
export const HILO_VERT = /* glsl */ `
  varying float vLuz;
  uniform float uHilo;
  ${FORMAS}
  void main() {
    vec3 c = curva(position.x, smoothstep(0.0, 1.0, uRonda.y));
    float cara = step(0.0, c.z) * 2.0 - 1.0;
    gl_Position = aPantalla(c.xy);
    float pulso = pow(0.5 + 0.5 * cos((position.x - uTiempo * 0.05) * VUELTA), 24.0);
    vLuz = (cara == uCara ? 1.0 : 0.0) * uHilo * step(position.x, smoothstep(0.5, 0.95, uEntrada)) * (mix(0.22, 0.5, step(0.0, c.z)) + pulso * 0.6) * uRonda.z;
  }
`;
export const HILO_FRAG = /* glsl */ `
  varying float vLuz;
  void main() { gl_FragColor = vec4(0.94, 0.82, 0.63, vLuz); }
`;

/* ── Viaje: de la Tierra (inicio de sesión) a Inicio ── */

/* Estelas: cada estrella viene de lejos hacia quien mira. semilla: ángulo, distancia al centro, fondo, brillo. */
export const ESTELAS_VERT = /* glsl */ `
  attribute vec3 color;
  attribute vec4 semilla;
  uniform float uVelocidad, uAvance;
  varying vec4 vColor;
  varying vec2 vLugar;
  ${A_PANTALLA}
  void main() {
    float a = semilla.x * 6.2831853;
    vec2 dir = vec2(cos(a), sin(a));
    float cerca = fract(semilla.z + uAvance * (0.7 + 0.6 * semilla.w));
    float z = 1.0 - cerca * 0.97;
    float cola = min(z * (1.0 + uVelocidad * 0.42) + uVelocidad * 0.035, 1.1);
    float radio = mix(0.05, 0.62, sqrt(semilla.y)) * max(uTamano.x, uTamano.y) * 0.5;
    float r = radio / mix(cola, z, position.x);
    float ancho = (0.7 + 1.5 * cerca * cerca) * (0.6 + 0.6 * semilla.w);
    gl_Position = aPantalla(uTamano * vec2(0.5, 0.45) + dir * r + vec2(-dir.y, dir.x) * position.y * ancho);
    vColor = vec4(color, smoothstep(0.0, 0.3, cerca) * smoothstep(1.0, 0.94, cerca) * (0.35 + 0.65 * semilla.w) * smoothstep(0.0, 0.35, uVelocidad));
    vLugar = position.xy;
  }
`;
export const ESTELAS_FRAG = /* glsl */ `
  varying vec4 vColor;
  varying vec2 vLugar;
  void main() {
    float x = vLugar.x;
    float luz = x * x * (1.0 - vLugar.y * vLugar.y) * smoothstep(1.0, 0.97, x);
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0), x * x * 0.5), luz * vColor.a);
  }
`;

/* Las nubes que se atraviesan y, al fondo, los dos planetas como dos luces que se acercan. */
export const TUNEL_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec2 uTamano;
  uniform float uTiempo, uVelocidad, uAvance;
  varying vec2 vUv;
  ${PALETA}
  float brillo(vec2 p, float r) { float d = length(p) / r; return exp(-d * d * 9.0) + 0.22 * exp(-d * 1.7); }
  void main() {
    vec2 p = (vec2(vUv.x, 1.0 - vUv.y) - vec2(0.5, 0.45)) * uTamano / max(uTamano.x, uTamano.y);
    float r = length(p), a = atan(p.y, p.x) / 6.2831853;
    float hondo = log(max(r, 0.001)) * 0.16;
    // El ángulo da vueltas enteras a la textura, así no se nota la unión.
    vec4 m = texture2D(uMapa, vec2(a + hondo * 0.5, hondo - uAvance * 0.34));
    vec4 n = texture2D(uMapa, vec2(a * 2.0 - hondo * 0.7, hondo * 1.7 - uAvance * 0.62 + 0.4));
    float nube = m.r * smoothstep(0.36, 0.72, n.g);
    vec3 c = ROSA * nube * 0.62 + ORO * m.b * n.r * 0.42 + TURQUESA * smoothstep(0.5, 0.8, n.a) * m.r * 0.34;
    c *= smoothstep(0.03, 0.42, r) * uVelocidad;
    float giro = uTiempo * 0.9, llega = uVelocidad * uVelocidad;
    vec2 par = vec2(cos(giro), sin(giro) * 0.5) * 0.02 * (0.5 + llega);
    c += vec3(1.0, 0.70, 0.62) * brillo(p - par, 0.022 * (0.4 + llega)) * llega;
    c += vec3(1.0, 0.86, 0.60) * brillo(p + par, 0.018 * (0.4 + llega)) * llega;
    c += vec3(0.86, 0.56, 0.44) * exp(-r * 7.0) * 0.26 * llega;
    gl_FragColor = vec4(c, 1.0);
  }
`;

/* El horizonte: amanece detrás de la Tierra y abajo quedan las luces de las ciudades. */
export const TIERRA_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec2 uTamano;
  uniform float uTiempo, uTierra;
  varying vec2 vUv;
  ${AZAR}
  ${PALETA}
  float luces(vec2 q, float corte) {
    vec2 i = floor(q), f = fract(q) - 0.5;
    f -= (vec2(azar2(i + 3.1), azar2(i + 7.7)) - 0.5) * 0.5;
    return step(corte, azar2(i + 0.5)) * exp(-dot(f, f) * 26.0);
  }
  void main() {
    vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uTamano;
    float radio = uTamano.x * 1.05 + 120.0;
    float cima = uTamano.y * (0.86 + (1.0 - uTierra) * 0.75);
    vec2 v = px - vec2(uTamano.x * 0.5, cima + radio);
    float d = length(v) - radio;
    float alto = clamp(uTamano.y, 420.0, 1000.0);
    float x = (px.x / uTamano.x - 0.5) * 2.0;
    float alba = exp(-x * x * 2.6);
    vec3 cerca = mix(TURQUESA * 0.8, vec3(1.0, 0.80, 0.58), alba);
    vec3 lejos = mix(TURQUESA * 0.55, ROSA, alba);
    float fuera = max(d, 0.0);
    float presente = smoothstep(0.0, 0.25, uTierra);
    vec3 c = cerca * exp(-fuera / (alto * 0.007)) * (0.30 + 0.75 * alba);
    c += lejos * exp(-fuera / (alto * 0.045)) * (0.14 + 0.36 * alba);
    c += lejos * exp(-fuera / (alto * 0.16)) * 0.13 * (0.4 + alba);
    float cubre = smoothstep(0.8, -0.8, d);
    if (cubre > 0.0) {
      vec2 n = v / radio;
      float z = sqrt(max(0.0, 1.0 - dot(n, n)));
      vec2 g = vec2(atan(n.x, max(z, 0.001)), asin(clamp(-n.y, -1.0, 1.0)));
      g.y += uTiempo * 0.0016;
      vec4 m = texture2D(uMapa, g * vec2(0.55, 0.8) + 0.13);
      float tierra = smoothstep(0.42, 0.62, m.a);
      vec3 s = vec3(0.018, 0.018, 0.030) + vec3(0.030, 0.030, 0.042) * m.r;
      float ciudad = smoothstep(0.44, 0.66, m.g) * tierra;
      s += vec3(1.0, 0.76, 0.46) * (luces(g * 150.0, 0.80) + 0.6 * luces(g * 290.0 + 11.0, 0.74)) * ciudad * 0.75 * smoothstep(0.0, alto * 0.03, -d);
      s += cerca * exp(d / (alto * 0.010)) * (0.16 + 0.40 * alba) + lejos * exp(d / (alto * 0.05)) * 0.16 * (0.3 + alba) * (0.5 + m.r);
      c = mix(c, s, cubre);
    }
    c += (azar2(gl_FragCoord.xy * 0.01) - 0.5) / 160.0 * presente;
    gl_FragColor = vec4(c * presente, cubre * presente);
  }
`;
