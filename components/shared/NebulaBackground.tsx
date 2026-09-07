'use client';

import { useEffect, useRef } from 'react';

// Paleta personalizada (gold/rose) basada en las variables del sitio.
// Ajustable aquí sin tocar el shader.
const PALETTE = {
  core: [0.788, 0.663, 0.431], // --gold  #c9a96e
  warm: [0.722, 0.459, 0.416], // --rose  #b8756a
  mid:  [0.482, 0.353, 0.541], // violeta apagado #7b5a8a
  cool: [0.118, 0.141, 0.251], // índigo oscuro #1e2440
} as const;

// Factor global de atenuación de color en el shader (menos densa).
const FINAL_SCALE = 0.6;

const VERTEX_SHADER = `
attribute vec2 aPos;
void main(){
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uCore;
uniform vec3 uWarm;
uniform vec3 uMid;
uniform vec3 uCool;

float hash(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m*m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

float fbm(vec3 p){
  float sum = 0.0;
  float amp = 0.5;
  float freq = 1.0;
  for(int i=0;i<6;i++){
    sum += amp * snoise(p*freq);
    freq *= 2.03;
    amp *= 0.52;
  }
  return sum;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  vec2 p = uv;
  p.x *= uResolution.x / uResolution.y;

  vec3 pos = vec3(p * 1.7, uTime * 0.014);

  vec3 warp = vec3(
    fbm(pos + vec3(0.0, 0.0, 0.0)),
    fbm(pos + vec3(5.2, 1.3, 1.1)),
    fbm(pos + vec3(1.7, 9.2, 2.3))
  );
  float n = fbm(pos + warp * 0.55);
  n = n * 0.5 + 0.5;

  float hueN = fbm(pos * 0.35 + vec3(9.3, 2.1, uTime * 0.004));
  hueN = hueN * 0.5 + 0.5;

  float bx = uv.x - 0.42, by = uv.y - 0.60;
  float blob = exp(-(bx*bx + by*by) * 7.0);
  float perp = abs((uv.x-0.42)*0.55 + (uv.y-0.60)*1.0) / 1.15;
  float streak = exp(-perp*perp * 42.0);
  float band = max(blob, streak * 0.8);

  float sweepX = 0.5 + 0.38 * sin(uTime * 0.05);
  float sweepY = 0.42 + 0.30 * cos(uTime * 0.037);
  float dsx = uv.x - sweepX, dsy = uv.y - sweepY;
  float sweep = exp(-(dsx*dsx + dsy*dsy) * 8.0) * 0.32;
  float pulse = 0.85 + 0.15 * sin(uTime * 0.25);

  float density = smoothstep(0.32, 0.95, n * 0.6 + band * 0.25);

  float t1 = smoothstep(0.35, 0.75, hueN);
  vec3 cloud = mix(uCool, uMid, t1);
  float t2 = smoothstep(0.74, 0.98, hueN);
  cloud = mix(cloud, uWarm, t2);

  vec3 col = cloud * density;
  vec3 coreGlow = uCore * clamp(band * 1.05 * pulse + sweep, 0.0, 1.0);
  col = 1.0 - (1.0 - col) * (1.0 - coreGlow);

  float grain = (hash(gl_FragCoord.xy + floor(uTime * 30.0)) - 0.5) * 0.045;
  col += grain;

  vec3 bg = uCool * 0.025;
  vec3 finalColor = bg + col;

  gl_FragColor = vec4(clamp(finalColor * ${FINAL_SCALE}, 0.0, 1.0), 1.0);
}
`;

export function NebulaBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const el: HTMLCanvasElement = canvas;

    const ctx =
      el.getContext('webgl') ||
      (el.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!ctx) return;
    const gl: WebGLRenderingContext = ctx;

    function compile(type: number, src: string): WebGLShader | null {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
      }
      return s;
    }

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uCore = gl.getUniformLocation(program, 'uCore');
    const uWarm = gl.getUniformLocation(program, 'uWarm');
    const uMid = gl.getUniformLocation(program, 'uMid');
    const uCool = gl.getUniformLocation(program, 'uCool');

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let raf = 0;
    let start = 0;

    function resize() {
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        window.innerWidth < 768 ? 1.0 : 1.25
      );
      const w = window.innerWidth;
      const h = window.innerHeight;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      gl.viewport(0, 0, el.width, el.height);
    }

    function render(now: number) {
      if (!start) start = now;
      const t = prefersReducedMotion ? 0 : (now - start) / 1000;
      gl.uniform2f(uRes, el.width, el.height);
      gl.uniform1f(uTime, t);
      gl.uniform3fv(uCore, PALETTE.core);
      gl.uniform3fv(uWarm, PALETTE.warm);
      gl.uniform3fv(uMid, PALETTE.mid);
      gl.uniform3fv(uCool, PALETTE.cool);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (prefersReducedMotion) return;
      raf = requestAnimationFrame(render);
    }

    resize();
    if (prefersReducedMotion) {
      render(performance.now());
    } else {
      raf = requestAnimationFrame(render);
    }

    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas id="nebula-canvas" ref={canvasRef} aria-hidden="true" />;
}
