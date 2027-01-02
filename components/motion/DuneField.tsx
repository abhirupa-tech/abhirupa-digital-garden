'use client';

import { useEffect, useRef } from 'react';

/**
 * Warm sand dunes drawn behind the homepage hero with WebGL2.
 *
 * The ground is a plane seen in perspective: each screen row below the horizon
 * maps to a depth z = k / (horizon - y), so dunes shrink and fade into the page
 * background toward the horizon (exp(-z) haze). Height is a sum of dune
 * profiles: a slow rise on the windward side and a short, steep slip face,
 * with a sharp crest, along a wind direction. Domain warping with fractal noise
 * bends the crests, a second set at another angle breaks up the rhythm, and
 * fine ripples fade out with distance so they never shimmer. Shading is
 * Lambert from a low sun, with normals from finite differences of the height.
 * The crests migrate slowly downwind.
 *
 * Moving the cursor raises a sandstorm. A short trail of pointer positions,
 * each a Gaussian that widens and decays with age, sums to a storm field S.
 * Where S is high the surface dissolves through a per-pixel noise threshold,
 * and a field of grains (one per ~3 CSS px, coloured from the dune beneath
 * them) takes its place. Some grains shiver in place; the rest stream
 * downwind along a swirling noise flow, fading in and out over their life.
 * As the storm dies down they settle and the dunes close over them.
 *
 * Renders one still frame under reduced motion, pauses off-screen and in
 * background tabs, and draws nothing without WebGL2 (the hero's own gradient
 * stays).
 */

const COMMON = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uAspect;
uniform float uHorizon;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uDeep;
uniform vec3 uGrain;
uniform vec4 uTrail[8];

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = m * p; a *= 0.5; }
  return s;
}

/* Asymmetric dune profile over one wavelength: windward rise to a sharp crest
   at x = a, then a steep slip face. Both ends meet the trough with zero slope. */
float profile(float s) {
  float x = fract(s);
  const float a = 0.74;
  return x < a ? pow(x / a, 1.35) : pow(1.0 - (x - a) / (1.0 - a), 1.8);
}

float height(vec2 q, float ph, float amp, float z) {
  vec2 w1 = vec2(0.8192, 0.5735);                       // main wind, ~35 deg
  float h = amp * profile(dot(q, w1) * 0.42 + ph - uTime * 0.006);
  vec2 w2 = vec2(0.3492, 0.9370);                       // cross set, ~70 deg
  h += 0.28 * amp * profile(dot(q, w2) * 0.9 + ph * 1.7 + 0.3);
  vec2 wr = vec2(0.9535, -0.3015);                      // wind ripples
  h += 0.018 * smoothstep(7.0, 1.5, z) * sin(dot(q, wr) * 9.0 + ph * 6.0);
  return h;
}

/* Dune colour (rgb) and coverage (a) at a screen position uv in [0,1]^2. */
vec4 duneColor(vec2 uv) {
  float d = uHorizon - uv.y;
  if (d <= 0.0) return vec4(0.0);
  float z = 0.9 / d;
  vec2 P = vec2((uv.x - 0.5) * uAspect * z * 0.9, z);

  vec2 drift = vec2(uTime * 0.010, uTime * 0.004);
  vec2 p = P * 0.22 + drift;
  vec2 q = P + 1.4 * vec2(fbm(p) - 0.5, fbm(p + vec2(5.2, 1.3)) - 0.5);
  float ph = 1.1 * fbm(q * 0.18 + 3.1);
  float amp = 0.55 + 0.45 * fbm(q * 0.09 + 7.7);

  float e = 0.02 * max(z, 1.0);
  float h0 = height(q, ph, amp, z);
  float hx = (height(q + vec2(e, 0.0), ph, amp, z) - h0) / e;
  float hz = (height(q + vec2(0.0, e), ph, amp, z) - h0) / e;
  vec3 n = normalize(vec3(-hx, 1.0, -hz));

  vec3 L = normalize(vec3(-0.75, 0.42, 0.5));           // low sun
  float diff = dot(n, L);
  vec3 col = mix(uDeep, uShade, smoothstep(-0.4, 0.2, diff));
  col = mix(col, uLit, smoothstep(-0.15, 0.85, diff));
  col += 0.05 * pow(max(diff, 0.0), 12.0) * vec3(1.0, 0.9, 0.75);

  float haze = exp(-z * 0.16);
  float edge = smoothstep(0.0, 0.06, d);
  return vec4(col, haze * edge);
}

