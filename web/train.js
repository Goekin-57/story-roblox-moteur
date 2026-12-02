import * as THREE from 'three';
import { mat, rng, lerp, clamp01 } from './base.js';
import { glowSprite, makePuffs } from './env.js';

const OUT = new THREE.MeshBasicMaterial({ color: 0x0e0a14, side: THREE.BackSide });
export function bx(w, h, d, m, ol = 0) {
  const g = new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true;
  if (ol) { const q = new THREE.Mesh(g, OUT); q.scale.set(1 + ol / w, 1 + ol / h, 1 + ol / d); o.add(q); }
  return o;
}
export function cyl(rt, rb, h, m, seg = 16) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = true; o.receiveShadow = true; return o; }

function canvasMat(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return new THREE.MeshLambertMaterial({ map: t, ...(opts.m || {}) });
}
export const woodMat = (base = '#7a3e22', line = '#5a2a14', rep = [2, 1]) => canvasMat(256, 256, (g, W, H) => {
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 32) { g.fillStyle = line; g.fillRect(0, y, W, 3); g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, y + 6, W, 2); }
  for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); const y = Math.random() * H; g.moveTo(0, y); g.bezierCurveTo(W / 3, y + 6, W * 2 / 3, y - 6, W, y); g.stroke(); }
}, { repeat: rep });

// ------------------------------------------------------------ track
export function makeTrack(curve, { gauge = 2.2, sleeper = 0.95, ballast = true, from = 0, to = 1 } = {}) {
  const g = new THREE.Group();
  const len = curve.getLength() * (to - from);
  const N = Math.max(20, Math.floor(len / 1.5));
  const railM = mat('#9aa0b0', { emissive: '#1a1a22' });
  const pts = [[], []];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= N; i++) {
    const u = lerp(from, to, i / N);
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(t, up).normalize();
    pts[0].push(p.clone().addScaledVector(side, gauge / 2).add(new THREE.Vector3(0, 0.45, 0)));
    pts[1].push(p.clone().addScaledVector(side, -gauge / 2).add(new THREE.Vector3(0, 0.45, 0)));
  }
  for (const r of pts) {
    const c = new THREE.CatmullRomCurve3(r);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, N * 2, 0.11, 4), railM); m.castShadow = true; g.add(m);
  }
  // sleepers (instanced)
  const ns = Math.floor(len / sleeper);
  const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.25, 0.5), mat('#4a3426'), ns);
  sm.receiveShadow = true; sm.castShadow = true;
  const d = new THREE.Object3D();
  for (let i = 0; i < ns; i++) {
    const u = lerp(from, to, i / ns);
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    d.position.copy(p).add(new THREE.Vector3(0, 0.25, 0));
    d.lookAt(p.clone().add(t).add(new THREE.Vector3(0, 0.25, 0)));
    d.updateMatrix(); sm.setMatrixAt(i, d.matrix);
  }
  g.add(sm);
  if (ballast) {
    // ballast ribbon
    const pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = lerp(from, to, i / N);
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const side = new THREE.Vector3().crossVectors(t, up).normalize();
      const a = p.clone().addScaledVector(side, 2.6), b = p.clone().addScaledVector(side, -2.6);
      pos.push(a.x, a.y + 0.08, a.z, b.x, b.y + 0.08, b.z);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ color: '#6a6470', side: THREE.DoubleSide })); bm.receiveShadow = true; g.add(bm);
  }
  return g;
}

// ------------------------------------------------------------ vehicles
const NAVY = '#16235a', GOLD = '#d9a93a', BLACK = '#1a1a22', RED = '#b5242c';

function wheel(r, m) {
  const w = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.35, 20), mat('#2a2a30')); tire.rotation.z = Math.PI / 2; w.add(tire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.4, 20), m); hub.rotation.z = Math.PI / 2; w.add(hub);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.44, r * 1.5, 0.14), mat('#e8c25a')); s.rotation.x = i * Math.PI / 6; w.add(s);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.5, 12), mat(GOLD)); cap.rotation.z = Math.PI / 2; w.add(cap);
  return w;
}

