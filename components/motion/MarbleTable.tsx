'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * The nine-dot mark as a small game of marbles, in the empty half of the
 * homepage hero.
 *
 * Pull the white marble back (press, drag, release) and it shoots the other
 * way, like a slingshot. A faint guide shows where it will go: its path, the
 * ghost position where it meets the first marble, and the line that marble
 * will take.
 *
 * Physics (2D, on the page plane, in CSS px and seconds): fixed 360 Hz steps
 * so fast shots cannot tunnel. Marbles are equal-mass spheres; collisions
 * exchange momentum along the line of centres with restitution 0.94 (glass
 * on glass), plus a little tangential friction between the surfaces. Rolling
 * resistance is a constant deceleration plus slight air drag. The edges of
 * the area act as soft cushions. Each marble's rotation follows its rolling
 * (angle = distance / radius), so the painted gradients visibly roll.
 *
 * Sound is synthesised with Web Audio, so nothing is downloaded. A hit is a
 * few decaying sine modes of a small glass sphere plus a short
 * high-passed click, scaled by impact speed and panned by position. Rolling
 * adds a quiet band-passed noise whose level follows the total speed.
 *
 * Drawing: three.js top-down orthographic view with soft variance shadow
 * maps and a contact shadow under each marble (which fades as a marble is
 * lifted). Frames are drawn only while something moves, and the loop stops
 * when the area is off-screen.
 */

const R = 15; // marble radius, px
const GAP = 44; // grid spacing, px
const DT = 1 / 360;
const E_BALL = 0.94;
const E_WALL = 0.5;
const MU_BALL = 0.06; // tangential friction between marbles
const ROLL = 210; // rolling resistance, px/s^2
const DRAG = 0.28; // air drag, 1/s
const MAX_PULL = 160; // px
const MAX_SPEED = 1500; // px/s
const CUE = 7; // the white marble (bottom middle)

type Kind = 'ink' | 'grad' | 'rust' | 'cue';
const LAYOUT: Kind[] = ['ink', 'grad', 'ink', 'grad', 'rust', 'grad', 'grad', 'cue', 'grad'];

type Ball = {
  x: number; y: number; vx: number; vy: number;
  hx: number; hy: number; // home
  lift: number; liftTo: number;
  q: THREE.Quaternion;
  mesh: THREE.Mesh; ao: THREE.Mesh;
};

const COLORS = {
  light: { ink: 0x231c18, rust: 0xdc5f16, gradTop: 0x24160e, gradBottom: 0xd4672a, cue: 0xf5f3ef, shadow: 0.24, env: 0.6, hemi: 0.85, guide: '42,35,32' },
  // Dark mode: the same marbles, reflecting a dim room instead of a bright one
  dark: { ink: 0x231c18, rust: 0xdc5f16, gradTop: 0x24160e, gradBottom: 0xd4672a, cue: 0xf5f3ef, shadow: 0.6, env: 0.22, hemi: 0.35, guide: '243,231,211' },
};

/* ---------------- sound ---------------- */
class Sound {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
  roll: GainNode;
  last = new Map<string, number>();
  constructor() {
    this.ctx = new AudioContext();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.55;
    this.out.connect(comp).connect(this.ctx.destination);
    // 2 s of brown-ish noise for clicks and rolling
    const n = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = (b + 0.04 * w) / 1.04; d[i] = i % 2 ? w : b * 3.5; }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 0.6;
    this.roll = this.ctx.createGain(); this.roll.gain.value = 0;
    src.connect(bp).connect(this.roll).connect(this.out);
    src.start();
  }
  /** Glass-on-glass click. */
  clack(speed: number, pan: number, key: string) {
    const now = this.ctx.currentTime;
    if ((this.last.get(key) ?? 0) > now - 0.03) return;
    this.last.set(key, now);
    const amp = Math.min(1, speed / 1100) ** 1.1 * 0.9;
    if (amp < 0.015) return;
    const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.out);
    const f0 = 2500 + Math.random() * 900;
    [[1, 1, 0.045], [2.32, 0.5, 0.025], [4.25, 0.28, 0.014]].forEach(([m, g, tau]) => {
      const o = this.ctx.createOscillator(), e = this.ctx.createGain();
      o.frequency.value = f0 * m;
      e.gain.setValueAtTime(amp * g * 0.5, now);
      e.gain.exponentialRampToValueAtTime(0.0001, now + tau * 5);
      o.connect(e).connect(p); o.start(now); o.stop(now + tau * 5 + 0.01);
    });
    const s = this.ctx.createBufferSource(), hp = this.ctx.createBiquadFilter(), e = this.ctx.createGain();
    s.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 3500;
    e.gain.setValueAtTime(amp * 0.45, now); e.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
    s.connect(hp).connect(e).connect(p); s.start(now, Math.random()); s.stop(now + 0.02);
  }
  /** Soft tap on the edge cushion. */
  tap(speed: number, pan: number) {
    const now = this.ctx.currentTime, amp = Math.min(1, speed / 1400) * 0.35;
    if (amp < 0.02) return;
    const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.out);
    const s = this.ctx.createBufferSource(), lp = this.ctx.createBiquadFilter(), e = this.ctx.createGain();
    s.buffer = this.noise; lp.type = 'lowpass'; lp.frequency.value = 900;
    e.gain.setValueAtTime(amp, now); e.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    s.connect(lp).connect(e).connect(p); s.start(now, Math.random()); s.stop(now + 0.07);
  }
  rolling(total: number) {
    this.roll.gain.setTargetAtTime(Math.min(0.09, total / 9000), this.ctx.currentTime, 0.05);
  }
}

