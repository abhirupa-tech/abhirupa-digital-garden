'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * The nine-dot mark as a small game of marbles, in the empty half of the
 * homepage hero.
 *
 * Pull the white marble back (press, drag, release) and it shoots the other
 * way, like a slingshot. A faint guide shows its path, the ghost position
 * where it meets the first marble, and the line that marble will take. The
 * first press also raises two small football goals, centred on the top and
 * bottom edges; knock marbles into them to score.
 *
 * Physics (2D, on the page plane, in CSS px and seconds): fixed 360 Hz steps
 * so fast shots cannot tunnel. Marbles are equal-mass spheres; collisions
 * exchange momentum along the line of centres with restitution 0.94 (glass
 * on glass) plus a little friction along the contact. Rolling resistance is
 * a constant deceleration plus slight air drag; the edges are soft cushions;
 * goalposts are rigid. Inside a goal the net drags the marble to a stop, and
 * when it reaches the back the net stretches and springs it back (a damped
 * spring). Each marble's rotation follows its rolling (angle = distance /
 * radius), so the painted gradients visibly roll.
 *
 * The net is a see-through knotted mesh (an alpha-tested texture) over a
 * sloping roof and two side panels, rebuilt each frame so it bulges where a
 * marble stretches it and drapes over a marble resting inside. It casts a
 * soft shadow like everything else.
 *
 * Sound is synthesised with Web Audio (nothing downloaded): glass clicks
 * from decaying sine modes plus a short click, a ring on the posts, a swish
 * of the net, and a quiet rolling noise that follows the total speed.
 *
 * Frames are drawn only while something moves, and the loop stops when the
 * area is off-screen.
 */

const R = 15; // marble radius, px
const GAP = 44; // grid spacing, px
const DT = 1 / 360;
const E_BALL = 0.94;
const E_WALL = 0.5;
const E_POST = 0.7;
const MU_BALL = 0.06;
const ROLL = 210; // rolling resistance, px/s^2
const DRAG = 0.28; // air drag, 1/s
const MAX_PULL = 160; // px
const MAX_SPEED = 1500; // px/s
const CUE = 7; // the white marble (bottom middle)

// Goals
const MW = 54; // half the mouth width
const DEPTH = 40; // goal line to back of the net
const CZ = 40; // crossbar height (marbles are 30 tall, so they pass under)
const PR = 3.2; // post radius
const EDGE = 6; // gap between the back of the net and the edge
const NET_DECEL = 1100; // the net soaking up speed, px/s^2
const NET_K = 1400; // net stretch stiffness, 1/s^2
const NET_C = 22; // net damping, 1/s

type Kind = 'ink' | 'grad' | 'rust' | 'cue';
const LAYOUT: Kind[] = ['ink', 'grad', 'ink', 'grad', 'rust', 'grad', 'grad', 'cue', 'grad'];
type State = 'play' | 'net' | 'fade' | 'gone';

type Ball = {
  kind: Kind;
  x: number; y: number; vx: number; vy: number;
  hx: number; hy: number;
  lift: number; liftTo: number;
  q: THREE.Quaternion;
  mesh: THREE.Mesh; ao: THREE.Mesh; mat: THREE.MeshPhysicalMaterial;
  state: State; goal: number; t: number; alpha: number;
};

const COLORS = {
  light: { ink: 0x231c18, rust: 0xdc5f16, gradTop: 0x24160e, gradBottom: 0xd4672a, cue: 0xf5f3ef, shadow: 0.24, env: 0.6, hemi: 0.85, net: 0x3f7d50, frame: 0xf4f2ed, guide: '42,35,32' },
  // Dark mode: the same marbles, reflecting a dim room instead of a bright one
  dark: { ink: 0x231c18, rust: 0xdc5f16, gradTop: 0x24160e, gradBottom: 0xd4672a, cue: 0xf5f3ef, shadow: 0.6, env: 0.22, hemi: 0.35, net: 0x6fae7d, frame: 0xe9e6df, guide: '243,231,211' },
};

