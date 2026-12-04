// v4: animals and creatures in the same block style, one modular builder.
//   const rex = makeCreature('dog', { color: '#c98a4a', size: 1, seed: 2 });
//   scene.add(rex.root);  each frame: rex.pose({ t, dist | walk | run, action: 'sit'|'lie'|'sleep'|'fly'|'swim'|'attack'|'roar'|'eat'|'jump', au, mood: 'happy'|'angry'|'scared'|'sad', lookAt })
// Kinds: dog, cat, wolf, fox, rabbit, bear, horse, deer, cow, pig, bird, owl, fish, shark, whale, dragon, monster, giant (giant/monster
// are big block people: makeChar scaled). size scales everything around the feet: contacts with the ground are kept.
import * as THREE from 'three';
import { mat, rng, makeChar } from './base.js';
import { blockGeo, addOutline } from './style.js';
import { makeMoon } from './knit.js';

const K = {
  //       body [w,h,l]       legH  head [w,h,l]     snout       ear: type       tail: [len, up]  extras
  dog: { body: [0.7, 0.6, 1.2], leg: 0.55, head: [0.62, 0.58, 0.62], snout: [0.3, 0.25, 0.32], ear: 'floppy', tail: [0.55, 0.6], color: '#c98a4a', belly: '#f0dcc0' },
  wolf: { body: [0.75, 0.65, 1.35], leg: 0.65, head: [0.6, 0.55, 0.6], snout: [0.3, 0.24, 0.4], ear: 'pointy', tail: [0.7, 0.1], color: '#7a7e86', belly: '#d8d8d8' },
  fox: { body: [0.55, 0.5, 1.0], leg: 0.45, head: [0.52, 0.48, 0.5], snout: [0.24, 0.2, 0.34], ear: 'pointy', tail: [0.8, 0.25], color: '#e0762a', belly: '#fff4e6', tailTip: '#ffffff' },
  cat: { body: [0.5, 0.48, 0.95], leg: 0.42, head: [0.55, 0.5, 0.5], snout: [0.2, 0.14, 0.12], ear: 'pointy', tail: [0.75, 1.1], color: '#8a8a8a', belly: '#e8e8e8', whiskers: true },
  rabbit: { body: [0.5, 0.5, 0.7], leg: 0.25, head: [0.48, 0.45, 0.48], snout: [0.18, 0.14, 0.1], ear: 'long', tail: [0.12, 0.6], color: '#f2f0ea', belly: '#ffffff', hop: true },
  bear: { body: [1.2, 1.0, 1.7], leg: 0.75, head: [0.85, 0.8, 0.8], snout: [0.4, 0.32, 0.32], ear: 'round', tail: [0.15, 0.3], color: '#6a4426', belly: '#8a6040' },
  horse: { body: [0.85, 0.95, 2.0], leg: 1.35, head: [0.5, 0.6, 0.95], snout: [0.42, 0.42, 0.3], ear: 'pointy', tail: [1.0, -0.6], color: '#8a5a32', belly: '#8a5a32', neck: 1.0, mane: '#3a2414', hoof: '#2a2420' },
  deer: { body: [0.65, 0.75, 1.5], leg: 1.15, head: [0.45, 0.5, 0.7], snout: [0.3, 0.3, 0.22], ear: 'pointy', tail: [0.2, 0.8], color: '#b07a44', belly: '#f0e0c8', neck: 0.7, antlers: true, hoof: '#2a2420' },
  cow: { body: [1.1, 1.0, 2.0], leg: 0.95, head: [0.7, 0.7, 0.75], snout: [0.55, 0.38, 0.22], ear: 'side', tail: [0.9, -0.8], color: '#f4f4f0', belly: '#f4f4f0', spots: '#2a2a2a', horns: '#e8e0c8', hoof: '#2a2420' },
  pig: { body: [0.85, 0.75, 1.3], leg: 0.4, head: [0.65, 0.6, 0.55], snout: [0.36, 0.3, 0.14], ear: 'side', tail: [0.18, 0.8], color: '#f2a6b0', belly: '#f2a6b0' },
  bird: { biped: true, body: [0.45, 0.45, 0.6], leg: 0.25, head: [0.38, 0.36, 0.38], beak: '#f2b23a', wings: 0.7, tail: [0.3, 0.2], color: '#4a7ae0', belly: '#ffe9b0' },
  owl: { biped: true, body: [0.6, 0.7, 0.55], leg: 0.18, head: [0.6, 0.5, 0.5], beak: '#d8a03a', wings: 0.6, tail: [0.2, -0.2], color: '#8a6a48', belly: '#e8d8b8', ear: 'tuft', bigEyes: true },
  fish: { swim: true, body: [0.3, 0.5, 0.9], head: [0.3, 0.42, 0.25], fin: 0.35, color: '#f28a2a', belly: '#ffffff', stripes: '#ffffff' },
  shark: { swim: true, body: [0.8, 0.9, 3.0], head: [0.7, 0.7, 0.8], fin: 0.9, dorsal: 0.7, color: '#6a7a8a', belly: '#e8eef2' },
  whale: { swim: true, body: [2.4, 2.2, 7.0], head: [2.2, 2.0, 1.8], fin: 1.8, color: '#3a5a8a', belly: '#c8d8e8' },
  dragon: { body: [1.4, 1.2, 2.6], leg: 1.0, head: [0.9, 0.8, 1.1], snout: [0.6, 0.45, 0.6], ear: 'horns', tail: [2.4, 0.1], color: '#3aa86a', belly: '#e8d88a', wings: 2.6, spikes: '#e8d88a', neck: 0.9 },
};

