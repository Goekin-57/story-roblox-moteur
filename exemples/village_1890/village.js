// « Le village bloqué en 1890 » : décors, personnages et accessoires.
// Pièces réutilisables (cheval, charrette, puits, bougie, téléphone, tablette, voiture, immeubles,
// panneaux, clôture, caméra de surveillance, route) + décors de l'histoire.
import * as THREE from 'three';
import { makeChar, makeHouse, makeTree, mat, lerp, ease, rng } from './base.js';
import { applyPreset, aimSun, makeTerrain, makeForest, glowSprite, makePuffs, fbm, perlin, PRESETS } from './env.js';
import { bx, cyl } from './train.js';
import { addBackpack, makeRocks, makeBird } from './props.js';
import { surface } from './textures.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const sm = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export { lerp, ease, aimSun, glowSprite, makePuffs, mat };
const lab = (o, l) => { o.userData.label = l; return o; };

// ---------------------------------------------------------------- lumières (palette du brief)
Object.assign(PRESETS, {
  sepia: { sky: ['#8fb3d9', '#f3d9a8', '#ffe9c2'], fog: ['#f0d6a8', 0.0032], hemi: ['#fff0d0', '#7a5a3a', 1.35], sun: ['#ffd9a0', 2.1, [0.5, 0.75, 0.35]], amb: ['#ffcf8a', 0.25], stars: false },
  village_night: { sky: ['#060a1e', '#142048', '#2a3866'], fog: ['#1a2448', 0.004], hemi: ['#8aa0e0', '#2a2030', 0.9], sun: ['#9fb4ff', 0.8, [-0.4, 0.8, 0.3]], amb: ['#ffb070', 0.18], stars: true, moon: true },
  forest_blue: { sky: ['#0a1428', '#1c3050', '#2c4a66'], fog: ['#22384e', 0.024], hemi: ['#9ab8e0', '#2a3a3a', 1.45], sun: ['#a8c4ff', 0.7, [-0.3, 0.8, 0.4]], amb: ['#6a8ab0', 0.25], stars: false },
  forest_morning: { sky: ['#7ab0d8', '#d8e8d0', '#f0f0d0'], fog: ['#c8d8c0', 0.018], hemi: ['#f4ffe0', '#4a5a3a', 1.3], sun: ['#fff0c8', 1.9, [0.4, 0.7, 0.3]], amb: ['#e8ffd0', 0.22], stars: false },
  tunnel: { sky: ['#101014', '#18181c', '#202024'], fog: ['#cfd8e0', 0.0], hemi: ['#e8f0ff', '#303038', 0.9], sun: ['#ffffff', 0.0, [0, 1, 0]], amb: ['#d0e0ff', 0.35], stars: false },
  city_dusk: { sky: ['#1a2a6a', '#e06a8a', '#ffb070'], fog: ['#d88a8a', 0.0018], hemi: ['#ffd8e8', '#3a3050', 1.25], sun: ['#ffb070', 1.9, [-0.7, 0.25, -0.4]], amb: ['#ff9aaa', 0.25], stars: false, sunDisc: true },
  city_day: { sky: ['#2a7ad8', '#8cc8ff', '#e0f4ff'], fog: ['#cde6ff', 0.0016], hemi: ['#ffffff', '#5a6a7a', 1.45], sun: ['#fff8e8', 2.3, [0.4, 0.8, 0.3]], amb: ['#e0f0ff', 0.25], stars: false },
});
export function setLight(S, name, opts) {
  const L = applyPreset(S.scene, name, opts);
  S.ctx.L = L;
  return L;
}

// ---------------------------------------------------------------- personnages
export function makeNoah() {
  const c = makeChar({ name: 'Noah', hero: true, skin: '#e2a878', shirt: '#dcc89c', pants: '#6e4a2c', shoes: '#3a2618', hair: '#5a3418', hairStyle: 'messy', seed: 1 });
  addBackpack(c, '#cbb488');
  c.root.scale.setScalar(0.5);
  return c;
}
export function makePere() {
  const c = makeChar({ name: 'Père', hero: true, skin: '#d29a6c', shirt: '#6e4a30', pants: '#4a3a2c', shoes: '#2a1e16', hair: '#3a2418', hairStyle: 'short', beard: '#3a2418', seed: 2 });
  const inner = bx(0.42, 1.05, 0.06, mat('#8c8c92')); inner.position.set(0, 0.6, 0.29); c.torso.add(inner); // chemise grise sous la veste
  c.root.scale.setScalar(0.62);
  return c;
}
export function makeChef() {
  const c = makeChar({ name: 'Chef', hero: true, skin: '#e2b28e', shirt: '#1c1c22', pants: '#1c1c22', shoes: '#141414', hair: '#ececec', hairStyle: 'short', mustache: '#e8e8e8', beard: '#dddddd', seed: 3 });
  const coat = bx(1.12, 0.9, 0.62, mat('#1c1c22'), 0.04); coat.position.set(0, -0.3, 0); c.torso.add(coat); // long manteau
  c.root.scale.setScalar(0.62);
  return c;
}
export function makeEmma() {
  const c = makeChar({ name: 'Emma', hero: true, skin: '#c98a5e', shirt: '#d8343a', pants: '#2a2e44', shoes: '#f0f0f0', hair: '#141414', hairStyle: 'bun', seed: 4 });
  const badge = bx(0.2, 0.14, 0.04, mat('#f4f4f4')); badge.position.set(0.25, 0.85, 0.3); c.torso.add(badge);
  c.root.scale.setScalar(0.6);
  return c;
}
const OLD = { shirts: ['#c8b48c', '#8a6a4a', '#6a7a8a', '#a8a090', '#7a5a5a', '#e0d4b8', '#5a6a5a'], pants: ['#4a3a2a', '#3a3a44', '#5a4a3a', '#2a2a30'], hair: ['#3a2418', '#5a3a20', '#1a1410', '#8a6a40', '#c8c8c8'], skin: ['#e2b08a', '#c98654', '#a86a44', '#f0c8a0'] };
export function makeVillager(seed, { kid = false, modern = false } = {}) {
  const r = rng(seed * 31 + 7); const p = a => a[Math.floor(r() * a.length)];
  const hats = [null, null, 'flat', 'top'];
  const c = makeChar({ skin: p(OLD.skin), shirt: modern ? p(['#2f7ad0', '#e05a3a', '#3fae5a', '#f0c030', '#8a5ad0']) : p(OLD.shirts), pants: p(OLD.pants), shoes: '#2a1e16', hair: p(OLD.hair), hairStyle: p(['short', 'messy', 'bun']), hat: kid || modern ? null : p(hats), hatColor: '#3a2a22', seed });
  c.root.scale.setScalar(kid ? 0.42 : 0.58 + r() * 0.06);
  return c;
}

// ---------------------------------------------------------------- terrain de la vallée
export const PAL_VALLEY = { low: '#8fb35a', mid: '#9a9a6a', rock: '#6e665e', high: '#f2f2f4', forest: '#2f5a3a' };
export function valleyH(x, z, { flat = 95, peak = 135 } = {}) {
  const r = Math.hypot(x, z * 1.1);
  const k = sm(flat, flat + 170, r);
  const n = 1 - Math.abs(valleyN(x * 0.01, z * 0.01)), n2 = 1 - Math.abs(valleyN(x * 0.03 + 5, z * 0.03));
  return k * peak * (0.35 + 0.5 * n * n + 0.15 * n2) + (1 - k) * (fbm(valleyN, x * 0.02, z * 0.02, 2) * 0.25);
}
const valleyN = perlin(21);