export function makeLoco() {
  const g = new THREE.Group(); // local +z = forward
  const navy = mat(NAVY), gold = mat(GOLD, { emissive: '#3a2a08', emissiveIntensity: 0.4 }), black = mat(BLACK), red = mat(RED);
  const frame = bx(3.0, 0.7, 12.5, black, 0.06); frame.position.set(0, 1.5, 0); g.add(frame);
  // boiler
  const boiler = cyl(1.45, 1.45, 7.5, navy, 24); boiler.rotation.x = Math.PI / 2; boiler.position.set(0, 3.25, 1.6); g.add(boiler);
  for (const z of [-1.6, 0.4, 2.4, 4.4]) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.47, 0.08, 6, 28), gold); band.position.set(0, 3.25, z); g.add(band); }
  const smokebox = cyl(1.5, 1.5, 1.4, mat('#1d2030'), 24); smokebox.rotation.x = Math.PI / 2; smokebox.position.set(0, 3.25, 5.9); g.add(smokebox);
  const door = cyl(1.25, 1.25, 0.15, mat('#262a3a'), 24); door.rotation.x = Math.PI / 2; door.position.set(0, 3.25, 6.65); g.add(door);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.09, 6, 28), gold); rim.position.set(0, 3.25, 6.72); g.add(rim);
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.35, 5), gold); star.position.set(0, 3.25, 6.75); g.add(star);
  // stack, domes
  const stack = cyl(0.55, 0.4, 1.8, mat('#1d2030')); stack.position.set(0, 5.3, 5.6); g.add(stack);
  const lip = cyl(0.75, 0.6, 0.35, gold); lip.position.set(0, 6.25, 5.6); g.add(lip);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold); dome.position.set(0, 4.55, 2.4); g.add(dome);
  const dome2 = cyl(0.55, 0.65, 0.6, gold); dome2.position.set(0, 4.8, 0.2); g.add(dome2);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), gold); bell.position.set(0, 4.95, 3.7); g.add(bell);
  // headlight
  const lampBox = bx(0.9, 0.8, 0.8, mat('#262a3a'), 0.04); lampBox.position.set(0, 5.05, 6.3); g.add(lampBox);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshBasicMaterial({ color: '#fff6d8' })); lens.position.set(0, 5.05, 6.71); g.add(lens);
  const lights = [];
  for (const [x, y] of [[0, 5.05], [-1.1, 2.0], [1.1, 2.0]]) {
    const s = glowSprite('#ffe9b0', x === 0 ? 7 : 4, 0.95); s.position.set(x, y, 6.95); g.add(s); lights.push(s);
    if (x) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: '#fff2c4' })); l.position.set(x, y, 7.3); g.add(l); }
  }
  // light beam cone
  const beamM = new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 60, 24, 1, true), beamM); beam.rotation.x = -Math.PI / 2; beam.position.set(0, 4.6, 36.8); g.add(beam);
  // pilot (cow catcher)
  const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 1.6, 1.4, 4, 1), red); pilot.rotation.y = Math.PI / 4; pilot.scale.set(1.2, 1, 0.6); pilot.position.set(0, 1.0, 6.7); g.add(pilot);
  const buffer = bx(3.2, 0.5, 0.4, red, 0.04); buffer.position.set(0, 1.85, 6.4); g.add(buffer);
  // running boards & pipes
  for (const s of [-1, 1]) {
    const rb = bx(0.5, 0.12, 9, black); rb.position.set(s * 1.75, 2.0, 1.4); g.add(rb);
    const pipe = cyl(0.12, 0.12, 7, gold, 8); pipe.rotation.x = Math.PI / 2; pipe.position.set(s * 1.5, 3.9, 1.6); g.add(pipe);
    const steamChest = bx(0.7, 1.0, 1.6, navy, 0.04); steamChest.position.set(s * 1.6, 1.8, 4.6); g.add(steamChest);
  }
  // cab
  const cab = bx(3.4, 3.4, 3.2, navy, 0.06); cab.position.set(0, 4.0, -3.8); g.add(cab);
  const roof = bx(3.9, 0.3, 3.9, mat('#0d1430'), 0.05); roof.position.set(0, 5.85, -3.8); g.add(roof);
  const cabWinM = mat('#ffcf7a', { emissive: '#ffaa44', emissiveIntensity: 1.1 });
  for (const s of [-1, 1]) {
    const w = bx(0.08, 1.2, 1.4, cabWinM); w.position.set(s * 1.72, 4.7, -3.6); g.add(w);
    const tr = bx(0.1, 0.12, 3.25, gold); tr.position.set(s * 1.72, 3.2, -3.8); g.add(tr);
  }
  for (const s of [-1, 1]) { const fw = bx(0.9, 0.9, 0.08, cabWinM); fw.position.set(s * 0.9, 4.95, -2.18); g.add(fw); }
  const plate = bx(1.6, 0.5, 0.05, gold); plate.position.set(0, 3.3, -2.17); // under windows
  // wheels
  const wheels = [];
  const wm = mat(RED);
  for (const s of [-1, 1]) {
    for (const z of [-1.6, 0.9, 3.4]) { const w = wheel(1.15, wm); w.position.set(s * 1.55, 1.15, z); g.add(w); wheels.push({ w, r: 1.15 }); }
    for (const z of [5.3, 6.2]) { const w = wheel(0.6, wm); w.position.set(s * 1.45, 0.6, z); g.add(w); wheels.push({ w, r: 0.6 }); }
  }
  const rods = [];
  for (const s of [-1, 1]) { const rod = bx(0.12, 0.18, 5.2, gold); rod.position.set(s * 1.82, 1.15, 0.9); g.add(rod); rods.push({ rod, s }); }
  // steam puffs
  const steam = makePuffs({ n: 40, color: '#e8ecff', opacity: 0.55, size: [1.5, 9], life: 2.6, emit: (s, age) => new THREE.Vector3((s[0] - 0.5) * 1.5 + age * 0.5, 6.4 + age * 9 + s[1] * 2, 5.6 - age * 10 * (g.userData.speed ?? 1) * 0.3 + (s[2] - 0.5) * 2) });
  g.add(steam);
  const side = makePuffs({ n: 24, color: '#f2f4ff', opacity: 0.4, size: [1, 5], life: 1.6, emit: (s, age) => new THREE.Vector3((s[0] > 0.5 ? 1 : -1) * (1.8 + age * 3), 0.6 + age * 1.5, 4.5 - age * 3 + s[1]) });
  g.add(side);
  g.userData = { len: 13.5, wheels, rods, steam, side, lights, beam, cabWinM };
  g.updateParts = (dist, t, speed = 1) => {
    g.userData.speed = speed;
    for (const { w, r } of wheels) w.rotation.x = dist / r;
    const a = dist / 1.15;
    for (const { rod, s } of rods) { rod.position.y = 1.15 + Math.sin(a + (s > 0 ? 0 : Math.PI / 2)) * 0.45; rod.position.z = 0.9 + Math.cos(a + (s > 0 ? 0 : Math.PI / 2)) * 0.45; }
    steam.update(t); side.update(t * 1.3);
  };
  return g;
}