const face = (kind, o) => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = o.color; g.fillRect(0, 0, 64, 64);
  const big = K[kind].bigEyes, ey = 24, ex = big ? 15 : 13, r = big ? 11 : 7;
  for (const x of [32 - ex, 32 + ex]) {
    if (o.eye === 'closed') { g.strokeStyle = '#1a1410'; g.lineWidth = 4; g.beginPath(); g.arc(x, ey, 6, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); continue; }
    g.fillStyle = '#ffffff'; g.fillRect(x - r, ey - r, r * 2, r * 2);
    g.fillStyle = o.eye === 'angry' ? '#c02a1a' : '#1a1410'; const pr = big ? 7 : 5; g.fillRect(x - pr + (o.lx || 0) * 2, ey - pr + 1, pr * 2, pr * 2);
    g.fillStyle = '#ffffff'; g.fillRect(x - pr + 1, ey - pr + 1, 3, 3);
    if (o.eye === 'angry') { g.fillStyle = '#1a1410'; g.save(); g.translate(x, ey - r - 3); g.rotate(x < 32 ? 0.4 : -0.4); g.fillRect(-9, -2, 18, 4); g.restore(); }
    if (o.eye === 'sad') { g.fillStyle = '#1a1410'; g.save(); g.translate(x, ey - r - 3); g.rotate(x < 32 ? -0.35 : 0.35); g.fillRect(-8, -2, 16, 3); g.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
};

function bx(w, h, d, m, outline = true) {
  const mesh = new THREE.Mesh(blockGeo(w, h, d), m); mesh.castShadow = true; mesh.receiveShadow = true;
  if (outline) addOutline(mesh, w, h, d, 0.05);
  return mesh;
}

export function makeCreature(kind = 'dog', opts = {}) {
  if (kind === 'giant' || kind === 'monster') return makeBigFolk(kind, opts);
  if (kind === 'moon') return makeMoon(opts);   // sphere with a face, no limbs
  const D = K[kind]; if (!D) throw new Error('créature inconnue : ' + kind);
  const R = rng((opts.seed ?? 1) * 97 + kind.length);
  const color = opts.color || D.color, belly = opts.belly || D.belly;
  const M = mat(color), MB = mat(belly), DARK = mat('#1a1410');
  const root = new THREE.Group(); root.name = opts.name || kind;
  const body = new THREE.Group(); root.add(body);
  const [bw, bh, bl] = D.body, legH = D.leg || 0;
  const hipY = D.swim ? 0 : legH + bh / 2;
  body.position.y = hipY;
  const torso = bx(bw, bh, bl, M); body.add(torso);
  if (!D.swim && !D.biped) { const bel = bx(bw * 0.8, 0.06, bl * 0.8, MB, false); bel.position.y = -bh / 2 - 0.01; body.add(bel); }
  if (D.spots) for (let i = 0; i < 5; i++) { const sp = bx(0.02, bh * (0.3 + R() * 0.3), bl * (0.12 + R() * 0.15), mat(D.spots), false); sp.position.set((R() < 0.5 ? -1 : 1) * (bw / 2 + 0.005), (R() - 0.5) * bh * 0.4, (R() - 0.5) * bl * 0.7); body.add(sp); }
  if (D.stripes) for (let i = -1; i <= 1; i += 2) { const st = bx(bw + 0.02, bh * 0.9, 0.08, mat(D.stripes), false); st.position.z = i * bl * 0.15; body.add(st); }
  if (D.spikes) for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 4), mat(D.spikes)); sp.position.set(0, bh / 2 + 0.15, bl * (0.35 - i * 0.18)); body.add(sp); }
  // neck + head
  const neck = new THREE.Group(); neck.position.set(0, D.neck ? bh * 0.3 : bh * 0.15, bl / 2 - (D.swim ? 0 : 0.05)); body.add(neck);
  if (D.neck) { const nk = bx(bw * 0.5, D.neck, bw * 0.5, M); nk.position.set(0, D.neck / 2, 0.1); nk.rotation.x = 0.45; neck.add(nk); }
  const headG = new THREE.Group(); headG.position.set(0, D.neck ? D.neck * 0.9 : D.swim ? 0 : bh * 0.25, D.neck ? 0.45 : D.head[2] / 2); neck.add(headG);
  const [hw, hh, hl] = D.head;
  const faceM = new THREE.MeshLambertMaterial({ map: face(kind, { color, eye: 'open' }) });
  const headMats = [M, M, M, M, faceM, M];
  const head = new THREE.Mesh(blockGeo(hw, hh, hl), D.swim ? M : headMats); head.castShadow = true; addOutline(head, hw, hh, hl, 0.05); headG.add(head);
  if (D.swim) { for (const s of [-1, 1]) { const e = bx(0.04, 0.14, 0.14, mat('#ffffff'), false); e.position.set(s * hw / 2, hh * 0.15, hl * 0.1); headG.add(e); const pu = bx(0.05, 0.08, 0.08, DARK, false); pu.position.set(s * (hw / 2 + 0.01), hh * 0.15, hl * 0.12); headG.add(pu); } }
  let jaw = null;
  if (D.snout) { const sn = bx(...D.snout, kind === 'pig' ? mat('#f7b8c0') : MB); sn.position.set(0, -hh * 0.18, hl / 2 + D.snout[2] / 2 - 0.02); headG.add(sn);
    const nose = bx(D.snout[0] * 0.45, D.snout[1] * 0.35, 0.05, DARK, false); nose.position.set(0, sn.position.y + D.snout[1] * 0.3, sn.position.z + D.snout[2] / 2); headG.add(nose);
    jaw = bx(D.snout[0] * 0.9, D.snout[1] * 0.35, D.snout[2] * 0.9, mat('#b04a4a'), false); jaw.position.set(0, sn.position.y - D.snout[1] * 0.5, sn.position.z); jaw.visible = false; headG.add(jaw); }
  if (D.beak) { const bk = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.22, hl * 0.6, 4), mat(D.beak)); bk.rotation.x = Math.PI / 2; bk.position.set(0, -hh * 0.1, hl / 2 + hl * 0.25); headG.add(bk); }
  if (D.whiskers) for (const s of [-1, 1]) for (const dy of [0, 0.05]) { const w = bx(0.3, 0.012, 0.012, mat('#ffffff'), false); w.position.set(s * 0.2, -hh * 0.2 + dy, hl / 2 + 0.02); w.rotation.z = s * (dy ? -0.15 : 0.1); headG.add(w); }
  const ears = [];
  if (D.ear) for (const s of [-1, 1]) {
    let e;
    if (D.ear === 'pointy' || D.ear === 'tuft') { e = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.17, hh * 0.45, 4), M); e.position.set(s * hw * 0.3, hh / 2 + hh * 0.18, -hl * 0.1); }
    else if (D.ear === 'floppy') { e = bx(0.12, hh * 0.6, hl * 0.4, mat('#' + new THREE.Color(color).multiplyScalar(0.7).getHexString())); e.position.set(s * (hw / 2 + 0.05), hh * 0.05, -hl * 0.05); }
    else if (D.ear === 'long') { e = bx(0.12, hh * 1.1, 0.08, M); e.position.set(s * hw * 0.22, hh / 2 + hh * 0.5, -hl * 0.1); }
    else if (D.ear === 'round') { e = bx(hw * 0.25, hh * 0.25, 0.1, M); e.position.set(s * hw * 0.35, hh / 2 + 0.08, -hl * 0.1); }
    else if (D.ear === 'side') { e = bx(0.25, 0.08, 0.2, M); e.position.set(s * (hw / 2 + 0.12), hh * 0.2, -hl * 0.1); }
    else if (D.ear === 'horns') { e = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 5), mat(D.spikes || '#e8e0c8')); e.position.set(s * hw * 0.3, hh / 2 + 0.2, -hl * 0.3); e.rotation.x = -0.6; }
    headG.add(e); ears.push(e);
  }
  if (D.horns) for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 5), mat(D.horns)); h.position.set(s * hw * 0.45, hh / 2 + 0.05, -hl * 0.1); h.rotation.z = -s * 0.8; headG.add(h); }
  if (D.antlers) for (const s of [-1, 1]) { const a = bx(0.06, 0.6, 0.06, mat('#d8c8a0'), false); a.position.set(s * 0.18, hh / 2 + 0.3, -0.1); a.rotation.z = -s * 0.35; headG.add(a); const b = bx(0.05, 0.3, 0.05, mat('#d8c8a0'), false); b.position.set(s * 0.32, hh / 2 + 0.45, 0.05); b.rotation.x = 0.5; headG.add(b); }
  if (D.mane) { const mn = bx(0.14, D.neck + 0.2, 0.5, mat(D.mane)); mn.position.set(0, D.neck * 0.6, -0.15); mn.rotation.x = 0.45; neck.add(mn); }
  // legs
  const legs = [];
  if (!D.swim) {
    const pos = D.biped ? [[-bw * 0.22, 0], [bw * 0.22, 0]] : [[-bw * 0.3, bl * 0.35], [bw * 0.3, bl * 0.35], [-bw * 0.3, -bl * 0.35], [bw * 0.3, -bl * 0.35]];
    for (const [x, z] of pos) {
      const g = new THREE.Group(); g.position.set(x, -bh / 2 + 0.05, z); body.add(g);
      const lw = D.biped ? 0.06 : Math.max(0.14, bw * 0.24);
      const l = bx(lw, legH + 0.05, lw, D.biped ? mat(D.beak) : M); l.position.y = -(legH + 0.05) / 2; g.add(l);
      if (D.hoof) { const h = bx(lw * 1.05, 0.12, lw * 1.05, mat(D.hoof), false); h.position.y = -legH + 0.02; g.add(h); }
      legs.push(g);
    }
  }
  // tail
  const tailG = new THREE.Group(); tailG.position.set(0, D.swim ? 0 : bh * 0.25, -bl / 2); body.add(tailG);
  if (D.swim) { const f = new THREE.Mesh(new THREE.ConeGeometry(D.fin * 0.7, D.fin, 4), M); f.rotation.x = -Math.PI / 2; f.scale.set(0.25, 1, 1); f.position.z = -D.fin / 2; tailG.add(f);
    if (D.dorsal) { const d = new THREE.Mesh(new THREE.ConeGeometry(D.dorsal * 0.4, D.dorsal, 4), M); d.position.set(0, bh / 2 + D.dorsal / 2 - 0.05, 0.2); d.scale.z = 0.3; body.add(d); } }
  else if (D.tail) { const [len, up] = D.tail; const tl = bx(Math.min(0.18, bw * 0.25), Math.min(0.18, bw * 0.25), len, M); tl.position.z = -len / 2; tailG.add(tl); tailG.rotation.x = -up;
    if (D.tailTip) { const tip = bx(0.2, 0.2, 0.2, mat(D.tailTip), false); tip.position.z = -len; tailG.add(tip); } }
  // wings
  const wings = [];
  if (D.wings) for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * bw / 2, bh * 0.3, 0.05); body.add(g);
    const w = bx(D.wings, 0.05, D.biped ? bl * 0.8 : bl * 0.7, D.biped ? M : mat('#' + new THREE.Color(color).multiplyScalar(0.8).getHexString())); w.position.x = s * D.wings / 2; g.add(w);
    wings.push(g);
  }
  const size = opts.size ?? 1; root.scale.setScalar(size);
  const cr = {
    root, body, neck, headG, legs, wings, tailG, ears, jaw, kind, D, faceM, color, creature: true,
    eyeHeight: (hipY + (D.neck || 0) + hh) , _last: '',
    pose(p = {}) { poseCreature(this, p); },
  };
  root.userData.creature = cr; root.userData.label = opts.name || kind;
  return cr;
}