// ---------------------------------------------------------------- accessoires 1890
export function makeHorse(color = '#7a4a2a') {
  const g = lab(new THREE.Group(), 'cheval');
  const coat = mat(color), dark = mat('#2a1a12'), light = mat('#e8dcc8');
  const body = bx(0.9, 0.9, 2.2, coat, 0.04); body.position.y = 1.7; g.add(body);
  const neck = new THREE.Group(); neck.position.set(0, 2.0, 0.95); g.add(neck);
  const n = bx(0.55, 1.1, 0.6, coat, 0.04); n.position.set(0, 0.45, 0.15); n.rotation.x = 0.5; neck.add(n);
  const head = bx(0.5, 0.55, 1.0, coat, 0.04); head.position.set(0, 0.95, 0.55); neck.add(head);
  const muzzle = bx(0.46, 0.4, 0.3, light); muzzle.position.set(0, 0.88, 1.1); neck.add(muzzle);
  for (const s of [-1, 1]) {
    const eye = bx(0.06, 0.12, 0.12, mat('#111')); eye.position.set(s * 0.26, 1.05, 0.75); neck.add(eye);
    const ear = bx(0.12, 0.25, 0.1, coat); ear.position.set(s * 0.16, 1.32, 0.25); neck.add(ear);
  }
  const mane = bx(0.16, 0.9, 0.5, dark); mane.position.set(0, 0.7, -0.05); mane.rotation.x = 0.5; neck.add(mane);
  const tail = bx(0.18, 0.9, 0.18, dark); tail.position.set(0, 1.55, -1.2); tail.rotation.x = 0.35; g.add(tail);
  const legs = [];
  for (const [x, z] of [[-0.3, 0.8], [0.3, 0.8], [-0.3, -0.8], [0.3, -0.8]]) {
    const p = new THREE.Group(); p.position.set(x, 1.35, z); g.add(p);
    const l = bx(0.24, 1.25, 0.26, coat, 0.03); l.position.y = -0.62; p.add(l);
    const h = bx(0.26, 0.16, 0.28, dark); h.position.y = -1.27; p.add(h);
    legs.push(p);
  }
  g.legs = legs; g.neck = neck; g.tail = tail;
  g.animate = (t, speed = 1) => {
    legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 7 * speed + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.45 * Math.min(1, speed); });
    neck.rotation.x = Math.sin(t * 7 * speed) * 0.05 * speed + (speed < 0.1 ? Math.sin(t * 0.8) * 0.12 + 0.15 : 0);
    tail.rotation.z = Math.sin(t * 2.3) * 0.2;
    body.position.y = 1.7 + Math.abs(Math.sin(t * 7 * speed)) * 0.06 * speed;
  };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function makeCart({ load = 'hay' } = {}) {
  const g = lab(new THREE.Group(), 'charrette');
  const wood = surface('planks', { color: '#9a6a3a', tile: 1.2 });
  const bed = bx(1.8, 0.2, 2.6, wood, 0.04); bed.position.y = 1.1; g.add(bed);
  for (const s of [-1, 1]) { const side = bx(0.12, 0.6, 2.6, wood, 0.03); side.position.set(s * 0.9, 1.45, 0); g.add(side); }
  const back = bx(1.8, 0.6, 0.12, wood, 0.03); back.position.set(0, 1.45, -1.3); g.add(back);
  const wheels = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * 1.02, 0.7, -0.4); g.add(w);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 6, 18), mat('#5a3a22')); rim.rotation.y = Math.PI / 2; w.add(rim);
    for (let k = 0; k < 4; k++) { const sp = bx(0.06, 1.2, 0.08, mat('#7a5232')); sp.rotation.x = k * Math.PI / 4; w.add(sp); }
    wheels.push(w);
  }
  for (const s of [-1, 1]) { const shaft = bx(0.1, 0.1, 2.4, mat('#7a5232')); shaft.position.set(s * 0.55, 1.35, 2.3); g.add(shaft); }
  if (load === 'hay') { const hay = bx(1.6, 0.6, 2.2, surface('grass', { color: '#d8b85a', tile: 1 }), 0.03); hay.position.y = 1.55; g.add(lab(hay, 'foin')); }
  if (load === 'barrels') for (let i = 0; i < 3; i++) { const b = cyl(0.36, 0.36, 0.8, mat('#8a5a32')); b.position.set(0, 1.6, -0.8 + i * 0.8); g.add(b); }
  g.wheels = wheels;
  g.roll = (dist) => wheels.forEach(w => { w.rotation.x = -dist / 0.62; });
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
// cheval attelé : avance le long de +z local
export function makeTeam(color, load) {
  const g = new THREE.Group(); const h = makeHorse(color); const c = makeCart({ load });
  h.position.z = 3.2; g.add(h); g.add(c); g.horse = h; g.cart = c;
  g.go = (t, speed) => { h.animate(t, speed); c.roll(t * speed * 2.2); };
  return g;
}
export function makeWell() {
  const g = lab(new THREE.Group(), 'puits');
  const stone = surface('stone', { color: '#a8a090', tile: 1.0 });
  const ring = cyl(1.3, 1.4, 1.1, stone, 16); ring.position.y = 0.55; g.add(ring);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), mat('#24384a')); water.rotation.x = -Math.PI / 2; water.position.y = 0.9; g.add(water);
  for (const s of [-1, 1]) { const p = bx(0.2, 2.2, 0.2, mat('#6a4a2a'), 0.03); p.position.set(s * 1.25, 1.9, 0); g.add(p); }
  const beam = bx(2.8, 0.18, 0.18, mat('#6a4a2a'), 0.03); beam.position.y = 2.9; g.add(beam);
  const roofS = new THREE.Shape(); roofS.moveTo(-1.2, 0); roofS.lineTo(0, 0.9); roofS.lineTo(1.2, 0); roofS.lineTo(-1.2, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofS, { depth: 3.2, bevelEnabled: false }), mat('#6a3a2a')); roof.rotation.y = Math.PI / 2; roof.position.set(-1.6, 3.0, 0); g.add(roof);
  const bucket = cyl(0.25, 0.2, 0.35, mat('#8a6a4a')); bucket.position.set(0.3, 1.6, 0); g.add(bucket);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function makeCandle(h = 0.35) {
  const g = lab(new THREE.Group(), 'bougie');
  const holder = cyl(0.12, 0.14, 0.05, mat('#c8a050')); g.add(holder);
  const c = cyl(0.05, 0.05, h, mat('#f4ead0')); c.position.y = h / 2 + 0.02; g.add(c);
  const flame = glowSprite('#ffb84a', 0.5, 0.95); flame.position.y = h + 0.1; g.add(flame);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff2c0' })); core.scale.y = 1.8; core.position.y = h + 0.07; g.add(core);
  const light = new THREE.PointLight('#ffb060', 2.2, 6, 1.6); light.position.y = h + 0.15; g.add(light);
  g.flicker = t => { const k = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.3 + 1); light.intensity = 2.2 * k; flame.scale.setScalar(0.5 * k); core.scale.set(1, 1.8 * k, 1); };
  return g;
}
function canvas(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function calendarTex(month = 'DÉCEMBRE', year = '1890', mark = 2) {
  return canvas(512, 680, (g, W, H) => {
    g.fillStyle = '#efe2c4'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(110,80,40,${Math.random() * 0.06})`; g.fillRect(Math.random() * W, Math.random() * H, 3, 1); }
    g.fillStyle = '#7a1e1e'; g.fillRect(0, 0, W, 150);
    g.fillStyle = '#f4e8cc'; g.textAlign = 'center'; g.font = 'bold 56px Georgia, serif'; g.fillText(month, W / 2, 70);
    g.font = 'bold 64px Georgia, serif'; g.fillText(year, W / 2, 135);
    g.fillStyle = '#3a2a1a'; g.font = '26px Georgia, serif';
    ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((d, i) => g.fillText(d, 50 + i * 69, 195));
    g.font = '34px Georgia, serif';
    for (let d = 1; d <= 31; d++) {
      const k = d + 0, col = k % 7, row = Math.floor(k / 7);
      const x = 50 + col * 69, y = 250 + row * 78;
      g.fillStyle = col === 6 ? '#8a2a2a' : '#3a2a1a'; g.fillText(String(d), x, y);
      if (d === mark) { g.strokeStyle = '#a02020'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y - 12, 28, 26, 0, 0, 7); g.stroke(); }
    }
  });
}
export function legendTex() {
  // gravure ancienne : villes détruites, présentée comme une légende
  return canvas(640, 820, (g, W, H) => {
    g.fillStyle = '#e8d6b0'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(90,60,30,${Math.random() * 0.07})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    g.strokeStyle = '#5a3a1e'; g.lineWidth = 8; g.strokeRect(24, 24, W - 48, H - 48);
    g.fillStyle = '#4a2e18'; g.textAlign = 'center'; g.font = 'italic bold 40px Georgia, serif'; g.fillText('La Grande Catastrophe', W / 2, 92);
    // ciel d'orage
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(60,40,20,0.35)'; g.lineWidth = 2; const y = 140 + Math.random() * 200; g.beginPath(); g.moveTo(60, y); g.bezierCurveTo(200, y - 30, 400, y + 30, W - 60, y); g.stroke(); }
    // silhouettes de ruines
    g.fillStyle = '#3a2412';
    let x = 60; const r = rng(9);
    while (x < W - 60) { const w = 30 + r() * 50, h = 80 + r() * 220; g.fillRect(x, 640 - h, w, h); for (let k = 0; k < 4; k++) { g.clearRect(x + r() * w, 640 - h + r() * h * 0.5, 6, 10); } g.beginPath(); g.moveTo(x, 640 - h); g.lineTo(x + w * r(), 640 - h - 30 * r()); g.lineTo(x + w, 640 - h); g.fill(); x += w + 6; }
    g.fillRect(60, 640, W - 120, 40);
    // fumée
    for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(70,50,30,0.22)'; g.beginPath(); g.arc(80 + r() * (W - 160), 260 + r() * 200, 30 + r() * 40, 0, 7); g.fill(); }
    g.font = 'italic 28px Georgia, serif'; g.fillText('« Au-delà des montagnes, il ne reste rien. »', W / 2, 750);
  });
}
export function makeFrame(tex, w, h, label) {
  const g = lab(new THREE.Group(), label || 'cadre');
  const fr = bx(w + 0.16, h + 0.16, 0.08, mat('#5a3a1e'), 0.02); g.add(fr);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex })); pic.position.z = 0.05; pic.userData.keepUV = true; g.add(pic);
  return g;
}
export function makeLantern(lit = true) {
  const g = lab(new THREE.Group(), 'lanterne');
  const base = bx(0.3, 0.06, 0.3, mat('#2a2a2a')); g.add(base);
  const glass = bx(0.24, 0.36, 0.24, new THREE.MeshLambertMaterial({ color: '#ffe0a0', emissive: lit ? '#ffb040' : '#000000', emissiveIntensity: 0.9 })); glass.position.y = 0.22; g.add(glass);
  const top = bx(0.32, 0.08, 0.32, mat('#2a2a2a')); top.position.y = 0.44; g.add(top);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 5, 12, Math.PI), mat('#2a2a2a')); handle.position.y = 0.5; g.add(handle);
  if (lit) { const l = new THREE.PointLight('#ffb050', 3, 9, 1.5); l.position.y = 0.25; g.add(l); const s = glowSprite('#ffc060', 1.6, 0.8); s.position.y = 0.22; g.add(s); g.light = l; }
  return g;
}
export function makeFieldRows(w, d, color = '#c8b04a') {
  const g = lab(new THREE.Group(), 'champ');
  const soil = bx(w, 0.12, d, surface('dirt', { color: '#7a5a3a', tile: 2 })); soil.position.y = 0.06; g.add(soil);
  const n = Math.floor(d / 0.9);
  const geo = new THREE.BoxGeometry(w - 0.6, 0.55, 0.4);
  for (let i = 0; i < n; i++) { const row = new THREE.Mesh(geo, mat(color)); row.position.set(0, 0.38, -d / 2 + 0.45 + i * 0.9); row.castShadow = true; g.add(row); }
  return g;
}
export function makeFence(len, { post = '#6a4a2a', rail = '#8a6a4a' } = {}) {
  const g = lab(new THREE.Group(), 'barrière en bois');
  const n = Math.max(2, Math.round(len / 2));
  for (let i = 0; i <= n; i++) { const p = bx(0.18, 1.2, 0.18, mat(post)); p.position.set(-len / 2 + i * len / n, 0.6, 0); g.add(p); }
  for (const y of [0.45, 0.95]) { const r = bx(len, 0.1, 0.08, mat(rail)); r.position.y = y; g.add(r); }
  return g;
}
export function makeChurch() {
  const g = lab(new THREE.Group(), 'église');
  const stone = surface('stone', { color: '#b8ae98', tile: 1.6 });
  const nave = bx(7, 6, 11, stone, 0.08); nave.position.y = 3; g.add(nave);
  const rs = new THREE.Shape(); rs.moveTo(-4, 0); rs.lineTo(0, 3.4); rs.lineTo(4, 0); rs.lineTo(-4, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 11.6, bevelEnabled: false }), mat('#5a3a30')); roof.position.set(0, 6, -5.8); g.add(roof);
  const tower = bx(3.2, 12, 3.2, stone, 0.08); tower.position.set(0, 6, 6.4); g.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5, 4), mat('#4a3030')); spire.rotation.y = Math.PI / 4; spire.position.set(0, 14.5, 6.4); g.add(spire);
  const bellW = bx(1.4, 1.6, 0.2, mat('#1a1410')); bellW.position.set(0, 10, 8.05); g.add(bellW);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.6, 0.8, 10), mat('#c8a040')); bell.position.set(0, 10, 7.6); g.add(bell); g.bell = bell;
  const door = bx(1.6, 2.6, 0.15, mat('#5a3420')); door.position.set(0, 1.3, 8.05); g.add(door);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- décor : le village
// Rue principale le long de x (z = 0), maisons de chaque côté, puits sur la place, église à l'ouest,
// champs à l'est, montagnes tout autour.
export function buildVillage(S, { night = false, people = true, teams = true, light } = {}) {
  const scene = S.scene;
  const L = setLight(S, light || (night ? 'village_night' : 'sepia'));
  const ground = makeTerrain({ size: 900, seg: 160, height: (x, z) => valleyH(x, z), palette: PAL_VALLEY });
  lab(ground, 'sol'); scene.add(ground);
  const road = bx(80, 0.06, 6, surface('dirt', { color: '#a88a62', tile: 2.5 })); road.position.set(0, 0.03, 0); road.receiveShadow = true; scene.add(lab(road, 'rue'));
  const square = bx(16, 0.07, 10, surface('cobble', { color: '#c8bca4', tile: 2.5 })); square.position.set(0, 0.035, 3); scene.add(lab(square, 'place'));
  const r = rng(5);
  const WALL = ['#c8b898', '#b8a888', '#d8c8a8', '#a89a84', '#c0a888'], ROOF = ['#6a3a2a', '#5a4030', '#7a4a32', '#4a3a34'];
  const houses = [];
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = -27 + i * 9 + (side > 0 ? 3 : 0);
    if (side > 0 && Math.abs(x) < 7) continue; // place du puits
    const h = makeHouse({ w: 6 + r() * 1.5, d: 5.5, floors: 1 + (r() < 0.6 ? 1 : 0), wall: WALL[Math.floor(r() * 5)], roof: ROOF[Math.floor(r() * 4)], door: '#5a3a22', timber: true, night }, r);
    h.position.set(x, 0, side * 9.5); h.rotation.y = side > 0 ? Math.PI : 0; lab(h, 'maison'); scene.add(h); houses.push(h);
  }
  const church = makeChurch(); church.position.set(-38, 0, -2); church.rotation.y = Math.PI / 2; scene.add(church);
  const well = makeWell(); well.position.set(0, 0, 4.5); scene.add(well);
  for (const [x, z, w, d, c] of [[48, -20, 18, 22, '#c8b04a'], [48, 14, 18, 18, '#8ab04a'], [70, -4, 14, 30, '#d0b860'], [-60, 22, 16, 16, '#9ab84a']]) {
    const f = makeFieldRows(w, d, c); f.position.set(x, valleyH(x, z), z); scene.add(f);
  }
  const fence = makeFence(30); fence.position.set(48, 0, -3); scene.add(fence);
  for (let i = 0; i < 40; i++) {
    const a = r() * 6.28, rr = 34 + r() * 40, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (x > 36 && x < 80 && z > -34 && z < 26) continue;
    const t = makeTree(r, 0.9 + r() * 0.5); t.position.set(x, valleyH(x, z), z); lab(t, 'arbre'); scene.add(t);
  }
  const forest = makeForest({ height: (x, z) => valleyH(x, z), count: 900, area: [-260, -260, 260, 260], accept: (x, y, z) => Math.hypot(x, z) > 90 && y < 90, snow: false, scale: [1.2, 2.6], seed: 8 });
  scene.add(forest);
  const ctx = { L, houses, well, church, ground, ups: [] };
  // charrettes et passants
  if (teams) {
    const t1 = makeTeam('#7a4a2a', 'hay'); t1.rotation.y = Math.PI / 2; scene.add(t1);
    const t2 = makeTeam('#d8d0c0', 'barrels'); t2.rotation.y = -Math.PI / 2; scene.add(t2);
    const d1 = makeVillager(41); t1.add(d1.root); d1.root.position.set(0, 1.25, 0.9); d1.root.scale.setScalar(0.55);
    ctx.ups.push(t => { t1.position.set(-30 + t * 2.6, 0, -1.3); t1.go(t, 1); d1.pose({ t, sit: 1 }); t2.position.set(24 - t * 2.2, 0, 1.4); t2.go(t, 0.85); });
    ctx.teams = [t1, t2];
  }
  if (people) {
    const folks = [];
    for (let i = 0; i < 14; i++) {
      const v = makeVillager(100 + i, { kid: i % 5 === 4 }); const dir = r() < 0.5 ? 1 : -1;
      const x0 = -26 + r() * 52, z = (r() < 0.5 ? -1 : 1) * (3.6 + r() * 1.8); const sp = 0.8 + r() * 0.6, still = r() < 0.35;
      v.root.position.set(x0, 0, z); v.root.rotation.y = still ? (z > 0 ? Math.PI : 0) : dir * Math.PI / 2; scene.add(v.root);
      folks.push({ v, x0, z, dir, sp, still });
    }
    ctx.ups.push(t => folks.forEach(f => { if (f.still) f.v.pose({ t, talk: Math.sin(t + f.x0) > 0 }); else { f.v.root.position.x = f.x0 + f.dir * f.sp * t; f.v.pose({ t, walk: 1.3 }); } }));
    ctx.folks = folks;
  }
  // fumées de cheminée et oiseaux
  const smoke = makePuffs({ n: 50, color: night ? '#5a6080' : '#e8e0d8', opacity: 0.35, size: [1.5, 4], life: 5, emit: (sd, age) => { const h = houses[Math.floor(sd[0] * houses.length)]; return h.position.clone().add(V((sd[1] - 0.5) * 2 + age * 2, h.userData.h + 3 + age * 7, (sd[2] - 0.5) * 2)); } });
  scene.add(smoke);
  ctx.ups.push(t => smoke.update?.(t));
  if (!night) for (let i = 0; i < 5; i++) { const b = makeBird('#3a3030'); b.scale.setScalar(0.6); scene.add(b); const a0 = i * 1.3; ctx.ups.push(t => { const a = a0 + t * 0.4; b.position.set(Math.cos(a) * 30, 22 + i, Math.sin(a) * 30 - 10); b.rotation.y = -a; b.setFlap(Math.sin(t * 10 + i) * 0.6); }); }
  S.ctx.update = (t, cam) => { ctx.ups.forEach(f => f(t)); };
  return ctx;
}

// ---------------------------------------------------------------- décor : intérieur de la maison de Noah
// Pièce 10 x 8 : table et bougie au centre, fenêtre à volets au fond (z = -4), lit de Noah à droite, calendrier au mur gauche.
export function buildInterior(S, { night = true } = {}) {
  const scene = S.scene;
  const L = setLight(S, 'interior');
  L.hemi.intensity = night ? 0.75 : 1.0; L.amb.intensity = night ? 0.3 : 0.45;
  const planks = surface('planks', { color: '#8a5a34', tile: 1.6 });
  const floor = bx(10, 0.2, 8, surface('planks', { color: '#7a4e2e', tile: 1.4 })); floor.position.y = -0.1; scene.add(lab(floor, 'plancher'));
  const back = bx(10, 4.5, 0.25, planks); back.position.set(0, 2.25, -4); scene.add(lab(back, 'mur du fond'));
  const left = bx(0.25, 4.5, 8, planks); left.position.set(-5, 2.25, 0); scene.add(lab(left, 'mur gauche'));
  const right = bx(0.25, 4.5, 8, planks); right.position.set(5, 2.25, 0); scene.add(lab(right, 'mur droit'));
  const ceil = bx(10, 0.2, 8, planks); ceil.position.set(0, 4.6, 0); scene.add(lab(ceil, 'plafond'));
  for (let i = -2; i <= 2; i++) { const b = bx(0.3, 0.3, 8, mat('#4a2e1a')); b.position.set(i * 2.2, 4.35, 0); scene.add(lab(b, 'poutre')); }
  // fenêtre avec volets
  const win = new THREE.Group(); win.position.set(1.5, 2.3, -3.86); scene.add(lab(win, 'fenêtre'));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), new THREE.MeshBasicMaterial({ color: night ? '#1c2a5a' : '#bfe0ff' })); win.add(glass);
  const frame = bx(1.8, 1.7, 0.1, mat('#5a3a22')); frame.position.z = -0.06; win.add(frame);
  const cross = bx(0.08, 1.5, 0.06, mat('#5a3a22')); cross.position.z = 0.03; win.add(cross);
  const cross2 = bx(1.6, 0.08, 0.06, mat('#5a3a22')); cross2.position.z = 0.03; win.add(cross2);
  if (night) { for (let i = 0; i < 25; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.012 + Math.random() * 0.01, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.position.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.4, 0.01); win.add(s); } }
  const shutters = [];
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.82, 0, 0.12); win.add(p); const sh = bx(0.8, 1.5, 0.06, surface('planks', { color: '#6a8a6a', tile: 0.6 })); sh.position.x = -s * 0.4; p.add(lab(sh, 'volet')); shutters.push({ p, s }); }
  const setShutters = k => shutters.forEach(({ p, s }) => { p.rotation.y = s * (1 - k) * 1.9; }); setShutters(0);
  // table, bougie, chaises
  const table = new THREE.Group(); table.position.set(-0.8, 0, 0.6); scene.add(lab(table, 'table'));
  const top = bx(2.6, 0.12, 1.5, surface('wood', { color: '#8a5a32', tile: 1 }), 0.03); top.position.y = 1.4; table.add(top);
  for (const [x, z] of [[-1.15, -0.6], [1.15, -0.6], [-1.15, 0.6], [1.15, 0.6]]) { const l = bx(0.14, 1.4, 0.14, mat('#5a3a22')); l.position.set(x, 0.7, z); table.add(l); }
  const candle = makeCandle(0.4); candle.position.set(0.3, 1.46, 0); table.add(candle);
  const bowl = cyl(0.22, 0.15, 0.12, mat('#d8c8a8')); bowl.position.set(-0.6, 1.52, 0.2); table.add(bowl);
  // lit de Noah
  const bed = new THREE.Group(); bed.position.set(3.4, 0, -1.6); scene.add(lab(bed, 'lit'));
  const frameB = bx(2.0, 0.6, 3.6, mat('#6a4a2a'), 0.03); frameB.position.y = 0.5; bed.add(frameB);
  const quilt = bx(1.9, 0.3, 2.6, surface('fabric', { color: '#a85a4a', tile: 0.8 })); quilt.position.set(0, 0.95, 0.45); quilt.userData.soft = true; bed.add(lab(quilt, 'couverture'));
  const pillow = bx(1.4, 0.3, 0.7, mat('#efe6d6')); pillow.position.set(0, 0.95, -1.35); pillow.userData.soft = true; bed.add(lab(pillow, 'oreiller'));
  // calendrier, horloge, étagère
  const cal = makeFrame(calendarTex(), 0.75, 1.0, 'calendrier'); cal.position.set(-4.85, 2.4, -1.2); cal.rotation.y = Math.PI / 2; scene.add(cal);
  const clock = new THREE.Group(); clock.position.set(-4.4, 0, 2.6); scene.add(lab(clock, 'horloge'));
  const cb = bx(0.8, 3.2, 0.5, mat('#5a3420'), 0.03); cb.position.y = 1.6; clock.add(cb);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), mat('#f0e6cc')); dial.position.set(0, 2.7, 0.26); clock.add(dial);
  const pend = bx(0.06, 0.8, 0.04, mat('#c8a040')); pend.position.set(0, 1.6, 0.27); clock.add(pend);
  clock.rotation.y = Math.PI / 2;
  const shelf = bx(1.8, 0.1, 0.4, mat('#6a4a2a')); shelf.position.set(-1.5, 2.9, -3.75); scene.add(lab(shelf, 'étagère'));
  for (let i = 0; i < 4; i++) { const j = cyl(0.12, 0.12, 0.3, mat(['#a86a3a', '#6a8a9a', '#c8b88a', '#8a4a4a'][i])); j.position.set(-2.1 + i * 0.4, 3.1, -3.75); scene.add(j); }
  const lamp = new THREE.PointLight(night ? '#ffa850' : '#fff0d0', night ? 0 : 6, 14, 1.4); lamp.position.set(1.5, 2.5, -2.8); scene.add(lamp);
  // lumière de bougie générale (douce) pour que la nuit reste lisible
  const fill = new THREE.PointLight('#ffb060', night ? 9 : 3, 12, 1.2); fill.position.set(-0.5, 3.0, 1.2); scene.add(fill);
  S.ctx.update = (t) => { candle.flicker(t); fill.intensity = (night ? 9 : 3) * (0.92 + 0.08 * Math.sin(t * 9)); pend.rotation.z = Math.sin(t * 3.2) * 0.25; pend.position.x = Math.sin(t * 3.2) * 0.1; };
  return { L, table, candle, bed, cal, clock, win, setShutters, quilt };
}

// ---------------------------------------------------------------- décor : la forêt et la frontière
// Sentier le long de -z depuis la lisière (z = 0). Panneau à z = -8, clôture cachée à z = -46,
// caméra à (2.6, -45), tunnel de service dans la paroi à z = -72.
export function forestH(x, z) { const side = Math.max(0, Math.abs(x) - 4); return side * side * 0.012 + fbm(valleyN, x * 0.05, z * 0.05, 2) * 0.6 + sm(-60, -80, z) * 40 * sm(4, 14, Math.abs(x) + 6); }
export function buildForest(S, { night = true, morning = false, fence = true, cam = true, tunnel = true, sign = true, lights = false, fogN = 70, fogDensity, gate = false } = {}) {
  const scene = S.scene;
  const L = setLight(S, morning ? 'forest_morning' : night ? 'forest_blue' : 'sepia', fogDensity ? { fogDensity } : {});
  const ground = makeTerrain({ size: 400, seg: 140, height: forestH, palette: { low: morning ? '#5a7a3a' : '#3a5a44', mid: '#4a5a44', rock: '#5a5a5e', high: '#e0e0e0', forest: '#2a4a3a' } });
  scene.add(lab(ground, 'sol'));
  const path = bx(2.4, 0.05, 70, surface('dirt', { color: morning ? '#8a6a44' : '#5a4a3a', tile: 2 })); path.position.set(0, 0.06, -35); scene.add(lab(path, 'sentier'));
  const r = rng(12);
  const forest = makeForest({ height: forestH, count: 700, area: [-80, -140, 80, 30], accept: (x, y, z) => Math.abs(x) > 3.6 && !(z < -62 && Math.abs(x) < 9), snow: false, scale: [0.9, 2.2], seed: 14, tint: morning ? '#c8e0b0' : night ? '#8aa0b8' : undefined });
  scene.add(forest);
  for (let i = 0; i < 60; i++) { const x = (r() < 0.5 ? -1 : 1) * (3.4 + r() * 14), z = 10 - r() * 80; const t = makeTree(r, 0.8 + r() * 0.6); t.position.set(x, forestH(x, z), z); scene.add(lab(t, 'arbre')); }
  const rocks = makeRocks(30, 3, '#5a5660'); rocks.children.forEach(c => { const x = (r() < 0.5 ? -1 : 1) * (6 + r() * 20), z = 8 - r() * 80; c.position.set(x, forestH(x, z) + 0.2, z); c.userData.label = 'rocher'; }); scene.add(rocks);
  const fog = makePuffs({ n: fogN, color: morning ? '#e8f0e0' : '#9ab0c8', opacity: morning ? 0.25 : 0.32, size: [5, 12], life: 9, emit: (sd, age) => V((sd[0] - 0.5) * 40 + age * 4, 0.8 + sd[1] * 2.5, 6 - sd[2] * 80) });
  scene.add(fog);
  const ctx = { L, ground, ups: [t => fog.update?.(t)] };
  if (sign) {
    const s = new THREE.Group(); s.position.set(-2.0, 0, -8); s.rotation.y = 0.25; scene.add(lab(s, 'panneau'));
    const post = bx(0.2, 2.6, 0.2, mat('#5a3a22')); post.position.set(0, 1.3, -0.16); s.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 0.1), [mat('#6a4a2a'), mat('#6a4a2a'), mat('#6a4a2a'), mat('#6a4a2a'), new THREE.MeshLambertMaterial({ map: signTex() }), mat('#6a4a2a')]);
    board.position.y = 2.3; board.userData.keepUV = true; s.add(board); ctx.sign = s;
  }
  if (fence) {
    if (gate) { for (const s of [-1, 1]) { const f = makeWireFence(27); f.position.set(s * 16.5, 0, -46); scene.add(f); } } else { const f = makeWireFence(60); f.position.set(0, 0, -46); scene.add(f); ctx.fence = f; }
    // végétation qui la cache
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 50; if (Math.abs(x) < (gate ? 4 : 1.3)) continue; const b = bx(1 + r(), 1 + r() * 1.4, 0.8, mat(['#2e5a3a', '#3a6a40', '#24503a'][i % 3]), 0.03); b.position.set(x, 0.6, -45.4 + (r() - 0.5) * 0.6); scene.add(lab(b, 'buisson')); }
  }
  if (cam) { const c = makeSecurityCam(); c.position.set(2.6, 0, -44.6); scene.add(c); ctx.secCam = c; }
  if (tunnel) {
    const tp = makeServicePortal(); tp.position.set(0, 0, -72); scene.add(tp); ctx.portal = tp;
  }
  if (lights) { // phares lointains qui traversent les arbres (S03)
    const a = glowSprite('#ffffff', 6, 0), b = glowSprite('#ffffff', 6, 0); a.material.fog = b.material.fog = false; scene.add(a, b);
    const pl = new THREE.PointLight('#eef4ff', 0, 60, 1.2); scene.add(pl);
    ctx.headlights = (k, x) => { a.material.opacity = b.material.opacity = k; a.position.set(x, 1.6, -95); b.position.set(x + 1.6, 1.6, -95); pl.position.set(x, 3, -88); pl.intensity = k * 60; };
    ctx.headlights(0, 0);
  }
  S.ctx.update = t => ctx.ups.forEach(f => f(t));
  return ctx;
}
function signTex() {
  return canvas(560, 330, (g, W, H) => {
    g.fillStyle = '#d8c49a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(90,60,30,${0.1 + Math.random() * 0.15})`; g.lineWidth = 2; const y = Math.random() * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + (Math.random() - 0.5) * 8); g.stroke(); }
    g.strokeStyle = '#7a1e1e'; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    g.fillStyle = '#7a1e1e'; g.textAlign = 'center';
    g.font = 'bold 64px Georgia, serif'; g.fillText('DÉFENSE', W / 2, 105);
    g.font = 'bold 50px Georgia, serif'; g.fillText('DE FRANCHIR', W / 2, 170);
    g.font = 'bold 44px Georgia, serif'; g.fillText('LES MONTAGNES', W / 2, 232);
    g.font = 'italic 28px Georgia, serif'; g.fillStyle = '#3a2a1a'; g.fillText('— par ordre du Conseil —', W / 2, 288);
  });
}
export function makeWireFence(len) {
  const g = lab(new THREE.Group(), 'clôture métallique');
  const post = mat('#6a7078'); const n = Math.round(len / 3);
  for (let i = 0; i <= n; i++) { const p = bx(0.12, 3, 0.12, post); p.position.set(-len / 2 + i * len / n, 1.5, 0); g.add(p); }
  const meshTex = canvas(128, 128, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = '#c0c8d0'; c.lineWidth = 2.5; for (let i = -W; i < W * 2; i += 42) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); c.beginPath(); c.moveTo(i, H); c.lineTo(i + H, 0); c.stroke(); } });
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping; meshTex.repeat.set(len / 2.2, 1.3);
  const wire = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.8), new THREE.MeshLambertMaterial({ map: meshTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  wire.position.y = 1.5; wire.userData.keepUV = true; wire.userData.qcIgnore = true; g.add(wire);
  for (const y of [2.9, 0.1]) { const b = bx(len, 0.05, 0.05, post); b.position.y = y; g.add(b); }
  const barb = bx(len, 0.04, 0.04, mat('#8a9098')); barb.position.y = 3.15; g.add(barb);
  return g;
}
export function makeSecurityCam() {
  const g = lab(new THREE.Group(), 'caméra de surveillance');
  const pole = bx(0.16, 3.4, 0.16, mat('#4a5058')); pole.position.y = 1.7; g.add(pole);
  const head = new THREE.Group(); head.position.set(0, 3.45, 0); g.add(head);
  const body = bx(0.36, 0.32, 0.8, mat('#e8eaee'), 0.03); body.position.z = 0.25; head.add(body);
  const lens = cyl(0.12, 0.12, 0.1, mat('#101418')); lens.rotation.x = Math.PI / 2; lens.position.z = 0.68; head.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), new THREE.MeshBasicMaterial({ color: '#2a4a8a' })); glass.position.z = 0.735; head.add(glass);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); led.position.set(0.12, 0.1, 0.62); head.add(led);
  const ledG = glowSprite('#ff3030', 0.5, 0.9); ledG.position.copy(led.position); head.add(ledG);
  const hood = bx(0.46, 0.06, 0.95, mat('#c8ccd2')); hood.position.set(0, 0.2, 0.25); head.add(hood);
  g.head = head; g.led = (t) => { const on = Math.sin(t * 6) > 0; led.visible = on; ledG.visible = on; };
  return g;
}
export function makeServicePortal({ hole: holeC = '#f4f8ff', power = 30 } = {}) {
  const g = lab(new THREE.Group(), 'tunnel de service');
  const conc = surface('plaster', { color: '#9a9ca0', tile: 2 });
  const rock = bx(40, 30, 6, surface('stone', { color: '#5e5a5c', tile: 3 })); rock.position.set(0, 15, -3); g.add(lab(rock, 'paroi rocheuse'));
  const frame = bx(8, 6.5, 1.2, conc, 0.06); frame.position.set(0, 3.25, 0.4); g.add(lab(frame, 'portail en béton'));
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.8), new THREE.MeshBasicMaterial({ color: holeC, fog: false })); hole.position.set(0, 2.4, 1.02); g.add(hole); g.hole = hole;
  const glow = glowSprite('#e8f0ff', 14, 0.6); glow.position.set(0, 2.6, 2); g.add(glow); g.glow = glow;
  for (const s of [-1, 1]) { const lampB = bx(0.5, 0.3, 0.3, mat('#2a2a2e')); lampB.position.set(s * 3.2, 5.9, 1.1); g.add(lampB); const l = glowSprite('#fffbe8', 2.2, 0.95); l.position.set(s * 3.2, 5.8, 1.35); g.add(l); }
  const stripes = bx(5.6, 0.4, 0.05, mat('#f0c020')); stripes.position.set(0, 5.05, 1.03); g.add(stripes);
  const light = new THREE.PointLight('#e8f0ff', power, 30, 1.3); light.position.set(0, 3, 4); g.add(light); g.light = light;
  return g;
}

