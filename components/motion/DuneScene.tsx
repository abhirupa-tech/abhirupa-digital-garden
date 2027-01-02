'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * A 3D desert behind the homepage hero (three.js / WebGL2).
 *
 * Terrain. Each frame a 512x512 height map is drawn on the GPU over a
 * 120 x 120 unit patch of ground. Dunes use an asymmetric profile along the
 * wind: a long windward rise to a sharp crest, then a short, steep slip face
 * on the lee side. Fractal noise warps the domain so crests bend and fork,
 * a weaker cross set breaks the rhythm, and broad swells lift whole regions.
 * The crests migrate slowly downwind. A second pass bakes lighting into the
 * same texture: slopes by central differences, and soft shadows by marching
 * each texel toward the sun and comparing the terrain with the sun ray
 * (penumbra widening with distance). The terrain mesh is displaced from the
 * map and shaded with Lambert sun plus sky light. Wind ripples perturb the
 * normal on gentle slopes only (slip faces are too steep to hold them),
 * grain-scale noise and rare glints show up close, and atmospheric
 * perspective fades distant dunes into the page.
 *
 * Sandstorm. Pointer positions are projected onto the ground and kept as a
 * short trail of gusts that widen and decay. Under a gust the wind strips a
 * little height off the crests (it re-forms as the gust dies), and sand moves
 * the way it does in nature: most grains hop along in low ballistic arcs just
 * above the surface (saltation), while fine dust lifts higher and drifts
 * downwind. Every particle is stateless: its position is a function of time
 * and a random seed, so the whole storm runs in one vertex shader.
 *
 * Renders one still frame under reduced motion, pauses off-screen and in
 * background tabs, and draws nothing without WebGL2.
 */

// Ground covered by the height map, in world units: x from X0, z from Z0.
const SX = 220;
const SZ = 170;
const X0 = -110;
const Z0 = -158;
const RES = 640;

const NOISE = /* glsl */ `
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
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = m * p; a *= 0.5; }
  return s;
}
`;

const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const HEIGHT_FS = /* glsl */ `
uniform float uTime;
uniform vec4 uTrail[8];
varying vec2 vUv;
${NOISE}
/* One wavelength: rise to a sharp crest at x = a, then the slip face. Both
   ends meet the trough with zero slope. */
float profile(float s) {
  float x = fract(s);
  const float a = 0.76;
  return x < a ? pow(x / a, 1.4) : pow(1.0 - (x - a) / (1.0 - a), 1.7);
}
void main() {
  vec2 p = vec2(${X0.toFixed(1)} + vUv.x * ${SX.toFixed(1)}, ${Z0.toFixed(1)} + vUv.y * ${SZ.toFixed(1)});
  vec2 w = p * 0.045 + vec2(uTime * 0.001, uTime * 0.0004);
  vec2 q = p + 3.2 * vec2(fbm(w) - 0.5, fbm(w + vec2(5.2, 1.3)) - 0.5);
  float ph = 1.3 * fbm(q * 0.03 + 3.1);
  float amp = 0.75 + 0.55 * fbm(q * 0.018 + 7.7);
  vec2 w1 = vec2(0.8192, 0.5735), w2 = vec2(0.3492, 0.9370);
  float h = amp * profile(dot(q, w1) / 8.0 + ph - uTime * 0.004);
  h += 0.3 * amp * profile(dot(q, w2) / 4.2 + ph * 1.7 + 0.3);
  h += 1.1 * (fbm(p * 0.012 + 11.0) - 0.5);
  h *= 1.25;

  // Wind under a gust strips the crests more than the troughs.
  float er = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 d = p - uTrail[i].xy;
    er += uTrail[i].z * exp(-dot(d, d) / (uTrail[i].w * uTrail[i].w));
  }
  h -= 0.22 * min(er, 1.5) * smoothstep(-0.2, 1.0, h);
  gl_FragColor = vec4(h, 0.0, 0.0, 1.0);
}
`;

