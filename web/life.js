// v3: a living set.
// - Wind (automatic): grass tufts, trees from makeTree and forests from makeForest sway gently.
//   Strength per shot: S.wind = 0 (none) .. 1 (default) .. 3 (storm).
// - Particles: addLife(S, { dust, leaves, fireflies, rain, embers, petals, center, size })
//   each value = density (1 = normal). Positions depend only on time: any frame renders on its own.
// - lightShaft(S, from, to, { radius, color, opacity }): a beam of light (window, door, lantern, moon through trees).
// - puddle(S, x, z, { w, d, y }) / mirrorFloor(S, mesh): real reflections (puddles, wet street, polished floor, lake).
import * as THREE from 'three';
import { Reflector } from './node_modules/three/examples/jsm/objects/Reflector.js';

export const WIND = { value: 0 }, WIND_K = { value: 1 };

function windShader(m, amp, mode) {
  if (m.userData.wind) return; m.userData.wind = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uWindT = WIND; sh.uniforms.uWindK = WIND_K;
    sh.vertexShader = 'uniform float uWindT; uniform float uWindK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec3 wp = vec3(0.0);
    #ifdef USE_INSTANCING
      wp = instanceMatrix[3].xyz;
    #endif
    wp += (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float ph = wp.x * 0.35 + wp.z * 0.27;
    float h = max(position.y, 0.0) ${mode === 'tree' ? '/ 6.0' : '/ 0.3'};
    float gust = 0.6 + 0.4 * sin(uWindT * 0.45 + wp.x * 0.05);
    float s = (sin(uWindT * 1.7 + ph) * 0.7 + sin(uWindT * 3.1 + ph * 1.7) * 0.3) * gust * uWindK;
    transformed.x += s * ${amp.toFixed(3)} * h;
    transformed.z += s * ${(amp * 0.5).toFixed(3)} * h;
  }`);
  };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.customProgramCacheKey = () => key() + '|wind' + mode;
  m.needsUpdate = true;
}

// called by the engine on the first frame of each shot
export function applyWind(S) {
  WIND_K.value = S.wind ?? 1;
  if (!WIND_K.value) return;
  const leaves = [];
  S.scene.traverse(o => {
    if (o.isInstancedMesh && o.userData.dressing && o.name === 'touffes') windShader(o.material, 0.05, 'grass');
    else if (o.isInstancedMesh && o.material && o.material.vertexColors && o.material.flatShading) windShader(o.material, 0.12, 'tree');
    else if (o.userData.foliage) leaves.push({ o, x: o.position.x, z: o.position.z, rz: o.rotation.z, rx: o.rotation.x, ph: o.position.x * 1.7 + o.position.z * 2.3 });
  });
  if (leaves.length) (S.ticks = S.ticks || []).push(t => {
    const k = WIND_K.value;
    for (const l of leaves) {
      const s = (Math.sin(t * 1.6 + l.ph) * 0.7 + Math.sin(t * 2.9 + l.ph * 1.3) * 0.3) * k;
      l.o.rotation.z = l.rz + s * 0.035; l.o.rotation.x = l.rx + s * 0.02; l.o.position.x = l.x + s * 0.04;
    }
  });
}

// ---------------------------------------------------------------- particles
function hash(i, k) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
const KINDS = {
  dust: { n: 260, geo: () => new THREE.BoxGeometry(0.025, 0.025, 0.025), mat: () => new THREE.MeshBasicMaterial({ color: '#fff1c8', transparent: true, opacity: 0.75 }), size: [8, 4, 8] },
  leaves: { n: 110, geo: () => new THREE.BoxGeometry(0.14, 0.012, 0.1), mat: () => new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), colors: ['#d9822b', '#c4501e', '#e8b33a', '#8aa33a', '#a8401a'], size: [18, 9, 18] },
  petals: { n: 120, geo: () => new THREE.BoxGeometry(0.09, 0.01, 0.07), mat: () => new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }), colors: ['#ffc4d6', '#ffd9e4', '#fff0f4'], size: [16, 8, 16] },
  fireflies: { n: 70, geo: () => new THREE.BoxGeometry(0.06, 0.06, 0.06), mat: () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8ff6a').multiplyScalar(3) }), size: [18, 4, 18] },
  rain: { n: 1600, geo: () => { const g = new THREE.BoxGeometry(0.012, 0.55, 0.012); return g; }, mat: () => new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.32, depthWrite: false }), size: [22, 14, 22] },
  embers: { n: 90, geo: () => new THREE.BoxGeometry(0.04, 0.04, 0.04), mat: () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8a2a').multiplyScalar(3) }), size: [6, 6, 6] },
};

export function addLife(S, opts = {}) {
  const cam = S.cam;
  // the volume is placed where the camera is on the first frame (5 m ahead), unless opts.center is given
  let base = opts.center ? new THREE.Vector3().copy(opts.center) : null;
  const ms = [];
  for (const kind of Object.keys(KINDS)) {
    const dens = opts[kind]; if (!dens) continue;
    const K = KINDS[kind], n = Math.round(K.n * dens), size = opts.size ? [opts.size, opts.size / 2, opts.size] : K.size;
    const m = new THREE.InstancedMesh(K.geo(), K.mat(), n);
    m.name = 'particules_' + kind; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    m.userData.qcIgnore = true; m.userData.noDetail = true; m.userData.dressing = true; m.userData.noDress = true;
    if (K.colors) for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(K.colors[i % K.colors.length]));
    S.scene.add(m); ms.push({ m, kind, n, size });
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3();
  const lo = new THREE.Vector3();
  (S.ticks = S.ticks || []).push(t => {
    if (!base) { const f = new THREE.Vector3(); cam.getWorldDirection(f); base = cam.position.clone().addScaledVector(f, 5); }
    for (const { m, kind, n, size } of ms) {
      const [sx, sy, sz] = size;
      lo.set(base.x - sx / 2, base.y - sy / 2, base.z - sz / 2);
      const floorY = opts.floor ?? (lo.y);
      for (let i = 0; i < n; i++) {
        const a = hash(i, 1), b = hash(i, 2), c = hash(i, 3), ph = hash(i, 4) * 100;
        let x = lo.x + a * sx, y = lo.y + b * sy, z = lo.z + c * sz, s = 1;
        E.set(0, 0, 0);
        if (kind === 'dust') { x += Math.sin(t * 0.3 + ph) * 0.4; y += Math.sin(t * 0.21 + ph * 1.3) * 0.3; z += Math.cos(t * 0.27 + ph) * 0.4; s = 0.6 + 0.4 * Math.sin(t * 1.3 + ph); }
        else if (kind === 'leaves' || kind === 'petals') {
          const fall = (kind === 'leaves' ? 0.7 : 0.45) * (0.8 + hash(i, 5) * 0.4);
          y = floorY + ((b * sy - t * fall) % sy + sy) % sy;
          x += Math.sin(t * 1.1 + ph) * 0.6 + t * 0.25 * (S.wind ?? 1); z += Math.cos(t * 0.9 + ph) * 0.4;
          x = lo.x + ((x - lo.x) % sx + sx) % sx;
          E.set(t * 2.1 + ph, t * 1.3 + ph, Math.sin(t * 3 + ph) * 0.8);
        } else if (kind === 'fireflies') {
          x += Math.sin(t * 0.4 + ph) * 1.2; y = lo.y + 0.3 + b * 2.2 + Math.sin(t * 0.7 + ph) * 0.4; z += Math.cos(t * 0.35 + ph) * 1.2;
          const blink = Math.sin(t * (1.2 + hash(i, 6)) + ph); s = blink > 0.2 ? 1 : 0.15;
        } else if (kind === 'rain') {
          const v = 11 + hash(i, 7) * 3;
          y = floorY + ((b * sy - t * v) % sy + sy) % sy; x += (y - floorY) * 0.12 * (S.wind ?? 1);
          E.set(0, 0, -0.12 * (S.wind ?? 1));
        } else if (kind === 'embers') {
          const v = 0.8 + hash(i, 8) * 0.8;
          y = lo.y + ((b * sy + t * v) % sy); x += Math.sin(t * 2 + ph) * 0.3; z += Math.cos(t * 1.7 + ph) * 0.3;
          s = 1 - ((b * sy + t * v) % sy) / sy;
        }
        Q.setFromEuler(E); M.compose(P.set(x, y, z), Q, SC.setScalar(Math.max(0.001, s))); m.setMatrixAt(i, M);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  });
  return ms.map(x => x.m);
}

// ---------------------------------------------------------------- light shafts
const SHAFT_VS = `varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const SHAFT_FS = `uniform vec3 uColor; uniform float uOpacity, uT; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vD;
void main(){
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float len = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  float flick = 0.9 + 0.1 * sin(uT * 0.8 + vUv.x * 6.283);
  float near = smoothstep(1.5, 5.0, vD); // fades when the camera gets close or inside, never a white screen
  gl_FragColor = vec4(uColor * edge * len * flick * near * uOpacity, 1.0);
}`;
export function lightShaft(S, from, to, { radius = 0.9, spread = 1.6, color = '#fff0c8', opacity = 0.35 } = {}) {
  const a = new THREE.Vector3().copy(from), b = new THREE.Vector3().copy(to);
  const L = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(radius, radius * spread, L, 24, 1, true);
  geo.translate(0, -L / 2, 0);
  const u = { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS, uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false });
  mat.userData.fxLinear = true; // already writes linear light
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.clone().sub(a).normalize());
  m.name = 'rayon de lumière'; m.userData.qcIgnore = true; m.userData.noDetail = true; m.userData.dressing = true; m.castShadow = m.receiveShadow = false;
  S.scene.add(m);
  (S.ticks = S.ticks || []).push(t => { u.uT.value = t; });
  return m;
}