// ---------------------------------------------------------------- décor : tunnel (intérieur)
export function buildTunnel(S, { len = 80 } = {}) {
  const scene = S.scene;
  const L = setLight(S, 'tunnel');
  const conc = surface('plaster', { color: '#8e9094', tile: 2 });
  const fl = bx(6, 0.2, len, surface('tiles', { color: '#707478', tile: 1.5 })); fl.position.set(0, -0.1, -len / 2); scene.add(lab(fl, 'sol du tunnel'));
  for (const s of [-1, 1]) { const w = bx(0.3, 5, len, conc); w.position.set(s * 3, 2.5, -len / 2); scene.add(lab(w, 'paroi')); }
  const c = bx(6, 0.3, len, conc); c.position.set(0, 5, -len / 2); scene.add(lab(c, 'voûte'));
  const lights = [];
  for (let z = -4; z > -len; z -= 6) { const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 2.4), new THREE.MeshBasicMaterial({ color: '#f4f8ff' })); strip.position.set(0, 4.82, z); scene.add(strip); const pl = new THREE.PointLight('#e8f0ff', 6, 10, 1.4); pl.position.set(0, 4.4, z); scene.add(pl); lights.push(pl); }
  for (const s of [-1, 1]) { const line = bx(0.12, 0.02, len, mat('#f0c020')); line.position.set(s * 1.4, 0.02, -len / 2); scene.add(line); const cable = bx(0.08, 0.08, len, mat('#2a2a2a')); cable.position.set(s * 2.8, 4.2, -len / 2); scene.add(lab(cable, 'câble')); }
  const end = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); end.position.set(0, 2.5, -len); scene.add(lab(end, 'sortie'));
  const endGlow = glowSprite('#fff4e0', 18, 0.9); endGlow.position.set(0, 2.5, -len + 1); scene.add(endGlow);
  S.ctx.update = () => {};
  return { L, end, endGlow, lights, len };
}