const BAKE_FS = /* glsl */ `
uniform sampler2D uH;
uniform vec3 uSun;
varying vec2 vUv;
float H(vec2 uv) { return texture2D(uH, uv).r; }
void main() {
  const float t = 1.0 / ${RES.toFixed(1)};
  float h0 = H(vUv);
  float hx = (H(vUv + vec2(t, 0.0)) - H(vUv - vec2(t, 0.0))) / (2.0 * ${SX.toFixed(1)} / ${RES.toFixed(1)});
  float hz = (H(vUv + vec2(0.0, t)) - H(vUv - vec2(0.0, t))) / (2.0 * ${SZ.toFixed(1)} / ${RES.toFixed(1)});

  // Soft shadow: march toward the sun; the closer the terrain comes to the
  // sun ray, the darker, with the penumbra widening with distance.
  vec2 dir = normalize(uSun.xz);
  float rise = uSun.y / length(uSun.xz);
  float s = 1.0;
  for (int i = 1; i <= 28; i++) {
    float d = float(i) * 0.55;
    vec2 uv = vUv + dir * d / vec2(${SX.toFixed(1)}, ${SZ.toFixed(1)});
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    float gap = h0 + d * rise - H(uv);
    s = min(s, clamp(0.5 + gap / (0.05 * d + 0.04), 0.0, 1.0));
  }
  gl_FragColor = vec4(h0, s, hx, hz);
}
`;

const TERRAIN_VS = /* glsl */ `
uniform sampler2D uT;
varying vec2 vUv;
varying vec3 vW;
varying float vH;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec2 tuv = vec2((wp.x - ${X0.toFixed(1)}) / ${SX.toFixed(1)}, (wp.z - ${Z0.toFixed(1)}) / ${SZ.toFixed(1)});
  float h = texture2D(uT, tuv).r;
  wp.y += h;
  vUv = tuv; vW = wp.xyz; vH = h;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TERRAIN_FS = /* glsl */ `
