import * as THREE from 'three';
import { mergeGeometries } from './node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeChar, mat, rng, lerp, clamp01, ease, makeHouse, makeTree, makeLamp } from './base.js';
import { applyPreset, PRESETS, glowSprite, makePuffs, makeSnow, makeClouds, aimSun, perlin, fbm } from './env.js';
import { bx, cyl, woodMat } from './train.js';
import { makeNino, starFabricTex } from './nino.js';
import { clockFace } from './props.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { makeNino, lerp, clamp01, ease, glowSprite, makePuffs, aimSun, mat };
export const easeOut = x => 1 - Math.pow(1 - x, 2.2);
export const easeIn = x => x * x;
export const linear = x => x;

PRESETS.room_day = { sky: ['#9ac8f0', '#cfe6ff', '#fff0dc'], fog: ['#f0e4d8', 0.0], hemi: ['#fff4e6', '#c8a890', 1.5], sun: ['#ffe8c8', 1.6, [0.3, 0.7, 0.6]], amb: ['#ffe8d0', 0.35], stars: false };
PRESETS.room_night = { sky: ['#0a1030', '#1a2450', '#2a3060'], fog: ['#141a36', 0.0], hemi: ['#8aa8ff', '#3a2a40', 1.25], sun: ['#a8c0ff', 0.7, [0.3, 0.7, 0.6]], amb: ['#8a90d0', 0.35], stars: true };
PRESETS.room_morning = { sky: ['#a8d0f0', '#ffe8c8', '#fff4e0'], fog: ['#f4e8d8', 0.0], hemi: ['#fff0da', '#b89878', 1.45], sun: ['#ffd8a0', 2.0, [0.2, 0.5, 0.8]], amb: ['#ffe0c0', 0.3], stars: false };
PRESETS.room_cold = { sky: ['#6a7a90', '#9aa8b8', '#c8ccd0'], fog: ['#a8b0b8', 0.0], hemi: ['#dde6f0', '#7a7a80', 1.3], sun: ['#e0e8f0', 1.0, [0.3, 0.7, 0.6]], amb: ['#c8d0e0', 0.3], stars: false };
PRESETS.street_day = { sky: ['#5a9ae0', '#a8d4f8', '#fff0d8'], fog: ['#d8e8f4', 0.004], hemi: ['#fff4e6', '#8a9a7a', 1.5], sun: ['#fff0d0', 2.1, [0.5, 0.6, 0.5]], amb: ['#ffe8d0', 0.25], stars: false, sunDisc: true };
PRESETS.street_night = { sky: ['#06082a', '#1a2060', '#3a3a7a'], fog: ['#1e2350', 0.006], hemi: ['#8aa0ff', '#2a2440', 1.2], sun: ['#a8b8ff', 0.8, [-0.4, 0.8, 0.3]], amb: ['#ffc890', 0.25], stars: true, moon: true };
PRESETS.street_rain = { sky: ['#0a0e18', '#1e2634', '#2e3644'], fog: ['#202838', 0.01], hemi: ['#9aa8c8', '#1a1a24', 1.15], sun: ['#b0c0e0', 0.6, [-0.4, 0.8, 0.3]], amb: ['#ffb070', 0.2], stars: false };
PRESETS.workshop = { sky: ['#1a1008', '#2a1a10', '#3a2818'], fog: ['#3a2818', 0.012], hemi: ['#ffd8a0', '#5a3a20', 1.2], sun: ['#ffc880', 0.0, [0.3, 0.8, 0.4]], amb: ['#ffb870', 0.35], stars: false };
PRESETS.memory = { sky: ['#ffe0c0', '#fff0dc', '#fff8ee'], fog: ['#fff0e0', 0.0], hemi: ['#fff6e8', '#d8b8a0', 1.6], sun: ['#ffe4c0', 1.8, [0.4, 0.7, 0.5]], amb: ['#ffe8d0', 0.4], stars: false };

function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}

// ------------------------------------------------------------ people
const EMMA_OUTFITS = {
  sweater: { shirt: '#f6dc84', pants: '#4a6ab8', shoes: '#ffffff' },
  pyjama: { shirt: '#f6b8cc', pants: '#f6b8cc', shoes: '#ffffff' },
  coat: { shirt: '#2ab0b0', pants: '#4a6ab8', shoes: '#ffffff' },
};
export function makeEmma(outfit = 'sweater', age = 8) {
  const o = EMMA_OUTFITS[outfit];
  const c = makeChar({ skin: '#f2c8a6', shirt: o.shirt, pants: o.pants, shoes: o.shoes, hair: '#7a4a2a', hairStyle: 'short', seed: 81, name: 'Emma', hero: true });
  const hairM = mat('#7a4a2a');
  const back = bx(1.1, 1.25, 0.22, hairM, 0.04); back.position.set(0, 0.2, -0.47); c.neck.add(back);
  for (const s of [-1, 1]) { const side = bx(0.18, 1.0, 0.7, hairM, 0.03); side.position.set(s * 0.53, 0.3, -0.12); c.neck.add(side); }
  const bang = bx(1.08, 0.22, 0.18, hairM, 0.03); bang.position.set(0, 0.98, 0.47); c.neck.add(bang);
  const clip = bx(0.2, 0.14, 0.08, mat('#f07aa0')); clip.position.set(0.38, 0.98, 0.56); c.neck.add(clip);
  if (outfit === 'pyjama') { for (let i = 0; i < 6; i++) { const d = bx(0.12, 0.12, 0.04, mat('#ffffff')); d.position.set(-0.3 + (i % 3) * 0.3, 0.3 + Math.floor(i / 3) * 0.45, 0.29); c.torso.add(d); } }
  if (outfit === 'coat') { const col = bx(1.1, 0.25, 0.64, mat('#1a8a8a'), 0.03); col.position.set(0, 1.08, 0); c.torso.add(col); for (let i = 0; i < 3; i++) { const b = bx(0.1, 0.1, 0.05, mat('#f6dc84')); b.position.set(0, 0.9 - i * 0.3, 0.3); c.torso.add(b); } }
  if (outfit === 'sweater') { const band = bx(1.06, 0.16, 0.6, mat('#e8c870')); band.position.y = 0.1; c.torso.add(band); }
  c.root.scale.setScalar(age >= 8 ? 0.72 : age >= 5 ? 0.6 : 0.48);
  if (age < 5) c.setHeadScale(1.15); // bigger head for a toddler: face, hair and clip grow with it
  return c;
}
export function makeMother() {
  const c = makeChar({ skin: '#e8b894', shirt: '#e6d3b3', pants: '#2f5a3a', shoes: '#5a3a2a', hair: '#5a3a22', hairStyle: 'bun', seed: 82, name: 'Maman' });
  const neck = bx(1.05, 0.2, 0.62, mat('#d8c3a0'), 0.03); neck.position.set(0, 1.1, 0); c.torso.add(neck);
  return c;
}
export function makeArtisan() {
  const c = makeChar({ skin: '#e6b894', shirt: '#efe8dc', pants: '#5a4a3a', shoes: '#3a2a1a', hair: '#f2f2f4', hairStyle: 'short', glasses: true, glassesColor: '#b8963a', mustache: '#f4f4f6', beard: '#f4f4f6', apron: true, seed: 83, name: 'Artisan' });
  c.torso.children.forEach(ch => { if (ch.material && ch.material.color && ch.material.color.getHexString() === 'ffffff') ch.material = mat('#8a5a32'); });
  return c;
}