// ---------------------------------------------------------------- monde moderne
export function makeCar(color = '#d03a3a', { lights = true } = {}) {
  const g = lab(new THREE.Group(), 'voiture');
  const body = bx(1.9, 0.8, 4.2, mat(color), 0.04); body.position.y = 0.75; g.add(body);
  const cab = bx(1.7, 0.7, 2.2, mat(color), 0.04); cab.position.set(0, 1.5, -0.2); g.add(cab);
  const glass = mat('#2a3a4a', { emissive: '#1a2a3a', emissiveIntensity: 0.3 });
  const ws = bx(1.6, 0.55, 0.06, glass); ws.position.set(0, 1.5, 0.92); g.add(ws);
  const rw = bx(1.6, 0.55, 0.06, glass); rw.position.set(0, 1.5, -1.32); g.add(rw);
  for (const s of [-1, 1]) { const sw = bx(0.06, 0.5, 1.9, glass); sw.position.set(s * 0.86, 1.5, -0.2); g.add(sw); }
  const wheels = [];
  for (const [x, z] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) { const w = cyl(0.38, 0.38, 0.3, mat('#18181c'), 14); w.rotation.z = Math.PI / 2; w.position.set(x, 0.38, z); g.add(w); wheels.push(w); }
  if (lights) {
    for (const s of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.05), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); hl.position.set(s * 0.6, 0.85, 2.11); g.add(hl);
      const hg = glowSprite('#fffbe8', 1.6, 0.8); hg.position.set(s * 0.6, 0.85, 2.3); g.add(hg);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); tl.position.set(s * 0.6, 0.85, -2.11); g.add(tl);
      const tg = glowSprite('#ff3030', 1.0, 0.7); tg.position.set(s * 0.6, 0.85, -2.3); g.add(tg);
    }
  }
  g.wheels = wheels; g.roll = d => wheels.forEach(w => { w.rotation.x = d / 0.38; });
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function towerTex(seed, lit, emissive = false) {
  return canvas(128, 256, (g, W, H) => {
    const r = rng(seed); g.fillStyle = emissive ? '#000000' : ['#5a6a8a', '#8a8aa0', '#4a5a6a', '#a0a8b8', '#6a5a7a'][seed % 5]; g.fillRect(0, 0, W, H);
    for (let y = 10; y < H - 10; y += 32) for (let x = 10; x < W - 10; x += 30) { const on = r() < (lit ? 0.4 : 0.1); g.fillStyle = emissive ? (on ? '#ffd890' : '#000000') : (on ? '#ffe0a0' : '#3a4660'); g.fillRect(x + 3, y + 3, 12, 14); }
  });
}
export function makeTower(w, h, d, seed, lit = true) {
  const tex = towerTex(seed, lit), em = towerTex(seed, lit, true);
  for (const x of [tex, em]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 12))); }
  const m = new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: lit ? 0.75 : 0 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = h / 2; b.userData.keepUV = true; lab(b, 'immeuble');
  return b;
}
export function makeStreetLight() {
  const g = lab(new THREE.Group(), 'lampadaire');
  const p = bx(0.16, 6, 0.16, mat('#5a5e66')); p.position.y = 3; g.add(p);
  const arm = bx(0.12, 0.12, 1.6, mat('#5a5e66')); arm.position.set(0, 6, 0.7); g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.7), new THREE.MeshBasicMaterial({ color: '#fff4d8' })); head.position.set(0, 5.92, 1.4); g.add(head);
  const gl = glowSprite('#ffe8b0', 3.5, 0.75); gl.position.set(0, 5.7, 1.4); g.add(gl);
  return g;
}
// La sortie du tunnel est en (0, 0, 0) sur un coteau, face à +z. Route principale le long de x à z = 46,
// ville de z = 120 à 320.
export const PLATEAU = 14;
export function modernH(x, z) {
  const n = fbm(valleyN, x * 0.03, z * 0.03, 2) * 0.5;
  if (z < 0) return PLATEAU + (-z) * 0.9 + Math.abs(x) * 0.15;
  if (z <= 12) return PLATEAU + n * sm(6, 30, Math.abs(x)) * 4 + sm(8, 40, Math.abs(x)) * 6;
  return PLATEAU * (1 - sm(12, 38, z)) + n * sm(30, 0, Math.abs(z - 46)) * sm(38, 60, z);
}
export function buildModern(S, { dusk = true, cars = 14, emma = false } = {}) {
  const scene = S.scene;
  const L = setLight(S, dusk ? 'city_dusk' : 'city_day');
  const ground = makeTerrain({ size: 1400, seg: 160, height: modernH, palette: { low: '#6a9a4a', mid: '#7a8a5a', rock: '#6a6460', high: '#eeeeee', forest: '#2f5a3a' } });
  scene.add(lab(ground, 'sol'));
  const road = bx(1400, 0.1, 14, surface('tiles', { color: '#3a3c42', tile: 7 })); road.position.set(0, 0.05, 46); road.userData.keepUV = true; scene.add(lab(road, 'route'));
  for (let x = -300; x < 300; x += 8) { const d = bx(3, 0.02, 0.3, mat('#f4f4f4')); d.position.set(x, 0.11, 46); scene.add(d); }
  for (const s of [-1, 1]) { const e = bx(1400, 0.02, 0.25, mat('#f0c020')); e.position.set(0, 0.11, 46 + s * 6.6); scene.add(e); }
  for (let x = -120; x <= 120; x += 24) { const sl = makeStreetLight(); sl.position.set(x, 0, 54); sl.rotation.y = Math.PI; scene.add(sl); }
  const access = bx(6, 0.1, Math.hypot(26, PLATEAU) + 1, surface('tiles', { color: '#4a4c52', tile: 4 })); access.position.set(0, PLATEAU / 2 + 0.1, 25); access.rotation.x = Math.atan2(PLATEAU, 26); scene.add(lab(access, 'chemin d\'accès'));
  const pad = bx(14, 0.12, 13, surface('plaster', { color: '#8a8478', tile: 3 })); pad.position.set(0, PLATEAU + 0.06, 5.5); scene.add(lab(pad, 'esplanade'));
  const r = rng(33);
  for (let i = 0; i < 70; i++) {
    const x = (r() - 0.5) * 420, z = 120 + r() * 220; const h = 14 + r() * (Math.abs(x) < 120 ? 90 : 40);
    const t = makeTower(10 + r() * 14, h, 10 + r() * 14, i, dusk); t.position.set(x, 0, z); scene.add(t);
  }
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 300, z = 60 + r() * 50; const t = makeTree(r, 1.2); t.position.set(x, 0, z); scene.add(lab(t, 'arbre')); }
  const traffic = [];
  const COLS = ['#d03a3a', '#2f7ad0', '#f0f0f0', '#2a2a2e', '#f0c030', '#3fae5a', '#8a8a92'];
  for (let i = 0; i < cars; i++) { const c = makeCar(COLS[i % COLS.length]); const dir = i % 2 ? 1 : -1; c.rotation.y = dir * Math.PI / 2; scene.add(c); traffic.push({ c, dir, x0: (r() - 0.5) * 300, sp: 12 + r() * 6, lane: 46 + (dir > 0 ? 3.2 : -3.2) }); }
  const ctx = { L, ground, traffic, ups: [] };
  ctx.ups.push(t => traffic.forEach(o => { let x = o.x0 + o.dir * o.sp * t; x = ((x + 300) % 600 + 600) % 600 - 300; o.c.position.set(x, 0, o.lane); o.c.roll(o.sp * t); }));
  // sortie du tunnel dans le coteau (vue depuis la route)
  const exitP = makeServicePortal({ hole: '#b8c4d4', power: 6 }); exitP.glow.material.opacity = 0.25; exitP.position.set(0, PLATEAU + 0.13, -1); scene.add(exitP); ctx.exit = exitP;
  // véhicule de la réserve garé près de la sortie
  const pick = makeCar('#f4f4f4', { lights: false }); pick.position.set(5.2, PLATEAU + 0.12, 8.5); pick.rotation.y = 0.4; scene.add(pick); ctx.pickup = pick;
  const stripe = bx(1.95, 0.25, 2.5, mat('#3a8a4a')); stripe.position.set(0, 0.9, 0.2); pick.add(stripe);
  S.ctx.update = t => ctx.ups.forEach(f => f(t));
  return ctx;
}

