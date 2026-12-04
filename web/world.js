// v4: ready-made sets, generated from a seed (same seed = same place), with a placement plan that refuses
// overlaps: no tree through a house, no furniture in front of a door, nothing floating (everything sits on the ground).
//   const W = buildSet(S, { type: 'town', seed: 3, time: 'day' });
//   W.anchors.door0, W.anchors.center ... = Vector3 spots to place characters/cameras; W.ground(x, z) = ground height.
// Types: town, village, forest, room (kind: bedroom|living|kitchen|classroom|shop|lab), castle, beach, mountain, cave,
//        lab, fantasy, miniature. Options: seed, time (day|golden|dusk|night|overcast|mystery|storm...), crowd, life.
import * as THREE from 'three';
import { mat, rng, makeHouse, makeTree, makeLamp } from './base.js';
import { surface } from './textures.js';
import { applyPreset, makeTerrain, makeForest, PALETTES } from './env.js';
import { blockGeo, addOutline } from './style.js';

// ---------------------------------------------------------------- placement plan (2D footprints)
export class Plan {
  constructor() { this.boxes = []; }
  free(x, z, w, d, pad = 0) {
    const a = [x - w / 2 - pad, z - d / 2 - pad, x + w / 2 + pad, z + d / 2 + pad];
    return this.boxes.every(b => a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3]);
  }
  take(x, z, w, d, tag = '') { this.boxes.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2, tag]); }
  keep(x, z, w, d) { this.take(x, z, w, d, 'keep'); } // walkways, door fronts: stay empty
  // try random spots in an area until one is free
  place(R, area, w, d, pad = 0.3, tries = 40) {
    for (let i = 0; i < tries; i++) {
      const x = area[0] + R() * (area[2] - area[0]), z = area[1] + R() * (area[3] - area[1]);
      if (this.free(x, z, w, d, pad)) { this.take(x, z, w, d); return [x, z]; }
    }
    return null;
  }
}

function bx(w, h, d, m, ol = 0.04) { const o = new THREE.Mesh(blockGeo(w, h, d), m); o.castShadow = o.receiveShadow = true; if (ol) addOutline(o, w, h, d, ol); return o; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function ground(scene, kind, color, size = 200, tile = 2) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(size, size), surface(kind, { color, tile }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; g.userData.label = 'sol'; scene.add(g); return g;
}
const pick = (a, R) => a[(R() * a.length) | 0];
const TIME = { void: 'mystery', underwater: 'underwater', day: 'day', golden: 'golden', dusk: 'dusk', night: 'night', overcast: 'overcast', mystery: 'mystery', storm: 'storm', sunrise: 'sunrise', danger: 'danger', frozen: 'frozen', underwater: 'underwater', interior: 'interior' };

// ---------------------------------------------------------------- vehicles (wheels named "roue…" spin with driveAlong)
export function makeVehicle(kind = 'car', color = '#d84a3a') {
  const g = new THREE.Group(); g.name = kind; g.userData.label = kind;
  const C = mat(color), G = mat('#9fd0ff', { emissive: '#203040', emissiveIntensity: 0.2 }), T = mat('#1e1e22');
  const wheel = (x, z, r = 0.45) => { const w = new THREE.Group(); w.name = 'roue'; w.position.set(x, r, z); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 14), T); m.rotation.z = Math.PI / 2; m.castShadow = true; w.add(m); g.add(w); };
  if (kind === 'car') { const b = bx(2.0, 0.8, 4.0, C); b.position.y = 0.85; g.add(b); const c = bx(1.8, 0.75, 2.1, G); c.position.set(0, 1.6, -0.2); g.add(c); [[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.3], [0.95, -1.3]].forEach(([x, z]) => wheel(x, z)); for (const s of [-1, 1]) { const l = bx(0.4, 0.2, 0.06, mat('#fff8d0', { emissive: '#fff0a0', emissiveIntensity: 0.6 }), 0); l.position.set(s * 0.6, 0.95, 2.01); g.add(l); } }
  else if (kind === 'bus') { const b = bx(2.4, 2.4, 8, C); b.position.y = 1.7; g.add(b); for (let i = -3; i <= 3; i++) { const w = bx(2.45, 0.8, 0.9, G, 0); w.position.set(0, 2.2, i * 1.1); g.add(w); } [[-1.1, 2.8], [1.1, 2.8], [-1.1, -2.8], [1.1, -2.8]].forEach(([x, z]) => wheel(x, z, 0.55)); }
  else if (kind === 'cart') { const b = bx(1.6, 0.6, 2.2, surface('planks', { color: '#8a5a32', tile: 0.6 })); b.position.y = 0.9; g.add(b); [[-0.9, 0], [0.9, 0]].forEach(([x, z]) => wheel(x, z, 0.6)); }
  else if (kind === 'boat') { const b = bx(1.8, 0.7, 4.2, surface('planks', { color: '#a06a3a', tile: 0.6 })); b.position.y = 0.35; g.add(b); const m = bx(0.12, 3, 0.12, mat('#6a4a2a')); m.position.set(0, 2, 0.3); g.add(m); const sail = bx(0.04, 2.2, 1.6, mat('#f4efe4'), 0); sail.position.set(0, 2.2, -0.5); g.add(sail); }
  else if (kind === 'bike') { const f = bx(0.08, 0.08, 1.2, C, 0); f.position.y = 0.7; g.add(f); [[0, 0.55], [0, -0.55]].forEach(([x, z]) => wheel(x, z, 0.36)); }
  return g;
}

