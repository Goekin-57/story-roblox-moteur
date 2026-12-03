import * as THREE from 'three';
import { mergeGeometries } from './node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, lerp, clamp01 } from './base.js';

// ------------------------------------------------------------ noise
export function perlin(seed = 1) {
  const r = rng(seed);
  const p = new Uint8Array(512);
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const grad = (h, x, y) => { const a = h & 7; const u = a < 4 ? x : y, v = a < 4 ? y : x; return ((a & 1) ? -u : u) + ((a & 2) ? -2 * v : 2 * v); };
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
    x -= Math.floor(x); y -= Math.floor(y);
    const u = fade(x), v = fade(y);
    const A = p[X] + Y, B = p[X + 1] + Y;
    return lerp(lerp(grad(p[A], x, y), grad(p[B], x - 1, y), u), lerp(grad(p[A + 1], x, y - 1), grad(p[B + 1], x - 1, y - 1), u), v) * 0.35;
  };
}

export function ridged(n, x, z, oct = 5) {
  let f = 1, a = 1, s = 0, w = 0;
  for (let i = 0; i < oct; i++) {
    let r = 1 - Math.abs(n(x * f, z * f) * 2.2);
    r = r * r;
    s += r * a; w += a; f *= 2.03; a *= 0.5;
  }
  return s / w;
}
export function fbm(n, x, z, oct = 4) {
  let f = 1, a = 1, s = 0, w = 0;
  for (let i = 0; i < oct; i++) { s += n(x * f, z * f) * a; w += a; f *= 2.1; a *= 0.5; }
  return s / w;
}

// distance helper to a sampled polyline (xz)
export function polyDist(samples) {
  return (x, z) => {
    let best = 1e18, bi = 0;
    for (let i = 0; i < samples.length; i++) {
      const dx = samples[i].x - x, dz = samples[i].z - z; const d = dx * dx + dz * dz;
      if (d < best) { best = d; bi = i; }
    }
    return [Math.sqrt(best), samples[bi]];
  };
}

// ------------------------------------------------------------ palettes
export const PALETTES = {
  forest: { low: '#6aa84a', mid: '#4a8a3a', rock: '#6a6458', high: '#8ac86a', forest: '#2a6a3a' },
  meadow: { low: '#8ad06a', mid: '#6ab04a', rock: '#8a8478', high: '#e8f0e0', forest: '#2f7a4a' },
  snowNight: { low: '#d9e3f7', mid: '#8f9ab3', rock: '#4f5870', high: '#eef3ff', forest: '#2f5a4e' },
  frozen: { low: '#d8fbf6', mid: '#8fd0d0', rock: '#5c8a96', high: '#f4ffff', forest: '#2f7a72' },
  storm: { low: '#c9c9cf', mid: '#7a7880', rock: '#4a464e', high: '#e6e6ea', forest: '#3a4a44' },
  sunrise: { low: '#fff1e4', mid: '#c9a7a0', rock: '#7a6070', high: '#fff8f0', forest: '#3f6a4c' },
};