/* Storm strength: sum of widening, decaying Gaussians along the pointer trail. */
float storm(vec2 uv) {
  float s = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 c = uTrail[i];
    vec2 dd = (uv - c.xy) * vec2(uAspect, 1.0);
    s += c.z * exp(-dot(dd, dd) / (c.w * c.w));
  }
  return s;
}

/* Keep the dunes soft under the headline on wide screens. */
float textMask(vec2 uv) {
  return uAspect > 1.2 ? mix(0.5, 1.0, smoothstep(0.1, 0.8, uv.x)) : 0.75;
}
`;

const FULLSCREEN_VS = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const DUNE_FS = /* glsl */ `#version 300 es
${COMMON}
in vec2 vUv;
out vec4 o;
void main() {
  vec4 d = duneColor(vUv);
  o = vec4(d.rgb * d.a, d.a);
}`;

const COMPOSITE_FS = /* glsl */ `#version 300 es
${COMMON}
uniform sampler2D uDune;
uniform float uPx;
uniform float uKeepFloor;
in vec2 vUv;
out vec4 o;
void main() {
  vec4 d = texture(uDune, vUv);
  float S = storm(vUv);
  float n = hash(floor(gl_FragCoord.xy / (1.5 * uPx)));
  float keep = max(uKeepFloor, 1.0 - smoothstep(0.22, 0.7, S * (0.55 + 0.9 * n)));
  float grain = (hash(floor(gl_FragCoord.xy / uPx) + 0.5) - 0.5) * 0.04;
  o = vec4(d.rgb + grain * d.a, d.a) * keep * textMask(vUv);
}`;

const GRAIN_VS = /* glsl */ `#version 300 es
${COMMON}
uniform vec2 uGrid;
uniform float uPx;
out vec3 vCol;
out float vA;
void main() {
  int cols = int(uGrid.x);
  float cx = float(gl_VertexID % cols), cy = float(gl_VertexID / cols);
  vec2 r = vec2(hash(vec2(cx, cy) + 0.17), hash(vec2(cy, cx) + 3.7));
  vec2 home = vec2((cx + r.x) / uGrid.x, (cy + r.y) / uGrid.y * uHorizon);

  float S = storm(home);
  float a = smoothstep(0.22, 0.7, S * (0.55 + 0.9 * r.x));
  if (a < 0.02) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vCol = vec3(0.0); return; }

  vec4 dc = duneColor(home);
  bool settled = r.y < 0.45;
  float life = fract(r.x * 7.31 + uTime * (0.25 + 0.5 * r.y));
  float ang = noise(home * 6.0 + uTime * 0.6) * 6.2832;
  vec2 swirl = vec2(cos(ang), sin(ang));
  vec2 wind = vec2(0.9631, 0.2697);
  vec2 off = settled
    ? swirl * 0.004 * S
    : (wind * (0.03 + 0.42 * life * life) + swirl * 0.045 * life + vec2(0.0, 0.08 * life)) * min(S, 1.5);
  off.x /= uAspect;

  gl_Position = vec4((home + off) * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = (1.1 + 1.8 * r.y) * uPx;
  /* Grains read a shade off the surface they came from: deeper on the
     light theme, catching the light on the dark one. */
  vCol = mix(dc.rgb, uGrain, 0.3 + 0.45 * hash(r * 9.1));
  vA = a * max(dc.a, 0.35) * (settled ? 1.0 : sin(3.14159 * life)) * textMask(home);
}`;

const GRAIN_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vCol;
in float vA;
out vec4 o;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = vA * smoothstep(0.5, 0.28, d);
  o = vec4(vCol * a, a);
}`;

type Pt = { x: number; y: number; e: number; age: number };

const PALETTE = {
  light: { lit: [0.965, 0.937, 0.886], shade: [0.89, 0.82, 0.71], deep: [0.8, 0.68, 0.53], grain: [0.66, 0.56, 0.43] },
  dark: { lit: [0.24, 0.205, 0.17], shade: [0.17, 0.145, 0.12], deep: [0.115, 0.1, 0.085], grain: [0.52, 0.43, 0.33] },
};

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