/** Scoreboard swatches for each kind. */
const SWATCH: Record<Kind, string> = {
  ink: 'radial-gradient(circle at 35% 30%, #fff6 0 14%, #231c18 30%)',
  grad: 'radial-gradient(circle at 35% 30%, #fff6 0 14%, transparent 30%), linear-gradient(#24160e 20%, #d4672a)',
  rust: 'radial-gradient(circle at 35% 30%, #fff8 0 14%, #dc5f16 30%)',
  cue: '#f5f3ef',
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
  private gate(key: string, gap: number) {
    const now = this.ctx.currentTime;
    if ((this.last.get(key) ?? 0) > now - gap) return false;
    this.last.set(key, now);
    return true;
  }
  private panner(pan: number) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.out); return p; }
  private burst(p: AudioNode, type: BiquadFilterType, f: number, q: number, amp: number, dur: number) {
    const now = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), e = this.ctx.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    e.gain.setValueAtTime(0.0001, now); e.gain.linearRampToValueAtTime(amp, now + Math.min(0.02, dur / 6));
    e.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    s.connect(fl).connect(e).connect(p); s.start(now, Math.random()); s.stop(now + dur + 0.02);
  }
  private modes(p: AudioNode, f0: number, list: number[][], amp: number) {
    const now = this.ctx.currentTime;
    list.forEach(([m, g, tau]) => {
      const o = this.ctx.createOscillator(), e = this.ctx.createGain();
      o.frequency.value = f0 * m;
      e.gain.setValueAtTime(amp * g, now);
      e.gain.exponentialRampToValueAtTime(0.0001, now + tau * 5);
      o.connect(e).connect(p); o.start(now); o.stop(now + tau * 5 + 0.01);
    });
  }
  /** Glass on glass. */
  clack(speed: number, pan: number, key: string) {
    if (!this.gate(key, 0.03)) return;
    const amp = Math.min(1, speed / 1100) ** 1.1 * 0.9;
    if (amp < 0.015) return;
    const p = this.panner(pan);
    this.modes(p, 2500 + Math.random() * 900, [[1, 0.5, 0.045], [2.32, 0.25, 0.025], [4.25, 0.14, 0.014]], amp);
    this.burst(p, 'highpass', 3500, 0.7, amp * 0.45, 0.012);
  }
  /** Glass on a goalpost: a short metallic ring. */
  ping(speed: number, pan: number) {
    if (!this.gate('post', 0.05)) return;
    const amp = Math.min(1, speed / 1200) * 0.5;
    if (amp < 0.02) return;
    this.modes(this.panner(pan), 1650 + Math.random() * 120, [[1, 0.5, 0.09], [2.76, 0.3, 0.05], [5.4, 0.15, 0.025]], amp);
  }
  /** The net taking a marble. */
  swish(speed: number, pan: number) {
    if (!this.gate('net', 0.12)) return;
    const amp = Math.min(1, speed / 900) * 0.5 + 0.05;
    const p = this.panner(pan);
    this.burst(p, 'bandpass', 1600, 0.8, amp, 0.32);
    this.burst(p, 'lowpass', 300, 0.7, amp * 0.6, 0.12);
  }
  /** Soft tap on the edge cushion. */
  tap(speed: number, pan: number) {
    const amp = Math.min(1, speed / 1400) * 0.35;
    if (amp < 0.02) return;
    this.burst(this.panner(pan), 'lowpass', 900, 0.7, amp, 0.06);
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

/** A tileable knotted diamond mesh, like a football net: cords only, the rest clear. */
function netTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
  const cell = S / 4;
  for (let k = -4; k <= 8; k++) {
    g.beginPath(); g.moveTo(k * cell, 0); g.lineTo(k * cell + S, S); g.stroke();
    g.beginPath(); g.moveTo(k * cell, S); g.lineTo(k * cell + S, 0); g.stroke();
  }
  g.fillStyle = '#fff';
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    for (const o of [0, cell / 2]) { g.beginPath(); g.arc(i * cell + o, j * cell + o, 7.5, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** A grid of vertices whose positions are set every frame. */
function gridGeometry(nu: number, nv: number) {
  const g = new THREE.BufferGeometry();
  const n = (nu + 1) * (nv + 1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  g.setIndex(idx);
  return g;
}

export default function MarbleTable({ className = '' }: { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const gl = useRef<HTMLCanvasElement>(null);
  const guide = useRef<HTMLCanvasElement>(null);
  const resetRef = useRef<() => void>(() => {});
  const [disturbed, setDisturbed] = useState(false);
  const [netsOn, setNetsOn] = useState(false);
  const [score, setScore] = useState<Kind[]>([]);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string }[]>([]);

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

    // One material per marble, so each can fade on its own.
    const balls: Ball[] = LAYOUT.map((kind) => {
      const mat = new THREE.MeshPhysicalMaterial({
        roughness: kind === 'cue' ? 0.2 : 0.14, clearcoat: 1, clearcoatRoughness: 0.05, vertexColors: kind === 'grad',
      });
      const mesh = new THREE.Mesh(kind === 'grad' ? gradGeo : sphere, mat);
      mesh.castShadow = true;
      const ao = new THREE.Mesh(aoGeo, new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: aoTex, transparent: true, depthWrite: false }));
      scene.add(mesh, ao);
      return { kind, x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, lift: 0, liftTo: 0, q: new THREE.Quaternion(), mesh, ao, mat, state: 'play', goal: -1, t: 0, alpha: 1 };
    });

    /* ---------- goals ---------- */
    const netTex = netTexture();
    const netMat = new THREE.MeshStandardMaterial({
      color: 0x3f7d50, map: netTex, alphaMap: netTex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.85,
    });
    netMat.alphaToCoverage = true;
    const frameMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ed, roughness: 0.3, clearcoat: 0.6 });
    const NU = 36, NV = 14, SN = 10;
    type Goal = { s: number; gl: number; group: THREE.Group; roof: THREE.BufferGeometry; sides: THREE.BufferGeometry[]; bulge: Float32Array };
    const goals: Goal[] = [-1, 1].map((s) => {
      const group = new THREE.Group();
      const roof = gridGeometry(NU, NV);
      const sides = [gridGeometry(SN, SN), gridGeometry(SN, SN)];
      for (const geo of [roof, ...sides]) {
        const m = new THREE.Mesh(geo, netMat);
        m.castShadow = true; m.frustumCulled = false;
        group.add(m);
      }
      // frame: two posts, the crossbar, and bars along the ground
      const post = new THREE.CylinderGeometry(PR, PR, CZ, 20).rotateX(Math.PI / 2).translate(0, 0, CZ / 2);
      const bar = new THREE.CylinderGeometry(PR, PR, MW * 2, 20).rotateZ(Math.PI / 2);
      const ground = new THREE.CylinderGeometry(1.4, 1.4, 1, 10);
      const add = (geo: THREE.BufferGeometry, name: string) => { const m = new THREE.Mesh(geo, frameMat); m.name = name; m.castShadow = true; group.add(m); return m; };
      add(post, 'postL'); add(post, 'postR'); add(bar, 'bar');
      add(ground.clone().rotateZ(Math.PI / 2), 'back'); add(ground, 'sideL'); add(ground, 'sideR');
      group.visible = false;
      scene.add(group);
      return { s, gl: 0, group, roof, sides, bulge: new Float32Array(NU + 1) };
    });
    let cx = 0, cy = 0;
    let nets = 0, netsTo = 0; // 0 = lowered, 1 = raised
    const gy = (g: Goal, p: number) => g.gl + g.s * p; // screen y at depth p behind the goal line

    const placeFrames = () => {
      for (const g of goals) {
        const Y = -g.gl, by = -gy(g, DEPTH);
        for (const m of g.group.children as THREE.Mesh[]) {
          if (m.name === 'postL') m.position.set(cx - MW, Y, 0);
          if (m.name === 'postR') m.position.set(cx + MW, Y, 0);
          if (m.name === 'bar') m.position.set(cx, Y, CZ);
          if (m.name === 'back') { m.position.set(cx, by, 1.4); m.scale.set(MW * 2, 1, 1); }
          if (m.name === 'sideL' || m.name === 'sideR') { m.position.set(m.name === 'sideL' ? cx - MW : cx + MW, (Y + by) / 2, 1.4); m.scale.set(1, DEPTH, 1); }
        }
      }
    };

    /** Rebuild each net: a sagging roof from crossbar to ground, pushed out where marbles stretch it and draped over marbles inside. */
    const buildNets = () => {
      for (let gi = 0; gi < 2; gi++) {
        const g = goals[gi];
        const inside = balls.filter((b) => (b.state === 'net' || b.state === 'fade') && b.goal === gi);
        // how far each marble stretches the back of the net
        g.bulge.fill(0);
        for (const b of inside) {
          const over = Math.max(0, (b.y - g.gl) * g.s - (DEPTH - R));
          if (over <= 0) continue;
          for (let i = 0; i <= NU; i++) {
            const x = cx - MW + (i / NU) * MW * 2;
            g.bulge[i] += over * Math.exp(-(((x - b.x) / 22) ** 2));
          }
        }
        const drape = (x: number, y: number, z: number) => {
          for (const b of inside) {
            const d = Math.hypot(x - b.x, y - b.y);
            if (d > R + 8) continue;
            const cap = R + Math.sqrt(Math.max(0, (R + 1.5) ** 2 - Math.min(d, R + 1.5) ** 2)) + 1;
            const w = Math.min(1, Math.max(0, (R + 8 - d) / 7));
            z = Math.max(z, z + (cap - z) * w * w * (3 - 2 * w));
          }
          return z;
        };
        const pos = g.roof.attributes.position as THREE.BufferAttribute, uv = g.roof.attributes.uv as THREE.BufferAttribute;
        for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
          const u = i / NU, v = j / NV, k = j * (NU + 1) + i;
          const x = cx - MW + u * MW * 2;
          const p = v * DEPTH + v * v * g.bulge[i];
          const y = gy(g, p);
          let z = CZ * (1 - v) ** 1.2 - 5 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
          z = drape(x, y, Math.max(0.6, z)) * nets;
          pos.setXYZ(k, x, -y, z);
          uv.setXY(k, x / 30, p / 30);
        }
        pos.needsUpdate = true; uv.needsUpdate = true;
        g.roof.computeVertexNormals();
        // side panels: triangles from the post (full height) down to the back corner
        g.sides.forEach((geo, si) => {
          const x = si ? cx + MW : cx - MW;
          const sp = geo.attributes.position as THREE.BufferAttribute, su = geo.attributes.uv as THREE.BufferAttribute;
          for (let j = 0; j <= SN; j++) for (let i = 0; i <= SN; i++) {
            const v = i / SN, h = j / SN, k = j * (SN + 1) + i;
            const p = v * DEPTH;
            const top = CZ * (1 - v) ** 1.2;
            sp.setXYZ(k, x, -gy(g, p), Math.max(0.4, top * h) * nets);
            su.setXY(k, p / 30, (top * h) / 30);
          }
          sp.needsUpdate = true; su.needsUpdate = true;
          geo.computeVertexNormals();
        });
        g.group.visible = nets > 0.01;
        for (const m of g.group.children) if (m.name) m.scale.z = m.name.startsWith('post') ? nets : 1;
        const bar = g.group.getObjectByName('bar')!;
        bar.position.z = CZ * nets;
      }
    };

    let guideRGB = COLORS.light.guide;
    const applyTheme = () => {
      const c = document.documentElement.classList.contains('dark') ? COLORS.dark : COLORS.light;
      for (const b of balls) {
        if (b.kind !== 'grad') b.mat.color.setHex(b.kind === 'ink' ? c.ink : b.kind === 'rust' ? c.rust : c.cue);
        else b.mat.color.setHex(0xffffff);
      }
      paint(c.gradTop, c.gradBottom);
      floorMat.opacity = c.shadow;
      scene.environmentIntensity = c.env;
      hemi.intensity = c.hemi;
      netMat.color.setHex(c.net);
      frameMat.color.setHex(c.frame);
      guideRGB = c.guide;
    };
    applyTheme();

    /* ---------- layout ---------- */
    let W = 1, H = 1, dpr = 1;
    const untouched = () => balls.every((b) => b.state === 'play' && Math.hypot(b.x - b.hx, b.y - b.hy) < 0.5 && b.vx === 0 && b.vy === 0);
    const layout = () => {
      const r = host.getBoundingClientRect();
      const home = untouched() || W === 1;
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      dpr = Math.min(devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
      g2.width = W * dpr; g2.height = H * dpr;
      Object.assign(cam, { left: 0, right: W, top: 0, bottom: -H });
      cam.updateProjectionMatrix();
      floor.scale.set(W * 3, H * 3, 1); floor.position.set(W / 2, -H / 2, 0);
      cx = W / 2; cy = H * 0.5;
      goals[0].gl = EDGE + DEPTH; goals[1].gl = H - EDGE - DEPTH;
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
      placeFrames();
      buildNets();
      wake();
    };

    /* ---------- physics ---------- */
    let sound: Sound | null = null;
    const pan = (x: number) => ((x / W) * 2 - 1) * 0.7;
    const rollRot = new THREE.Quaternion(), axis = new THREE.Vector3();
    const roll = (b: Ball, dx: number, dy: number) => {
      const d = Math.hypot(dx, dy);
      if (d < 1e-6) return;
      axis.set(dy, dx, 0).normalize(); // screen y is down, world y is up
      rollRot.setFromAxisAngle(axis, d / R);
      b.q.premultiply(rollRot);
    };
    const live = (b: Ball) => b.state === 'play' || b.state === 'net';
    let popId = 0;
    const pop = (x: number, y: number, text: string) => {
      const id = ++popId;
      setPops((p) => [...p, { id, x, y, text }]);
      setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 1300);
    };

    const stepBall = (b: Ball) => {
      if (b.state === 'net') {
        // The net drags on the marble, and past the back line it stretches
        // like a damped spring and pushes the marble back.
        const g = goals[b.goal];
        const over = (b.y - g.gl) * g.s - (DEPTH - R);
        if (over > 0) b.vy -= g.s * (NET_K * over + NET_C * b.vy * g.s) * DT;
        if (over > 16) { b.y = gy(g, DEPTH - R + 16); if (b.vy * g.s > 0) b.vy = 0; }
        const s = Math.hypot(b.vx, b.vy);
        if (s > 0) {
          const k = (Math.max(0, s - NET_DECEL * DT) * Math.exp(-2.5 * DT)) / s;
          b.vx *= k; b.vy *= k;
        }
        if (Math.hypot(b.vx, b.vy) < 3 && over <= 0.5) { b.vx = b.vy = 0; return; }
      } else {
        const s = Math.hypot(b.vx, b.vy);
        if (s === 0) return;
        const ns = Math.max(0, s - ROLL * DT) * Math.exp(-DRAG * DT);
        if (ns < 3) { b.vx = b.vy = 0; return; }
        b.vx *= ns / s; b.vy *= ns / s;
      }
      const dx = b.vx * DT, dy = b.vy * DT;
      b.x += dx; b.y += dy;
      roll(b, dx, dy);
      if (b.x < R || b.x > W - R) { b.x = b.x < R ? R : W - R; sound?.tap(Math.abs(b.vx), pan(b.x)); b.vx = -b.vx * E_WALL; }
      if (b.y < R || b.y > H - R) { b.y = b.y < R ? R : H - R; sound?.tap(Math.abs(b.vy), pan(b.x)); b.vy = -b.vy * E_WALL; }
    };

    const goalContacts = (b: Ball) => {
      if (nets < 0.9) return;
      for (let gi = 0; gi < 2; gi++) {
        const g = goals[gi];
        const p = (b.y - g.gl) * g.s; // depth past the goal line
        const lx = b.x - cx;
        // posts
        for (const px of [cx - MW, cx + MW]) {
          let nx = b.x - px, ny = b.y - g.gl;
          const d = Math.hypot(nx, ny);
          if (d >= R + PR || d === 0) continue;
          nx /= d; ny /= d;
          b.x = px + nx * (R + PR); b.y = g.gl + ny * (R + PR);
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= (1 + E_POST) * vn * nx; b.vy -= (1 + E_POST) * vn * ny; sound?.ping(-vn, pan(b.x)); }
        }
        if (b.state === 'play') {
          if (p > 0 && Math.abs(lx) < MW - PR - R * 0.3 && p < DEPTH) {
            b.state = 'net'; b.goal = gi; b.t = 0;
            sound?.swish(Math.hypot(b.vx, b.vy), pan(b.x));
          } else if (p > 0 && p < DEPTH + R && Math.abs(lx) > MW - R && Math.abs(lx) < MW + R) {
            // outside of the side netting: a soft, absorbing bounce
            const side = Math.sign(lx) || 1;
            b.x = cx + side * (MW + R);
            if (b.vx * side < 0) { b.vx = -b.vx * 0.25; sound?.swish(Math.abs(b.vx) * 2, pan(b.x)); }
          }
        } else if (b.state === 'net' && b.goal === gi) {
          // side netting from the inside
          const lim = MW - PR - R;
          if (Math.abs(lx) > lim) { b.x = cx + Math.sign(lx) * lim; b.vx = -b.vx * 0.2; }
          // the net stops it rolling back out
          if (p < R * 0.5) { b.y = gy(g, R * 0.5); if (b.vy * g.s < 0) b.vy = -b.vy * 0.2; }
        }
      }
    };

    const step = () => {
      for (const b of balls) if (live(b)) { stepBall(b); goalContacts(b); }
      for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
        const a = balls[i], b = balls[j];
        if (!live(a) || !live(b)) continue;
        let nx = b.x - a.x, ny = b.y - a.y;
        const d2 = nx * nx + ny * ny;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2); nx /= d; ny /= d;
        const push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn <= 0) continue;
        const jn = ((1 + E_BALL) * vn) / 2;
        const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
        const jt = Math.max(-MU_BALL * jn, Math.min(MU_BALL * jn, vt / 2));
        a.vx -= jn * nx + jt * tx; a.vy -= jn * ny + jt * ty;
        b.vx += jn * nx + jt * tx; b.vy += jn * ny + jt * ty;
        sound?.clack(vn, pan((a.x + b.x) / 2), `${i}-${j}`);
      }
    };

    /** Netted marbles settle, fade and score; the white one comes back (a scratch). */
    const lifecycle = (dt: number) => {
      for (const b of balls) {
        if (b.state === 'net') {
          const still = Math.hypot(b.vx, b.vy) < 8;
          b.t = still ? b.t + dt : 0;
          if (b.t > 0.5) { b.state = 'fade'; b.t = 0; }
        } else if (b.state === 'fade') {
          b.t += dt;
          b.alpha = Math.max(0, 1 - b.t / 0.5);
          if (b.alpha === 0) {
            b.state = 'gone'; b.t = 0;
            const g = goals[b.goal];
            if (b.kind === 'cue') pop(b.x, g.gl + g.s * -18, 'scratch');
            else { pop(b.x, g.gl + g.s * -18, '+1'); setScore((s) => [...s, b.kind]); }
          }
        } else if (b.state === 'gone' && b.kind === 'cue') {
          b.t += dt;
          if (b.t > 0.7) {
            // respawn on its home spot, or the nearest free spot below it
            const x = b.hx; let y = b.hy;
            for (let k = 0; k < 12 && balls.some((o) => o !== b && live(o) && Math.hypot(o.x - x, o.y - y) < 2 * R + 2); k++) y += (k % 2 ? -1 : 1) * (k + 1) * R;
            Object.assign(b, { x, y: Math.min(H - R, Math.max(R, y)), vx: 0, vy: 0, state: 'play', goal: -1, t: 0, alpha: 0 });
            b.q.identity();
          }
        } else if (b.state === 'play' && b.alpha < 1) {
          b.alpha = Math.min(1, b.alpha + dt / 0.3);
        }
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
      ctx2.strokeStyle = col(0.18); ctx2.lineWidth = 1; ctx2.setLineDash([2, 4]);
      ctx2.beginPath(); ctx2.moveTo(cue.x, cue.y); ctx2.lineTo(drag.px, drag.py); ctx2.stroke();
      ctx2.setLineDash([]);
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
          if (i === CUE || !live(balls[i])) continue;
          if (Math.hypot(balls[i].x - x, balls[i].y - y) < 2 * R) { hit = i; break; }
        }
        if (k % 3 === 0) pts.push([x, y]);
        if (dist > 1400) break;
      }
      pts.push([x, y]);
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (i % 3) continue;
        ctx2.fillStyle = col(0.55 * Math.max(0.15, 1 - acc / 900));
        ctx2.beginPath(); ctx2.arc(pts[i][0], pts[i][1], 1.6, 0, Math.PI * 2); ctx2.fill();
      }
      if (hit >= 0) {
        const t = balls[hit];
        ctx2.strokeStyle = col(0.5); ctx2.lineWidth = 1.2; ctx2.setLineDash([3, 3]);
        ctx2.beginPath(); ctx2.arc(x, y, R, 0, Math.PI * 2); ctx2.stroke(); ctx2.setLineDash([]);
        let nx = t.x - x, ny = t.y - y; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
        const vn = vx * nx + vy * ny, L = Math.min(160, Math.max(24, vn * 0.16));
        ctx2.strokeStyle = col(0.5); ctx2.lineWidth = 1.5; ctx2.lineCap = 'round';
        ctx2.beginPath(); ctx2.moveTo(t.x + nx * R, t.y + ny * R); ctx2.lineTo(t.x + nx * (R + L), t.y + ny * (R + L)); ctx2.stroke();
        const tvx = vx - vn * nx, tvy = vy - vn * ny, tl = Math.hypot(tvx, tvy);
        if (tl > 20) {
          const L2 = Math.min(110, tl * 0.12);
          ctx2.strokeStyle = col(0.28);
          ctx2.beginPath(); ctx2.moveTo(x, y); ctx2.lineTo(x + (tvx / tl) * L2, y + (tvy / tl) * L2); ctx2.stroke();
        }
      }
    };

    /* ---------- reset ---------- */
    let tween: { t0: number; from: { x: number; y: number }[] } | null = null;
    resetRef.current = () => {
      balls.forEach((b) => {
        if (b.state !== 'play') { // marbles in a net or gone come back from their goal
          const g = goals[Math.max(0, b.goal)];
          b.x = cx + (b.x - cx) * 0.5; b.y = g.gl - g.s * R;
        }
        Object.assign(b, { vx: 0, vy: 0, state: 'play', goal: -1, t: 0 });
      });
      tween = { t0: performance.now(), from: balls.map((b) => ({ x: b.x, y: b.y })) };
      netsTo = 0;
      setScore([]);
      wake();
    };

    /* ---------- pointer ---------- */
    let hover = -1;
    const local = (e: PointerEvent) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const pick = (x: number, y: number) => {
      let best = -1, bd = R * 1.5;
      balls.forEach((b, i) => { if (!live(b)) return; const d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = i; } });
      return best;
    };
    const setCursor = () => { canvas.style.cursor = drag ? 'grabbing' : hover === CUE ? 'grab' : 'default'; };
    const onMove = (e: PointerEvent) => {
      const p = local(e);
      if (drag) {
        drag.px = p.x; drag.py = p.y;
        const s = shot();
        const k = s ? s.pull / MAX_PULL : 0;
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
      if (pick(p.x, p.y) !== CUE || cue.state !== 'play' || Math.hypot(cue.vx, cue.vy) > 40 || tween) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      cue.vx = cue.vy = 0;
      drag = { ax: cue.x, ay: cue.y, px: p.x, py: p.y };
      if (netsTo === 0) { netsTo = 1; setNetsOn(true); }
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
    const identity = new THREE.Quaternion();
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
          b.alpha = Math.min(1, b.alpha + dt / 0.3);
          if (k > 0.6) b.q.slerp(identity, (k - 0.6) / 0.4);
        });
        if (k >= 1) { tween = null; balls.forEach((b) => { b.q.identity(); b.alpha = 1; }); setDisturbed(false); setNetsOn(false); }
        busy = true;
      } else {
        acc += dt;
        let n = 0;
        while (acc >= DT && n < 40) { step(); acc -= DT; n++; }
        if (n === 40) acc = 0;
        lifecycle(dt);
      }
      // raise / lower the goals
      if (nets !== netsTo) {
        nets += Math.sign(netsTo - nets) * dt / 0.45;
        nets = Math.min(1, Math.max(0, nets));
        busy = true;
      }
      const ne = nets < 1 && netsTo === 1 ? 1 - (1 - nets) ** 3 : nets;
      const saved = nets; nets = ne; buildNets(); nets = saved;

      let total = 0;
      for (const b of balls) {
        if (b.state !== 'play' || b.alpha < 1) busy = true;
        const s = Math.hypot(b.vx, b.vy);
        total += s;
        b.lift += (b.liftTo - b.lift) * Math.min(1, dt * 18);
        if (Math.abs(b.liftTo - b.lift) > 0.05) busy = true;
        const shown = b.state !== 'gone';
        b.mesh.visible = b.ao.visible = shown;
        b.mat.transparent = b.alpha < 1;
        b.mat.opacity = b.alpha;
        b.mat.depthWrite = b.alpha >= 1;
        const sc = b.state === 'fade' ? 1 - 0.12 * (1 - b.alpha) : 1;
        b.mesh.scale.setScalar(sc);
        b.mesh.position.set(b.x, -b.y, R * sc + b.lift);
        b.mesh.quaternion.copy(b.q);
        b.ao.position.set(b.x, -b.y, 0.2);
        (b.ao.material as THREE.MeshBasicMaterial).opacity = 0.9 * b.alpha * Math.max(0, 1 - b.lift / (R * 0.9));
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
      sphere.dispose(); gradGeo.dispose(); aoGeo.dispose(); aoTex.dispose(); envRT.dispose(); netTex.dispose();
      balls.forEach((b) => { b.mat.dispose(); (b.ao.material as THREE.Material).dispose(); });
      goals.forEach((g) => g.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }));
      netMat.dispose(); frameMat.dispose();
      floorMat.dispose(); floor.geometry.dispose();
      renderer.dispose();
    };
  }, []);

  const total = LAYOUT.length - 1;
  return (
    <div ref={wrap} className={`opacity-0 transition-opacity duration-700 ${className}`}>
      <canvas ref={gl} aria-hidden="true" className="absolute inset-0 h-full w-full touch-none" />
      <canvas ref={guide} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

      {/* Scoreboard: a slim column on the left edge, filling with the marbles you sink */}
      <div
        aria-live="polite"
        className={`pointer-events-none absolute left-1 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 rounded-full border border-hairline bg-primary-bg/80 px-1.5 py-3 backdrop-blur-sm transition-[opacity,transform] duration-500 ${
          netsOn ? 'translate-x-0 opacity-100' : '-translate-x-2 opacity-0'
        }`}
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`block h-2.5 w-2.5 rounded-full transition-[transform,background] duration-300 ${score[i] ? 'scale-100' : 'border border-faint-text/40'}`}
            style={score[i] ? { background: SWATCH[score[i]] } : undefined}
          />
        ))}
        <span className={`mt-1 font-body text-[11px] font-semibold tabular-nums leading-none ${score.length === total ? 'text-highlight' : 'text-primary-text'}`}>
          {score.length}
        </span>
        <span className="-mt-1 font-body text-[10px] leading-none text-faint-text">/{total}</span>
        <span className="sr-only">{`${score.length} of ${total} marbles pocketed`}</span>
      </div>

      {pops.map((p) => (
        <span
          key={p.id}
          aria-hidden="true"
          className={`marble-pop pointer-events-none absolute font-display text-lg font-semibold italic ${p.text === '+1' ? 'text-[#3f7d50] dark:text-[#7fbf8c]' : 'text-faint-text'}`}
          style={{ left: p.x, top: p.y }}
        >
          {p.text}
        </span>
      ))}

      <button
        type="button"
        onClick={() => resetRef.current()}
        aria-label="Reset the marbles"
        title="Reset"
        className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full border border-hairline bg-primary-bg/80 text-secondary-text backdrop-blur-sm transition-[opacity,transform,color] duration-300 hover:rotate-[-90deg] hover:text-highlight focus-visible:opacity-100 ${
          disturbed || netsOn ? 'opacity-100' : 'pointer-events-none scale-90 opacity-0'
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