// ---------------------------------------------------------------- objets modernes
export function phoneScreenTex(kind = 'lock') {
  return canvas(360, 720, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#2a3a8a'); gr.addColorStop(1, '#8a3a9a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.textAlign = 'center';
    if (kind === 'off') { g.fillStyle = '#050507'; g.fillRect(0, 0, W, H); return; }
    if (kind === 'lock') {
      g.font = '24px sans-serif'; g.fillText('mercredi 2 décembre', W / 2, 150);
      g.font = 'bold 110px sans-serif'; g.fillText('07:42', W / 2, 270);
      g.font = 'bold 40px sans-serif'; g.fillText('02/12/2026', W / 2, 340);
      g.font = '20px sans-serif'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText('Batterie 18 %', W / 2, 640);
    } else if (kind === 'photos') {
      g.fillStyle = '#111'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = 'bold 28px sans-serif'; g.textAlign = 'left'; g.fillText('Photos', 20, 50);
      const cols = ['#4a7ad8', '#e08a4a', '#5ab06a', '#d84a6a', '#8a6ad8', '#e0c040', '#4ab0c0', '#c86a3a', '#6a8aa0'];
      for (let i = 0; i < 9; i++) { const x = 12 + (i % 3) * 114, y = 80 + Math.floor(i / 3) * 150; g.fillStyle = cols[i]; g.fillRect(x, y, 108, 140); g.fillStyle = 'rgba(30,30,50,0.8)'; for (let k = 0; k < 4; k++) g.fillRect(x + 8 + k * 25, y + 140 - 30 - (k * 37 % 80), 18, 30 + (k * 37 % 80)); }
    }
  });
}
export function photoTex(kind) {
  // « photographies impossibles » : ville, voitures, train, immeubles (dessinés)
  return canvas(512, 900, (g, W, H) => {
    if (kind === 'city') {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a5ac8'); gr.addColorStop(0.6, '#ffb07a'); gr.addColorStop(1, '#ff8a6a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const r = rng(4); for (let x = 0; x < W; x += 40) { const h = 200 + r() * 450; g.fillStyle = ['#2a3448', '#3a4458', '#1e2838'][Math.floor(r() * 3)]; g.fillRect(x, H - h, 36, h); for (let y = H - h + 10; y < H - 20; y += 20) for (let k = 4; k < 32; k += 10) { if (r() < 0.6) { g.fillStyle = '#ffe8a0'; g.fillRect(x + k, y, 6, 9); } } }
    } else if (kind === 'cars') {
      g.fillStyle = '#9acbff'; g.fillRect(0, 0, W, H * 0.55); g.fillStyle = '#4a4c52'; g.fillRect(0, H * 0.55, W, H * 0.45);
      g.fillStyle = '#fff'; for (let x = 0; x < W; x += 80) g.fillRect(x, H * 0.75, 40, 8);
      const car = (x, y, c, s) => { g.fillStyle = c; g.fillRect(x, y, 170 * s, 50 * s); g.fillRect(x + 30 * s, y - 35 * s, 100 * s, 38 * s); g.fillStyle = '#18181c'; g.beginPath(); g.arc(x + 35 * s, y + 52 * s, 18 * s, 0, 7); g.arc(x + 135 * s, y + 52 * s, 18 * s, 0, 7); g.fill(); };
      car(40, 560, '#d03a3a', 1.2); car(280, 640, '#2f7ad0', 1.1); car(120, 760, '#f0c030', 1.3);
      g.fillStyle = '#e8e8ee'; g.fillRect(0, 300, W, 90); g.fillStyle = '#2f7ad0'; g.fillRect(0, 330, W, 20); for (let x = 20; x < W; x += 60) { g.fillStyle = '#2a3a4a'; g.fillRect(x, 312, 40, 18); }
    }
  });
}
export function makePhone(tex) {
  const g = lab(new THREE.Group(), 'téléphone');
  const body = bx(0.36, 0.72, 0.04, mat('#141418'), 0.01); g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.66), new THREE.MeshBasicMaterial({ map: tex || phoneScreenTex('off') })); scr.position.z = 0.022; scr.userData.keepUV = true; g.add(scr);
  const glow = glowSprite('#9ab0ff', 1.2, 0); glow.position.z = 0.05; g.add(glow);
  g.screen = scr; g.glow = glow;
  g.setScreen = (t, on = 1) => { scr.material.map = t; scr.material.needsUpdate = true; glow.material.opacity = 0.45 * on; };
  return g;
}
export function tabletMapTex() {
  return canvas(640, 460, (g, W, H) => {
    g.fillStyle = '#e8eef0'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#9ac88a'; g.beginPath(); g.ellipse(W * 0.38, H * 0.5, 170, 140, 0.2, 0, 7); g.fill();
    g.strokeStyle = '#d03a3a'; g.lineWidth = 5; g.setLineDash([14, 10]); g.beginPath(); g.ellipse(W * 0.38, H * 0.5, 185, 155, 0.2, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#7a5a3a'; for (let i = 0; i < 9; i++) g.fillRect(W * 0.33 + (i % 3) * 18, H * 0.45 + Math.floor(i / 3) * 16, 12, 10);
    g.fillStyle = '#5a6a7a'; for (let i = 0; i < 40; i++) g.fillRect(W * 0.72 + (i % 6) * 22, 60 + Math.floor(i / 6) * 50, 16, 40);
    g.strokeStyle = '#4a4c52'; g.lineWidth = 12; g.beginPath(); g.moveTo(W * 0.55, H * 0.6); g.lineTo(W, H * 0.62); g.stroke();
    g.fillStyle = '#1a2a3a'; g.font = 'bold 26px sans-serif'; g.fillText('RÉSERVE PRIVÉE', 30, 44); g.font = '20px sans-serif'; g.fillText('Communauté « 1890 »', 150, H * 0.5 + 100); g.fillText('Ville', W * 0.78, 40);
  });
}
export function makeTablet(tex) {
  const g = lab(new THREE.Group(), 'tablette');
  const body = bx(0.9, 0.64, 0.04, mat('#202024'), 0.01); g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.58), new THREE.MeshBasicMaterial({ map: tex || tabletMapTex() })); scr.position.z = 0.022; scr.userData.keepUV = true; g.add(scr);
  return g;
}