export function makeTender() {
  const g = new THREE.Group();
  const navy = mat(NAVY), gold = mat(GOLD), black = mat(BLACK);
  const f = bx(3.0, 0.6, 6.2, black, 0.05); f.position.y = 1.5; g.add(f);
  const b = bx(3.3, 2.6, 6.0, navy, 0.06); b.position.y = 3.1; g.add(b);
  const coal = bx(2.9, 0.5, 4.0, mat('#14141a')); coal.position.set(0, 4.5, 0.6); g.add(coal);
  for (const y of [2.0, 4.3]) for (const s of [-1, 1]) { const tr = bx(0.06, 0.12, 6.0, gold); tr.position.set(s * 1.66, y, 0); g.add(tr); }
  const wheels = [];
  for (const s of [-1, 1]) for (const z of [-2, -0.7, 0.7, 2]) { const w = wheel(0.62, mat(RED)); w.position.set(s * 1.45, 0.62, z); g.add(w); wheels.push({ w, r: 0.62 }); }
  g.userData = { len: 6.6, wheels };
  g.updateParts = (dist) => { for (const { w, r } of wheels) w.rotation.x = dist / r; };
  return g;
}

export function makeCarriage(seed = 1, { doorSide = 1 } = {}) {
  const g = new THREE.Group();
  const r = rng(seed);
  const wood = woodMat('#7a3a1e', '#4e2210', [3, 1]);
  const body = bx(3.4, 3.6, 13, wood, 0.07); body.position.y = 3.4; g.add(body);
  const gold = mat(GOLD, { emissive: '#3a2a08', emissiveIntensity: 0.3 });
  for (const y of [1.7, 2.55, 5.15]) for (const s of [-1, 1]) { const t = bx(0.06, 0.14, 13.05, gold); t.position.set(s * 1.73, y, 0); g.add(t); }
  const lower = bx(3.45, 0.85, 13.05, mat('#3a1a10')); lower.position.y = 2.0; g.add(lower);
  // roof: half cylinder
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 13.4, 20, 1, false, 0, Math.PI), mat('#1d2236'));
  roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.scale.set(1, 1, 0.45); roof.position.y = 5.2; roof.castShadow = true;
  roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); g.add(roof);
  const roofFix = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 13.4, 20, 1, false, -Math.PI / 2, Math.PI), mat('#1d2236'));
  roofFix.rotation.x = Math.PI / 2; roofFix.scale.set(1, 1, 0.42); roofFix.position.y = 5.2; roofFix.castShadow = true;
  g.remove(roof); g.add(roofFix);
  // windows lit
  const winM = mat('#ffd38a', { emissive: '#ffae4a', emissiveIntensity: 1.2 });
  const curtain = mat('#a3162a');
  const glows = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = -5 + i * 2;
    if (s === doorSide && i === 5) continue;
    const w = bx(0.06, 1.3, 1.3, winM); w.position.set(s * 1.72, 3.9, z); g.add(w);
    const fr = bx(0.08, 1.5, 0.12, gold); fr.position.set(s * 1.73, 3.9, z - 0.7); g.add(fr);
    const c1 = bx(0.07, 1.3, 0.25, curtain); c1.position.set(s * 1.74, 3.9, z - 0.5); g.add(c1);
    const c2 = bx(0.07, 1.3, 0.25, curtain); c2.position.set(s * 1.74, 3.9, z + 0.5); g.add(c2);
    const gl = glowSprite('#ffc070', 3.2, 0.35); gl.position.set(s * 2.2, 3.9, z); g.add(gl); glows.push(gl);
  }
  // door (sliding) on doorSide near +z end
  const doorG = new THREE.Group(); doorG.position.set(doorSide * 1.73, 3.3, 5.0); g.add(doorG);
  const door = bx(0.1, 3.0, 1.4, woodMat('#6a3018', '#4a1a0a', [1, 1]), 0.04); doorG.add(door);
  const dwin = bx(0.12, 0.9, 0.9, winM); dwin.position.set(0, 0.6, 0); doorG.add(dwin);
  const doorLight = glowSprite('#9fd8ff', 0.1, 0); doorLight.position.set(doorSide * 2.2, 3.3, 5.0); g.add(doorLight);
  const step = bx(0.9, 0.15, 1.4, mat(BLACK)); step.position.set(doorSide * 2.0, 1.3, 5.0); g.add(step);
  // lamps at ends
  for (const z of [-6.6, 6.6]) { const l = glowSprite('#ffcf80', 1.6, 0.9); l.position.set(1.5, 4.8, z); g.add(l); }
  // undercarriage
  const frame = bx(2.6, 0.5, 12, mat(BLACK)); frame.position.y = 1.35; g.add(frame);
  const wheels = [];
  for (const z of [-4.5, -3.3, 3.3, 4.5]) for (const s of [-1, 1]) { const w = wheel(0.6, mat('#3a2a2a')); w.position.set(s * 1.4, 0.6, z); g.add(w); wheels.push({ w, r: 0.6 }); }
  for (const z of [-3.9, 3.9]) { const b = bx(3.0, 0.5, 2.4, mat(BLACK)); b.position.set(0, 0.9, z); g.add(b); }
  g.userData = { len: 13.8, wheels, doorG, door, doorLight, winM, glows };
  g.setDoor = (k) => { doorG.position.z = 5.0 - k * 1.45; doorG.position.x = doorSide * (1.73 + 0.12); doorLight.material.opacity = k * 0.9; doorLight.scale.setScalar(0.1 + k * 6); };
  g.updateParts = (dist) => { for (const { w, r } of wheels) w.rotation.x = dist / r; };
  return g;
}