export function makeTerrain({ size = 2400, seg = 220, cx = 0, cz = 0, height, palette = PALETTES.snowNight }) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    pos.setXYZ(i, x, height(x, z), z);
  }
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  const p2 = ng.attributes.position, nrm = ng.attributes.normal;
  const col = new Float32Array(p2.count * 3);
  const C = {}; for (const k in palette) C[k] = new THREE.Color(palette[k]);
  const tmp = new THREE.Color();
  const n = perlin(77);
  for (let i = 0; i < p2.count; i += 3) {
    // per-face colour (flat shading look)
    const y = (p2.getY(i) + p2.getY(i + 1) + p2.getY(i + 2)) / 3;
    const x = p2.getX(i), z = p2.getZ(i);
    const ny = (nrm.getY(i) + nrm.getY(i + 1) + nrm.getY(i + 2)) / 3;
    const jitter = n(x * 0.05, z * 0.05) * 0.5;
    if (ny < 0.72 + jitter * 0.1) tmp.copy(C.rock).lerp(C.mid, clamp01((ny - 0.45) * 2));
    else if (y > 160 + jitter * 60) tmp.copy(C.high);
    else tmp.copy(C.low).lerp(C.mid, clamp01((0.9 - ny) * 3));
    tmp.offsetHSL(0, 0, jitter * 0.06);
    for (let k = 0; k < 3; k++) col.set([tmp.r, tmp.g, tmp.b], (i + k) * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(ng, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------ trees
function pineGeometry(snow = true) {
  const parts = [];
  const green = new THREE.Color('#2e5d4b'), dark = new THREE.Color('#244a3d'), white = new THREE.Color('#f2f6ff'), trunk = new THREE.Color('#5a3a28');
  const add = (geo, c) => {
    const cols = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < geo.attributes.position.count; i++) cols.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    parts.push(geo.toNonIndexed ? geo.toNonIndexed() : geo);
  };
  const t = new THREE.BoxGeometry(0.5, 2, 0.5); t.translate(0, 1, 0); add(t, trunk);
  const tiers = [[3.2, 1.6, 1.6], [2.5, 1.5, 3.0], [1.7, 1.4, 4.3], [0.9, 1.2, 5.5]];
  tiers.forEach(([w, h, y], i) => {
    const b = new THREE.ConeGeometry(w, h * 1.5, 4, 1); b.rotateY(Math.PI / 4 + i * 0.2); b.translate(0, y + h * 0.5, 0); add(b, i % 2 ? dark : green);
    if (snow) { const s = new THREE.ConeGeometry(w * 0.72, h * 0.6, 4, 1); s.rotateY(Math.PI / 4 + i * 0.2); s.translate(0, y + h * 1.0, 0); add(s, white); }
  });
  return mergeGeometries(parts.map(p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; }));
}

export function makeForest({ height, count, area, accept, seed = 3, snow = true, scale = [0.8, 1.8], tint }) {
  const geo = pineGeometry(snow);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), count);
  m.castShadow = true; m.receiveShadow = true;
  const r = rng(seed);
  const d = new THREE.Object3D();
  let k = 0, tries = 0;
  while (k < count && tries < count * 30) {
    tries++;
    const x = lerp(area[0], area[2], r()), z = lerp(area[1], area[3], r());
    const y = height(x, z);
    if (accept && !accept(x, y, z)) continue;
    const sl = Math.abs(height(x + 3, z) - y) + Math.abs(height(x, z + 3) - y);
    if (sl > 3.2) continue;
    d.position.set(x, y - 0.3, z);
    const s = lerp(scale[0], scale[1], r());
    d.scale.set(s, s * lerp(0.9, 1.3, r()), s);
    d.rotation.y = r() * 6.28;
    d.updateMatrix(); m.setMatrixAt(k++, d.matrix);
  }
  m.count = k;
  if (tint) { m.material.color = new THREE.Color(tint); }
  return m;
}