// ---------------------------------------------------------------- vue d'ensemble finale : village, montagnes ouvertes, ville
export function overviewH(x, z, open = true) { const ridge = Math.exp(-((x - 10) ** 2) / 900) * 70 * (0.7 + 0.3 * Math.abs(valleyN(z * 0.01, 3))); const gap = open ? sm(14, 4, Math.abs(z)) * ridge * 0.95 : 0; return ridge - gap + fbm(valleyN, x * 0.02, z * 0.02, 2) * 0.6; }
export function buildOverview(S, { dusk = false, open = true } = {}) {
  const scene = S.scene;
  const L = setLight(S, dusk ? 'city_dusk' : 'sepia', { fogDensity: 0.0007 });
  const ground = makeTerrain({ size: 1200, seg: 180, height: (x, z) => overviewH(x, z, open), palette: PAL_VALLEY }); scene.add(lab(ground, 'sol'));
  const road = bx(open ? 220 : 60, 0.15, 5, surface('dirt', { color: '#9a8a6a', tile: 3 })); road.position.set(open ? 0 : -80, 0.2, 0); scene.add(lab(road, 'route ouverte'));
  const road2 = bx(200, 0.15, 7, surface('tiles', { color: '#3a3c42', tile: 5 })); road2.position.set(170, 0.2, 0); scene.add(lab(road2, 'route moderne'));
  const r = rng(77);
  for (let i = 0; i < 26; i++) { const h = makeHouse({ w: 5, d: 5, floors: 1 + (i % 2), wall: '#c8b898', roof: '#6a3a2a', timber: true, night: dusk }, r); h.position.set(-90 + (i % 7) * 9, 0, -16 + Math.floor(i / 7) * 10 + (i % 7 === 3 ? 4 : 0)); h.rotation.y = (Math.floor(i / 7) % 2) * Math.PI; scene.add(lab(h, 'maison')); }
  const church = makeChurch(); church.position.set(-110, 0, 0); church.rotation.y = Math.PI / 2; scene.add(church);
  for (let i = 0; i < 60; i++) { const x = 120 + r() * 200, z = (r() - 0.5) * 140; if (Math.abs(z) < 8) continue; const t = makeTower(10 + r() * 10, 16 + r() * 70, 10 + r() * 10, i, dusk); t.position.set(x, 0, z); scene.add(t); }
  const forest = makeForest({ height: (x, z) => overviewH(x, z, open), count: 1200, area: [-300, -300, 300, 300], accept: (x, y, z) => (Math.abs(z) > 10 || !open) && !(x < -50 && x > -130 && Math.abs(z) < 34) && x < 110, snow: false, scale: [1.4, 3], seed: 9 });
  scene.add(forest);
  const cars = []; for (let i = 0; i < 6; i++) { const c = makeCar(['#d03a3a', '#2f7ad0', '#f0f0f0'][i % 3], { lights: dusk }); c.scale.setScalar(1.4); c.rotation.y = Math.PI / 2; scene.add(c); cars.push(c); }
  const team = makeTeam('#7a4a2a', 'hay'); team.rotation.y = Math.PI / 2; team.scale.setScalar(1.4); scene.add(team);
  team.visible = open;
  S.ctx.update = t => { cars.forEach((c, i) => { c.position.set(open ? 100 + ((i * 40 + t * 14) % 240) : 130 + ((i * 40 + t * 14) % 200), 0.3, i % 2 ? 1.8 : -1.8); }); team.position.set(-40 + t * 3, 0.2, 0); team.go(t, 1); };
  return { L, ground };
}