// ------------------------------------------------------------ bedroom
function wallpaperTex(base = '#f4dcd4', dot = '#f8e8e0') {
  return tex(256, 256, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); g.fillStyle = dot; for (let y = 16; y < H; y += 32) for (let x = (y / 32 % 2) * 16 + 8; x < W; x += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }, [5, 2]);
}
export function blanketTex(cut = false) {
  const t = starFabricTex('#3a62b8');
  if (!cut) { t.repeat.set(2, 2); return t; }
  const c = t.image; const g = c.getContext('2d');
  g.fillStyle = '#e8dcc8';
  g.beginPath(); const x = 180, y = 90, s = 26; g.moveTo(x, y + s); g.bezierCurveTo(x - 1.3 * s, y + 0.1 * s, x - 0.9 * s, y - 0.9 * s, x, y - 0.4 * s); g.bezierCurveTo(x + 0.9 * s, y - 0.9 * s, x + 1.3 * s, y + 0.1 * s, x, y + s); g.fill();
  g.strokeStyle = '#ffffff'; g.setLineDash([4, 4]); g.lineWidth = 2; g.stroke();
  t.needsUpdate = true; t.repeat.set(1, 1); return t;
}
function drawingTex(seed) {
  return tex(200, 160, (g, W, H) => {
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, W, H); const r = rng(seed);
    g.lineWidth = 5; g.lineCap = 'round';
    g.strokeStyle = '#4ab0e0'; g.beginPath(); g.moveTo(0, 130); g.quadraticCurveTo(100, 110, 200, 135); g.stroke();
    g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(160, 35, 18, 0, 7); g.fill();
    // bear drawing
    g.fillStyle = '#c98a4a'; g.beginPath(); g.arc(70, 85, 26, 0, 7); g.fill(); g.beginPath(); g.arc(70, 50, 20, 0, 7); g.fill();
    g.beginPath(); g.arc(55, 34, 8, 0, 7); g.arc(85, 34, 8, 0, 7); g.fill();
    g.fillStyle = '#2f7ae0'; g.fillRect(52, 64, 36, 7);
    g.fillStyle = '#f2c8a6'; g.beginPath(); g.arc(125, 60, 14, 0, 7); g.fill(); g.strokeStyle = '#f6dc84'; g.beginPath(); g.moveTo(125, 74); g.lineTo(125, 110); g.stroke();
    g.strokeStyle = '#ff5a7a'; g.beginPath(); g.moveTo(98, 70); g.lineTo(110, 60); g.stroke();
  });
}
export function familyPhotoTex(kind = 'baby') {
  return tex(220, 180, (g, W, H) => {
    g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 10, 0, H - 30); gr.addColorStop(0, '#f8e2c8'); gr.addColorStop(1, '#e8c8a8'); g.fillStyle = gr; g.fillRect(10, 10, W - 20, H - 40);
    if (kind === 'baby') {
      g.fillStyle = '#3a62b8'; g.beginPath(); g.ellipse(100, 110, 60, 34, 0, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(60 + i * 12, 100 + (i % 2) * 14, 3, 0, 7); g.fill(); }
      g.fillStyle = '#f2c8a6'; g.beginPath(); g.arc(70, 80, 18, 0, 7); g.fill();
      g.fillStyle = '#c98a4a'; g.beginPath(); g.arc(145, 90, 22, 0, 7); g.fill(); g.beginPath(); g.arc(145, 62, 16, 0, 7); g.fill();
      g.beginPath(); g.arc(133, 49, 6, 0, 7); g.arc(157, 49, 6, 0, 7); g.fill(); g.fillStyle = '#2f7ae0'; g.fillRect(131, 74, 28, 6);
    } else if (kind === 'family') {
      g.fillStyle = '#e6d3b3'; g.fillRect(50, 70, 40, 70); g.fillStyle = '#e8b894'; g.fillRect(55, 40, 30, 30);
      g.fillStyle = '#f6dc84'; g.fillRect(110, 95, 30, 45); g.fillStyle = '#f2c8a6'; g.fillRect(112, 70, 26, 26);
      g.fillStyle = '#c98a4a'; g.beginPath(); g.arc(155, 120, 12, 0, 7); g.fill();
    } else if (kind === 'nino_new') {
      g.fillStyle = '#c98a4a'; g.beginPath(); g.arc(110, 105, 36, 0, 7); g.fill(); g.beginPath(); g.arc(110, 62, 28, 0, 7); g.fill();
      g.beginPath(); g.arc(90, 40, 10, 0, 7); g.arc(130, 40, 10, 0, 7); g.fill();
      g.fillStyle = '#f0d7b0'; g.beginPath(); g.arc(110, 72, 12, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(100, 58, 4, 0, 7); g.arc(120, 58, 4, 0, 7); g.fill();
      g.fillStyle = '#2f7ae0'; g.fillRect(84, 86, 52, 9);
    }
    g.fillStyle = '#7a6a5a'; g.font = 'italic 16px serif'; g.fillText(kind === 'nino_new' ? 'Atelier — 2018' : kind === 'baby' ? 'Emma & Nino' : 'Été', 60, H - 12);
  });
}

