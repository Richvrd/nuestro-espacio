/* Sombreadores GLSL del cielo. Los colores se escriben directo en sRGB. */

const AZAR = /* glsl */ `
  float azar(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float azar2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

/* La franja de la Vía Láctea: la siguen las estrellas y la nebulosa. */
export const FRANJA = { base: 0.52, onda: 0.17 };
const FRANJA_GLSL = `float franja(float x) { return ${FRANJA.base} + ${FRANJA.onda} * sin(x * 6.2831853); }`;

export const PANTALLA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }
`;

/* Nebulosa: se calcula una sola vez en una textura que se repite sin costuras. */
export const NEBULOSA_FRAG = /* glsl */ `
  varying vec2 vUv;
  ${AZAR}
  ${FRANJA_GLSL}
  float ruido(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 a = mod(i, per), b = mod(i + 1.0, per);
    return mix(mix(azar2(a + 0.5), azar2(vec2(b.x, a.y) + 0.5), f.x), mix(azar2(vec2(a.x, b.y) + 0.5), azar2(b + 0.5), f.x), f.y);
  }
  float nubes(vec2 p, float per) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += a * ruido(p * per, per); per *= 2.0; a *= 0.5; }
    return s;
  }
  void main() {
    vec2 p = vUv;
    float deforme = nubes(p, 3.0);
    vec2 q = p + (deforme - 0.5) * 0.22;
    float lejos = (fract(q.y - franja(q.x) + 0.5) - 0.5) * 3.6; // distancia sin costura
    float banda = exp(-lejos * lejos);
    float gas = smoothstep(0.32, 0.8, nubes(fract(q + 0.3), 4.0));
    float polvo = smoothstep(0.42, 0.66, nubes(fract(q + vec2(0.7, 0.1)), 6.0));
    float rojo = smoothstep(0.45, 0.78, nubes(fract(q + vec2(0.15, 0.6)), 3.0));
    float verde = smoothstep(0.5, 0.8, nubes(fract(q + vec2(0.5, 0.35)), 3.0));
    vec3 c = vec3(0.10, 0.14, 0.27) * banda * (0.35 + gas);
    c += vec3(0.42, 0.10, 0.17) * rojo * (banda * 0.75 + 0.1) * gas;
    c += vec3(0.05, 0.27, 0.28) * verde * (banda * 0.6 + 0.12);
    c *= 1.0 - polvo * banda * 0.75;
    gl_FragColor = vec4(c, 1.0);
  }
`;

export const FONDO_FRAG = /* glsl */ `
  uniform sampler2D uMapa;
  uniform vec2 uDesvio, uAspecto;
  uniform float uBrillo;
  varying vec2 vUv;
  ${AZAR}
  void main() {
    vec2 uv = (vUv - 0.5) * uAspecto + 0.5;
    vec3 c = texture2D(uMapa, uv + uDesvio * 0.12).rgb * (0.62 + uBrillo * 0.5);
    float orilla = length(vUv - 0.5);
    c = vec3(0.012, 0.018, 0.045) + c * (1.0 - orilla * 0.55);
    c += (azar2(gl_FragCoord.xy * 0.01) - 0.5) / 160.0; // evita bandas en los degradados
    gl_FragColor = vec4(c, 1.0);
  }
`;

/* position.xy es la semilla en pantalla y position.z la cercanía. Al salir por
   un borde, cada estrella vuelve por el otro. */
export const ESTRELLAS_VERT = /* glsl */ `
  attribute vec3 color;
  attribute vec3 rasgos; // magnitud, ritmo del parpadeo, fase
  uniform vec2 uDesvio, uAspecto;
  uniform float uTiempo, uPixel, uBrillo;
  varying vec4 vColor;
  varying float vGrande;
  ${AZAR}
  void main() {
    vec2 p = fract((position.xy + uDesvio * (0.12 + position.z * 0.5) - 0.5) / uAspecto + 0.5);
    gl_Position = vec4(p * 2.1 - 1.05, 0.0, 1.0);
    // Parpadeo irregular: cada estrella salta entre brillos al azar, sin compás.
    float t = uTiempo * rasgos.y + rasgos.z * 100.0;
    float i = floor(t), f = smoothstep(0.0, 1.0, fract(t));
    float titileo = mix(azar(i + rasgos.z * 917.0), azar(i + 1.0 + rasgos.z * 917.0), f);
    float hondo = 0.25 + 0.65 * step(0.72, rasgos.z);
    float m = rasgos.x;
    vGrande = smoothstep(0.55, 0.9, m);
    float brillo = (0.14 + m * 1.1) * (1.0 - hondo * titileo) * (1.0 + uBrillo);
    gl_PointSize = (1.4 + m * 2.6 + vGrande * 20.0) * uPixel;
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
    vec3 tono = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.8, 0.62), step(0.6, azar(ciclo + 5.0)));
    vColor = vec4(tono, brillo);
  }
`;
export const DESTELLOS_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    vec2 a = abs(p);
    float d = length(p);
    float cruz = exp(-a.x * 60.0) * exp(-a.y * 5.0) + exp(-a.y * 60.0) * exp(-a.x * 5.0);
    vec2 g = abs(mat2(0.707, 0.707, -0.707, 0.707) * p);
    cruz += 0.35 * (exp(-g.x * 70.0) * exp(-g.y * 11.0) + exp(-g.y * 70.0) * exp(-g.x * 11.0));
    float luz = exp(-d * d * 260.0) * 1.2 + exp(-d * 6.0) * 0.28 + cruz * 0.7;
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0), min(luz, 1.0) * 0.5), luz * vColor.a * smoothstep(1.0, 0.55, d));
  }
