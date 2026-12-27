import { A_PANTALLA } from '@/modules/cielo/sombreadores';

/* El hilo va de un planeta al otro. uCorte es la mitad del hueco del medio, en
   fracción del recorrido; uUnion va de 0 (cortado) a 1 (unido). */
const HILO = /* glsl */ `
  uniform vec2 uA, uCurva, uB;
  uniform float uCorte, uUnion, uTiempo, uU;
  ${A_PANTALLA}
  vec2 hilo(float t) { return mix(mix(uA, uCurva, t), mix(uCurva, uB, t), t); }
  // Cada mitad se acorta hasta el hueco y su punta suelta cae y se mece.
  vec2 suelto(float t, out float punta) {
    float lado = t < 0.5 ? -1.0 : 1.0;
    float s = abs(t - 0.5) * 2.0; // 0 en la punta, 1 en el planeta
    punta = 1.0 - s;
    float libre = 1.0 - uUnion;
    vec2 p = hilo(0.5 + lado * (uCorte + s * (0.5 - uCorte)));
    float cae = punta * punta * punta * libre;
    p += vec2(-lado * 20.0 + sin(uTiempo * 0.7 + lado) * 16.0, 54.0 + sin(uTiempo * 0.9 + lado * 2.0) * 12.0) * cae * uU;
    return p;
  }
`;

/** "position": x es el lugar en el hilo. */
export const TRAZO_VERT = /* glsl */ `
  varying float vLuz;
  ${HILO}
  void main() {
    float punta;
    gl_Position = aPantalla(suelto(position.x, punta));
    float pulso = pow(0.5 + 0.5 * cos((abs(position.x - 0.5) * 2.0 + uTiempo * 0.16) * 6.2831853), 18.0);
    vLuz = mix(0.52 * (1.0 - punta * 0.45) + pulso * 0.3, 0.85, uUnion);
  }
`;
export const TRAZO_FRAG = /* glsl */ `
  uniform float uAlfa;
  varying float vLuz;
  void main() { gl_FragColor = vec4(0.97, 0.84, 0.66, vLuz * uAlfa); }
`;

/** Polvo alrededor del hilo. Una parte se desprende de las puntas y cae. "position": lugar, desvío y tamaño. */
export const POLVO_VERT = /* glsl */ `
  attribute vec4 tono, suerte;
  uniform float uPixel, uAlfa;
  varying vec4 vColor;
  varying float vTam;
  ${HILO}
  void main() {
    float punta;
    float cae = step(0.72, suerte.x);
    float t = mix(position.x, 0.5 + (position.x - 0.5) * 0.14, cae);
    vec2 p = suelto(t, punta);
    float ancho = mix(5.0 + punta * 15.0, 5.0, uUnion);
    float a = suerte.y * 6.2831853 + uTiempo * (suerte.z - 0.5) * 0.6;
    p += vec2(cos(a), sin(a)) * position.y * ancho * uU;
    float vida = fract(uTiempo * (0.09 + suerte.z * 0.08) + suerte.w);
    p += cae * vec2((suerte.y - 0.5) * 70.0 * vida, 150.0 * vida * vida + 12.0 * vida) * uU;
    float luz = mix(0.55 + 0.45 * sin(uTiempo * (0.8 + suerte.z * 2.0) + suerte.w * 40.0), sin(vida * 3.14159) * (1.0 - uUnion), cae);
    gl_Position = aPantalla(p);
    vTam = position.z * uPixel * uU;
    gl_PointSize = max(vTam, 1.5);
    vColor = vec4(tono.rgb, tono.a * luz * uAlfa * (1.0 + uUnion * 0.7));
  }
`;