export function buildBedroom(scene, { preset = 'room_day', blanketCut = false, rain = false, lampOn = false } = {}) {
  const L = applyPreset(scene, preset);
  const night = preset === 'room_night' || rain;
  const g = new THREE.Group(); scene.add(g);
  const wallM = new THREE.MeshLambertMaterial({ map: wallpaperTex(night ? '#c8b4c8' : '#f4dcd4', night ? '#d4c4d8' : '#fbeae2') });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), woodMat('#b8885a', '#8a6038', [4, 4])); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 7.5), wallM); back.position.set(0, 3.75, -6); back.receiveShadow = true; g.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(14, 7.5), wallM); left.rotation.y = Math.PI / 2; left.position.set(-7, 3.75, 0); left.receiveShadow = true; g.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(14, 7.5), wallM); right.rotation.y = -Math.PI / 2; right.position.set(7, 3.75, 0); g.add(right);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), mat('#fff6ee')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 7.5; g.add(ceil);
  const skirting = bx(16, 0.3, 0.1, mat('#ffffff')); skirting.position.set(0, 0.15, -5.95); g.add(skirting);
  // window with garden view
  const winG = new THREE.Group(); winG.position.set(2.6, 3.8, -5.95); g.add(winG);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.8), new THREE.MeshBasicMaterial({ map: tex(320, 280, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); if (night) { gr.addColorStop(0, '#0e1640'); gr.addColorStop(1, '#2a3060'); } else { gr.addColorStop(0, '#8ac4f0'); gr.addColorStop(1, '#e8f4ff'); }
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    if (night) { c.fillStyle = '#fff8e0'; c.beginPath(); c.arc(240, 60, 22, 0, 7); c.fill(); c.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) c.fillRect(Math.random() * W, Math.random() * H * 0.5, 2, 2); }
    c.fillStyle = night ? '#1a2a2a' : '#5aa860'; c.fillRect(0, H * 0.7, W, H * 0.3);
    c.fillStyle = night ? '#14241e' : '#3f8a4a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(30 + i * 70, H * 0.66, 34, 0, 7); c.fill(); }
    c.fillStyle = night ? '#3a2a3a' : '#e85a5a'; c.fillRect(150, H * 0.55, 60, 50); c.fillStyle = night ? '#ffcf6a' : '#ffffff'; c.fillRect(165, H * 0.6, 14, 14);
  }), fog: false })); winG.add(view);
  const frameM = mat('#ffffff');
  for (const [x, y, w, h] of [[0, 1.5, 3.5, 0.2], [0, -1.5, 3.5, 0.2], [-1.7, 0, 0.2, 3.2], [1.7, 0, 0.2, 3.2], [0, 0, 0.12, 3], [0, 0, 3.3, 0.12]]) { const f = bx(w, h, 0.2, frameM, 0.02); f.position.set(x, y, 0.06); winG.add(f); }
  const sill = bx(3.8, 0.15, 0.6, frameM, 0.03); sill.position.set(0, -1.65, 0.3); winG.add(sill);
  const curtainM = mat(night ? '#c87a9a' : '#f4a8c0');
  const curtains = [];
  for (const s of [-1, 1]) { const cu = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.0, 0.18, 6, 1, 1), curtainM); const p = cu.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 9) * 0.08); cu.geometry.computeVertexNormals(); cu.position.set(s * 2.25, 0.1, 0.25); cu.castShadow = true; winG.add(cu); curtains.push(cu); }
  const rod = cyl(0.05, 0.05, 5.4, mat('#c9a24a'), 8); rod.rotation.z = Math.PI / 2; rod.position.set(0, 2.15, 0.3); winG.add(rod);
  // rain on the window
  let rainDrops = null;
  if (rain) {
    rainDrops = makePuffs({ n: 60, color: '#bcd8ff', opacity: 0.8, size: [0.04, 0.08], life: 0.8, additive: true, fog: false, emit: (s, a) => V(2.6 + (s[0] - 0.5) * 3, 5.2 - a * 2.8 - s[1] * 0.4, -5.82) });
    g.add(rainDrops);
  }
  // bed
  const bed = new THREE.Group(); bed.position.set(-3.5, 0, -3.2); g.add(bed);
  const wood = woodMat('#9a6a3e', '#6a4424', [1, 1]);
  const head = bx(3.6, 3.0, 0.3, wood, 0.05); head.position.set(0, 1.5, -2.8); bed.add(head);
  const headTop = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.3, 24, 1, false, -Math.PI / 2, Math.PI), wood); headTop.rotation.x = Math.PI / 2; headTop.position.set(0, 3.0, -2.8); headTop.scale.set(1, 1, 0.35); bed.add(headTop);
  const foot = bx(3.6, 1.6, 0.25, wood, 0.05); foot.position.set(0, 0.8, 2.8); bed.add(foot);
  for (const s of [-1, 1]) { const rail = bx(0.2, 0.5, 5.6, wood, 0.03); rail.position.set(s * 1.7, 0.75, 0); bed.add(rail); }
  const mattress = bx(3.3, 0.5, 5.4, mat('#fbf7f0'), 0.03); mattress.position.set(0, 1.15, 0); bed.add(mattress);
  const pillow = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.8, 6, 16), mat('#fff8f2')); pillow.rotation.z = Math.PI / 2; pillow.scale.set(1, 1, 0.6); pillow.position.set(0, 1.62, -2.2); pillow.castShadow = true; bed.add(pillow);
  const duvetM = new THREE.MeshLambertMaterial({ map: tex(256, 256, (c, W, H) => { c.fillStyle = '#fbeee2'; c.fillRect(0, 0, W, H); c.fillStyle = '#f6c8d4'; for (let y = 0; y < H; y += 64) c.fillRect(0, y, W, 24); }, [2, 2]) });
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.4, 3.8, 8, 2, 8), duvetM);
  { const p = duvet.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setY(i, y + Math.sin(p.getX(i) * 2) * 0.05 + Math.cos(p.getZ(i) * 1.5) * 0.05); } duvet.geometry.computeVertexNormals(); }
  duvet.position.set(0, 1.5, 0.75); duvet.castShadow = true; duvet.receiveShadow = true; bed.add(duvet); duvet.userData.label = 'couette'; duvet.userData.soft = true; pillow.userData.label = 'oreiller'; bed.userData.label = 'lit';
  // star blanket draped on the bed, hanging down the side (the climbing route)
  const blanketM = new THREE.MeshLambertMaterial({ map: blanketTex(blanketCut), side: THREE.DoubleSide });
  const blanket = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6, 12, 18), blanketM);
  { const p = blanket.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); // map: plane folded over bed edge (x>0.2 hangs down)
      let X, Y, Z = 0;
      const u = x + 1.2; // 0..2.4
      if (u < 1.0) { X = u; Y = 0; } else { X = 1.0 + Math.sin((u - 1.0) * 0.5) * 0.12; Y = -(u - 1.0) * 1.2; }
      p.setXYZ(i, X, Y + Math.sin(y * 3) * 0.02, y + Math.sin(u * 4) * 0.05); }
    blanket.geometry.computeVertexNormals(); }
  blanket.rotation.x = 0; blanket.position.set(0.88, 1.74, 1.0); blanket.userData.label = 'couverture étoilée'; blanket.userData.soft = true; blanket.castShadow = true; bed.add(blanket);
  // nightstand + moon night-light + clock
  const ns = new THREE.Group(); ns.position.set(-0.9, 0, -5.0); g.add(ns); ns.userData.label = 'table de chevet';
  const nsb = bx(1.5, 1.6, 1.3, wood, 0.04); nsb.position.y = 0.8; ns.add(nsb);
  const drawer = bx(1.2, 0.45, 0.05, mat('#b88a5a')); drawer.position.set(0, 1.05, 0.68); ns.add(drawer);
  const moonM = new THREE.MeshStandardMaterial({ color: '#fff4c8', emissive: '#ffd880', emissiveIntensity: night ? 1.6 : 0.3 });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), moonM); moon.position.set(0.35, 1.95, 0); ns.add(moon);
  const moonCut = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), mat('#b88a5a')); moonCut.position.set(0.47, 2.0, 0.08); moonCut.scale.set(0.9, 1, 1); ns.add(moonCut);
  const moonGlow = glowSprite('#ffd880', 3.2, night ? 0.7 : 0.1); moonGlow.position.set(0.35, 1.95, 0.3); ns.add(moonGlow);
  const nl = new THREE.PointLight('#ffcf80', night ? 6 : 0, 9, 1.6); nl.position.set(0.3, 2.2, 0.6); ns.add(nl);
  const clockG = new THREE.Group(); clockG.position.set(-0.4, 1.9, 0.1); ns.add(clockG);
  const ck = cyl(0.3, 0.3, 0.16, mat('#e86a7a'), 24); ck.rotation.x = Math.PI / 2; clockG.add(ck);
  const ckFaceM = new THREE.MeshLambertMaterial({ map: clockFace(0, 0, { roman: false }) });
  const ckFace = new THREE.Mesh(new THREE.CircleGeometry(0.26, 24), ckFaceM); ckFace.position.z = 0.085; clockG.add(ckFace);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat('#e86a7a')); b.position.set(s * 0.2, 0.3, 0); clockG.add(b); }
  const photoBaby = new THREE.Group(); photoBaby.position.set(0.0, 1.85, -0.35); photoBaby.rotation.x = -0.15; ns.add(photoBaby);
  const pf = bx(0.6, 0.5, 0.05, mat('#ffffff'), 0.02); photoBaby.add(pf);
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.4), new THREE.MeshBasicMaterial({ map: familyPhotoTex('baby') })); pp.position.z = 0.03; photoBaby.add(pp);
  // desk, chair, sewing box
  const desk = new THREE.Group(); desk.userData.label = 'bureau'; desk.position.set(4.6, 0, -1.0); desk.rotation.y = -Math.PI / 2; g.add(desk); const DH = 1.45;
  const top = bx(3.4, 0.15, 1.6, mat('#fffaf2'), 0.03); top.position.y = DH; desk.add(top);
  for (const [x, z] of [[-1.55, -0.65], [1.55, -0.65], [-1.55, 0.65], [1.55, 0.65]]) { const l = bx(0.12, DH, 0.12, mat('#e8dcc8')); l.position.set(x, DH / 2, z); desk.add(l); }
  const lamp = new THREE.Group(); lamp.position.set(-1.3, DH + 0.07, -0.4); desk.add(lamp);
  const lb = cyl(0.25, 0.3, 0.1, mat('#5ab0c8')); lamp.add(lb); const la = cyl(0.04, 0.04, 1.0, mat('#5ab0c8'), 6); la.position.y = 0.5; lamp.add(la);
  const ls = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.4, 16, 1, true), mat('#5ab0c8', { side: THREE.DoubleSide })); ls.position.set(0, 1.05, 0.1); ls.rotation.x = 0.4; lamp.add(ls);
  const deskLight = new THREE.PointLight('#ffe0b0', lampOn ? 10 : 0, 8, 1.4); deskLight.position.set(-1.3, DH + 0.9, -0.2); desk.add(deskLight);
  const sewing = new THREE.Group(); sewing.position.set(1.3, DH + 0.08, -0.5); desk.add(sewing);
  const sb = bx(0.9, 0.35, 0.6, mat('#e88aa0'), 0.03); sb.position.y = 0.17; sewing.add(sb);
  const sl = bx(0.94, 0.08, 0.64, mat('#d8708a'), 0.02); sl.position.y = 0.38; sewing.add(sl);
  for (let i = 0; i < 4; i++) { const sp = cyl(0.06, 0.06, 0.14, mat(['#ff5a5a', '#5ab0ff', '#ffd23a', '#5ad87a'][i]), 10); sp.position.set(-0.3 + i * 0.2, 0.47, 0.0); sewing.add(sp); }
  const chair = new THREE.Group(); chair.userData.label = 'chaise'; chair.position.set(3.2, 0, -1.0); g.add(chair);
  const cs = bx(1.0, 0.12, 1.0, mat('#f4a8c0'), 0.03); cs.position.y = 0.8; chair.add(cs); const cb = bx(1.0, 1.1, 0.12, mat('#f4a8c0'), 0.03); cb.position.set(-0.5, 1.4, 0); cb.rotation.y = Math.PI / 2; chair.add(cb);
  for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { const l = bx(0.1, 0.8, 0.1, mat('#e8dcc8')); l.position.set(x, 0.4, z); chair.add(l); }
  // bookshelf with toys
  const shelf = new THREE.Group(); shelf.position.set(-6.6, 0, 2.2); shelf.rotation.y = Math.PI / 2; g.add(shelf);
  const sfr = bx(3.2, 4.6, 0.9, mat('#fffaf2'), 0.04); sfr.position.y = 2.3; shelf.add(sfr);
  const r = rng(5);
  for (let lvl = 0; lvl < 4; lvl++) {
    const pl = bx(3.0, 0.1, 0.8, mat('#f0e6d8')); pl.position.set(0, 0.5 + lvl * 1.1, 0.06); shelf.add(pl);
    for (let i = 0; i < 9; i++) { if (lvl === 3 && i > 4) break; const b = bx(0.18, 0.6 + r() * 0.3, 0.6, mat(['#ff7a8a', '#5ab0ff', '#ffd23a', '#7ad87a', '#b88aff'][(i + lvl) % 5])); b.position.set(-1.3 + i * 0.22, 0.85 + lvl * 1.1 + 0.05, 0.1); shelf.add(b); }
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), mat('#ff6a5a')); ball.position.set(-5.4, 0.4, 4.2); ball.castShadow = true; g.add(ball);
  for (let i = 0; i < 6; i++) { const blk = bx(0.45, 0.45, 0.45, mat(['#ffd23a', '#5ab0ff', '#ff7a8a', '#7ad87a'][i % 4]), 0.02); blk.position.set(-2.2 + (i % 3) * 0.5, 0.22 + Math.floor(i / 3) * 0.45, 3.2); blk.rotation.y = i * 0.4; g.add(blk); }
  const car = bx(0.9, 0.35, 0.5, mat('#3a8ae0'), 0.03); car.position.set(1.8, 0.25, 3.0); car.rotation.y = 0.6; g.add(car);
  // rug
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshLambertMaterial({ map: tex(256, 256, (c, W, H) => { const gr = c.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#f8e0ea'); gr.addColorStop(0.5, '#f4b8cc'); gr.addColorStop(0.55, '#ffffff'); gr.addColorStop(0.6, '#f4b8cc'); gr.addColorStop(1, '#e88aa8'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 0.8); rug.receiveShadow = true; g.add(rug);
  // drawings + family photos on the walls
  for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.88), new THREE.MeshLambertMaterial({ map: drawingTex(i + 2) })); d.position.set(5.0 + (i % 2) * 0.4, 4.6 + i * 0.3 - 0.3, -5.93); d.rotation.z = (i - 1) * 0.08; g.add(d); const tape = bx(0.2, 0.08, 0.01, mat('#ffe08a')); tape.position.set(5.0 + (i % 2) * 0.4, 5.0 + i * 0.3 - 0.3 + 0.04, -5.91); g.add(tape); }
  for (const [x, y, k] of [[-6.95, 4.6, 'family'], [-6.95, 3.4, 'baby']]) { const fr = bx(0.05, 1.0, 1.2, mat('#c9a24a'), 0.02); fr.position.set(x + 0.03, y, -2.5 + (k === 'baby' ? 1.4 : 0)); g.add(fr); const ph = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.82), new THREE.MeshBasicMaterial({ map: familyPhotoTex(k) })); ph.rotation.y = Math.PI / 2; ph.position.set(x + 0.07, y, -2.5 + (k === 'baby' ? 1.4 : 0)); g.add(ph); }
  // string lights along the back wall
  const bulbs = [];
  for (let i = 0; i < 18; i++) { const x = -6.5 + i * 0.75; const y = 6.6 - Math.sin(i / 17 * Math.PI) * 0.6; const col = ['#ffd27a', '#ff9ac0', '#9ad8ff'][i % 3]; const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: col })); b.position.set(x, y, -5.85); g.add(b); const s = glowSprite(col, 0.7, night ? 0.8 : 0.4); s.position.copy(b.position); s.position.z += 0.05; g.add(s); bulbs.push(s); }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 18 }, (_, i) => V(-6.5 + i * 0.75, 6.6 - Math.sin(i / 17 * Math.PI) * 0.6 + 0.07, -5.88))), 40, 0.012, 4), mat('#3a3a3a')); g.add(wire);
  // lighting helpers
  const key = new THREE.PointLight(night ? '#9ab0ff' : '#fff0e0', night ? 5 : 4, 18, 1.2); scene.add(key);
  if (night) { const moonBeam = new THREE.SpotLight('#a8c0ff', 30, 30, 0.5, 0.6, 1.2); moonBeam.position.set(2.6, 5.4, -5.4); moonBeam.target.position.set(-2.5, 1.5, -2.5); scene.add(moonBeam); scene.add(moonBeam.target); }
  const sunbeam = preset === 'room_morning' ? (() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 10), new THREE.MeshBasicMaterial({ color: '#ffe0a8', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(1.2, 3.0, -3.4); m.rotation.set(-0.9, 0, 0.5); g.add(m); return m; })() : null;
  const dust = makePuffs({ n: 50, color: night ? '#a8c8ff' : '#ffe8c0', opacity: 0.6, size: [0.03, 0.08], life: 9, additive: true, fog: false, emit: (s, a) => V(-5 + s[0] * 10, 0.6 + s[1] * 5 + Math.sin(a * 6 + s[3] * 6) * 0.2, -5.5 + s[2] * 9) });
  g.add(dust);
  let lightning = null;
  if (rain) { lightning = new THREE.AmbientLight('#cfe0ff', 0); scene.add(lightning); }
  const ctx = { L, g, bed, duvet, pillow, chair, blanket, blanketM, ns, moonM, moonGlow, nl, clockG, ckFaceM, photoBaby, desk, sewing, key, dust, rainDrops, lightning, curtains, night, bulbs };
  // anchor positions (world)
  ctx.pos = {
    pillowHead: V(-3.5, 1.95, -5.15),    // Emma's head when lying
    emmaLie: V(-3.5, 1.38, -2.6),         // Emma root when lying (rotated)
    nightstandTop: V(-0.9, 1.6, -4.9),
    besidePillow: V(-2.5, 1.62, -4.7),
    floorByBed: V(-0.9, 0, -2.6),
    blanketBottom: V(-1.6, 0, -1.6),
    blanketTop: V(-2.0, 1.75, -2.0),
    deskTop: V(4.4, 1.53, -1.0),
  };
  ctx.update = (t, cam) => {
    dust.update(t);
    if (rainDrops) rainDrops.update(t);
    if (lightning) { const f = ((t * 0.9) % 4.1) < 0.12 || ((t * 0.9) % 4.1 > 0.25 && (t * 0.9) % 4.1 < 0.32); lightning.intensity = f ? 2.2 : 0; }
    bulbs.forEach((b, i) => b.material.opacity = (night ? 0.7 : 0.35) + Math.sin(t * 2 + i) * 0.1);
    key.position.copy(cam.position).add(V(0, 0.8, 0));
  };
  return ctx;
}