`;

/* Estrellas fugaces: position.x avanza por la estela (0 cola, 1 cabeza),
   position.y es el ancho y position.z el número de la estrella. */
export const FUGACES_VERT = /* glsl */ `
  uniform float uTiempo, uLluvia;
  uniform vec2 uTamano;
  varying vec2 vLugar;
  varying vec3 vVida; // avance, brillo, tono
  ${AZAR}
  void main() {
    float n = position.z;
    float lluvia = step(1.5, n);
    float periodo = mix(8.0 + n * 5.3, 1.1 + azar(n) * 0.9, lluvia);
    float t = uTiempo / periodo + azar(n * 3.7);
    float ciclo = floor(t) + n * 57.0;
    float dura = 0.75 + azar(ciclo + 1.0) * 0.7;
    float f = fract(t) * periodo / dura;
    float activa = step(f, 1.0) * mix(1.0, uLluvia, lluvia);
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
    vec3 cola = mix(vec3(0.32, 0.86, 0.78), vec3(1.0, 0.62, 0.42), step(0.55, vVida.z));
    vec3 color = mix(cola, vec3(1.0, 0.98, 0.94), smoothstep(0.55, 1.0, x));
    gl_FragColor = vec4(color, (estela * 0.8 + cabeza * (1.0 + estallido)) * entrada * final * vVida.y);
  }
`;

/* Marcas de un anillo del reloj: ángulo, extremo de la marca (0/1) y largo. */
export const MARCAS_VERT = /* glsl */ `
  uniform float uRadio, uFraccion, uEntrada, uPulso;
  varying float vLuz;
  const float VUELTA = 6.2831853;
  void main() {
    float a = position.x;
    float parte = a / VUELTA;
    float sale = smoothstep(0.0, 0.25, uEntrada * 1.25 - parte);
    float actual = exp(-pow(abs(fract(parte - uFraccion + 0.5) - 0.5) * 70.0, 2.0));
    float r = uRadio * (1.0 - position.y * position.z * sale * (1.0 + actual * 0.9));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, cos(a) * r, 0.0, 1.0);
    vLuz = sale * (0.2 + 0.55 * step(parte, uFraccion) + actual * 0.6 + uPulso * 0.12);
  }
`;
export const BANDA_VERT = /* glsl */ `
  uniform float uRadio;
  varying float vParte;
  void main() {
    vParte = position.x;
    float a = position.x * 6.2831853;
    float r = uRadio * (1.014 + position.y * 0.011);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, cos(a) * r, 0.0, 1.0);
  }
`;
export const MARCAS_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlfa;
  varying float vLuz;
  void main() { gl_FragColor = vec4(uColor, vLuz * uAlfa); }
`;
export const BANDA_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlfa, uFraccion, uEntrada;
  varying float vParte;
  void main() {
    float lleno = step(vParte, uFraccion);
    float cola = lleno * (0.3 + 0.7 * pow(vParte / max(uFraccion, 0.001), 2.0));
    gl_FragColor = vec4(uColor, (0.1 + cola * 0.85) * step(vParte, uEntrada) * uAlfa);
  }