export default function DuneField({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return;

    let dune: WebGLProgram, comp: WebGLProgram, grain: WebGLProgram;
    try {
      dune = compile(gl, FULLSCREEN_VS, DUNE_FS);
      comp = compile(gl, FULLSCREEN_VS, COMPOSITE_FS);
      grain = compile(gl, GRAIN_VS, GRAIN_FS);
    } catch {
      return;
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 1, H = 1, dpr = 1, fw = 1, fh = 1, cols = 1, rows = 1;
    const horizon = () => (W / H > 1 ? 0.5 : 0.34);

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      fw = Math.max(1, Math.round(W * 0.5));
      fh = Math.max(1, Math.round(H * 0.5));
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fw, fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const spacing = W < 700 ? 3.5 : 3;
      cols = Math.ceil(W / spacing);
      rows = Math.ceil((H * horizon()) / spacing);
    };

    // Pointer trail: slot 0 follows the cursor while it is inside; 1-7 are
    // gusts left behind as it moves.
    const trail: Pt[] = Array.from({ length: 8 }, () => ({ x: -9, y: -9, e: 0, age: 0 }));
    let inside = false, next = 1, lastX = 0, lastY = 0, lastT = 0, lastSpawn = 0;
    const toUv = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
    };
    const spawn = (x: number, y: number, e: number) => {
      trail[next] = { x, y, e, age: 0 };
      next = next === 7 ? 1 : next + 1;
    };
    const onMove = (e: PointerEvent) => {
      const p = toUv(e), now = performance.now();
      trail[0].x = p.x;
      trail[0].y = p.y;
      const dt = Math.max(1, now - lastT) / 1000;
      const speed = Math.hypot((p.x - lastX) * (W / H), p.y - lastY) / dt;
      if (now - lastSpawn > 45) {
        spawn(p.x, p.y, Math.min(1.4, 0.6 + speed * 0.6));
        lastSpawn = now;
      }
      lastX = p.x; lastY = p.y; lastT = now;
    };
    const onEnter = (e: PointerEvent) => {
      inside = true;
      const p = toUv(e);
      lastX = p.x; lastY = p.y; lastT = performance.now();
      spawn(p.x, p.y, 1.0);
    };
    const onLeave = () => { inside = false; };
    if (!reduce) {
      host.addEventListener('pointermove', onMove, { passive: true });
      host.addEventListener('pointerenter', onEnter, { passive: true });
      host.addEventListener('pointerleave', onLeave, { passive: true });
    }

    let dark = document.documentElement.classList.contains('dark');
    const mo = new MutationObserver(() => { dark = document.documentElement.classList.contains('dark'); if (reduce) draw(0); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const trailData = new Float32Array(32);
    const setCommon = (p: WebGLProgram, t: number) => {
      gl.useProgram(p);
      const u = (n: string) => gl.getUniformLocation(p, n);
      const pal = dark ? PALETTE.dark : PALETTE.light;
      gl.uniform1f(u('uTime'), t);
      gl.uniform1f(u('uAspect'), W / H);
      gl.uniform1f(u('uHorizon'), horizon());
      gl.uniform3fv(u('uLit'), pal.lit);
      gl.uniform3fv(u('uShade'), pal.shade);
      gl.uniform3fv(u('uDeep'), pal.deep);
      gl.uniform3fv(u('uGrain'), pal.grain);
      gl.uniform4fv(u('uTrail'), trailData);
      gl.uniform1f(u('uPx'), dpr);
    };

    const start = performance.now();
    let raf = 0, visible = true, prev = start, drawn = false;
    const draw = (t: number) => {
      let energy = 0;
      for (let i = 0; i < 8; i++) {
        const p = trail[i];
        const r = i === 0 ? 0.09 : 0.08 + 0.07 * Math.min(p.age, 2);
        trailData.set([p.x, p.y, p.e, r], i * 4);
        energy += p.e;
      }

      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, fw, fh);
      setCommon(dune, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      setCommon(comp, t);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(gl.getUniformLocation(comp, 'uDune'), 0);
      // On the dark theme a fully open hole reads as a shadow, so part of the
      // surface stays under the grains.
      gl.uniform1f(gl.getUniformLocation(comp, 'uKeepFloor'), dark ? 0.5 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (energy > 0.02) {
        setCommon(grain, t);
        gl.uniform2f(gl.getUniformLocation(grain, 'uGrid'), cols, rows);
        gl.drawArrays(gl.POINTS, 0, cols * rows);
      }
      if (!drawn) { drawn = true; canvas.style.opacity = '1'; }
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const lead = trail[0];
      lead.e += ((inside ? 0.55 : 0) - lead.e) * Math.min(1, dt * (inside ? 3 : 2));
      for (let i = 1; i < 8; i++) {
        trail[i].age += dt;
        trail[i].e *= Math.exp(-dt / 1.1);
      }
      draw((now - start) / 1000);
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const resume = () => {
      if (reduce || raf || !visible || document.hidden) return;
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    };

    resize();
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(0); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; resume(); });
    io.observe(canvas);
    const onVis = () => resume();
    document.addEventListener('visibilitychange', onVis);

    if (reduce) draw(0);
    else resume();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointerleave', onLeave);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none opacity-0 transition-opacity duration-[1400ms] ease-out ${className}`}
    />
  );
}