// lay a character in the bed (on its back, head on the pillow); raises the duvet over her
export function lieInBed(ch, ctx, { x = -3.5, cover = true } = {}) {
  const s = ch.root.scale.y;
  ch.root.rotation.set(-Math.PI / 2, 0, 0);
  ch.root.position.set(x, 1.78, -5.25 + 2.9 * s);
  if (cover) { ctx.duvet.position.y = 1.9; ctx.duvet.scale.set(1, 1.2, 1); }
}
// sit up in bed, back to the headboard, facing +z
export function sitInBed(ch, ctx, { x = -3.5, z = -4.7 } = {}) {
  const s = ch.root.scale.y;
  ch.root.rotation.set(0, 0, 0);
  ch.root.position.set(x, 1.42 + 0.2 - 1.2 * s, z);
}
// world point relative to a character's root (local units, before scale)
export function rel(ch, x, y, z) { ch.root.updateMatrixWorld(true); return ch.root.localToWorld(V(x, y, z)); }

// ------------------------------------------------------------ neighbourhood
export function buildStreet(scene, { preset = 'street_day', rain = false } = {}) {
  const L = applyPreset(scene, preset);
  const night = preset !== 'street_day';
  const g = new THREE.Group(); scene.add(g);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat(night ? '#2a4a38' : '#7ac86a')); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; grass.receiveShadow = true; g.add(grass);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 300), new THREE.MeshLambertMaterial({ map: tex(256, 256, (c, W, H) => { c.fillStyle = night ? '#4a4660' : '#a89a98'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 32) for (let x = (y / 32 % 2) * 20; x < W; x += 40) { c.fillStyle = night ? '#57536e' : '#bcb0ac'; c.beginPath(); c.roundRect(x + 2, y + 2, 36, 28, 8); c.fill(); } }, [3, 60]) }));
  road.rotation.x = -Math.PI / 2; road.receiveShadow = true; g.add(road);
  const r = rng(21);
  const houses = [], trees = [];
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = 60 - i * 15;
    const h = makeHouse({ w: 8, d: 7, floors: 2, night }, r);
    h.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; h.position.set(side * 13, 0, z); g.add(h); houses.push(h);
    const fence = new THREE.Group(); fence.position.set(side * 7.5, 0, z); g.add(fence);
    for (let k = 0; k < 8; k++) { const p = bx(0.15, 1.0, 0.15, mat('#ffffff'), 0.02); p.position.set(0, 0.5, -4 + k * 1.1); fence.add(p); }
    const tr = makeTree(r, 1.3); tr.position.set(side * 9, 0, z + 6); g.add(tr); trees.push(tr);
    if (i % 2 === 0) { const l = makeLamp(night); l.position.set(side * 5.6, 0, z + 3); g.add(l); if (night) { const s = glowSprite('#ffc070', 5, 0.8); s.position.set(side * 5.6, 3.6, z + 3); g.add(s); } }
  }
  // Emma's house: the one at x=+13, z=0 (index 4 of right side) — highlight her window
  const emmaWin = new THREE.Group(); emmaWin.position.set(9.4, 4.0, 0.8); g.add(emmaWin);
  const ew = bx(0.1, 1.2, 1.0, mat('#ffd890', { emissive: '#ffb050', emissiveIntensity: night ? 1.4 : 0.2 }), 0.03); emmaWin.add(ew);
  const ewg = glowSprite('#ffc880', 3.5, night ? 0.8 : 0); ewg.position.x = -0.4; emmaWin.add(ewg);
  const ctx = { L, g, houses, emmaWin };
  if (rain) {
    const N = 2600, pos = new Float32Array(N * 6), rr = rng(77), base = [];
    for (let k = 0; k < N; k++) base.push([rr() * 50 - 25, rr() * 40, rr() * 50 - 25]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#a8bce0', transparent: true, opacity: 0.55, fog: false })); lines.frustumCulled = false; scene.add(lines);
    ctx.rain = { update: (t, c) => { for (let k = 0; k < N; k++) { const b = base[k]; const y = ((b[1] - t * 30) % 40 + 40) % 40 - 4; const x = c.x + b[0], z = c.z + b[2]; pos.set([x, y, z, x + 0.12, y + 1.0, z], k * 6); } geo.attributes.position.needsUpdate = true; } };
    ctx.flash = new THREE.AmbientLight('#dfe8ff', 0); scene.add(ctx.flash);
  }
  ctx.update = (t, cam) => {
    trees.forEach((tr, i) => { tr.rotation.z = Math.sin(t * 2.2 + i) * (rain ? 0.07 : 0.01); });
    if (ctx.rain) { ctx.rain.update(t, cam.position); const ph = (t + 0.4) % 2.8; ctx.flash.intensity = (ph < 0.1 || (ph > 0.18 && ph < 0.24)) ? 2.6 : 0; }
  };
  return ctx;
}