// ---------------------------------------------------------------- reflections
export function puddle(S, x, z, { w = 2.2, d = 1.4, y = 0.02, tint = '#8a96a8', seed = 1 } = {}) {
  // irregular puddle outline
  const sh = new THREE.Shape(), N = 18;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, r = 0.82 + 0.18 * Math.sin(a * 3 + seed) * Math.cos(a * 2 + seed * 1.7);
    const px = Math.cos(a) * w / 2 * r, py = Math.sin(a) * d / 2 * r;
    i ? sh.lineTo(px, py) : sh.moveTo(px, py);
  }
  const m = new Reflector(new THREE.ShapeGeometry(sh), { color: new THREE.Color(tint), textureWidth: 512, textureHeight: 512, clipBias: 0.003 });
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
  m.name = 'flaque'; m.userData.qcIgnore = true; m.userData.noDetail = true; m.userData.noDress = true; m.userData.dressing = true;
  S.scene.add(m);
  return m;
}
export function mirrorFloor(S, geometry, { tint = '#9aa3b0', res = 512 } = {}) {
  const m = new Reflector(geometry, { color: new THREE.Color(tint), textureWidth: res, textureHeight: res * 1.6, clipBias: 0.003 });
  m.userData.qcIgnore = true; m.userData.noDetail = true; m.userData.noDress = true; m.userData.dressing = true;
  S.scene.add(m);
  return m;
}