// ---------------------------------------------------------------- furniture (sizes in the same scale as the characters, ~3.3 tall)
const WOOD = c => surface('wood', { color: c || '#a0703c', tile: 0.8 });
export function makeFurniture(kind, o = {}, R = Math.random) {
  const g = new THREE.Group(); g.name = kind; g.userData.label = kind; let w = 1, d = 1;
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  switch (kind) {
    case 'bed': { w = 2.4; d = 4.2; add(bx(2.4, 0.7, 4.2, WOOD(o.color)), 0, 0.35, 0); add(bx(2.2, 0.35, 3.9, mat('#f4f0e6')), 0, 0.87, 0.05); const q = add(bx(2.3, 0.18, 2.6, surface('fabric', { color: o.blanket || pick(['#5a8ad8', '#e07a6a', '#7ac08a', '#c08ad8'], R), tile: 0.5 })), 0, 1.06, 0.7); q.userData.soft = true; add(bx(1.4, 0.3, 0.7, mat('#ffffff')), 0, 1.15, -1.55).userData.soft = true; add(bx(2.4, 1.6, 0.25, WOOD(o.color)), 0, 0.8, -2.1); break; }
    case 'desk': { w = 2.6; d = 1.4; add(bx(2.6, 0.15, 1.4, WOOD(o.color)), 0, 1.45, 0); for (const [x, z] of [[-1.15, -0.55], [1.15, -0.55], [-1.15, 0.55], [1.15, 0.55]]) add(bx(0.15, 1.4, 0.15, WOOD(o.color)), x, 0.7, z); const dr = add(bx(0.9, 0.35, 1.2, WOOD('#8a5a32')), 0.75, 1.2, 0); dr.name = 'tiroir'; g.userData.top = 1.52; break; }
    case 'chair': { w = 1; d = 1; add(bx(1, 0.15, 1, WOOD(o.color)), 0, 0.95, 0); for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) add(bx(0.12, 0.9, 0.12, WOOD(o.color)), x, 0.45, z); add(bx(1, 1.1, 0.12, WOOD(o.color)), 0, 1.55, -0.45); g.userData.seat = 1.03; break; }
    case 'table': { w = 3; d = 2; add(bx(3, 0.15, 2, WOOD(o.color)), 0, 1.45, 0); for (const [x, z] of [[-1.35, -0.85], [1.35, -0.85], [-1.35, 0.85], [1.35, 0.85]]) add(bx(0.15, 1.4, 0.15, WOOD(o.color)), x, 0.7, z); g.userData.top = 1.52; break; }
    case 'sofa': { w = 3.4; d = 1.5; const c = surface('fabric', { color: o.color || pick(['#6a7ad8', '#c06a5a', '#5aa07a', '#d8a04a'], R), tile: 0.5 }); add(bx(3.4, 0.6, 1.5, c), 0, 0.5, 0); add(bx(3.0, 1.0, 0.4, c), 0, 1.2, -0.55); for (const s of [-1, 1]) add(bx(0.38, 0.9, 1.56, c), s * 1.6, 0.75, 0); g.userData.seat = 0.95; g.traverse(m => { m.userData.soft = true; }); break; }
    case 'wardrobe': { w = 2.2; d = 1.1; add(bx(2.2, 3.6, 1.1, WOOD(o.color)), 0, 1.8, 0); for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.name = s < 0 ? 'porte_g' : 'porte_d'; piv.position.set(s * 1.08, 0, 0.56); const dm = bx(1.06, 3.4, 0.08, WOOD('#8a5a32')); dm.position.set(-s * 0.53, 1.8, 0); piv.add(dm); g.add(piv); } break; }
    case 'shelf': { w = 2.4; d = 0.7; add(bx(2.4, 3.2, 0.7, WOOD(o.color)), 0, 1.6, -0.05); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const h = 0.5 + R() * 0.25; add(bx(0.22, h, 0.5, mat(pick(['#c04a3a', '#3a6ac0', '#e0b03a', '#4a9a5a', '#8a4ac0'], R)), 0), -0.95 + i * 0.3, 0.55 + r * 1.0 + h / 2, 0.15); } break; }
    case 'rug': { w = 3; d = 2.2; add(bx(3, 0.04, 2.2, surface('carpet', { color: o.color || '#c05a5a', tile: 0.6 }), 0), 0, 0.02, 0); g.userData.flat = true; break; }
    case 'lamp': { w = 0.8; d = 0.8; add(bx(0.12, 2.6, 0.12, mat('#3a3a3a')), 0, 1.3, 0); add(bx(0.8, 0.6, 0.8, mat('#fff1c4', { emissive: '#ffd27a', emissiveIntensity: 0.9 })), 0, 2.8, 0); const L = new THREE.PointLight('#ffd8a0', 6, 12, 1.6); L.position.y = 2.6; g.add(L); break; }
    case 'tv': { w = 2.4; d = 0.8; add(bx(2.4, 1.0, 0.8, WOOD('#5a3a22')), 0, 0.5, 0); add(bx(2.2, 1.3, 0.12, mat('#151820', { emissive: '#3050a0', emissiveIntensity: 0.6 })), 0, 1.7, 0); break; }
    case 'counter': { w = 4; d = 1.2; add(bx(4, 1.5, 1.2, WOOD(o.color)), 0, 0.75, 0); add(bx(4.1, 0.1, 1.3, mat('#e8e4dc')), 0, 1.55, 0); g.userData.top = 1.6; break; }
    case 'fridge': { w = 1.4; d = 1.3; add(bx(1.4, 3.3, 1.3, mat('#eef2f4')), 0, 1.65, 0); const piv = new THREE.Group(); piv.name = 'porte'; piv.position.set(0.7, 0, 0.66); const dm = bx(1.4, 3.1, 0.06, mat('#f6f8fa')); dm.position.set(-0.7, 1.7, 0); piv.add(dm); g.add(piv); break; }
    case 'board': { w = 4; d = 0.3; add(bx(4, 2, 0.1, mat('#2a4a3a')), 0, 2.4, 0); add(bx(4.2, 0.15, 0.3, WOOD()), 0, 1.35, 0.05); break; }
    case 'chest': { w = 1.6; d = 1; add(bx(1.6, 0.8, 1, WOOD('#8a5a2a')), 0, 0.4, 0); const piv = new THREE.Group(); piv.name = 'couvercle'; piv.position.set(0, 0.8, -0.5); const lid = bx(1.6, 0.25, 1, WOOD('#7a4a22')); lid.position.set(0, 0.12, 0.5); piv.add(lid); g.add(piv); break; }
    case 'console': { w = 2.4; d = 1.2; add(bx(2.4, 1.4, 1.2, mat('#3a4250')), 0, 0.7, 0); add(bx(2.2, 1.0, 0.1, mat('#0a1a2a', { emissive: '#2ad8ff', emissiveIntensity: 0.8 })), 0, 2.0, -0.4).rotation.x = -0.2; break; }
    case 'pod': { w = 1.8; d = 1.8; add(bx(1.8, 0.4, 1.8, mat('#3a4250')), 0, 0.2, 0); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3, 16, 1, true), new THREE.MeshLambertMaterial({ color: '#9ff0ff', transparent: true, opacity: 0.25, side: THREE.DoubleSide })); gl.position.y = 1.9; g.add(gl); break; }
    case 'crate': { w = 1.2; d = 1.2; add(bx(1.2, 1.2, 1.2, surface('planks', { color: '#b0824a', tile: 0.5 })), 0, 0.6, 0); g.userData.top = 1.2; break; }
    case 'barrel': { w = 1; d = 1; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.3, 12), WOOD('#8a5a2a')); b.position.y = 0.65; b.castShadow = true; g.add(b); break; }
    case 'armchair': { w = 1.8; d = 1.6; const c = surface('fabric', { color: o.color || '#a8445a', tile: 0.5 }); add(bx(1.8, 0.55, 1.5, c), 0, 0.62, 0.05); add(bx(1.8, 1.5, 0.35, c), 0, 1.35, -0.62);
      for (const s of [-1, 1]) add(bx(0.3, 0.6, 1.5, c), s * 0.78, 1.15, 0.05); for (const [x, z] of [[-0.75, -0.65], [0.75, -0.65], [-0.75, 0.65], [0.75, 0.65]]) add(bx(0.15, 0.35, 0.15, WOOD('#5a3a22')), x, 0.17, z);
      g.userData.seat = 1.03; break; }
    case 'bench': { w = 3; d = 1; add(bx(3, 0.15, 1, WOOD('#8a5a32')), 0, 0.95, 0); add(bx(3, 0.8, 0.12, WOOD('#8a5a32')), 0, 1.5, -0.45); for (const x of [-1.3, 1.3]) add(bx(0.15, 0.9, 0.9, mat('#3a3a3a')), x, 0.45, 0); g.userData.seat = 1.03; break; }
    case 'well': { w = 2.2; d = 2.2; const r = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.05, 1.1, 14, 1, true), surface('stone', { color: '#9a948a', tile: 0.8 })); r.material.side = THREE.DoubleSide; r.position.y = 0.55; r.castShadow = true; g.add(r); for (const s of [-1, 1]) add(bx(0.15, 2.2, 0.15, WOOD()), s * 0.9, 1.1, 0); add(bx(2.2, 0.5, 1.4, mat('#a04a3a')), 0, 2.4, 0); break; }
    case 'fence': { w = o.len || 4; d = 0.2; for (let i = 0; i <= Math.round(w / 1); i++) add(bx(0.15, 1.1, 0.15, WOOD('#c8b08a')), -w / 2 + i * (w / Math.round(w / 1)), 0.55, 0); for (const y of [0.4, 0.9]) add(bx(w, 0.12, 0.08, WOOD('#c8b08a'), 0), 0, y, 0); break; }
  }
  g.userData.size = [w, d];
  return g;
}

