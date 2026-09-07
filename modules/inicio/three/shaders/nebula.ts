export const NEBULA_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const NEBULA_FRAGMENT_SHADER = `
uniform float uTime;
uniform float uOpacity;
uniform float uScroll;

varying vec2 vUv;

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  local = local * local * (3.0 - 2.0 * local);
  float lower = mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x);
  float upper = mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), local.x);
  return mix(lower, upper, local.y);
}

float fbm(vec2 point) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  for (int octave = 0; octave < 4; octave++) {
    value += amplitude * noise(point * frequency);
    frequency *= 2.02;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 point = vUv - vec2(0.5);
  point.x *= 1.65;
  point += vec2(uScroll * 0.05, 0.0);

  float cloud = fbm(point * 2.2 + vec2(uTime * 0.006, -uTime * 0.004));
  float ribbon = exp(-abs(point.y + point.x * 0.28) * 5.2);
  float cloudMask = smoothstep(0.42, 0.82, cloud) * ribbon;

  vec3 deep = vec3(0.035, 0.027, 0.06);
  vec3 violet = vec3(0.13, 0.08, 0.16);
  vec3 rose = vec3(0.28, 0.12, 0.13);
  vec3 gold = vec3(0.34, 0.22, 0.1);
  vec3 color = mix(deep, violet, smoothstep(0.18, 0.62, cloud));
  color = mix(color, rose, smoothstep(0.62, 0.86, cloud) * 0.55);
  color = mix(color, gold, smoothstep(0.76, 1.0, cloud) * 0.42);

  float grain = (hash(gl_FragCoord.xy) - 0.5) * 0.012;
  float alpha = clamp(cloudMask * uOpacity, 0.0, 0.15);
  gl_FragColor = vec4(max(color + grain, vec3(0.0)), alpha);
}
`;