// ------------------------------------------------------------ sky & light presets
export function makeSkyDome(top, mid, bottom, sunDir, sunColor = '#ffffff', sunSize = 0) {
  const geo = new THREE.SphereGeometry(5000, 32, 16);
  const mtl = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bottom: { value: new THREE.Color(bottom) },
      sunDir: { value: (sunDir || new THREE.Vector3(0, -1, 0)).clone().normalize() }, sunColor: { value: new THREE.Color(sunColor) }, sunSize: { value: sunSize },
    },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunSize; varying vec3 vp;
      void main(){ float h = vp.y; vec3 c = h>0.08 ? mix(mid, top, smoothstep(0.08,0.6,h)) : mix(bottom, mid, smoothstep(-0.1,0.08,h));
      float d = max(dot(vp, sunDir), 0.0);
      c += sunColor * (pow(d, 600.0) * 2.5 * step(0.001, sunSize) + pow(d, 12.0) * 0.35 * sunSize);
      gl_FragColor = vec4(c,1.0);} `,
  });
  const s = new THREE.Mesh(geo, mtl); s.frustumCulled = false; s.renderOrder = -10;
  return s;
}

export function makeStars(n = 1500, seed = 4) {
  const r = rng(seed);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, th = r() * 6.28; const y = Math.abs(u) * 0.9 + 0.08; const rr = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * rr * 4500, y * 4500, Math.sin(th) * rr * 4500], i * 3);
    const b = 0.5 + r() * 0.5; col.set([b, b, b + 0.1], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false }));
  p.frustumCulled = false; return p;
}

export function glowTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner); grd.addColorStop(0.2, inner.replace(/[\d.]+\)$/, '0.6)')); grd.addColorStop(1, outer);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const GLOW = {};
export function glowSprite(color = '#ffffff', size = 4, opacity = 1) {
  if (!GLOW.t) GLOW.t = glowTex();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW.t, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.set(size, size, 1); return s;
}

const SMOKE = {};
function smokeTex() {
  if (SMOKE.t) return SMOKE.t;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 34 + Math.random() * 60, y = 34 + Math.random() * 60, r = 18 + Math.random() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  }
  SMOKE.t = new THREE.CanvasTexture(c); return SMOKE.t;
}

// puffs of steam / fog / snow clouds: deterministic particle system driven by time
export function makePuffs({ n = 60, color = '#ffffff', opacity = 0.7, size = [2, 8], life = 3, emit, additive = false, fog = true }) {
  const mats = [];
  const g = new THREE.Group();
  const r = rng(n * 13 + 7);
  const items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: smokeTex(), color, transparent: true, opacity: 0, depthWrite: false, fog, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    m.rotation = r() * 6.28;
    const s = new THREE.Sprite(m); g.add(s);
    items.push({ s, off: r() * life, seed: [r(), r(), r(), r()] });
  }
  g.update = (t, origin) => {
    for (const it of items) {
      const age = ((t + it.off) % life) / life; // 0..1
      const p = emit(it.seed, age, t);
      it.s.position.copy(p);
      const sz = lerp(size[0], size[1], age);
      it.s.scale.set(sz, sz, 1);
      it.s.material.opacity = opacity * Math.sin(age * Math.PI) * (age < 0.08 ? age / 0.08 : 1);
      it.s.material.rotation = it.seed[3] * 6.28 + age * 0.8;
    }
  };
  return g;
}

// falling snow around a moving point; frozen=true keeps flakes still
export function makeSnow({ n = 2500, box = 80, height = 50, size = 0.35, color = '#ffffff', speed = 3 }) {
  const r = rng(9);
  const base = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) base.set([r() * box - box / 2, r() * height, r() * box - box / 2], i * 3);
  const pos = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (!GLOW.s) GLOW.s = glowTex();
  const m = new THREE.PointsMaterial({ size, map: GLOW.s, color, transparent: true, depthWrite: false, opacity: 0.95 });
  const p = new THREE.Points(g, m); p.frustumCulled = false;
  p.update = (t, center, frozenAmount = 0, wind = 1) => {
    const tt = t * (1 - frozenAmount);
    for (let i = 0; i < n; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      let y = by - tt * speed * (0.7 + (i % 7) * 0.08);
      y = ((y % height) + height) % height;
      let x = bx + Math.sin(tt * 0.7 + i) * 0.8 + tt * wind * 1.2;
      let z = bz + Math.cos(tt * 0.5 + i * 1.3) * 0.8;
      x = ((x - center.x + box / 2) % box + box) % box - box / 2 + center.x;
      z = ((z - center.z + box / 2) % box + box) % box - box / 2 + center.z;
      pos[i * 3] = x; pos[i * 3 + 1] = y + center.y - height * 0.4; pos[i * 3 + 2] = z;
    }
    g.attributes.position.needsUpdate = true;
  };
  return p;
}

// soft cloud banks drifting between mountains
export function makeClouds({ n = 30, area, y = [80, 160], size = [120, 260], color = '#c9d4ff', opacity = 0.5, seed = 5 }) {
  const r = rng(seed); const g = new THREE.Group(); const items = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: smokeTex(), color, transparent: true, opacity, depthWrite: false });
    const s = new THREE.Sprite(m);
    const sz = lerp(size[0], size[1], r());
    s.scale.set(sz * 1.8, sz * 0.7, 1);
    const p = new THREE.Vector3(lerp(area[0], area[2], r()), lerp(y[0], y[1], r()), lerp(area[1], area[3], r()));
    s.position.copy(p); g.add(s); items.push({ s, p, v: 4 + r() * 6 });
  }
  g.update = (t) => { for (const it of items) it.s.position.x = it.p.x + t * it.v; };
  return g;
}

// lighting presets
export const PRESETS = {
  // v4: daylight presets for any story
  day: { sky: ['#3f8fe0', '#8cc8f4', '#e4f4ff'], fog: ['#cfe6f6', 0.0016], hemi: ['#e8f4ff', '#6a7a50', 1.5], sun: ['#fff6e0', 2.6, [0.5, 0.75, 0.35]], amb: ['#ffffff', 0.2], stars: false, sunDisc: true },
  golden: { sky: ['#5a7ac8', '#f4b07a', '#ffe2a8'], fog: ['#f8d0a0', 0.0018], hemi: ['#ffe2c0', '#6a5040', 1.4], sun: ['#ffbf70', 2.6, [0.85, 0.28, -0.25]], amb: ['#ffb070', 0.25], stars: false, sunDisc: true },
  dusk: { sky: ['#1c2050', '#7a4a8a', '#f08a6a'], fog: ['#7a5a7a', 0.0022], hemi: ['#d8b8ff', '#3a2a3a', 1.1], sun: ['#ff9a6a', 1.4, [0.9, 0.12, -0.2]], amb: ['#ff9a8a', 0.2], stars: false },
  overcast: { sky: ['#8a96a4', '#b8c2cc', '#dde2e6'], fog: ['#c0c8d0', 0.0035], hemi: ['#e8eef4', '#5a6058', 1.5], sun: ['#f0f4ff', 1.1, [0.3, 0.8, 0.3]], amb: ['#ffffff', 0.3], stars: false },
  underwater: { sky: ['#02304a', '#0a6a8a', '#3ab0c0'], fog: ['#0a5a7a', 0.03], hemi: ['#8ae8ff', '#02202a', 1.3], sun: ['#bff4ff', 1.2, [0.1, 1, 0.1]], amb: ['#3ac0e0', 0.3], stars: false },

  night: { sky: ['#070b24', '#1c2a5c', '#3c4a7a'], fog: ['#24305a', 0.0016], hemi: ['#8da2ff', '#2a2440', 1.0], sun: ['#a8b8ff', 1.1, [-0.4, 0.8, 0.3]], amb: ['#ffd39a', 0.15], stars: true, moon: true },
  mystery: { sky: ['#0d0626', '#3a1d6e', '#6a4a9a'], fog: ['#3a2a66', 0.0035], hemi: ['#a58cff', '#2a1a40', 1.0], sun: ['#c4a8ff', 0.9, [-0.3, 0.7, 0.4]], amb: ['#ff9ad8', 0.12], stars: true, moon: true },
  frozen: { sky: ['#1c5a7a', '#6fd3d6', '#e6fffb'], fog: ['#a8e6e6', 0.0011], hemi: ['#e8ffff', '#5a8a96', 1.5], sun: ['#ffffff', 1.6, [0.3, 0.6, -0.4]], amb: ['#b8f0ff', 0.25], stars: false },
  storm: { sky: ['#2a2a30', '#56545e', '#7a7880'], fog: ['#6a6870', 0.0045], hemi: ['#c8c8d8', '#3a3036', 1.2], sun: ['#ffd0b0', 1.0, [0.2, 0.5, 0.5]], amb: ['#ff8a5a', 0.15], stars: false },
  danger: { sky: ['#1a0608', '#5a1a14', '#a8441e'], fog: ['#4a1a1a', 0.0026], hemi: ['#ff9a6a', '#2a0a0a', 1.0], sun: ['#ff7a3a', 1.4, [0.5, 0.4, 0.3]], amb: ['#ff4a2a', 0.2], stars: false },
  sunrise: { sky: ['#4a6fc4', '#ffb3a0', '#ffd98a'], fog: ['#ffc9a8', 0.0012], hemi: ['#ffe7d0', '#7a5a70', 1.4], sun: ['#ffc47a', 2.4, [0.8, 0.18, -0.3]], amb: ['#ffb07a', 0.25], stars: false, sunDisc: true },
  interior: { sky: ['#0a0a1a', '#1a1a30', '#2a2a40'], fog: ['#1a1220', 0.0], hemi: ['#ffd8a8', '#3a2418', 0.7], sun: ['#ffd0a0', 0.0, [0.2, 0.8, 0.3]], amb: ['#ffb070', 0.3], stars: false },
};

export function applyPreset(scene, name, opts = {}) {
  const P = PRESETS[name];
  const sunDir = new THREE.Vector3(...P.sun[2]).normalize();
  const sky = makeSkyDome(P.sky[0], P.sky[1], P.sky[2], sunDir, P.sun[0], P.sunDisc ? 1 : 0);
  scene.add(sky);
  scene.fog = P.fog[1] > 0 ? new THREE.FogExp2(P.fog[0], opts.fogDensity ?? P.fog[1]) : null;
  scene.background = new THREE.Color(P.fog[0]);
  const hemi = new THREE.HemisphereLight(P.hemi[0], P.hemi[1], P.hemi[2]); scene.add(hemi);
  const sun = new THREE.DirectionalLight(P.sun[0], P.sun[1]);
  sun.castShadow = P.sun[1] > 0; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 400 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.4;
  scene.add(sun); scene.add(sun.target);
  const amb = new THREE.AmbientLight(P.amb[0], P.amb[1]); scene.add(amb);
  const out = { sky, hemi, sun, amb, sunDir, P };
  if (P.stars) { out.stars = makeStars(); scene.add(out.stars); }
  if (P.moon) {
    const moon = glowSprite('#e8eeff', 260, 0.9); moon.position.copy(sunDir).multiplyScalar(4000); scene.add(moon);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(70, 32), new THREE.MeshBasicMaterial({ color: '#f4f6ff', fog: false }));
    disc.position.copy(sunDir).multiplyScalar(3900); disc.lookAt(0, 0, 0); scene.add(disc); out.moon = disc;
  }
  return out;
}

// keep the shadow camera on what the camera is looking at
export function aimSun(L, cam, dist = 14) {
  if (!L.sun || L.sun.intensity === 0) return;
  const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  const target = cam.position.clone().addScaledVector(dir, dist);
  L.sun.target.position.copy(target);
  L.sun.position.copy(target).addScaledVector(L.sunDir, 200);
  L.sun.target.updateMatrixWorld();
}