// ---------------------------------------------------------------- sets
export function buildSet(S, spec = {}) {
  const scene = S.scene, R = rng((spec.seed ?? 1) * 131 + 7), plan = new Plan();
  const out = { anchors: {}, ground: () => 0, plan, objects: {}, type: spec.type };
  const time = TIME[spec.time] || (spec.type === 'room' || spec.type === 'cave' || spec.type === 'lab' ? 'interior' : spec.type === 'underwater' ? 'underwater' : spec.type === 'void' ? 'mystery' : spec.type === 'future' ? 'dusk' : 'day');
  out.L = applyPreset(scene, time);
  const night = ['night', 'mystery', 'storm', 'danger', 'interior'].includes(time);
  const put = (obj, x, z, ry = 0) => { obj.position.set(x, out.ground(x, z), z); obj.rotation.y = ry; scene.add(obj); return obj; };
  const fn = SETS[spec.type || 'town'];
  if (!fn) throw new Error('décor inconnu : ' + spec.type + ' (dispo : ' + Object.keys(SETS).join(', ') + ')');
  fn({ S, scene, R, plan, out, put, night, spec });
  out.anchors.center = out.anchors.center || V(0, 0, 0);
  return out;
}

function houseRow(ctx, z, face, n, spacing, opts = {}) {
  const { scene, R, plan, out, put, night } = ctx;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing + (R() - 0.5) * 1.5, w = 5 + R() * 2.5, d = 5 + R() * 1.5;
    const h = makeHouse({ w, d, floors: 1 + ((R() * 2.4) | 0), wall: opts.walls ? pick(opts.walls, R) : undefined, roof: opts.roofs ? pick(opts.roofs, R) : undefined, night }, R);
    put(h, x, z, face > 0 ? 0 : Math.PI);
    plan.take(x, z, w + 0.4, d + 0.4, 'house');
    plan.keep(x, z + face * (d / 2 + 1.2), 1.8, 2.2); // door front
    out.anchors['door' + (out._d = (out._d ?? -1) + 1)] = V(x, 0, z + face * (d / 2 + 1.0));
    if (opts.shop && R() < 0.4) { const aw = bx(w * 0.8, 0.12, 1.4, mat(pick(['#d84a3a', '#2a8a5a', '#3a6ac0', '#e0a030'], R))); aw.position.set(x, 2.6, z + face * (d / 2 + 0.7)); scene.add(aw); }
  }
}
function scatterTrees(ctx, area, n, opts = {}) {
  const { R, plan, put } = ctx;
  for (let i = 0; i < n; i++) { const p = plan.place(R, area, 2.2, 2.2, 0.6); if (!p) continue; const t = makeTree(R); t.scale.setScalar(0.8 + R() * 0.5); put(t, p[0], p[1], R() * 6); }
}