// ------------------------------------------------------------ memories (flashback rooms)
export function buildMemoryRoom(scene, kind) {
  const L = applyPreset(scene, kind === 'storm' ? 'room_night' : 'memory');
  const g = new THREE.Group(); scene.add(g);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), kind === 'garden' ? mat('#8ad07a') : woodMat('#c8986a', '#a07040', [4, 4])); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const ctx = { L, g };
  if (kind !== 'garden') {
    const wallM = new THREE.MeshLambertMaterial({ color: kind === 'baby' ? '#cfe4f4' : kind === 'storm' ? '#9a90b8' : '#f4e2c8' });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), wallM); back.position.set(0, 4, -5); g.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), wallM); left.rotation.y = Math.PI / 2; left.position.set(-7, 4, 2); g.add(left);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.6), new THREE.MeshBasicMaterial({ color: kind === 'storm' ? '#1a2040' : '#fff4d8' })); win.position.set(2.5, 4.2, -4.95); g.add(win);
    const wg = glowSprite(kind === 'storm' ? '#8aa0ff' : '#fff0c0', 7, kind === 'storm' ? 0.3 : 0.6); wg.position.set(2.5, 4.2, -4.5); g.add(wg);
    ctx.win = win;
  }
  if (kind === 'baby') {
    const crib = new THREE.Group(); crib.position.set(-1, 0, -2.6); g.add(crib);
    const base = bx(3.2, 0.3, 1.9, mat('#ffffff'), 0.03); base.position.y = 1.4; crib.add(base);
    const mat2 = bx(3.0, 0.3, 1.7, mat('#e8f0ff')); mat2.position.y = 1.65; crib.add(mat2);
    for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) { const b = cyl(0.04, 0.04, 1.4, mat('#ffffff'), 6); b.position.set(-1.55 + i * 0.26, 2.1, s * 0.9); crib.add(b); }
    for (const s of [-1, 1]) { const rail = bx(3.2, 0.12, 0.12, mat('#ffffff')); rail.position.set(0, 2.8, s * 0.9); crib.add(rail); const end = bx(0.15, 2.2, 1.9, mat('#ffffff'), 0.03); end.position.set(s * 1.6, 1.7, 0); crib.add(end); }
    for (const s of [-1, 1]) for (const z of [-0.85, 0.85]) { const l = bx(0.12, 1.4, 0.12, mat('#ffffff')); l.position.set(s * 1.5, 0.7, z); crib.add(l); }
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 1.3), new THREE.MeshLambertMaterial({ map: starFabricTex('#3a62b8') })); blanket.position.set(-0.4, 1.92, 0); crib.add(blanket);
    const babyHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.5), mat('#f2c8a6')); babyHead.position.set(-1.25, 1.98, 0); crib.add(babyHead);
    const bface = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshLambertMaterial({ map: tex(128, 128, (c) => { c.fillStyle = '#f2c8a6'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#2a1a1a'; c.lineWidth = 6; c.beginPath(); c.arc(40, 60, 10, 0.2, Math.PI - 0.2); c.stroke(); c.beginPath(); c.arc(88, 60, 10, 0.2, Math.PI - 0.2); c.stroke(); c.fillStyle = 'rgba(255,100,120,0.5)'; c.beginPath(); c.arc(30, 84, 10, 0, 7); c.arc(98, 84, 10, 0, 7); c.fill(); c.beginPath(); c.arc(64, 92, 8, 0.1, Math.PI - 0.1); c.stroke(); }) }));
    bface.rotation.x = -Math.PI / 2; bface.position.set(-1.25, 2.26, 0); crib.add(bface);
    const mobile = new THREE.Group(); mobile.position.set(-1, 5.0, -2.6); g.add(mobile);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), mat(['#ffd23a', '#ff9ac0', '#9ad8ff', '#b8f0a8', '#ffffff'][i])); st.position.set(Math.cos(a) * 0.8, -0.6, Math.sin(a) * 0.8); mobile.add(st); const str = cyl(0.01, 0.01, 0.6, mat('#ffffff'), 4); str.position.set(Math.cos(a) * 0.8, -0.3, Math.sin(a) * 0.8); mobile.add(str); }
    ctx.crib = crib; ctx.mobile = mobile;
  }
  if (kind === 'living') {
    const sofa = new THREE.Group(); sofa.position.set(-2.5, 0, -3.6); g.add(sofa);
    const sb = bx(5, 1.2, 1.8, mat('#8ab8a8'), 0.05); sb.position.y = 0.8; sofa.add(sb);
    const sbk = bx(5, 1.6, 0.5, mat('#7aa898'), 0.05); sbk.position.set(0, 1.8, -0.7); sofa.add(sbk);
    for (const s of [-1, 1]) { const arm = bx(0.5, 1.6, 1.8, mat('#7aa898'), 0.05); arm.position.set(s * 2.5, 1.0, 0); sofa.add(arm); }
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), mat('#f4c8a0')); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.02, 0.5); g.add(rug);
    const plant = new THREE.Group(); plant.position.set(4.5, 0, -3.8); g.add(plant); const pot = cyl(0.5, 0.4, 1, mat('#d8704a')); pot.position.y = 0.5; plant.add(pot); for (let i = 0; i < 6; i++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), mat('#4aa860')); lf.position.set(Math.cos(i) * 0.4, 1.4 + i * 0.15, Math.sin(i) * 0.4); plant.add(lf); }
  }
  if (kind === 'garden') {
    L.sun.intensity = 2.0;
    const tbl = bx(4.5, 0.2, 2.2, mat('#ffffff'), 0.03); tbl.position.set(0, 1.9, -1.5); g.add(tbl);
    const cloth = bx(4.6, 0.05, 2.3, new THREE.MeshLambertMaterial({ map: tex(64, 64, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ff8aa8'; for (let y = 0; y < 64; y += 16) for (let x = (y / 16 % 2) * 8; x < 64; x += 16) c.fillRect(x, y, 8, 8); }, [4, 2]) })); cloth.position.set(0, 2.02, -1.5); g.add(cloth);
    for (const [x, z] of [[-2, -0.6], [2, -0.6], [-2, -2.4], [2, -2.4]]) { const l = bx(0.12, 1.9, 0.12, mat('#ffffff')); l.position.set(x, 0.95, z); g.add(l); }
    const cake = new THREE.Group(); cake.position.set(0, 2.05, -1.5); g.add(cake);
    const c1 = cyl(0.6, 0.6, 0.5, mat('#ffd8e0'), 24); c1.position.y = 0.25; cake.add(c1); const c2 = cyl(0.42, 0.42, 0.4, mat('#ffffff'), 24); c2.position.y = 0.7; cake.add(c2);
    for (let i = 0; i < 5; i++) { const cd = cyl(0.03, 0.03, 0.3, mat('#5ab0ff'), 6); cd.position.set(Math.cos(i * 1.25) * 0.25, 1.05, Math.sin(i * 1.25) * 0.25); cake.add(cd); const fl = glowSprite('#ffb040', 0.35, 0.9); fl.position.set(Math.cos(i * 1.25) * 0.25, 1.25, Math.sin(i * 1.25) * 0.25); cake.add(fl); }
    const balloons = [];
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshStandardMaterial({ color: ['#ff5a7a', '#ffd23a', '#5ab0ff', '#7ad87a', '#b88aff'][i % 5], roughness: 0.3 })); b.scale.y = 1.2; b.position.set(-4 + i * 1.0, 5 + (i % 3) * 0.6, -3.4 + (i % 2)); g.add(b); balloons.push(b); const s = cyl(0.01, 0.01, 3, mat('#ffffff'), 3); s.position.set(b.position.x, b.position.y - 2, b.position.z); g.add(s); }
    const bunting = new THREE.Group(); g.add(bunting);
    for (let i = 0; i < 14; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 3), mat(['#ff5a7a', '#ffd23a', '#5ab0ff'][i % 3])); f.rotation.x = Math.PI; f.position.set(-6 + i * 0.9, 6.2 - Math.sin(i / 13 * Math.PI) * 0.8, -4); bunting.add(f); }
    const r = rng(31);
    for (let i = 0; i < 10; i++) { const tr = makeTree(r, 1.4); tr.position.set(-14 + r() * 28, 0, -8 - r() * 10); g.add(tr); }
    const fence = new THREE.Group(); g.add(fence); for (let k = 0; k < 30; k++) { const p = bx(0.18, 1.2, 0.18, mat('#ffffff'), 0.02); p.position.set(-12 + k * 0.8, 0.6, -6); fence.add(p); }
    ctx.balloons = balloons; ctx.cake = cake;
    const kids = [];
    const kc = [{ shirt: '#5ab0ff', hair: '#2a1a12' }, { shirt: '#7ad87a', hair: '#e0b84a' }, { shirt: '#ff8a5a', hair: '#5a3a22' }];
    kc.forEach((k, i) => { const c = makeChar({ skin: ['#c98a5a', '#f2cfa8', '#8a5a3a'][i], shirt: k.shirt, pants: '#3a3a5a', hair: k.hair, hairStyle: i === 1 ? 'bun' : 'messy', seed: 90 + i }); c.root.scale.setScalar(0.62); c.root.position.set([-3.2, 3.0, 1.8][i], 0, [0.4, 0.2, 1.2][i]); c.root.rotation.y = [0.5, -0.5, -0.2][i]; g.add(c.root); kids.push(c); });
    ctx.kids = kids;
  }
  if (kind === 'storm') {
    const bed = bx(3.2, 1.1, 5, mat('#c8b4e8'), 0.05); bed.position.set(-2.5, 0.55, -2.4); g.add(bed);
    const duv = bx(3.3, 0.4, 3.2, mat('#e8d0f4'), 0.04); duv.position.set(-2.5, 1.25, -1.6); g.add(duv);
    ctx.flash = new THREE.AmbientLight('#dfe8ff', 0); scene.add(ctx.flash);
  }
  ctx.key = new THREE.PointLight('#fff0e0', 4, 16, 1.2); scene.add(ctx.key);
  ctx.update = (t, cam) => {
    ctx.key.position.copy(cam.position).add(V(0, 0.8, 0));
    if (ctx.mobile) ctx.mobile.rotation.y = t * 0.4;
    if (ctx.balloons) ctx.balloons.forEach((b, i) => { b.position.y += Math.sin(t * 1.5 + i) * 0.003; });
    if (ctx.flash) { const f = (t % 2.6) < 0.1 || ((t % 2.6) > 0.18 && (t % 2.6) < 0.24); ctx.flash.intensity = f ? 2.0 : 0; if (ctx.win) ctx.win.material.color.set(f ? '#dfe8ff' : '#1a2040'); }
  };
  return ctx;
}