export function makeTrain({ carriages = 3 } = {}) {
  const loco = makeLoco(), tender = makeTender();
  const cars = [loco, tender];
  for (let i = 0; i < carriages; i++) cars.push(makeCarriage(i + 3, { doorSide: -1 }));
  const g = new THREE.Group(); cars.forEach(c => g.add(c));
  const gap = 0.7;
  const offsets = []; let acc = 0;
  for (const c of cars) { offsets.push(acc + c.userData.len / 2); acc += c.userData.len + gap; }
  const tmp = new THREE.Vector3();
  // s: distance (m) of loco front along curve
  g.place = (curve, s, t = 0, speed = 1, yOff = 0.45) => {
    const L = curve.getLength();
    cars.forEach((c, i) => {
      const d = s - offsets[i];
      const u = Math.max(0, Math.min(1, d / L));
      const p = curve.getPointAt(u);
      const u2 = Math.max(0, Math.min(1, (d + 0.5) / L));
      const q = curve.getPointAt(u2);
      c.position.set(p.x, p.y + yOff, p.z);
      tmp.set(q.x, q.y + yOff, q.z);
      if (u2 > u) c.lookAt(tmp);
      c.updateParts?.(s, t, speed);
    });
  };
  g.cars = cars; g.loco = loco; g.length = acc;
  return g;
}