// v4.1 village options (all off by default, so older stories keep the same layout):
//   cobble: true            cobbled main street and square
//   river: { z: -28, w: 6 } river across the village with a stone bridge on the main street (anchors bridge, river)
//   farHouse: { z: -46 }    last isolated house beyond the river, facing the village (anchors farhouse, farwindow)
//   bakery: true            the house nearest the square becomes a bakery: sign, awning, shutters "volet_g"/"volet_d"
//                           in object "boulangerie" (close/open with part), anchor bakery
//   postbox: [x, z]         yellow letter box on a post (object "boite_aux_lettres", anchor postbox)
//   lamps: true             street lamps along the street (lit at night)
function villageExtras(ctx) {
  const { scene, plan, out, put, night, spec } = ctx;
  const R = rng((spec.seed ?? 1) * 977 + 13);
  if (spec.cobble) {
    const sq = new THREE.Mesh(new THREE.PlaneGeometry(13, 12), surface('cobble', { color: '#b0a494', tile: 1.1 })); sq.rotation.x = -Math.PI / 2; sq.position.set(0, 0.025, 4); sq.receiveShadow = true; sq.userData.noDress = true; sq.userData.label = 'place'; scene.add(sq);
  }
  if (spec.lamps) for (let z = -20; z <= 20; z += 10) for (const s of [-1, 1]) { const l = makeLamp(night); put(l, s * 3.3, z + s * 2.5); l.userData.label = 'lampadaire'; }
  if (spec.river) {
    const zr = spec.river.z ?? -28, rw = spec.river.w ?? 6, bw = 4.6, bl = rw + 5, bh = 1.3;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(240, rw), surface('water', { color: '#3f86b8', tile: 3 }));
    water.material.transparent = true; water.material.opacity = 0.92; water.rotation.x = -Math.PI / 2; water.position.set(0, 0.06, zr); water.userData.noDress = true; water.userData.label = 'rivière'; scene.add(water);
    const tex = water.material.map; if (tex && ctx.S) (ctx.S.ticks = ctx.S.ticks || []).push(t => { tex.offset.x = t * 0.04; tex.offset.y = Math.sin(t * 0.6) * 0.02; });
    for (const s of [-1, 1]) { const bank = bx(240, 0.35, 0.6, surface('stone', { color: '#8e877a', tile: 0.9 }), 0); bank.position.set(0, 0.17, zr + s * (rw / 2 + 0.3)); bank.userData.noDress = true; bank.userData.label = 'berge'; scene.add(bank); }
    // stone bridge: two ramps and a flat deck, parapets on both sides
    const stone = surface('stone', { color: '#a49a8a', tile: 0.8 }), br = new THREE.Group(); br.userData.label = 'pont';
    const ramp = (zc, dir) => { const L = 2.5, m = bx(bw, 0.3, Math.hypot(L, bh), stone, 0.03); m.position.set(0, bh / 2, zc); m.rotation.x = dir * Math.atan2(bh, L); br.add(m); };
    const flat = bl - 5; const deck = bx(bw, 0.5, flat, stone, 0.04); deck.position.set(0, bh - 0.1, zr); br.add(deck);
    ramp(zr - flat / 2 - 1.25, -1); ramp(zr + flat / 2 + 1.25, 1);
    const arch = bx(bw - 0.4, bh - 0.2, flat - 1.2, mat('#5a564e'), 0); arch.position.set(0, (bh - 0.2) / 2 - 0.15, zr); br.add(arch);
    for (const s of [-1, 1]) { const par = bx(0.35, 0.7, flat + 0.4, stone, 0.03); par.position.set(s * (bw / 2 - 0.17), bh + 0.5, zr); br.add(par); }
    scene.add(br); br.traverse(m => { if (m.isMesh) m.userData.noDress = true; });
    plan.take(0, zr, 240, rw + 1.4); plan.keep(0, zr, bw + 1, bl + 2);
    const base = out.ground;
    out.ground = (x, z) => { if (Math.abs(x) < bw / 2) { const dz = Math.abs(z - zr); if (dz < flat / 2) return bh + 0.15; if (dz < flat / 2 + 2.5) return (bh + 0.15) * (1 - (dz - flat / 2) / 2.5); } return base(x, z); };
    out.anchors.bridge = V(0, 0, zr); out.anchors.river = V(-6, 0, zr);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(spec.cobble ? 5 : 4, 40), spec.cobble ? surface('cobble', { color: '#a89c8c', tile: 1.1 }) : surface('dirt', { color: '#b89060', tile: 1.5 }));
    p2.rotation.x = -Math.PI / 2; p2.position.set(0, 0.03, zr - 22); p2.userData.noDress = !!spec.cobble; scene.add(p2);
  }
  if (spec.farHouse) {
    const zf = spec.farHouse.z ?? -46, w = 6, d = 5;
    const h = makeHouse({ w, d, floors: 2, timber: true, wall: spec.farHouse.wall, roof: spec.farHouse.roof, night }, R); put(h, 0, zf, 0);
    h.userData.label = 'maison de Mamie Jo';
    plan.take(0, zf, w + 1, d + 1);
    // the open front window the thread goes through (warm light inside)
    const fy = 2.6, fx = 1.7, fz = zf + d / 2;
    const glow = bx(1.2, 1.0, 0.08, mat('#ffd9a0', { emissive: '#ffb35a', emissiveIntensity: night ? 1.4 : 0.5 }), 0); glow.position.set(fx, fy, fz + 0.02); scene.add(glow);
    for (const [ww, hh, ox, oy] of [[1.5, 0.15, 0, 0.58], [1.5, 0.15, 0, -0.58], [0.15, 1.3, 0.68, 0], [0.15, 1.3, -0.68, 0]]) { const f = bx(ww, hh, 0.2, WOOD('#f2ece0'), 0.02); f.position.set(fx + ox, fy + oy, fz + 0.08); f.userData.label = 'fenêtre'; scene.add(f); }
    const sill = bx(1.7, 0.12, 0.45, WOOD('#f2ece0'), 0.02); sill.position.set(fx, fy - 0.68, fz + 0.2); scene.add(sill);
    const fence = makeFurniture('fence', { len: 8 }); put(fence, 0, zf + d / 2 + 3.2, 0);
    out.anchors.farhouse = V(-1.2, 0, zf + d / 2 + 1.4); out.anchors.farwindow = V(fx, fy - 0.3, fz + 0.25);
    if (night) { const L = new THREE.PointLight('#ffb35a', 8, 10, 1.6); L.position.set(fx, fy, fz + 1.2); scene.add(L); }
  }
  if (spec.bakery && ctx.hs) {
    const b = ctx.hs.filter(o => o.side < 0).sort((a, c) => Math.abs(a.z - 4) - Math.abs(c.z - 4))[0];
    if (b) {
      const fx = b.x + b.d / 2, zc = b.z + 1.5, g = new THREE.Group(); g.userData.label = 'boulangerie';
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const x = cv.getContext('2d');
      x.fillStyle = '#5a2e1a'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#f6d98a'; x.font = 'bold 58px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BOULANGERIE', 256, 52);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshLambertMaterial({ map: tx })); sign.position.set(fx + 0.06, 3.15, zc); sign.rotation.y = Math.PI / 2; sign.userData.keepUV = true; sign.userData.noDetail = true; g.add(sign);
      const aw = bx(1.3, 0.12, 3.4, mat('#c84a3a'), 0.03); aw.position.set(fx + 0.65, 2.65, zc); aw.rotation.z = 0.25; g.add(aw);
      const win = bx(0.06, 1.3, 2.2, mat('#ffe2b0', { emissive: '#ffb35a', emissiveIntensity: night ? 1.2 : 0.35 }), 0); win.position.set(fx + 0.04, 1.65, zc); g.add(win);
      for (let i = 0; i < 4; i++) { const br = bx(0.3, 0.18, 0.5, mat('#d89a4a'), 0.02); br.position.set(fx + 0.15, 1.15, zc - 0.75 + i * 0.5); g.add(br); }
      // shutters: hinge on the outer edges, open flat against the wall; close = swing in front of the window
      for (const [nm, s] of [['volet_g', -1], ['volet_d', 1]]) {
        const piv = new THREE.Group(); piv.name = nm; piv.position.set(fx + 0.1, 1.65, zc + s * 1.15);
        const pan = bx(0.08, 1.4, 1.15, surface('planks', { color: '#3f7a5a', tile: 0.5 }), 0.02); pan.position.z = -s * 0.575; piv.add(pan);
        piv.rotation.y = -s * 3.0; piv.userData.wasOpen = piv.userData.openAtStart = true; g.add(piv);
      }
      scene.add(g); g.userData.dynamic = true; out.objects.boulangerie = g;
      out.anchors.bakery = V(fx + 2.3, 0, zc);
    }
  }
  if (spec.postbox) {
    const [px, pz] = spec.postbox, g = new THREE.Group(); g.userData.label = 'boîte aux lettres';
    const post = bx(0.16, 1.1, 0.16, mat('#4a4a52'), 0.02); post.position.y = 0.55; g.add(post);
    const box = bx(0.9, 1.0, 0.6, mat('#f2c230'), 0.04); box.position.y = 1.55; g.add(box);
    const slot = bx(0.5, 0.06, 0.04, mat('#2a2a2a'), 0); slot.position.set(0, 1.85, 0.31); g.add(slot);
    const lid = bx(0.96, 0.12, 0.66, mat('#2a4a9a'), 0.02); lid.position.y = 2.1; g.add(lid);
    put(g, px, pz, spec.postboxRot ?? 0); plan.take(px, pz, 1, 0.8); out.objects.boite_aux_lettres = g;
    out.anchors.postbox = V(px, 0, pz - 1.0);
  }
}