// ------------------------------------------------------------ stuffed animals for the workshop (instanced)
function plushGeometry(kind) {
  const parts = [];
  const add = (geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => {
    geo.scale(sx, sy, sz); geo.rotateX(rx); geo.rotateZ(rz); geo.translate(x, y, z);
    const c = new THREE.Color(color); const cols = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < geo.attributes.position.count; i++) cols.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.deleteAttribute('uv'); parts.push(geo.index ? geo.toNonIndexed() : geo);
  };
  const S = (r) => new THREE.SphereGeometry(r, 12, 9);
  const W = '#ffffff', LIGHT = '#f0e0c8', DARK = '#1a1212';
  // all built in a neutral white so the per-instance colour tints them; details in fixed colours
  add(S(0.3), W, 0, 0.32, 0, 1, 1.05, 0.9);
  add(S(0.26), W, 0, 0.78, 0, 1.05, 0.95, 0.95);
  add(S(0.1), LIGHT, 0, 0.72, 0.22, 1.2, 0.85, 0.8);
  add(S(0.04), DARK, -0.1, 0.84, 0.22); add(S(0.04), DARK, 0.1, 0.84, 0.22);
  add(S(0.035), DARK, 0, 0.75, 0.3);
  for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.07, 0.16, 4, 8), W, s * 0.28, 0.42, 0.05, 1, 1, 1, 0, s * 0.5); add(S(0.09), W, s * 0.14, 0.06, 0.08, 1, 0.6, 1.1); }
  if (kind === 'bear') { for (const s of [-1, 1]) add(S(0.09), W, s * 0.19, 0.98, -0.02, 1, 1, 0.5); }
  if (kind === 'rabbit') { for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), W, s * 0.1, 1.18, -0.02, 1, 1, 0.6, 0, s * 0.15); }
  if (kind === 'cat') { for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.08, 0.16, 4), W, s * 0.15, 1.0, 0, 1, 1, 0.6); }
  if (kind === 'fox') { for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.09, 0.22, 4), W, s * 0.15, 1.02, 0, 1, 1, 0.6); add(new THREE.ConeGeometry(0.1, 0.32, 8), W, 0, 0.72, 0.28, 1, 1, 1, Math.PI / 2); add(S(0.14), '#ffffff', 0.0, 0.25, -0.3, 1, 1.4, 1); }
  if (kind === 'lion') { add(new THREE.TorusGeometry(0.26, 0.11, 8, 16), '#c8701a', 0, 0.78, -0.03); for (const s of [-1, 1]) add(S(0.07), W, s * 0.18, 0.98, -0.02); }
  if (kind === 'elephant') { for (const s of [-1, 1]) add(S(0.2), W, s * 0.28, 0.82, -0.04, 0.4, 1, 1); add(new THREE.CapsuleGeometry(0.06, 0.26, 4, 8), W, 0, 0.6, 0.27, 1, 1, 1, 0.3); }
  if (kind === 'dino') { for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.07, 0.16, 4), '#ffd23a', 0, 1.0 - i * 0.18, -0.24 - i * 0.02, 1, 1, 0.6, -0.6); add(new THREE.ConeGeometry(0.12, 0.4, 8), W, 0, 0.2, -0.35, 1, 1, 1, -1.2); }
  return mergeGeometries(parts);
}
export function makePlushCrowd(scene, slots, { seed = 4 } = {}) {
  const kinds = ['bear', 'rabbit', 'cat', 'fox', 'lion', 'elephant', 'dino'];
  const tints = { bear: ['#c98a4a', '#a8734a', '#e0b88a', '#f4f0e8'], rabbit: ['#f4f0e8', '#e8c8d8', '#c8c0b8'], cat: ['#9a9aa8', '#f0a860', '#f4f0e8'], fox: ['#e87a2a', '#d8682a'], lion: ['#e8b85a', '#d8a84a'], elephant: ['#a8b0c8', '#c8b8d8'], dino: ['#6ac87a', '#5ab0a0'] };
  const r = rng(seed);
  const byKind = {}; kinds.forEach(k => byKind[k] = []);
  slots.forEach(s => { const k = kinds[Math.floor(r() * kinds.length)]; byKind[k].push({ ...s, tint: tints[k][Math.floor(r() * tints[k].length)], sc: s.scale * (0.7 + r() * 0.6), ry: s.ry + (r() - 0.5) * 0.6 }); });
  const meshes = [];
  for (const k of kinds) {
    const list = byKind[k]; if (!list.length) continue;
    const im = new THREE.InstancedMesh(plushGeometry(k), new THREE.MeshLambertMaterial({ vertexColors: true }), list.length);
    const d = new THREE.Object3D();
    list.forEach((s, i) => { d.position.set(s.x, s.y, s.z); d.rotation.set(0, s.ry, 0); d.scale.setScalar(s.sc); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new THREE.Color(s.tint)); });
    im.castShadow = true; im.receiveShadow = true; scene.add(im); meshes.push(im);
  }
  return meshes;
}
export function makePlush(kind, tint, scale = 1) {
  const m = new THREE.Mesh(plushGeometry(kind), new THREE.MeshLambertMaterial({ vertexColors: true, color: tint }));
  m.scale.setScalar(scale); m.castShadow = true; return m;
}