const sst = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const _v = new THREE.Vector3();
function poseCreature(c, p) {
  const { D, body, neck, headG, legs, wings, tailG, ears } = c;
  const t = p.t || 0, act = p.action, u = p.au ?? 0.5; c._act = act || (p.fly ? 'fly' : null);
  const hipY = D.swim ? 0 : D.leg + D.body[1] / 2;
  body.position.y = hipY; body.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); headG.rotation.set(0, 0, 0);
  legs.forEach(l => l.rotation.set(0, 0, 0)); wings.forEach(w => w.rotation.set(0, 0, 0));
  tailG.rotation.set(-(D.tail ? D.tail[1] : 0), 0, 0); if (c.jaw) c.jaw.visible = false;
  const mood = p.mood || 'neutral';
  const moving = p.dist !== undefined || p.walk || p.run;
  // gait: distance-driven so paws never slide (one cycle = ~2.6 leg lengths)
  if (moving && !D.swim && act !== 'fly') {
    const run = !!p.run, cyc = (D.leg || 0.4) * (run ? 4.2 : 2.6);
    const ph = p.dist !== undefined ? p.dist / cyc * Math.PI * 2 : t * (p.run || p.walk) * Math.PI * 2;
    const a = run ? 0.75 : 0.45, s = Math.sin(ph);
    if (D.biped) { legs[0].rotation.x = s * a; legs[1].rotation.x = -s * a; body.position.y += Math.abs(Math.cos(ph)) * 0.04; }
    else if (D.hop) { const k = Math.max(0, Math.sin(ph)); body.position.y += k * 0.35; legs.forEach((l, i) => l.rotation.x = (i < 2 ? -1 : 1) * k * 0.6); body.rotation.x = -k * 0.15; }
    else { legs[0].rotation.x = s * a; legs[3].rotation.x = s * a; legs[1].rotation.x = -s * a; legs[2].rotation.x = -s * a; // diagonal pairs
      body.position.y += Math.abs(Math.cos(ph)) * (run ? 0.1 : 0.04); body.rotation.x = run ? Math.sin(ph * 2) * 0.05 : 0; headG.rotation.x = Math.sin(ph * 2) * 0.05; }
  } else if (!D.swim) { // idle breathing, head looks around a little
    body.scale.y = 1 + Math.sin(t * 2.4) * 0.015; neck.rotation.y = Math.sin(t * 0.5) * 0.15;
  }
  // tail: wag when happy, low when sad/scared, swim undulation
  if (D.swim) { const s = Math.sin(t * (moving ? 7 : 3)); tailG.rotation.y = s * 0.45; body.rotation.y = -s * 0.08; headG.rotation.y = s * 0.05; }
  else if (mood === 'happy') tailG.rotation.y = Math.sin(t * 14) * 0.6;
  else if (mood === 'sad' || mood === 'scared') tailG.rotation.x = 0.6;
  else tailG.rotation.y = Math.sin(t * 2) * 0.15;
  if (mood === 'scared') { body.position.x = Math.sin(t * 40) * 0.01; ears.forEach(e => e.rotation.x = 0.6); neck.rotation.x = 0.2; }
  if (mood === 'angry') { neck.rotation.x = 0.25; body.rotation.x = 0.08; }
  // actions
  if (act === 'sit' && !D.biped && !D.swim) { const k = sst(0, 1, u); body.rotation.x = -0.6 * k; body.position.y -= D.leg * 0.45 * k; legs[2].rotation.x = legs[3].rotation.x = 0.6 * k; legs[0].rotation.x = legs[1].rotation.x = 0.55 * k; neck.rotation.x -= 0.5 * k; }
  if ((act === 'lie' || act === 'sleep') && !D.swim) { const k = sst(0, 1, u); body.position.y = hipY - D.leg * 0.95 * k; legs.forEach((l, i) => l.rotation.x = (i < 2 ? -1.4 : 1.4) * k); neck.rotation.x = act === 'sleep' ? 0.5 * k : 0; if (act === 'sleep') body.scale.y = 1 + Math.sin(t * 1.4) * 0.03; }
  if (act === 'jump' && !D.swim) { const k = u < 0.15 ? 0 : u > 0.85 ? 0 : (u - 0.15) / 0.7; body.position.y += 4 * (p.height ?? 0.8) * k * (1 - k); legs.forEach((l, i) => l.rotation.x = (i < 2 ? -0.7 : 0.7) * Math.sin(Math.PI * k)); }
  if (act === 'fly' || (D.wings && p.fly)) { // flap, legs tucked; caller places root in the air
    const f = Math.sin(t * (D.wings > 1.5 ? 5 : 14)); wings.forEach((w, i) => w.rotation.z = (i ? -1 : 1) * f * 0.7); legs.forEach(l => l.rotation.x = 0.9); body.position.y += f * 0.05; }
  else if (wings.length) wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * 0.15);
  if (act === 'attack') { const k = Math.sin(Math.min(1, u) * Math.PI); body.position.z = 0.4 * k; neck.rotation.x = -0.2 * k; body.rotation.x = 0.1 * k; if (c.jaw) c.jaw.visible = k > 0.3; }
  if (act === 'roar' || act === 'bark') { neck.rotation.x = -0.35; if (c.jaw) c.jaw.visible = Math.sin(t * (act === 'bark' ? 18 : 6)) > -0.2; }
  if (act === 'eat') { neck.rotation.x = 0.7 + Math.sin(t * 6) * 0.08; }
  if (act === 'swim' || D.swim) { /* undulation above */ }
  // look at a point
  if (p.lookAt) {
    c.root.updateMatrixWorld(true);
    body.worldToLocal(_v.copy(p.lookAt));
    const yaw = Math.atan2(_v.x, _v.z), pitch = Math.atan2(_v.y - neck.position.y, Math.hypot(_v.x, _v.z));
    neck.rotation.y = Math.max(-1, Math.min(1, yaw)); headG.rotation.x = Math.max(-0.5, Math.min(0.5, -pitch));
  }
  // eyes
  const eye = act === 'sleep' ? 'closed' : mood === 'angry' || act === 'attack' || act === 'roar' ? 'angry' : mood === 'sad' ? 'sad' : 'open';
  const key = eye + (p.lookAt ? 'l' : '');
  if (key !== c._last && !D.swim) { c._last = key; c.faceM.map = face(c.kind, { color: c.color, eye }); c.faceM.needsUpdate = true; }
}

// giants and monsters: block people at a bigger scale (feet stay on the ground), with extras for monsters
function makeBigFolk(kind, opts) {
  const monster = kind === 'monster';
  const ch = makeChar({
    name: opts.name || (monster ? 'Monstre' : 'Géant'), seed: opts.seed ?? 3,
    skin: opts.color || (monster ? '#5aa04a' : '#e2a878'), hair: monster ? '#2a3a1a' : '#5a3418', hairStyle: monster ? 'spiky' : 'messy',
    shirt: opts.shirt || (monster ? '#4a3a6a' : '#8a6a3a'), pants: opts.pants || '#3a3a3a', shoes: '#2a2018', beard: !monster, ...opts.look,
  });
  if (monster) for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 5), mat('#f0e8d0')); h.position.set(s * 0.38, 1.15, 0); h.rotation.z = -s * 0.3; ch.neck.add(h); }
  ch.root.scale.setScalar(opts.size ?? (monster ? 1.8 : 2.6));
  ch.creature = true; ch.kind = kind; ch.eyeHeight = 2.9;
  return ch;
}