const SETS = {
  town(ctx) {
    const { scene, R, plan, out, put, night, spec } = ctx;
    ground(scene, 'grass', '#7cc85a', 200, 2);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 200), mat('#6a6c76')); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; road.userData.noDress = true; scene.add(road);
    for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 200), surface('tiles', { color: '#c8c2b8', tile: 0.8 })); sw.position.set(s * 5.6, 0.1, 0); sw.receiveShadow = true; sw.userData.noDress = true; scene.add(sw); }
    plan.keep(0, 0, 14, 200);
    // houses face the street from both sides (street along z), rotated so their front looks at x=0
    for (const side of [-1, 1]) {
      const n = spec.houses ?? 6;
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * 9 + (R() - 0.5) * 1.5, w = 5.5 + R() * 2, d = 5 + R() * 1.5, x = side * (7.2 + d / 2 + 0.6);
        const h = makeHouse({ w, d, floors: 1 + ((R() * 2.6) | 0), night }, R);
        put(h, x, z, -side * Math.PI / 2);
        plan.take(x, z, d + 0.4, w + 0.4);
        out.anchors['door' + (out._d = (out._d ?? -1) + 1)] = V(side * 6.3, 0, z);
        if (R() < 0.35) { const aw = bx(1.4, 0.12, w * 0.8, mat(pick(['#d84a3a', '#2a8a5a', '#3a6ac0', '#e0a030'], R))); aw.position.set(side * 7.0, 2.6, z); scene.add(aw); }
      }
    }
    for (let z = -40; z <= 40; z += 9) for (const s of [-1, 1]) { const l = makeLamp(night); put(l, s * 4.4, z + s * 2); }
    for (let i = 0; i < 6; i++) { const z = -30 + i * 12 + R() * 3, s = R() < 0.5 ? -1 : 1; const t = makeTree(R); t.scale.setScalar(0.75); put(t, s * 6.2, z); }
    const nc = spec.cars ?? 3; for (let i = 0; i < nc; i++) { const c = makeVehicle('car', pick(['#d84a3a', '#3a6ac0', '#f2c14e', '#e8e8e8', '#2a8a5a'], R)); put(c, (R() < 0.5 ? -1 : 1) * 2.6, -25 + i * 18 + R() * 4); out.objects['voiture' + i] = c; }
    out.anchors.street = V(0, 0, 0); out.anchors.center = V(0, 0, 0);
    out.crowdAreas = [[-7, -40, -4.6, 30], [4.6, -40, 7, 30]]; // sidewalks only
  },
  village(ctx) {
    const { scene, R, plan, out, put, night, spec } = ctx;
    ground(scene, 'grass', '#86c85e', 220, 2);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(spec.cobble ? 5 : 4, 120), spec.cobble ? surface('cobble', { color: '#a89c8c', tile: 1.1 }) : surface('dirt', { color: '#b89060', tile: 1.5 })); path.rotation.x = -Math.PI / 2; path.position.y = 0.02; path.receiveShadow = true; path.userData.noDress = !!spec.cobble; path.userData.label = 'rue'; scene.add(path);
    plan.keep(0, 0, 5, 120);
    for (const [cx, cz, cw, cd] of spec.clear || []) plan.take(cx, cz, cw, cd, 'libre');   // room kept for a big story prop
    for (const side of [-1, 1]) {
      for (let i = 0; i < (spec.houses ?? 4); i++) {
        const z = -18 + i * 12 + (R() - 0.5) * 3, w = 5 + R() * 2, d = 4.8 + R() * 1.4, x = side * (5 + d / 2 + R() * 3);
        if (!plan.free(x, z, d + 1, w + 1)) continue;
        const h = makeHouse({ w, d, floors: 1 + ((R() * 1.6) | 0), timber: true, night }, R); put(h, x, z, -side * Math.PI / 2); (ctx.hs = ctx.hs || []).push({ h, x, z, w, d, side });
        plan.take(x, z, d + 0.6, w + 0.6); plan.keep(x - side * (d / 2 + 1.2), z, 2.2, 1.8);
        out.anchors['door' + (out._d = (out._d ?? -1) + 1)] = V(x - side * (d / 2 + 1.0), 0, z);
        const fz = z + (w / 2 + 1.5) * (R() < 0.5 ? 1 : -1);   // R() drawn even without fences: same layout either way
        if (spec.fences !== false) { const f = makeFurniture('fence', { len: w + 1 }); put(f, x - side * (d / 2 + 2.2), fz, Math.PI / 2 * 0); }
      }
    }
    const houses = ctx.houses = [];
    const well = makeFurniture('well'); put(well, 3.4, 4); plan.take(3.4, 4, 2.4, 2.4);
    out.anchors.square = V(0, 0, 4); out.anchors.well = V(3.4, 0, 6);
    out.crowdAreas = [[-2, -20, 2, 20], [-6, 0, 6, 8]];
    scatterTrees(ctx, [-30, -40, 30, 40], spec.trees ?? 26);
    for (let i = 0; i < 6; i++) { const p = plan.place(R, [-12, -20, 12, 20], 1.2, 1.2); if (p) put(makeFurniture(R() < 0.5 ? 'crate' : 'barrel', {}, R), p[0], p[1], R() * 3); }
    out.anchors.center = V(0, 0, 0);
    villageExtras(ctx);
  },
  forest(ctx) {
    const { scene, R, out, spec } = ctx;
    const height = (x, z) => { const r = Math.hypot(x, z); return r < 10 ? 0 : (Math.sin(x * 0.05) + Math.cos(z * 0.04)) * 2 * Math.min(1, (r - 10) / 30); };
    out.ground = height;
    const T = makeTerrain({ size: 400, seg: 120, height, palette: PALETTES.forest || Object.values(PALETTES)[0] }); scene.add(T);
    const F = makeForest({ height, count: spec.trees ?? 340, area: 70, accept: (x, z) => Math.hypot(x, z) > 7 && Math.abs(x) > 2.5, seed: spec.seed ?? 3, snow: false }); scene.add(F);
    out.anchors.clearing = V(0, 0, 0); out.anchors.path = V(0, 0, -12);
    for (let i = 0; i < 12; i++) { const a = R() * 6.28, r = 6 + R() * 10; const m = new THREE.Group(); const st = bx(0.25, 0.5, 0.25, mat('#f2ecd8'), 0); st.position.y = 0.25; m.add(st); const cap = bx(0.7, 0.3, 0.7, mat(pick(['#d83a3a', '#c88a4a'], R)), 0.03); cap.position.y = 0.6; m.add(cap); m.position.set(Math.cos(a) * r, height(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r); scene.add(m); }
  },
  room(ctx) {
    const { scene, R, plan, out, spec } = ctx;
    const kind = spec.kind || 'bedroom', W = spec.w ?? 12, D = spec.d ?? 10, H = 5.2;
    const floorKind = { kitchen: 'tiles', lab: 'metal', shop: 'tiles', classroom: 'planks' }[kind] || 'planks';
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), surface(floorKind, { color: floorKind === 'tiles' ? '#d8d0c4' : floorKind === 'metal' ? '#8a929e' : '#b88a5a', tile: 1.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.label = 'sol'; scene.add(floor);
    const wallM = surface('plaster', { color: spec.wall || pick(['#f0e4d0', '#dfe8f0', '#f4dede', '#e4f0dc'], R), tile: 2 });
    const wall = (w, x, z, ry) => { const m = bx(w, H, 0.3, wallM, 0); m.position.set(x, H / 2, z); m.rotation.y = ry; m.userData.label = 'mur'; scene.add(m); return m; };
    // back wall with a real door opening on the right (camera usually looks from the open side, +z):
    // opening the door shows a dark corridor where something can wait
    const dx = W / 2 - 2.2, ow = 2.0, oh = 4.0;
    const lw = dx - ow / 2 + W / 2, rw = W / 2 - dx - ow / 2;
    wall(lw, -W / 2 + lw / 2, -D / 2, 0); wall(rw, W / 2 - rw / 2, -D / 2, 0);
    const lint = bx(ow, H - oh, 0.3, wallM, 0); lint.position.set(dx, oh + (H - oh) / 2, -D / 2); lint.userData.label = 'mur'; scene.add(lint);
    wall(D, -W / 2, 0, Math.PI / 2); wall(D, W / 2, 0, Math.PI / 2);
    { const cm = surface('plaster', { color: '#3a3430', tile: 2 }), CL = 5;
      const cf = bx(ow + 1.2, 0.1, CL, WOOD('#4a3626'), 0); cf.position.set(dx, -0.05, -D / 2 - CL / 2); scene.add(cf);
      for (const sx of [-1, 1]) { const cw = bx(0.3, H, CL, cm, 0); cw.position.set(dx + sx * (ow / 2 + 0.6), H / 2, -D / 2 - CL / 2); cw.userData.label = 'mur'; scene.add(cw); }
      const cb = bx(ow + 1.5, H, 0.3, cm, 0); cb.position.set(dx, H / 2, -D / 2 - CL); cb.userData.label = 'mur'; scene.add(cb);
      const cc = bx(ow + 1.5, 0.2, CL, cm, 0); cc.position.set(dx, oh + 0.1, -D / 2 - CL / 2); scene.add(cc);
      out.anchors.corridor = V(dx, 0, -D / 2 - 1.8); }
    const doorPiv = new THREE.Group(); doorPiv.name = 'porte'; doorPiv.position.set(dx + 0.95, 0, -D / 2 + 0.2);
    const door = bx(1.9, 3.8, 0.12, WOOD('#8a5a32')); door.position.set(-0.95, 1.9, 0); doorPiv.add(door); scene.add(doorPiv);
    const knob = bx(0.12, 0.12, 0.12, mat('#e0c060'), 0); knob.position.set(-1.7, 1.8, 0.1); doorPiv.add(knob);
    out.objects.porte = doorPiv; out.anchors.door = V(dx, 0, -D / 2 + 1.5);
    plan.take(0, -D / 2, W, 0.6); plan.keep(dx, -D / 2 + 1.6, 2.6, 3); // door swing + passage
    plan.keep(0, D / 2 - 1.5, W, 3); // open side toward the camera
    const win = bx(3, 2, 0.35, mat('#bfe6ff', { emissive: '#bfe6ff', emissiveIntensity: 0.5 }), 0.03); win.position.set(-W / 4, 3, -D / 2 + 0.02); scene.add(win);
    out.anchors.window = V(-W / 4, 0, -D / 2 + 1.5);
    const lamp = new THREE.PointLight('#ffe2b0', 22, 22, 1.4); lamp.position.set(0, H - 0.6, 0); lamp.castShadow = false; scene.add(lamp);
    const fur = { bedroom: ['bed', 'desk', 'chair', 'wardrobe', 'shelf', 'rug', 'lamp'], living: ['sofa', 'tv', 'rug', 'shelf', 'lamp', 'table'], kitchen: ['counter', 'fridge', 'table', 'chair', 'chair'], classroom: ['board', 'desk', 'desk', 'desk', 'desk', 'chair', 'chair', 'chair', 'chair'], shop: ['counter', 'shelf', 'shelf', 'crate', 'crate'], lab: ['console', 'console', 'pod', 'pod', 'table'] }[kind] || ['table', 'chair'];
    // big pieces against the walls (back to the wall), small ones free; never in kept zones
    for (const k of (spec.furniture || fur)) {
      const f = makeFurniture(k, {}, R), [fw, fd] = f.userData.size;
      let ok = null;
      if (f.userData.flat) { f.position.set(0, 0, 0.5); scene.add(f); out.objects[k] = f; continue; }
      for (let i = 0; i < 40 && !ok; i++) {
        const side = (R() * 3) | 0; // 0 back wall, 1 left, 2 right
        let x, z, ry;
        if (side === 0) { x = -W / 2 + fw / 2 + 0.4 + R() * (W - fw - 0.8); z = -D / 2 + fd / 2 + 0.25; ry = 0; }
        else { const s = side === 1 ? -1 : 1; z = -D / 2 + fw / 2 + 0.4 + R() * (D - fw - 3); x = s * (W / 2 - fd / 2 - 0.25); ry = -s * Math.PI / 2; }
        const [ew, ed] = ry ? [fd, fw] : [fw, fd];
        if (k === 'chair' || k === 'lamp' || k === 'crate' || k === 'table' || k === 'pod') { x = -W / 2 + 1.5 + R() * (W - 3); z = -D / 2 + 1.5 + R() * (D - 4); ry = R() < 0.5 ? 0 : Math.PI; }
        if (plan.free(x, z, ry && k !== 'chair' ? ed : ew, ry && k !== 'chair' ? ew : ed, 0.25)) { plan.take(x, z, ew, ed, k); ok = [x, z, ry]; }
      }
      if (!ok) continue; // nothing forced in: better an emptier room than an overlap
      f.position.set(ok[0], 0, ok[1]); f.rotation.y = ok[2]; scene.add(f);
      out.objects[k + (out.objects[k] ? '2' : '')] = f; out.anchors[k] = V(ok[0], 0, ok[1]);
    }
    out.anchors.center = V(0, 0, 1);
  },
  castle(ctx) {
    const { scene, R, plan, out, put } = ctx;
    ground(scene, 'grass', '#7ab85a', 260, 2);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), surface('cobble', { color: '#9a948e', tile: 1.6 })); court.rotation.x = -Math.PI / 2; court.position.y = 0.02; scene.add(court);
    const SM = surface('stone', { color: '#a8a29a', tile: 1.5 });
    const wallSeg = (len, x, z, ry) => { const w = bx(len, 7, 1.6, SM, 0.04); w.position.set(x, 3.5, z); w.rotation.y = ry; scene.add(w); for (let i = 0; i < len / 1.6; i++) { const c = bx(0.8, 0.9, 1.6, SM, 0.03); c.position.set(-len / 2 + 0.4 + i * 1.6, 7.45, 0); w.add(c); } };
    wallSeg(30, 0, -15, 0); wallSeg(30, -15, 0, Math.PI / 2); wallSeg(30, 15, 0, Math.PI / 2); wallSeg(11, -9.5, 15, 0); wallSeg(11, 9.5, 15, 0);
    for (const [x, z] of [[-15, -15], [15, -15], [-15, 15], [15, 15], [0, -15]]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, x === 0 ? 16 : 11, 14), SM); tw.position.set(x, (x === 0 ? 16 : 11) / 2, z); tw.castShadow = true; scene.add(tw);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3, 4, 14), mat(x === 0 ? '#3a5ac0' : '#b03a3a')); roof.position.set(x, (x === 0 ? 16 : 11) + 2, z); scene.add(roof);
      const flag = bx(0.08, 1, 1.4, mat('#f2c14e'), 0); flag.position.set(x, (x === 0 ? 16 : 11) + 5, z + 0.7); scene.add(flag);
    }
    const gate = new THREE.Group(); gate.name = 'porte'; gate.position.set(4, 0, 15); const gm = bx(8, 6, 0.4, surface('planks', { color: '#7a4a22', tile: 0.8 })); gm.position.set(-4, 3, 0); gate.add(gm); scene.add(gate);
    out.objects.porte = gate; out.anchors.gate = V(0, 0, 17); out.anchors.court = V(0, 0, 0); out.anchors.tower = V(0, 0, -12);
    plan.take(0, 0, 32, 32); scatterTrees(ctx, [-60, -60, 60, 60], 30);
    out.anchors.center = V(0, 0, 0);
  },
  beach(ctx) {
    const { scene, R, out, put, spec } = ctx;
    ground(scene, 'sand', '#f0dca8', 260, 2).position.z = -60;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), surface('water', { color: '#3a9ad0', tile: 4 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, 160); sea.userData.dynamic = true; scene.add(sea); out.objects.mer = sea;
    (ctx.S.ticks = ctx.S.ticks || []).push(t => { sea.material.map && (sea.material.map.offset.set(t * 0.01, t * 0.02)); sea.position.y = 0.05 + Math.sin(t * 0.8) * 0.04; });
    for (let i = 0; i < (spec.palms ?? 7); i++) {
      const g = new THREE.Group(); const h = 5 + R() * 2; for (let k = 0; k < 6; k++) { const s = bx(0.5, h / 6, 0.5, WOOD('#a07a4a'), 0.02); s.position.set(k * 0.1, h / 12 + k * h / 6, 0); g.add(s); }
      for (let k = 0; k < 6; k++) { const lf = bx(2.6, 0.08, 0.7, mat('#3aa04a')); lf.position.set(0.6 + Math.cos(k) * 1.2, h, Math.sin(k) * 1.2); lf.rotation.set(0.2, -k, -0.35); g.add(lf); }
      put(g, -20 + R() * 40, -6 - R() * 20, R() * 6);
    }
    const boat = makeVehicle('boat'); put(boat, 6, 22, 0.6); out.objects.bateau = boat;
    out.anchors.shore = V(0, 0, 4); out.anchors.sea = V(0, 0, 24); out.anchors.center = V(0, 0, 0);
  },
  mountain(ctx) {
    const { scene, out, spec } = ctx;
    const height = (x, z) => { const r = Math.hypot(x, z); if (r < 8) return 0; return Math.max(0, (r - 8) * 0.35) + Math.abs(Math.sin(x * 0.03) * Math.cos(z * 0.025)) * 24 * Math.min(1, (r - 8) / 60); };
    out.ground = height;
    scene.add(makeTerrain({ size: 600, seg: 160, height, palette: spec.snow ? PALETTES.frozen : PALETTES.meadow }));
    scene.add(makeForest({ height, count: spec.trees ?? 200, area: 160, accept: (x, z) => Math.hypot(x, z) > 9 && height(x, z) < 22, seed: spec.seed ?? 4, snow: !!spec.snow }));
    out.anchors.trail = V(0, 0, 0); out.anchors.peak = V(60, height(60, -60), -60); out.anchors.center = V(0, 0, 0);
  },
  cave(ctx) {
    const { scene, R, out } = ctx;
    const rock = surface('stone', { color: '#5a5560', tile: 2 });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(16, 18, 12), rock); shell.material.side = THREE.BackSide; shell.scale.set(1.3, 0.5, 1); shell.position.y = 3; scene.add(shell);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), surface('dirt', { color: '#6a5a4a', tile: 1.5 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    for (let i = 0; i < 26; i++) { const st = new THREE.Mesh(new THREE.ConeGeometry(0.3 + R() * 0.4, 1.5 + R() * 2.5, 6), rock); st.rotation.x = Math.PI; st.position.set((R() - 0.5) * 30, 9.5 - R() * 1.5, (R() - 0.5) * 22); scene.add(st); }
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.4 + R() * 0.5), mat('#9a7aff', { emissive: '#7a4aff', emissiveIntensity: 1.6 })); c.position.set(-6 + R() * 12, 0.4, -6 - R() * 5); c.scale.y = 1.8; scene.add(c); }
    const glow = new THREE.PointLight('#a080ff', 30, 25, 1.5); glow.position.set(0, 2, -8); scene.add(glow);
    const torch = new THREE.PointLight('#ffa040', 25, 20, 1.5); torch.position.set(4, 3, 4); scene.add(torch);
    const secret = bx(4, 5, 0.8, rock, 0.03); secret.name = 'passage_secret'; secret.position.set(-8, 2.5, -10); scene.add(secret); out.objects.passage = secret;
    out.anchors.entrance = V(0, 0, 8); out.anchors.crystal = V(0, 0, -5); out.anchors.secret = V(-8, 0, -8.5); out.anchors.center = V(0, 0, 0);
  },
  lab(ctx) { ctx.spec.kind = 'lab'; SETS.room(ctx); },
  fantasy(ctx) {
    const { scene, R, out, put } = ctx;
    ground(scene, 'grass', '#8ad87a', 220, 2);
    for (let i = 0; i < 14; i++) { const g = new THREE.Group(); const h = 3 + R() * 6; const st = bx(0.8 + h * 0.08, h, 0.8 + h * 0.08, mat('#f4ecd8'), 0.03); st.position.y = h / 2; g.add(st); const cap = new THREE.Mesh(new THREE.SphereGeometry(1.5 + h * 0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(pick(['#e04a7a', '#7a4ae0', '#40c0e0', '#f0a030'], R))); cap.position.y = h; cap.castShadow = true; g.add(cap); put(g, (R() - 0.5) * 60, -8 - R() * 40, 0); }
    for (let i = 0; i < 5; i++) { const g = new THREE.Group(); const rk = bx(6, 2.5, 5, surface('stone', { color: '#8a7a6a', tile: 1.2 })); g.add(rk); const top = bx(6.2, 0.5, 5.2, surface('grass', { color: '#7ad85a', tile: 1 })); top.position.y = 1.4; g.add(top); g.position.set((R() - 0.5) * 70, 12 + R() * 14, -30 - R() * 40); g.userData.dynamic = true; scene.add(g); const by = g.position.y; (ctx.S.ticks = ctx.S.ticks || []).push(t => { g.position.y = by + Math.sin(t * 0.6 + i) * 0.4; }); }
    out.anchors.center = V(0, 0, 0); out.anchors.glade = V(0, 0, -4);
  },
  miniature(ctx) {
    // a tabletop world: the characters are tiny next to everyday objects (scale ~ x8)
    const { scene, R, out, put } = ctx;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), surface('wood', { color: '#b88a5a', tile: 12 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; top.userData.noDress = true; scene.add(top);
    const book = bx(16, 3, 22, mat('#3a6ac0')); book.position.set(-14, 1.5, -18); scene.add(book);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(5, 4.4, 10, 24), mat('#f4f4f0')); cup.position.set(12, 5, -16); cup.castShadow = true; scene.add(cup);
    const pencil = bx(1.4, 1.4, 30, mat('#f2c14e')); pencil.position.set(4, 0.7, -6); pencil.rotation.y = 0.5; scene.add(pencil);
    out.anchors.center = V(0, 0, 0); out.anchors.book = V(-14, 3, -18);
  },
};
SETS.underwater = (ctx) => {
  const { scene, R, out, spec } = ctx;
  ground(scene, 'sand', '#d8c89a', 200, 2);
  for (let i = 0; i < 60; i++) { const h = 1 + R() * 4, g = new THREE.Group(); for (let k = 0; k < 4; k++) { const b = bx(0.18, h / 4, 0.18, mat(pick(['#2a8a5a', '#3aa86a', '#5ac07a'], R)), 0); b.position.set(Math.sin(k) * 0.1, h / 8 + k * h / 4, 0); g.add(b); } g.position.set((R() - 0.5) * 60, 0, -R() * 50 + 8); g.userData.foliage = true; scene.add(g); }
  for (let i = 0; i < 14; i++) { const c = bx(0.6 + R() * 1.4, 0.5 + R(), 0.6 + R() * 1.4, mat(pick(['#e86a7a', '#f0a04a', '#a05ae0', '#f4e0a0'], R))); c.position.set((R() - 0.5) * 40, 0.4, -R() * 30); scene.add(c); }
  const caust = new THREE.PointLight('#9ff0ff', 20, 40, 1.2); caust.position.set(0, 18, 0); scene.add(caust);
  (ctx.S.ticks = ctx.S.ticks || []).push(t => { caust.position.x = Math.sin(t * 0.7) * 6; caust.intensity = 18 + Math.sin(t * 2.3) * 4; });
  out.anchors.center = V(0, 0, 0); out.anchors.reef = V(0, 0, -10); out.swim = true;
};
SETS.void = (ctx) => { // a parallel dimension: dark violet space, floating blocks, glowing grid
  const { scene, R, out } = ctx;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), mat('#1a0a2a', { emissive: '#2a0a4a', emissiveIntensity: 0.4 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const grid = new THREE.GridHelper(200, 100, '#b06aff', '#5a2a8a'); grid.position.y = 0.02; grid.userData.qcIgnore = true; scene.add(grid);
  for (let i = 0; i < 40; i++) { const b = bx(1 + R() * 3, 1 + R() * 3, 1 + R() * 3, mat(pick(['#3a1a5a', '#5a2a8a', '#2a3a7a'], R), { emissive: '#3a0a6a', emissiveIntensity: 0.3 })); const y = 3 + R() * 20; b.position.set((R() - 0.5) * 80, y, -10 - R() * 60); b.userData.dynamic = true; scene.add(b); const by = y; (ctx.S.ticks = ctx.S.ticks || []).push(t => { b.position.y = by + Math.sin(t * 0.5 + i) * 0.6; b.rotation.y = t * 0.1 + i; }); }
  out.anchors.center = V(0, 0, 0);
};
SETS.future = (ctx) => { // futuristic city: towers with neon bands, flying cars
  const { scene, R, plan, out, put } = ctx;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), surface('metal', { color: '#5a6270', tile: 3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; fl.userData.noDress = true; scene.add(fl);
  plan.keep(0, 0, 10, 200);
  for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, z = -60 + Math.floor(i / 2) * 10, h = 12 + R() * 40, w = 5 + R() * 4; const tw = bx(w, h, w, mat(pick(['#2a3040', '#3a4458', '#1e2430'], R))); tw.position.set(side * (9 + w / 2 + R() * 6), h / 2, z); scene.add(tw);
    for (let k = 1; k < h / 4; k++) { const band = bx(w + 0.05, 0.2, w + 0.05, mat(pick(['#2ad8ff', '#ff3ad8', '#7aff5a'], R), { emissive: '#ffffff', emissiveIntensity: 0.0 }), 0); band.material = new THREE.MeshBasicMaterial({ color: pick(['#2ad8ff', '#ff3ad8', '#9aff6a'], R) }); band.position.set(tw.position.x, k * 4, z); scene.add(band); } }
  for (let i = 0; i < 6; i++) { const c = makeVehicle('car', pick(['#e0e4ea', '#2ad8ff', '#ff3ad8'], R)); c.traverse(m => { if (m.name === 'roue') m.visible = false; }); const y = 8 + i * 3, z0 = -80 + R() * 40, sp = 8 + R() * 10, x = (R() - 0.5) * 8; c.position.set(x, y, z0); c.userData.dynamic = true; scene.add(c); (ctx.S.ticks = ctx.S.ticks || []).push(t => { c.position.z = z0 + ((t * sp) % 160); c.position.y = y + Math.sin(t + i) * 0.3; }); }
  out.anchors.center = V(0, 0, 0); out.anchors.plaza = V(0, 0, -10);
};
export const SET_TYPES = Object.keys(SETS);
