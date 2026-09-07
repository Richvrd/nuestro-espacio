export const STARS_VERTEX_SHADER = `
attribute float aSize;
attribute float aPhase;
attribute float aColorMix;

uniform float uPixelRatio;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;

varying float vPhase;
varying float vColorMix;

void main() {
  vec3 animatedPosition = position;
  float drift = sin(uTime * 0.08 + aPhase * 6.28318) * 0.012;
  animatedPosition.x += drift + uPointer.x * 0.06;
  animatedPosition.y += cos(uTime * 0.06 + aPhase * 5.1) * 0.01 + uPointer.y * 0.04;
  animatedPosition.z += uScroll * 0.08;

  vec4 mvPosition = modelViewMatrix * vec4(animatedPosition, 1.0);
  float depthScale = 12.0 / max(1.0, -mvPosition.z);
  gl_PointSize = clamp(aSize * uPixelRatio * depthScale, 1.0, 7.0);
  gl_Position = projectionMatrix * mvPosition;

  vPhase = aPhase;
  vColorMix = aColorMix;
}
`;

export const STARS_FRAGMENT_SHADER = `
uniform float uTime;

varying float vPhase;
varying float vColorMix;

void main() {
  vec2 centered = gl_PointCoord - vec2(0.5);
  float distanceFromCenter = length(centered);
  float softEdge = 1.0 - smoothstep(0.24, 0.5, distanceFromCenter);
  if (softEdge <= 0.01) discard;

  vec3 gold = vec3(0.788, 0.663, 0.431);
  vec3 rose = vec3(0.722, 0.459, 0.416);
  vec3 lunar = vec3(0.353, 0.608, 0.647);
  vec3 color = mix(gold, rose, vColorMix);
  color = mix(color, lunar, smoothstep(0.82, 1.0, vColorMix));
  float shimmer = 0.82 + 0.18 * sin(uTime * 0.5 + vPhase * 12.0);
  float alpha = softEdge * shimmer * 0.72;

  gl_FragColor = vec4(color, alpha);
}
`;