function radial(size = 128, inner = 0.55) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, `rgba(0,0,0,${inner})`); gr.addColorStop(0.45, `rgba(0,0,0,${inner * 0.45})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export default function MarbleTable({ className = '' }: { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const guide = useRef<HTMLCanvasElement>(null);
  const resetRef = useRef<() => void>(() => {});
  const [disturbed, setDisturbed] = useState(false);

  useEffect(() => {
    const host = wrap.current, canvas = gl.current, g2 = guide.current;
    if (!host || !canvas || !g2) return;
    if (!document.createElement('canvas').getContext('webgl2')) return;
    const ctx2 = g2.getContext('2d')!;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.setClearColor(0, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap;

    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer);
    const envRT = pm.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.6;
    pm.dispose();
    const cam = new THREE.OrthographicCamera(0, 1, 0, -1, -1000, 1000);
    cam.position.z = 500;
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3e2, 2.3);
    const sunDir = new THREE.Vector3(-0.42, 0.5, 1).normalize();
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 9;
    sun.shadow.blurSamples = 16;
    sun.shadow.bias = -0.0002;
    scene.add(sun, sun.target);

    const floorMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
    floor.receiveShadow = true;
    scene.add(floor);

    const aoTex = radial();
    const sphere = new THREE.SphereGeometry(R, 64, 48);
    const aoGeo = new THREE.PlaneGeometry(R * 2.7, R * 2.7);

    // Materials; the gradient marbles use vertex colours so the gradient rolls with them.
    const glossy = (o: THREE.MeshPhysicalMaterialParameters) =>
      new THREE.MeshPhysicalMaterial({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, ...o });
    const mats = {
      ink: glossy({ color: 0 }), rust: glossy({ color: 0 }), cue: glossy({ color: 0, roughness: 0.2 }),
      grad: glossy({ vertexColors: true }),
    };
    const gradGeo = sphere.clone();
    const paint = (top: number, bottom: number) => {
      const pos = gradGeo.attributes.position, col: number[] = [];
      const a = new THREE.Color(top), b = new THREE.Color(bottom), t = new THREE.Color();
      for (let v = 0; v < pos.count; v++) {
        const k = (1 - pos.getY(v) / R) / 2, e = k * k * (3 - 2 * k);
        t.copy(a).lerp(b, e ** 1.3);
        col.push(t.r, t.g, t.b);
      }
      gradGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    };

    const balls: Ball[] = LAYOUT.map((kind) => {
      const mesh = new THREE.Mesh(kind === 'grad' ? gradGeo : sphere, mats[kind]);
      mesh.castShadow = true;
      const ao = new THREE.Mesh(aoGeo, new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, color: 0x000000 }));
      (ao.material as THREE.MeshBasicMaterial).alphaMap = aoTex;
      scene.add(mesh, ao);
      return { x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, lift: 0, liftTo: 0, q: new THREE.Quaternion(), mesh, ao };
    });

    let guideRGB = COLORS.light.guide;
    const applyTheme = () => {
      const c = document.documentElement.classList.contains('dark') ? COLORS.dark : COLORS.light;
      mats.ink.color.setHex(c.ink); mats.rust.color.setHex(c.rust); mats.cue.color.setHex(c.cue);
      paint(c.gradTop, c.gradBottom);
      floorMat.opacity = c.shadow;
      scene.environmentIntensity = c.env;
      hemi.intensity = c.hemi;
      guideRGB = c.guide;
    };
    applyTheme();

    /* ---------- layout ---------- */
    let W = 1, H = 1, dpr = 1;
    const isHome = () => balls.every((b) => Math.hypot(b.x - b.hx, b.y - b.hy) < 0.5 && b.vx === 0 && b.vy === 0);
    const layout = () => {
      const r = host.getBoundingClientRect();
      const home = isHome() || W === 1;
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      dpr = Math.min(devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
      g2.width = W * dpr; g2.height = H * dpr;
      Object.assign(cam, { left: 0, right: W, top: 0, bottom: -H });
      cam.updateProjectionMatrix();
      floor.scale.set(W * 3, H * 3, 1); floor.position.set(W / 2, -H / 2, 0);
      const cx = W / 2, cy = H * 0.46;
      sun.target.position.set(cx, -cy, 0);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 600);
      const s = Math.max(W, H) * 0.8;
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 1400 });
      sun.shadow.camera.updateProjectionMatrix();
      balls.forEach((b, i) => {
        b.hx = cx + ((i % 3) - 1) * GAP; b.hy = cy + (Math.floor(i / 3) - 1) * GAP;
        if (home) { b.x = b.hx; b.y = b.hy; }
        b.x = Math.min(W - R, Math.max(R, b.x)); b.y = Math.min(H - R, Math.max(R, b.y));
      });
      wake();
    };

    /* ---------- physics ---------- */
    let sound: Sound | null = null;
    const pan = (x: number) => ((x / W) * 2 - 1) * 0.7;
    const rollRot = new THREE.Quaternion(), axis = new THREE.Vector3();
    const roll = (b: Ball, dx: number, dy: number) => {
      const d = Math.hypot(dx, dy);
      if (d < 1e-6) return;
      // screen y is down, world y is up: world displacement (dx, -dy)
      axis.set(dy, dx, 0).normalize();
      rollRot.setFromAxisAngle(axis, d / R);
      b.q.premultiply(rollRot);
    };
    const step = () => {
      for (const b of balls) {
        if (b.vx === 0 && b.vy === 0) continue;
        const s = Math.hypot(b.vx, b.vy);
        const ns = Math.max(0, s - ROLL * DT) * Math.exp(-DRAG * DT);
        if (ns < 3) { b.vx = b.vy = 0; continue; }
        b.vx *= ns / s; b.vy *= ns / s;
        const dx = b.vx * DT, dy = b.vy * DT;
        b.x += dx; b.y += dy;
        roll(b, dx, dy);
        // soft cushions at the edges of the area
        if (b.x < R || b.x > W - R) { b.x = b.x < R ? R : W - R; sound?.tap(Math.abs(b.vx), pan(b.x)); b.vx = -b.vx * E_WALL; }
        if (b.y < R || b.y > H - R) { b.y = b.y < R ? R : H - R; sound?.tap(Math.abs(b.vy), pan(b.x)); b.vy = -b.vy * E_WALL; }
      }
      for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
        const a = balls[i], b = balls[j];
        let nx = b.x - a.x, ny = b.y - a.y;
        const d2 = nx * nx + ny * ny;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2); nx /= d; ny /= d;
        const push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn <= 0) continue;
        // normal impulse (equal masses)
        const jn = ((1 + E_BALL) * vn) / 2;
        // a little friction along the contact, capped by Coulomb's law
        const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
        const jt = Math.max(-MU_BALL * jn, Math.min(MU_BALL * jn, vt / 2));
        a.vx -= jn * nx + jt * tx; a.vy -= jn * ny + jt * ty;
        b.vx += jn * nx + jt * tx; b.vy += jn * ny + jt * ty;
        sound?.clack(vn, pan((a.x + b.x) / 2), `${i}-${j}`);
      }
    };

    /* ---------- aiming ---------- */
    const cue = balls[CUE];
    let drag: { ax: number; ay: number; px: number; py: number } | null = null;
    const shot = () => {
      if (!drag) return null;
      let dx = drag.ax - drag.px, dy = drag.ay - drag.py;
      const len = Math.hypot(dx, dy);
      if (len < 6) return null;
      const pull = Math.min(len, MAX_PULL);
      dx /= len; dy /= len;
      return { dx, dy, pull, speed: (pull / MAX_PULL) ** 1.15 * MAX_SPEED };
    };
    const drawGuide = () => {
      ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2.clearRect(0, 0, W, H);
      const s = shot();
      if (!drag || !s) return;
      const col = (a: number) => `rgba(${guideRGB},${a})`;
      // the pull: a faint band from the marble to the pointer
      ctx2.strokeStyle = col(0.18); ctx2.lineWidth = 1; ctx2.setLineDash([2, 4]);
      ctx2.beginPath(); ctx2.moveTo(cue.x, cue.y); ctx2.lineTo(drag.px, drag.py); ctx2.stroke();
      ctx2.setLineDash([]);
      // predict the cue's path with the same physics, ignoring the others until contact
      let x = drag.ax, y = drag.ay, vx = s.dx * s.speed, vy = s.dy * s.speed, dist = 0, hit = -1;
      const pts: [number, number][] = [[x, y]];
      for (let k = 0; k < 4000 && hit < 0; k++) {
        const sp = Math.hypot(vx, vy), ns = Math.max(0, sp - ROLL * DT) * Math.exp(-DRAG * DT);
        if (ns < 3) break;
        vx *= ns / sp; vy *= ns / sp;
        x += vx * DT; y += vy * DT; dist += ns * DT;
        if (x < R || x > W - R) { x = x < R ? R : W - R; vx = -vx * E_WALL; }
        if (y < R || y > H - R) { y = y < R ? R : H - R; vy = -vy * E_WALL; }
        for (let i = 0; i < 9; i++) {
          if (i === CUE) continue;
          if (Math.hypot(balls[i].x - x, balls[i].y - y) < 2 * R) { hit = i; break; }
        }
        if (k % 3 === 0) pts.push([x, y]);
        if (dist > 1400) break;
      }
      pts.push([x, y]);
      // dotted path, fading with distance
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (i % 3) continue;
        ctx2.fillStyle = col(0.55 * Math.max(0.15, 1 - acc / 900));
        ctx2.beginPath(); ctx2.arc(pts[i][0], pts[i][1], 1.6, 0, Math.PI * 2); ctx2.fill();
      }
      if (hit >= 0) {
        const t = balls[hit];
        // ghost marble where the contact happens
        ctx2.strokeStyle = col(0.5); ctx2.lineWidth = 1.2; ctx2.setLineDash([3, 3]);
        ctx2.beginPath(); ctx2.arc(x, y, R, 0, Math.PI * 2); ctx2.stroke(); ctx2.setLineDash([]);
        // where the struck marble goes (along the line of centres)…
        let nx = t.x - x, ny = t.y - y; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
        const vn = vx * nx + vy * ny, L = Math.min(160, Math.max(24, vn * 0.16));
        ctx2.strokeStyle = col(0.5); ctx2.lineWidth = 1.5; ctx2.lineCap = 'round';
        ctx2.beginPath(); ctx2.moveTo(t.x + nx * R, t.y + ny * R); ctx2.lineTo(t.x + nx * (R + L), t.y + ny * (R + L)); ctx2.stroke();
        // …and where the white one glances off
        const tvx = vx - vn * nx, tvy = vy - vn * ny, tl = Math.hypot(tvx, tvy);
        if (tl > 20) {
          const L2 = Math.min(110, tl * 0.12);
          ctx2.strokeStyle = col(0.28);
          ctx2.beginPath(); ctx2.moveTo(x, y); ctx2.lineTo(x + (tvx / tl) * L2, y + (tvy / tl) * L2); ctx2.stroke();
        }
      }
    };

    /* ---------- reset ---------- */
    let tween: { t0: number; from: { x: number; y: number; q: THREE.Quaternion }[] } | null = null;
    resetRef.current = () => {
      tween = { t0: performance.now(), from: balls.map((b) => ({ x: b.x, y: b.y, q: b.q.clone() })) };
      balls.forEach((b) => { b.vx = b.vy = 0; });
      wake();
    };

    /* ---------- pointer ---------- */
    let hover = -1;
    const local = (e: PointerEvent) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const pick = (x: number, y: number) => {
      let best = -1, bd = R * 1.5;
      balls.forEach((b, i) => { const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = i; } });
      return best;
    };
    const setCursor = () => {
      canvas.style.cursor = drag ? 'grabbing' : hover === CUE ? 'grab' : 'default';
    };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      if (drag) {
        drag.px = p.x; drag.py = p.y;
        const s = shot();
        const k = s ? s.pull / MAX_PULL : 0;
        // pulling lifts the marble a little and draws it back, so its shadow moves out
        cue.liftTo = R * (0.25 + 0.55 * k);
        const back = Math.min(11, (s?.pull ?? 0) * 0.08);
        cue.x = drag.ax - (s?.dx ?? 0) * back; cue.y = drag.ay - (s?.dy ?? 0) * back;
        wake();
        return;
      }
      const h = pick(p.x, p.y);
      if (h !== hover) {
        if (hover >= 0) balls[hover].liftTo = 0;
        hover = h;
        if (h >= 0) balls[h].liftTo = R * 0.16;
        setCursor(); wake();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!sound) { try { sound = new Sound(); } catch { sound = null; } } else if (sound.ctx.state === 'suspended') sound.ctx.resume();
      const p = local(e);
      if (pick(p.x, p.y) !== CUE || Math.hypot(cue.vx, cue.vy) > 40 || tween) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      cue.vx = cue.vy = 0;
      drag = { ax: cue.x, ay: cue.y, px: p.x, py: p.y };
      setCursor(); wake();
    };
    const onUp = () => {
      if (!drag) return;
      const s = shot();
      cue.x = drag.ax; cue.y = drag.ay;
      if (s) { cue.vx = s.dx * s.speed; cue.vy = s.dy * s.speed; setDisturbed(true); }
      cue.liftTo = hover === CUE ? R * 0.16 : 0;
      drag = null;
      setCursor(); drawGuide(); wake();
    };
    const onLeave = () => { if (!drag && hover >= 0) { balls[hover].liftTo = 0; hover = -1; setCursor(); wake(); } };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    /* ---------- loop ---------- */
    let raf = 0, last = 0, acc = 0, visible = true;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      let busy = !!drag;
      if (tween) {
        const k = Math.min(1, (now - tween.t0) / 750), e = ease(k);
        balls.forEach((b, i) => {
          const f = tween!.from[i], nx = f.x + (b.hx - f.x) * e, ny = f.y + (b.hy - f.y) * e;
          roll(b, nx - b.x, ny - b.y);
          b.x = nx; b.y = ny;
          if (k > 0.6) b.q.slerp(new THREE.Quaternion(), (k - 0.6) / 0.4);
        });
        if (k >= 1) { tween = null; balls.forEach((b) => b.q.identity()); setDisturbed(false); }
        busy = true;
      } else {
        acc += dt;
        let n = 0;
        while (acc >= DT && n < 40) { step(); acc -= DT; n++; }
        if (n === 40) acc = 0;
      }
      let total = 0;
      for (const b of balls) {
        const s = Math.hypot(b.vx, b.vy);
        total += s;
        b.lift += (b.liftTo - b.lift) * Math.min(1, dt * 18);
        if (Math.abs(b.liftTo - b.lift) > 0.05) busy = true;
        b.mesh.position.set(b.x, -b.y, R + b.lift);
        b.mesh.quaternion.copy(b.q);
        b.ao.position.set(b.x, -b.y, 0.2);
        const ao = b.ao.material as THREE.MeshBasicMaterial;
        ao.opacity = 0.9 * Math.max(0, 1 - b.lift / (R * 0.9));
        b.ao.scale.setScalar(1 + b.lift / R);
      }
      if (total > 0) busy = true;
      sound?.rolling(total);
      renderer.render(scene, cam);
      drawGuide();
      if (busy && visible) raf = requestAnimationFrame(frame);
      else acc = 0;
    };
    function wake() {
      if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
    io.observe(host);
    const mo = new MutationObserver(() => { applyTheme(); wake(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    requestAnimationFrame(() => { host.style.opacity = '1'; });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      sound?.ctx.close();
      sphere.dispose(); gradGeo.dispose(); aoGeo.dispose(); aoTex.dispose(); envRT.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      balls.forEach((b) => (b.ao.material as THREE.Material).dispose());
      floorMat.dispose(); floor.geometry.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={wrap} className={`opacity-0 transition-opacity duration-700 ${className}`}>
      <canvas ref={gl} aria-hidden="true" className="absolute inset-0 h-full w-full touch-none" />
      <canvas ref={guide} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      <button
        type="button"
        onClick={() => resetRef.current()}
        aria-label="Reset the marbles"
        title="Reset"
        className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border border-hairline bg-primary-bg/80 text-secondary-text backdrop-blur-sm transition-[opacity,transform,color] duration-300 hover:rotate-[-90deg] hover:text-highlight focus-visible:opacity-100 ${
          disturbed ? 'opacity-100' : 'pointer-events-none scale-90 opacity-0'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
        </svg>
      </button>
    </div>
  );
}