`;
export const AGUJA_VERT = /* glsl */ `
  uniform float uRadio, uFraccion, uPixel, uEscala;
  void main() {
    float a = uFraccion * 6.2831853;
    vec4 mv = modelViewMatrix * vec4(sin(a) * uRadio * 1.014, cos(a) * uRadio * 1.014, 0.0, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = min(34.0 * uPixel * uEscala / max(-mv.z, 1.0), 90.0);
  }
`;
export const AGUJA_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlfa, uEntrada;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float luz = exp(-d * d * 60.0) * 1.3 + exp(-d * 5.0) * 0.5 * smoothstep(1.0, 0.5, d);
    gl_FragColor = vec4(mix(uColor, vec3(1.0), exp(-d * d * 60.0)), luz * uAlfa * step(0.98, uEntrada));
  }
`;

/* Las estrellas que forman el número de días. En cada escena toman otra forma:
   0 número, 1 planeta, 2 túnel, 3 núcleo, 4 reloj de arena. */
export const ENJAMBRE_VERT = /* glsl */ `
  attribute vec2 cifra;
  attribute vec2 corazon;
  attribute vec4 suerte;
  uniform float uDesde, uHacia, uMezcla, uRadio, uTiempo, uPixel, uEscala, uCorazon, uLatido, uPulso, uEntrada;
  uniform vec2 uPuntero;
  uniform vec3 uTonos[5];
  varying vec4 vColor;
  const float VUELTA = 6.2831853;

  vec3 esfera(float r, float giro) {
    float y = suerte.x * 2.0 - 1.0;
    float a = suerte.y * VUELTA + giro;
    float s = sqrt(1.0 - y * y);
    return vec3(cos(a) * s, y, sin(a) * s) * r;
  }
  vec3 forma(float k) {
    if (k < 0.5) {
      float enCorazon = step(suerte.w, 0.4) * uCorazon;
      vec2 p = mix(cifra, corazon * uLatido, enCorazon);
      return vec3(p, (suerte.z - 0.5) * 0.05);
    }
    if (k < 1.5) return esfera(0.3 + 0.03 * step(0.8, suerte.z) , uTiempo * 0.25);
    if (k < 2.5) {
      float a = suerte.y * VUELTA + uTiempo * 0.05;
      float r = 1.15 + suerte.x * 1.5;
      return vec3(cos(a) * r, sin(a) * r, fract(suerte.z + uTiempo * 0.035) * 7.5 - 5.0);
    }
    if (k < 3.5) return esfera(0.16 + 0.2 * pow(suerte.z, 3.0), uTiempo * 0.5);
    float y = 1.0 - fract(suerte.x + uTiempo * 0.06) * 2.0;
    float a = suerte.y * VUELTA + uTiempo * 0.2;
    float r = (0.03 + 0.8 * abs(y)) * sqrt(suerte.z);
    return vec3(cos(a) * r, y * 1.05, sin(a) * r);
  }
  vec3 tono(float k) { int i = int(k + 0.5); for (int j = 0; j < 5; j++) if (j == i) return uTonos[j]; return uTonos[0]; }

  void main() {
    float f = smoothstep(suerte.w * 0.45, suerte.w * 0.45 + 0.55, uMezcla);
    vec3 p = mix(forma(uDesde), forma(uHacia), f);
    // En el viaje entre formas se abren en remolino.
    float viaje = sin(f * 3.14159);
    vec3 rumbo = normalize(suerte.xyz - 0.5 + 0.001);
    p += rumbo * viaje * (0.35 + suerte.y * 0.5);
    float giro = viaje * (suerte.z - 0.3) * 2.2;
    p.xy = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * p.xy;
    // Llegada: cada estrella cae desde el fondo hasta su lugar.
    float llega = smoothstep(suerte.w * 0.5, suerte.w * 0.5 + 0.5, uEntrada);
    p = mix(rumbo * (2.0 + suerte.x * 3.0), p, llega);

    float enNumero = (1.0 - step(0.5, uDesde)) * (1.0 - f) + (1.0 - step(0.5, uHacia)) * f;
    vec2 lejos = p.xy - uPuntero;
    p.xy += normalize(lejos + 0.0001) * exp(-dot(lejos, lejos) * 26.0) * 0.1 * enNumero;
    p.xy += enNumero * 0.006 * vec2(sin(uTiempo * 0.9 + suerte.x * 40.0), cos(uTiempo * 0.7 + suerte.y * 40.0));

    vec4 mv = modelViewMatrix * vec4(p * uRadio, 1.0);
    gl_Position = projectionMatrix * mv;
    // Cada segundo, una onda de luz sale del centro.
    float onda = exp(-pow((length(p.xy) - uPulso * 1.5) * 7.0, 2.0)) * (1.0 - uPulso) * enNumero;
    float titileo = 0.62 + 0.38 * sin(uTiempo * (0.8 + suerte.x * 2.5) + suerte.y * 40.0);
    float brillante = step(0.93, suerte.z);
    vec3 c = mix(tono(uDesde), tono(uHacia), f);
    c = mix(c, vec3(1.0), 0.25 * enNumero + brillante * 0.5);
    c = mix(c, vec3(1.0, 0.45, 0.53), step(suerte.w, 0.4) * uCorazon * enNumero);
    float cerca = smoothstep(0.6, 3.0, -mv.z);
    float alfa = mix(0.5, 0.92, enNumero) * titileo + onda * 0.7 + brillante * 0.2;
    vColor = vec4(c, alfa * cerca * llega);
    gl_PointSize = min((1.7 + suerte.y * 1.5 + brillante * 2.2 + onda * 1.6) * uPixel * uEscala / max(-mv.z, 0.5), 26.0);
  }
`;
export const PUNTO_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(1.0, 0.2, d));
  }
`;