// ------------------------------------------------------------ the old alley + shop front
function signTex() {
  return tex(512, 256, (g, W, H) => {
    g.fillStyle = '#6a4424'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d6a73a'; g.lineWidth = 10; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = '#c98a4a'; g.beginPath(); g.arc(110, 150, 52, 0, 7); g.fill(); g.beginPath(); g.arc(110, 86, 40, 0, 7); g.fill(); g.beginPath(); g.arc(80, 54, 14, 0, 7); g.arc(140, 54, 14, 0, 7); g.fill();
    g.fillStyle = '#ffd23a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 14 : 32; g.lineTo(175 + Math.cos(a) * rr, 110 - Math.sin(a) * rr); } g.fill();
    g.fillStyle = '#f4e4c0'; g.font = 'bold 44px serif'; g.textAlign = 'left'; g.fillText("L'Atelier", 230, 110); g.font = 'italic 34px serif'; g.fillText('des amis oubliés', 230, 160);
  });
}
export function buildAlley(scene, { preset = 'street_day' } = {}) {
  const L = applyPreset(scene, preset);
  const g = new THREE.Group(); scene.add(g);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 300), new THREE.MeshLambertMaterial({ map: tex(256, 256, (c, W, H) => { c.fillStyle = '#8a7a7a'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 24) for (let x = (y / 24 % 2) * 14; x < W; x += 28) { c.fillStyle = ['#a8968e', '#9a8a84', '#b4a29a'][(x + y) % 3]; c.beginPath(); c.roundRect(x + 2, y + 2, 24, 20, 6); c.fill(); } }, [28, 60]) }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const r = rng(41);
  const people = [];
  // old commercial street along z (x=0), alley turns at z=-40 toward -x
  for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
    const z = 50 - i * 11; if (side < 0 && z < -30 && z > -52) continue;
    const h = makeHouse({ w: 8, d: 6, floors: 3 }, r); h.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; h.position.set(side * 10, 0, z); g.add(h);
    const awn = bx(0.2, 0.2, 7, mat(['#e85a5a', '#5ab0ff', '#7ad87a', '#ffd23a'][i % 4]), 0.03); awn.position.set(side * 6.3, 3.2, z); g.add(awn);
    const awn2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7), mat(['#e85a5a', '#5ab0ff', '#7ad87a', '#ffd23a'][i % 4], { side: THREE.DoubleSide })); awn2.rotation.set(0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0); awn2.rotation.x = 0; awn2.position.set(side * 5.8, 3.0, z); awn2.rotation.z = side * 0.5; g.add(awn2);
  }
  // alley (narrow) to the shop: from (0,_,-42) toward x=-30
  for (const zs of [-36.5, -47.5]) for (let i = 0; i < 4; i++) { const h = makeHouse({ w: 6.5, d: 5, floors: 3 }, r); h.rotation.y = zs > -40 ? Math.PI : 0; h.position.set(-12 - i * 6.7, 0, zs); g.add(h); }
  const shop = new THREE.Group(); shop.position.set(-40, 0, -42); shop.rotation.y = Math.PI / 2; g.add(shop);
  const front = bx(10, 8, 1, woodMat('#5a3a24', '#3a2414', [2, 2]), 0.08); front.position.set(0, 4, 0); shop.add(front);
  const winM = mat('#ffe0a0', { emissive: '#ffb050', emissiveIntensity: 0.9 });
  for (const s of [-1, 1]) { const w = bx(3.2, 3.0, 0.1, winM, 0.04); w.position.set(s * 3, 2.6, 0.55); shop.add(w); const fr = bx(3.5, 0.2, 0.3, mat('#d6a73a')); fr.position.set(s * 3, 1.05, 0.6); shop.add(fr); }
  const door = new THREE.Group(); door.position.set(-0.9, 0, 0.56); shop.add(door);
  const dm = bx(1.8, 3.6, 0.15, woodMat('#7a3a1e', '#4a2410', [1, 2]), 0.04); dm.position.set(0.9, 1.8, 0); door.add(dm);
  const dw = bx(1.0, 1.2, 0.17, winM); dw.position.set(0.9, 2.5, 0); door.add(dw);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshLambertMaterial({ map: signTex() })); sign.position.set(0, 6.0, 0.6); shop.add(sign);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, 6.28, 0, 1.8), mat('#d6a73a')); bell.position.set(0, 3.8, 0.75); shop.add(bell);
  const glowIn = glowSprite('#ffc070', 10, 0.5); glowIn.position.set(0, 2.5, 1.2); shop.add(glowIn);
  // plushes in the shop windows
  const slots = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) slots.push({ x: s * 3 + (i % 3 - 1) * 0.9, y: 1.2 + Math.floor(i / 3) * 1.0, z: 0.2, ry: 0, scale: 0.9 });
  const crowd = new THREE.Group(); shop.add(crowd); makePlushCrowd(crowd, slots, { seed: 7 });
  // townspeople
  const cols = ['#e85a5a', '#5ab0ff', '#7ad87a', '#b88aff', '#ffd23a'];
  for (let i = 0; i < 8; i++) { const c = makeChar({ skin: ['#f2cfa8', '#c98a5a', '#8a5a3a'][i % 3], shirt: cols[i % 5], pants: '#3a3a5a', hair: ['#2a1a12', '#e0b84a', '#5a3a22'][i % 3], hairStyle: i % 2 ? 'bun' : 'short', seed: 100 + i }); c.root.scale.setScalar(0.9); c.root.position.set((i % 2 ? -3 : 3) + r() * 2 - 1, 0, 40 - i * 10); c.root.rotation.y = i % 2 ? Math.PI : 0; g.add(c.root); people.push(c); }
  for (let i = 0; i < 6; i++) { const l = makeLamp(false); l.position.set(i % 2 ? -5.8 : 5.8, 0, 44 - i * 14); g.add(l); }
  const key = new THREE.PointLight('#fff0e0', 3, 16, 1.2); scene.add(key);
  const ctx = { L, g, shop, door, people, key };
  ctx.shopFront = V(-39.4, 0, -42);
  ctx.update = (t, cam) => { people.forEach((p, i) => { p.root.position.z += (i % 2 ? -1 : 1) * 0.02; p.pose({ t: t + i, walk: 1.1 }); }); key.position.copy(cam.position).add(V(0, 0.8, 0)); };
  return ctx;
}