uniform sampler2D uT;
uniform vec3 uSun, uSunCol, uAmb, uSandHi, uSandLo, uHaze, uCam;
uniform float uTime, uAspect;
uniform vec2 uRes;
varying vec2 vUv;
varying vec3 vW;
varying float vH;
${NOISE}
void main() {
  vec4 T = texture2D(uT, vUv);
  vec3 N = normalize(vec3(-T.b, 1.0, -T.a));
  float dist = length(vW - uCam);
  float near = smoothstep(45.0, 10.0, dist);

  // Wind ripples, only where the slope is gentle enough to hold them.
  vec2 wr = vec2(0.9535, -0.3015);
  float slope = 1.0 - N.y;
  float ph = dot(vW.xz, wr) * 4.6 + noise(vW.xz * 0.35) * 6.0;
  N = normalize(N + vec3(wr.x, 0.0, wr.y) * cos(ph) * 0.22 * near * (1.0 - smoothstep(0.12, 0.4, slope)));
  // Grain-scale roughness up close.
  vec2 gc = floor(vW.xz * 55.0);
  N = normalize(N + near * 0.08 * vec3(hash(gc) - 0.5, 0.0, hash(gc + 7.1) - 0.5));

  float diff = max(dot(N, uSun), 0.0) * T.g;
  float sky = 0.6 + 0.4 * N.y;
  vec3 alb = mix(uSandLo, uSandHi, smoothstep(-1.2, 1.6, vH)) * (0.96 + 0.08 * hash(gc * 1.3));
  vec3 col = alb * (uSunCol * diff + uAmb * sky);
  // Rare glints of quartz catching the sun.
  col += step(0.9965, hash(floor(vW.xz * 80.0) + floor(uTime * 3.0) * 0.37)) * diff * near * 0.35;

  col = mix(col, uHaze, (1.0 - exp(-dist * 0.02)) * 0.7);
  float a = exp(-pow(dist / 95.0, 2.0));
  a *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(0.0, 0.06, vUv.y);
  float sx = gl_FragCoord.x / uRes.x;
  a *= uAspect > 1.2 ? mix(0.42, 1.0, smoothstep(0.12, 0.72, sx)) : 0.85;
  gl_FragColor = vec4(col, a);
}
`;

const SAND_VS = /* glsl */ `
attribute vec4 aSeed;
attribute float aKind;
uniform sampler2D uT;
uniform vec4 uTrail[8];
uniform float uTime, uScale;
uniform vec3 uGrain, uDust;
varying float vA;
varying float vKind;
varying vec3 vC;
${NOISE}
float ground(vec2 xz) {
  return texture2D(uT, vec2((xz.x - ${X0.toFixed(1)}) / ${SX.toFixed(1)}, (xz.y - ${Z0.toFixed(1)}) / ${SZ.toFixed(1)})).r;
}
void main() {
  bool dust = aKind > 0.5;
  float T = dust ? mix(2.6, 4.6, aSeed.z) : mix(0.9, 1.8, aSeed.z);
  float cyc = uTime / T + aSeed.x;
  float tau = fract(cyc), idx = floor(cyc);

  // Each life cycle, the particle is born under one of the gusts.
  int k = int(hash(vec2(idx, aSeed.y * 91.0)) * 7.999);
  vec4 g = uTrail[k];
  if (g.z < 0.04 || hash(vec2(idx, aSeed.w * 37.0)) > g.z) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vKind = 0.0; vC = vec3(0.0); return;
  }
  float ang = hash(vec2(idx, aSeed.x * 13.0)) * 6.2832;
  float rad = sqrt(hash(vec2(idx, aSeed.y * 7.0))) * g.w;
  vec2 spawn = g.xy + vec2(cos(ang), sin(ang)) * rad;
  vec2 wind = vec2(0.9439, 0.3304);
  vec2 side = vec2(-wind.y, wind.x);

  vec3 pos;
  if (dust) {
    // Suspended dust: drifts downwind, lifting and curling.
    vec2 xz = spawn + wind * tau * T * mix(1.2, 2.2, aSeed.w)
            + vec2(sin(uTime * 0.7 + aSeed.x * 30.0), cos(uTime * 0.6 + aSeed.y * 30.0)) * 0.6 * tau;
    pos = vec3(xz.x, ground(xz) + 0.15 + tau * (0.7 + 1.5 * g.z) * mix(0.5, 1.0, aSeed.z), xz.y);
  } else {
    // Saltation: a few low ballistic hops along the surface.
    vec2 xz = spawn + wind * tau * T * mix(2.5, 5.0, aSeed.w) + side * sin(tau * 6.0 + aSeed.x * 20.0) * 0.15;
    float hops = 2.0 + floor(aSeed.z * 3.0);
    float ht = fract(tau * hops);
    pos = vec3(xz.x, ground(xz) + 0.02 + (0.12 + 0.3 * g.z) * 4.0 * ht * (1.0 - ht) * mix(0.5, 1.0, aSeed.y), xz.y);
  }

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float fade = smoothstep(0.0, 0.12, tau) * (1.0 - smoothstep(0.6, 1.0, tau));
  float px = (dust ? mix(0.6, 1.4, aSeed.z) : mix(0.018, 0.036, aSeed.z)) * uScale / -mv.z;
  gl_PointSize = max(px, 1.0);
  // Sub-pixel grains fade instead of shrinking below a pixel.
  vA = fade * min(1.0, g.z * 1.4) * (dust ? 0.07 : 0.9 * min(1.0, px));
  vKind = dust ? 1.0 : 0.0;
  vC = (dust ? uDust : uGrain) * (0.85 + 0.3 * hash(aSeed.xy * 9.1));
}
`;

const SAND_FS = /* glsl */ `
varying float vA;
varying float vKind;
varying vec3 vC;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = vKind > 0.5 ? exp(-d * d * 14.0) : smoothstep(0.5, 0.3, d);
  a *= vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vC, a);
}
`;

type Gust = { x: number; z: number; e: number; age: number };

const PALETTE = {
  light: {
    hi: [0.99, 0.9, 0.74], lo: [0.9, 0.72, 0.5], sun: [0.6, 0.53, 0.42], amb: [0.6, 0.53, 0.46],
    haze: [0.965, 0.945, 0.915], grain: [0.66, 0.5, 0.33], dust: [0.84, 0.7, 0.52],
  },
  dark: {
    hi: [0.5, 0.41, 0.31], lo: [0.33, 0.26, 0.19], sun: [0.55, 0.4, 0.27], amb: [0.2, 0.2, 0.23],
    haze: [0.1, 0.1, 0.1], grain: [0.62, 0.52, 0.41], dust: [0.42, 0.36, 0.3],
  },
};

const SUN = new THREE.Vector3(-0.72, 0.34, -0.6).normalize();

export default function DuneScene({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    if (!canvas.getContext('webgl2')) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const v3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);

    // --- GPU passes: height map, then lighting bake -----------------------
    const rtOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
    const heightRT = new THREE.WebGLRenderTarget(RES, RES, rtOpts);
    const bakeRT = new THREE.WebGLRenderTarget(RES, RES, rtOpts);
    const trail = Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 1));
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    const quadScene = new THREE.Scene();
    quadScene.add(quad);
    const heightMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: HEIGHT_FS, uniforms: { uTime: { value: 0 }, uTrail: { value: trail } } });
    const bakeMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: BAKE_FS, uniforms: { uH: { value: heightRT.texture }, uSun: { value: SUN } } });

    // --- Scene -------------------------------------------------------------
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 200);
    const terrainGeo = new THREE.PlaneGeometry(SX, SZ, 360, 300);
    terrainGeo.rotateX(-Math.PI / 2);
    terrainGeo.translate(X0 + SX / 2, 0, Z0 + SZ / 2);
    const terrainMat = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VS,
      fragmentShader: TERRAIN_FS,
      transparent: true,
      uniforms: {
        uT: { value: bakeRT.texture }, uSun: { value: SUN }, uSunCol: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3() },
        uSandHi: { value: new THREE.Vector3() }, uSandLo: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Vector3() },
        uCam: { value: camera.position }, uTime: { value: 0 }, uAspect: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
      },
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.frustumCulled = false;
    scene.add(terrain);

    const GRAINS = 20000, DUST = 2200, N = GRAINS + DUST;
    const seeds = new Float32Array(N * 4), kinds = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < 4; j++) seeds[i * 4 + j] = Math.random();
      kinds[i] = i < GRAINS ? 0 : 1;
    }
    const sandGeo = new THREE.BufferGeometry();
    sandGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    sandGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    sandGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    const sandMat = new THREE.ShaderMaterial({
      vertexShader: SAND_VS,
      fragmentShader: SAND_FS,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uT: { value: bakeRT.texture }, uTrail: { value: trail }, uTime: { value: 0 }, uScale: { value: 1 },
        uGrain: { value: new THREE.Vector3() }, uDust: { value: new THREE.Vector3() },
      },
    });
    const sand = new THREE.Points(sandGeo, sandMat);
    sand.frustumCulled = false;
    sand.renderOrder = 1;
    scene.add(sand);

    let dark = document.documentElement.classList.contains('dark');
    const applyTheme = () => {
      const p = dark ? PALETTE.dark : PALETTE.light;
      const u = terrainMat.uniforms;
      u.uSunCol.value.copy(v3(p.sun)); u.uAmb.value.copy(v3(p.amb));
      u.uSandHi.value.copy(v3(p.hi)); u.uSandLo.value.copy(v3(p.lo)); u.uHaze.value.copy(v3(p.haze));
      sandMat.uniforms.uGrain.value.copy(v3(p.grain)); sandMat.uniforms.uDust.value.copy(v3(p.dust));
    };
    applyTheme();

    // --- Camera and size ---------------------------------------------------
    let W = 1, H = 1, camX = 0, camTarget = 0;
    const placeCamera = () => {
      const aspect = W / H;
      camera.aspect = aspect;
      // Put the horizon near the middle on wide screens, lower on phones.
      const horizonNdc = aspect > 1 ? -0.18 : -0.4;
      const pitch = Math.atan(-horizonNdc * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      camera.position.set(camX, 4.2, 14);
      camera.lookAt(camX * 0.3, 4.2 + Math.tan(pitch) * 30, 14 - 30);
      camera.updateProjectionMatrix();
    };
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      terrainMat.uniforms.uRes.value.set(W * dpr, H * dpr);
      terrainMat.uniforms.uAspect.value = W / H;
      sandMat.uniforms.uScale.value = (H * dpr) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      placeCamera();
    };

    // --- Pointer -> gusts on the ground ----------------------------------
    const gusts: Gust[] = Array.from({ length: 8 }, () => ({ x: 0, z: -999, e: 0, age: 0 }));
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
    const hit = new THREE.Vector3();
    let inside = false, next = 1, lastT = 0, lastSpawn = 0, lastX = 0, lastZ = 0;
    const toGround = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
      camTarget = nx * 0.8;
      ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
      return ray.ray.intersectPlane(plane, hit) && hit.z < 12 ? { x: hit.x, z: hit.z } : null;
    };
    const spawn = (x: number, z: number, e: number) => {
      gusts[next] = { x, z, e, age: 0 };
      next = next === 7 ? 1 : next + 1;
    };
    const onMove = (e: PointerEvent) => {
      const g = toGround(e);
      if (!g) { gusts[0].z = -999; return; }
      gusts[0].x = g.x; gusts[0].z = g.z;
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1000;
      const speed = Math.hypot(g.x - lastX, g.z - lastZ) / dt / Math.max(8, -g.z + 14); // relative to distance
      if (now - lastSpawn > 50) {
        spawn(g.x, g.z, Math.min(1.4, 0.55 + speed * 0.9));
        lastSpawn = now;
      }
      lastX = g.x; lastZ = g.z; lastT = now;
    };
    const onEnter = (e: PointerEvent) => {
      inside = true;
      const g = toGround(e);
      lastT = performance.now();
      if (g) { lastX = g.x; lastZ = g.z; spawn(g.x, g.z, 1); }
    };
    const onLeave = () => { inside = false; camTarget = 0; };
    if (!reduce) {
      host.addEventListener('pointermove', onMove, { passive: true });
      host.addEventListener('pointerenter', onEnter, { passive: true });
      host.addEventListener('pointerleave', onLeave, { passive: true });
    }

    // --- Loop ----------------------------------------------------------------
    let raf = 0, visible = true, prev = performance.now(), frameNo = 0, shown = false;
    const start = prev;
    const draw = (t: number, bake: boolean) => {
      for (let i = 0; i < 8; i++) {
        const g = gusts[i];
        trail[i].set(g.x, g.z, g.e, i === 0 ? 1.8 : 1.6 + 1.2 * Math.min(g.age, 1.6));
      }
      if (bake) {
        heightMat.uniforms.uTime.value = t;
        quad.material = heightMat;
        renderer.setRenderTarget(heightRT);
        renderer.render(quadScene, quadCam);
        quad.material = bakeMat;
        renderer.setRenderTarget(bakeRT);
        renderer.render(quadScene, quadCam);
        renderer.setRenderTarget(null);
      }
      terrainMat.uniforms.uTime.value = t;
      sandMat.uniforms.uTime.value = t;
      let energy = 0;
      for (const g of gusts) energy += g.e;
      sand.visible = energy > 0.03;
      renderer.render(scene, camera);
      if (!shown) { shown = true; canvas.style.opacity = '1'; }
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      gusts[0].e += ((inside && gusts[0].z > -900 ? 0.5 : 0) - gusts[0].e) * Math.min(1, dt * (inside ? 3 : 2));
      let storm = gusts[0].e;
      for (let i = 1; i < 8; i++) {
        gusts[i].age += dt;
        gusts[i].e *= Math.exp(-dt / 1.2);
        storm += gusts[i].e;
      }
      if (Math.abs(camTarget - camX) > 0.001) { camX += (camTarget - camX) * Math.min(1, dt * 1.5); placeCamera(); }
      // Dunes drift slowly, so the height map only needs refreshing every few
      // frames, except while a gust is reshaping the crests.
      draw((now - start) / 1000, storm > 0.03 || frameNo++ % 3 === 0);
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const resume = () => {
      if (reduce || raf || !visible || document.hidden) return;
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    };

    resize();
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(0, true); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; resume(); });
    io.observe(canvas);
    const onVis = () => resume();
    document.addEventListener('visibilitychange', onVis);
    const mo = new MutationObserver(() => {
      dark = document.documentElement.classList.contains('dark');
      applyTheme();
      if (reduce) draw(0, false);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    if (reduce) draw(0, true);
    else resume();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointerleave', onLeave);
      heightRT.dispose(); bakeRT.dispose();
      heightMat.dispose(); bakeMat.dispose(); terrainMat.dispose(); sandMat.dispose();
      terrainGeo.dispose(); sandGeo.dispose(); quad.geometry.dispose();
      renderer.dispose();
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