// ------------------------------------------------------------ inside the workshop
export function buildWorkshop(scene) {
  const L = applyPreset(scene, 'workshop'); L.sun.intensity = 0; L.hemi.intensity = 1.4; L.amb.intensity = 0.45;
  const g = new THREE.Group(); scene.add(g);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), woodMat('#7a5232', '#5a3a20', [6, 8])); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const wallM = woodMat('#6a4428', '#4a2c18', [6, 3]);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), wallM); back.position.set(0, 7, -18); g.add(back);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), wallM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 13, 7, 0); g.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(30, 40), mat('#3a2414')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 14; g.add(ceil);
  for (let i = 0; i < 6; i++) { const beam = bx(30, 0.6, 0.8, mat('#4a2c18')); beam.position.set(0, 13.4, -16 + i * 6); g.add(beam); }
  // tall shelves on both walls + back wall, filled with hundreds of plushes
  const slots = [];
  const shelfM = mat('#8a5a32');
  for (const s of [-1, 1]) for (let lvl = 0; lvl < 6; lvl++) {
    const pl = bx(1.6, 0.15, 34, shelfM, 0.03); pl.position.set(s * 12.1, 1.2 + lvl * 1.9, -1); g.add(pl);
    for (let i = 0; i < 26; i++) slots.push({ x: s * 12.0, y: 1.28 + lvl * 1.9, z: -17 + i * 1.3, ry: -s * Math.PI / 2, scale: 1.2 });
  }
  for (let lvl = 0; lvl < 6; lvl++) { const pl = bx(24, 0.15, 1.6, shelfM, 0.03); pl.position.set(0, 1.2 + lvl * 1.9, -17.2); g.add(pl); for (let i = 0; i < 18; i++) slots.push({ x: -11 + i * 1.3, y: 1.28 + lvl * 1.9, z: -17.2, ry: 0, scale: 1.2 }); }
  makePlushCrowd(g, slots, { seed: 9 });
  // workbenches, sewing machines, spools, fabrics, lamps
  const benches = [];
  for (const [x, z] of [[-4.5, -6], [4.5, -6], [0, 2]]) {
    const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b); benches.push(b);
    const top = bx(5, 0.25, 2.4, woodMat('#a87a4a', '#7a5232', [1, 1]), 0.04); top.position.y = 1.6; b.add(top);
    for (const [lx, lz] of [[-2.3, -1], [2.3, -1], [-2.3, 1], [2.3, 1]]) { const l = bx(0.2, 1.6, 0.2, mat('#5a3a20')); l.position.set(lx, 0.8, lz); b.add(l); }
    const mach = new THREE.Group(); mach.position.set(-1.2, 1.73, 0); b.add(mach);
    const mb = bx(1.4, 0.3, 0.7, mat('#1a1a22'), 0.03); mb.position.y = 0.15; mach.add(mb);
    const arm = bx(0.3, 0.9, 0.5, mat('#1a1a22'), 0.03); arm.position.set(0.5, 0.75, 0); mach.add(arm);
    const top2 = bx(1.2, 0.3, 0.5, mat('#1a1a22'), 0.03); top2.position.set(0, 1.1, 0); mach.add(top2);
    const head = bx(0.25, 0.5, 0.4, mat('#1a1a22'), 0.03); head.position.set(-0.55, 0.75, 0); mach.add(head);
    const goldLine = bx(1.21, 0.05, 0.51, mat('#d6a73a')); goldLine.position.set(0, 1.0, 0); mach.add(goldLine);
    const wheel = cyl(0.25, 0.25, 0.08, mat('#c0c0c8'), 16); wheel.rotation.z = Math.PI / 2; wheel.position.set(0.7, 1.0, 0); mach.add(wheel); b.userData.wheel = wheel;
    for (let i = 0; i < 7; i++) { const sp = cyl(0.12, 0.12, 0.28, mat(['#ff5a5a', '#5ab0ff', '#ffd23a', '#5ad87a', '#b88aff', '#ff9ac0', '#ffffff'][i]), 12); sp.position.set(0.5 + (i % 4) * 0.35, 1.88, -0.6 + Math.floor(i / 4) * 0.4); b.add(sp); }
    for (let i = 0; i < 3; i++) { const fab = bx(0.9, 0.12, 0.6, mat(['#f4a8c0', '#a8d8f4', '#f4e0a8'][i]), 0.02); fab.position.set(1.4, 1.8 + i * 0.12, 0.6); fab.rotation.y = i * 0.2; b.add(fab); }
    const lampG = new THREE.Group(); lampG.position.set(0, 4.8, 0); b.add(lampG);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.6, 16, 1, true), mat('#2a4a3a', { side: THREE.DoubleSide })); lampG.add(shade);
    const bulb = glowSprite('#ffc870', 2.5, 0.9); bulb.position.y = -0.3; lampG.add(bulb);
    const pl = new THREE.PointLight('#ffc070', 22, 12, 1.4); pl.position.y = -0.4; lampG.add(pl);
    const cord = cyl(0.02, 0.02, 8, mat('#1a1a1a'), 4); cord.position.y = 4; lampG.add(cord);
  }
  // photos of children with their plushes
  for (let i = 0; i < 8; i++) { const ph = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.9), new THREE.MeshBasicMaterial({ map: familyPhotoTex(['baby', 'family', 'nino_new'][i % 3]) })); ph.position.set(-8 + i * 2.2, 12.4, -17.9); g.add(ph); }
  // the special photo of Nino new (for shot 44)
  const ninoPhoto = new THREE.Group(); ninoPhoto.position.set(2.55, 1.98, -5.1); ninoPhoto.rotation.x = -0.25; g.add(ninoPhoto);
  const npf = bx(0.9, 0.75, 0.05, mat('#d6a73a'), 0.02); ninoPhoto.add(npf);
  const npp = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.63), new THREE.MeshBasicMaterial({ map: familyPhotoTex('nino_new') })); npp.position.z = 0.03; ninoPhoto.add(npp);
  // heart box (glowing heart pieces)
  const heartBox = new THREE.Group(); heartBox.position.set(-4.0, 1.75, -5.6); g.add(heartBox);
  const hbB = bx(1.2, 0.35, 0.8, woodMat('#5a2e14', '#3a1a0a', [1, 1]), 0.03); hbB.position.y = 0.17; heartBox.add(hbB);
  const hbLid = new THREE.Group(); hbLid.position.set(0, 0.35, -0.4); heartBox.add(hbLid);
  const hbl = bx(1.24, 0.1, 0.84, woodMat('#6a3a1a', '#3a1a0a', [1, 1]), 0.03); hbl.position.set(0, 0.05, 0.42); hbLid.add(hbl);
  const hearts = [];
  for (let i = 0; i < 5; i++) { const h = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); const k = 0.12; s.moveTo(0, -0.9 * k); s.bezierCurveTo(-1.2 * k, -0.1 * k, -0.9 * k, 0.9 * k, 0, 0.45 * k); s.bezierCurveTo(0.9 * k, 0.9 * k, 1.2 * k, -0.1 * k, 0, -0.9 * k); return s; })()), new THREE.MeshBasicMaterial({ color: ['#e04a6a', '#e87a98', '#f0b020', '#4a98e4', '#8868e4'][i], side: THREE.DoubleSide })); h.rotation.x = -Math.PI / 2; h.position.set(-0.4 + i * 0.2, 0.37, 0); heartBox.add(h); hearts.push(h); const gl = glowSprite('#ffd27a', 0.5, 0.7); gl.position.set(-0.4 + i * 0.2, 0.5, 0); heartBox.add(gl); }
  // repaired old plushes with heart patches near the artisan
  const veterans = [];
  for (let i = 0; i < 3; i++) { const p = makePlush(['bear', 'rabbit', 'cat'][i], ['#9c8c7c', '#c8c0b8', '#8a8a96'][i], 1.5); p.position.set(5.5 + i * 0.85, 1.73, -5.3 - i * 0.2); p.rotation.y = 0.9; g.add(p);
    const hs = new THREE.Shape(); const q = 0.09; hs.moveTo(0, -0.9 * q); hs.bezierCurveTo(-1.2 * q, -0.1 * q, -0.9 * q, 0.9 * q, 0, 0.45 * q); hs.bezierCurveTo(0.9 * q, 0.9 * q, 1.2 * q, -0.1 * q, 0, -0.9 * q);
    const hp = new THREE.Mesh(new THREE.ShapeGeometry(hs), new THREE.MeshLambertMaterial({ map: starFabricTex(['#3a62b8', '#e85a7a', '#5ab0a0'][i]), side: THREE.DoubleSide })); hp.position.set(0, 0.36, 0.275); p.add(hp); veterans.push(p); }
  // the living plushes of shot 42
  const living = {
    rabbit: makePlush('rabbit', '#f4f0e8', 1.5), lion: makePlush('lion', '#e8b85a', 1.6), elephant: makePlush('elephant', '#a8b0c8', 1.7), small: makePlush('bear', '#e0b88a', 1.2),
  };
  living.rabbit.position.set(-11.8, 1.28 + 1.9, -6); living.rabbit.rotation.y = Math.PI / 2; g.add(living.rabbit);
  living.lion.position.set(-11.8, 1.28 + 1.9, -3.5); living.lion.rotation.y = Math.PI / 2; g.add(living.lion);
  living.elephant.position.set(-11.8, 1.28, -1); living.elephant.rotation.y = Math.PI / 2; g.add(living.elephant);
  living.small.position.set(-11.8, 1.28, 0.2); living.small.rotation.y = Math.PI / 2; g.add(living.small);
  const motes = makePuffs({ n: 80, color: '#ffd8a0', opacity: 0.7, size: [0.04, 0.12], life: 10, additive: true, fog: false, emit: (s, a) => V(-11 + s[0] * 22, 1 + s[1] * 10 + Math.sin(a * 6 + s[3] * 6) * 0.3, -16 + s[2] * 26) });
  g.add(motes);
  const key = new THREE.PointLight('#fff0e0', 4, 16, 1.2); scene.add(key);
  const ctx = { L, g, benches, heartBox, hbLid, hearts, ninoPhoto, veterans, living, motes, key };
  ctx.update = (t, cam) => { motes.update(t); benches.forEach(b => b.userData.wheel.rotation.x = t * 4); key.position.copy(cam.position).add(V(0, 0.8, 0)); };
  return ctx;
}

// ------------------------------------------------------------ nightmare smoke (soft, not scary)
export function makeNightmare(origin, { n = 50, size = [0.5, 1.6], spread = 1.2, target = null } = {}) {
  const g = new THREE.Group();
  const smoke = makePuffs({ n, color: '#8a5ac8', opacity: 0.6, size, life: 3, fog: false, emit: (s, a) => {
    const base = origin.clone().add(V((s[0] - 0.5) * spread, a * 1.2 + s[1] * 0.6, (s[2] - 0.5) * spread));
    if (g.userData.pull > 0 && target) base.lerp(target, Math.min(1, g.userData.pull * (0.4 + s[3] * 0.8)));
    return base;
  } });
  g.add(smoke);
  const clouds = makePuffs({ n: 12, color: '#3a2a5a', opacity: 0.55, size: [0.4, 0.9], life: 4, fog: false, emit: (s, a) => {
    const base = origin.clone().add(V(Math.cos(s[0] * 6.28 + a * 2) * spread * 0.6, 0.8 + s[1] * 0.8, Math.sin(s[0] * 6.28 + a * 2) * spread * 0.6));
    if (g.userData.pull > 0 && target) base.lerp(target, Math.min(1, g.userData.pull * (0.5 + s[3] * 0.6)));
    return base;
  } });
  g.add(clouds);
  // abstract dream fragments: slowly spinning translucent shards
  const shards = [];
  for (let i = 0; i < 0; i++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.12 + (i % 3) * 0.05), new THREE.MeshBasicMaterial({ color: ['#b88aff', '#6a5ac8', '#d8a8ff'][i % 3], transparent: true, opacity: 0.7, fog: false })); g.add(m); shards.push({ m, a: i / 9 * 6.28, r: 0.5 + (i % 3) * 0.3, h: 0.6 + (i % 4) * 0.25 }); }
  const sparks = makePuffs({ n: 40, color: '#c8a8ff', opacity: 1, size: [0.03, 0.08], life: 1.5, additive: true, fog: false, emit: (s, a) => origin.clone().add(V((s[0] - 0.5) * spread * 1.5, s[1] * 1.8, (s[2] - 0.5) * spread * 1.5)) });
  g.add(sparks);
  g.userData.pull = 0;
  g.update = (t, pull = 0, scale = 1) => {
    g.userData.pull = pull;
    smoke.update(t); clouds.update(t * 0.8); sparks.update(t);
    shards.forEach(({ m, a, r, h }, i) => { const p = origin.clone().add(V(Math.cos(a + t * 0.5) * r * scale, h * scale, Math.sin(a + t * 0.5) * r * scale)); if (pull > 0 && target) p.lerp(target, Math.min(1, pull * 1.1)); m.position.copy(p); m.rotation.set(t + i, t * 0.7, 0); m.material.opacity = 0.7 * (1 - Math.max(0, pull - 0.6) / 0.4); });
    smoke.children.forEach(s => s.material.opacity *= (1 - Math.max(0, pull - 0.7) / 0.3));
  };
  return g;
}
