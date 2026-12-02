// « Le quartier sans sortie » : quartier artificiel, complexe technique, extérieur réel.
import * as THREE from 'three';
import { makeChar, makeHouse, makeTree, mat, lerp, rng } from './base.js';
import { applyPreset, aimSun, makeTerrain, glowSprite, makeClouds, PRESETS } from './env.js';
import { bx, cyl } from './train.js';
import { makeBird } from './props.js';
import { surface } from './textures.js';
import { makeCar, makePhone, makeSecurityCam, buildForest, forestH } from './village.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export { lerp, aimSun, glowSprite, mat, makeCar, makePhone, makeSecurityCam, buildForest, forestH };
const lab = (o, l) => { o.userData.label = l; return o; };
function canvas(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

Object.assign(PRESETS, {
  suburb: { sky: ['#5ab4f0', '#a8dcff', '#e8f6ff'], fog: ['#d8ecff', 0.0022], hemi: ['#ffffff', '#9ab08a', 1.5], sun: ['#fff6e0', 2.2, [0.35, 0.8, 0.3]], amb: ['#f0f8ff', 0.3], stars: false },
  suburb_dusk: { sky: ['#2a2a6a', '#c86a8a', '#ffb88a'], fog: ['#c88a9a', 0.0028], hemi: ['#ffd8e0', '#4a4060', 1.15], sun: ['#ffa070', 1.5, [-0.7, 0.22, 0.4]], amb: ['#ff9aa0', 0.2], stars: false, sunDisc: true },
  suburb_dawn: { sky: ['#3a4a9a', '#f0a0c0', '#ffe0b0'], fog: ['#f0c0c8', 0.0025], hemi: ['#ffe8f0', '#6a6a80', 1.3], sun: ['#ffc0a0', 1.8, [0.8, 0.15, -0.2]], amb: ['#ffc0d0', 0.25], stars: false, sunDisc: true },
  complex: { sky: ['#05070c', '#0a0e16', '#10141e'], fog: ['#0a0e16', 0.016], hemi: ['#9ac4ff', '#202830', 1.35], sun: ['#9ac0ff', 0.0, [0, 1, 0]], amb: ['#6a9aca', 0.5], stars: false },
});
export function setLight(S, name, opts) { const L = applyPreset(S.scene, name, opts); S.ctx.L = L; return L; }

// ---------------------------------------------------------------- personnages
export function makeLucas() { const c = makeChar({ name: 'Lucas', hero: true, skin: '#e8b48a', shirt: '#f2c21e', pants: '#3a5a8a', shoes: '#f0f0f0', hair: '#5a3418', hairStyle: 'messy', seed: 11 }); c.root.scale.setScalar(0.48); return c; }
export function makePere() { const c = makeChar({ name: 'Père', hero: true, skin: '#d8a07a', shirt: '#2f5aa8', pants: '#2a2e3a', shoes: '#2a2018', hair: '#3a2418', hairStyle: 'short', beard: '#3a2418', seed: 12 }); const tee = bx(0.4, 1.0, 0.06, mat('#e8e8ea')); tee.position.set(0, 0.6, 0.29); c.torso.add(tee); c.root.scale.setScalar(0.6); return c; }
export function makeMere() { const c = makeChar({ name: 'Mère', hero: true, skin: '#eabc96', shirt: '#e2cfa8', pants: '#4a4a5a', shoes: '#6a4a3a', hair: '#7a4a28', hairStyle: 'bun', seed: 13 }); c.root.scale.setScalar(0.57); return c; }
export function makeAgent() {
  const c = makeChar({ name: 'Agent', hero: true, skin: '#eac2a0', shirt: '#7a7e88', pants: '#6a6e78', shoes: '#141414', hair: '#2a2a2a', hairStyle: 'short', seed: 14 });
  const tie = bx(0.12, 0.7, 0.04, mat('#a02a2a')); tie.position.set(0, 0.75, 0.3); c.torso.add(tie);
  const badge = bx(0.22, 0.14, 0.04, mat('#f4f4f4')); badge.position.set(-0.26, 0.85, 0.3); c.torso.add(badge);
  c.root.scale.setScalar(0.6); return c;
}
export function makeFamily(S, at, ry = 0, { car = false } = {}) {
  const pere = makePere(), mere = makeMere(), lucas = makeLucas();
  const g = [pere, mere, lucas];
  const offs = [[-0.9, 0], [0.9, 0], [0, 0.7]];
  g.forEach((c, i) => { const o = V(offs[i][0], 0, offs[i][1]).applyAxisAngle(V(0, 1, 0), ry); c.root.position.copy(at).add(o); c.root.rotation.y = ry; S.scene.add(c.root); });
  return { pere, mere, lucas, all: g };
}

// ---------------------------------------------------------------- objets
function numberTex(n) { return canvas(128, 96, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#333'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = '#222'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), W / 2, H / 2 + 3); }); }
export function signTex(lines, { bg = '#ffffff', fg = '#c02020', w = 512, h = 384, font = 'sans-serif' } = {}) {
  return canvas(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(8, 8, W - 16, H - 16); g.textAlign = 'center'; lines.forEach(([txt, size, col, y]) => { g.fillStyle = col || fg; g.font = `bold ${size}px ${font}`; g.fillText(txt, W / 2, y); }); });
}
export function makeForSale() {
  const g = lab(new THREE.Group(), 'panneau à vendre');
  const post = bx(0.14, 2.2, 0.14, mat('#f4f4f4')); post.position.y = 1.1; g.add(post);
  const arm = bx(1.6, 0.1, 0.1, mat('#f4f4f4')); arm.position.set(0.7, 2.1, 0); g.add(arm);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.05), [mat('#fff'), mat('#fff'), mat('#fff'), mat('#fff'), new THREE.MeshLambertMaterial({ map: signTex([['À VENDRE', 84, '#c02020', 120], ['1 €', 150, '#1a1a1a', 290]]) }), mat('#fff')]);
  board.position.set(0.85, 1.45, 0); board.userData.keepUV = true; g.add(board);
  return g;
}
// maison identique du lotissement (même graine = mêmes détails)
const PASTEL = ['#f6c8d4', '#c8e2f6', '#d2f0c8', '#f8e8b4'];
export function makeSuburbHouse(n, { color, night = false } = {}) {
  const h = makeHouse({ w: 7, d: 6, floors: 2, wall: color || PASTEL[n % 4], roof: '#8a8f9a', door: '#ffffff', timber: false, night }, rng(42));
  lab(h, n === 47 ? 'maison 47' : 'maison');
  const lawn = bx(9.6, 0.08, 4.5, surface('grass', { color: '#7cc85a', tile: 1.5 })); lawn.position.set(0, 0.04, 5.25); h.add(lab(lawn, 'pelouse'));
  const path = bx(1.2, 0.1, 4.5, mat('#e8e2d8')); path.position.set(h.userData.door.x, 0.05, 5.25); h.add(lab(path, 'allée'));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.38), new THREE.MeshBasicMaterial({ map: numberTex(n) })); plate.position.set(h.userData.door.x + 0.9, 2.1, 3.02); plate.userData.keepUV = true; h.add(lab(plate, 'numéro'));
  const box = bx(0.35, 0.3, 0.45, mat('#ffffff')); box.position.set(3.6, 1.05, 7.2); h.add(lab(box, 'boîte aux lettres'));
  const bp = bx(0.08, 0.9, 0.08, mat('#ffffff')); bp.position.set(3.6, 0.45, 7.2); h.add(bp);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), mat('#4aa04a')); b.scale.y = 0.75; b.position.set(s * 2.6, 0.45, 3.6); b.castShadow = true; h.add(lab(b, 'buisson')); }
  h.number = n; h.plate = plate;
  return h;
}
export function makeRobot() {
  const g = lab(new THREE.Group(), 'robot livreur');
  const body = bx(0.9, 0.7, 1.1, mat('#f0f2f6'), 0.03); body.position.y = 0.6; g.add(body);
  const lid = bx(0.92, 0.08, 1.12, mat('#2a2e36')); lid.position.y = 0.98; g.add(lid);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: canvas(128, 64, (c, W, H) => { c.fillStyle = '#0a1420'; c.fillRect(0, 0, W, H); c.fillStyle = '#5ae0ff'; c.beginPath(); c.arc(42, 32, 10, 0, 7); c.arc(86, 32, 10, 0, 7); c.fill(); }) }));
  face.position.set(0, 0.65, 0.56); face.userData.keepUV = true; g.add(face);
  const flag = bx(0.02, 0.9, 0.02, mat('#888')); flag.position.set(0.35, 1.4, -0.45); g.add(flag);
  const led = glowSprite('#5ae0ff', 0.4, 0.9); led.position.set(0.35, 1.86, -0.45); g.add(led);
  const wheels = [];
  for (const [x, z] of [[-0.48, 0.38], [0.48, 0.38], [-0.48, -0.38], [0.48, -0.38]]) { const w = cyl(0.2, 0.2, 0.14, mat('#1a1a1e'), 12); w.rotation.z = Math.PI / 2; w.position.set(x, 0.2, z); g.add(w); wheels.push(w); }
  g.roll = d => wheels.forEach(w => { w.rotation.x = d / 0.2; });
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function makeFoodBox(names = true) {
  const g = lab(new THREE.Group(), 'boîte de nourriture');
  const tex = canvas(256, 256, (c, W, H) => { c.fillStyle = '#c8a070'; c.fillRect(0, 0, W, H); c.fillStyle = '#f4f0e6'; c.fillRect(20, 40, W - 40, 176); c.fillStyle = '#222'; c.textAlign = 'center'; c.font = 'bold 34px sans-serif'; if (names) { c.fillText('THOMAS', W / 2, 95); c.fillText('CLAIRE', W / 2, 145); c.fillText('LUCAS', W / 2, 195); } c.font = '18px sans-serif'; c.fillText('LIVRAISON N° 047', W / 2, 30); });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.5), [mat('#c8a070'), mat('#c8a070'), new THREE.MeshLambertMaterial({ map: tex }), mat('#c8a070'), mat('#c8a070'), mat('#c8a070')]);
  b.position.y = 0.225; b.userData.keepUV = true; g.add(b); b.castShadow = true;
  return g;
}

// ---------------------------------------------------------------- décor : le quartier
// Rue principale le long de x (z = 0) ; maisons à z = -10 (face +z) et z = +10 (face -z), tous les 10 m.
// Maison 47 en (0, 0, -10). Garage de service en (30, 0, -10). Rues transversales à x = ±55.
export function buildSuburb(S, { light = 'suburb', rows = 3, span = 6, car = true, numbersShift = 0 } = {}) {
  const scene = S.scene;
  const L = setLight(S, light);
  const ground = bx(900, 0.1, 900, mat('#8ad06a')); ground.position.y = -0.05; scene.add(lab(ground, 'sol'));
  const houses = []; let n0 = 41 + numbersShift;
  for (let row = -rows; row <= rows; row++) {
    const zc = row * 40;
    const road = bx(900, 0.06, 7, mat('#6a6e76')); road.position.set(0, 0.03, zc); scene.add(lab(road, 'rue'));
    for (let x = -300; x < 300; x += 6) { const d = bx(2.4, 0.02, 0.2, mat('#f4f4f4')); d.position.set(x, 0.07, zc); scene.add(d); }
    for (const side of [-1, 1]) {
      const sw = bx(900, 0.12, 2, mat('#d8d4cc')); sw.position.set(0, 0.06, zc + side * 4.5); scene.add(lab(sw, 'trottoir'));
      for (let i = -span; i <= span; i++) {
        const x = i * 10; if (Math.abs(x) > 50) continue;
        const num = row === 0 && side < 0 ? n0 + (i + span) * 2 - 6 + 0 : 100 + Math.abs(row) * 40 + i + 7;
        const isGarage = row === 0 && side < 0 && i === 3;
        const h = isGarage ? makeServiceGarage() : makeSuburbHouse(row === 0 && side < 0 ? 47 + i * 2 : num);
        h.position.set(x, 0, zc + side * 13); h.rotation.y = side < 0 ? 0 : Math.PI; scene.add(h); houses.push(h);
      }
    }
    for (const x of [-55, 55]) { const cr = bx(7, 0.06, 40, mat('#6a6e76')); cr.position.set(x, 0.035, zc + 20); scene.add(lab(cr, 'rue')); }
  }
  // arbres alignés, tous identiques
  for (let row = -rows; row <= rows; row++) for (let x = -50; x <= 50; x += 10) for (const z of [-15, 15]) { const t = makeTree(rng(7), 0.8); t.position.set(x + 5, 0, row * 40 + z); scene.add(lab(t, 'arbre')); }
  const clouds = makeClouds({ n: 22, area: [-160, -220, 160, 40], y: [45, 75], size: [30, 60], color: '#ffffff', opacity: 0.85, seed: 3 });
  scene.add(clouds);
  const birds = []; for (let i = 0; i < 4; i++) { const b = makeBird('#2a2a3a'); b.scale.setScalar(0.5); scene.add(b); birds.push(b); }
  const ctx = { L, houses, clouds, birds, ups: [] };
  ctx.h47 = houses.find(h => h.number === 47); ctx.garage = houses.find(h => h.isGarage);
  // nuages et oiseaux en boucle parfaite de 8 s (le ciel est artificiel)
  ctx.ups.push(t => { const u = (t % 8) / 8; clouds.update(u * 8); birds.forEach((b, i) => { const a = u * Math.PI * 2 + i * 0.25; b.position.set(Math.cos(a) * 26, 18 + i * 0.6, -16 + Math.sin(a) * 12); b.rotation.y = -a; b.setFlap(Math.sin(t * 10 + i) * 0.6); }); });
  if (car) { const c = makeCar('#d8343a', { lights: false }); c.position.set(-4.5, 0, -2.0); c.rotation.y = Math.PI / 2; scene.add(c); ctx.car = c; }
  S.ctx.update = t => ctx.ups.forEach(f => f(t));
  return ctx;
}
export function makeServiceGarage() {
  const g = lab(new THREE.Group(), 'garage de service'); g.isGarage = true;
  const body = bx(7, 3.6, 6, surface('plaster', { color: '#e8e4dc', tile: 2 }), 0.05); body.position.y = 1.8; g.add(body);
  const roof = bx(7.4, 0.3, 6.4, mat('#8a8f9a')); roof.position.y = 3.75; g.add(roof);
  const frame = bx(4.0, 3.0, 0.2, mat('#c8c8cc')); frame.position.set(0, 1.5, 3.0); g.add(frame);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.7), new THREE.MeshBasicMaterial({ color: '#1a2230' })); dark.position.set(0, 1.35, 3.0); g.add(dark);
  const glow = glowSprite('#9ad8ff', 3, 0); glow.position.set(0, 1.4, 2.6); g.add(glow); g.inner = glow;
  const door = bx(3.6, 2.7, 0.12, surface('metal', { color: '#f2f2f2', tile: 1.2 })); door.position.set(0, 1.35, 3.12); g.add(lab(door, 'porte de garage'));
  for (let i = 0; i < 6; i++) { const l = bx(3.6, 0.04, 0.02, mat('#c8c8cc')); l.position.set(0, 0.25 + i * 0.45, 3.19); door.add(l); l.position.set(0, -1.1 + i * 0.45, 0.07); }
  const lawn = bx(9.6, 0.08, 4.5, surface('grass', { color: '#7cc85a', tile: 1.5 })); lawn.position.set(0, 0.04, 5.25); g.add(lab(lawn, 'pelouse'));
  const drive = bx(3.8, 0.1, 4.5, mat('#cfcac2')); drive.position.set(0, 0.06, 5.25); g.add(lab(drive, 'allée'));
  g.setOpen = k => { door.position.y = 1.35 + k * 2.6; door.scale.y = 1 - k * 0.9; glow.material.opacity = k * 0.8; };
  g.setOpen(0);
  return g;
}

// ---------------------------------------------------------------- décor : le complexe technique
// Couloir métallique le long de -z depuis le garage (z = 0), grande salle des machines (z -30..-60),
// salle de surveillance au fond (z = -70), sortie de secours sur le côté (x = 14, z = -44).
export function screenTex(kind, opts = {}) {
  return canvas(opts.tall ? 360 : 512, opts.tall ? 600 : 288, (g, W, H) => {
    g.fillStyle = '#061018'; g.fillRect(0, 0, W, H);
    const r = rng(opts.seed || 1);
    if (kind === 'cam') { // vue de surveillance d'un quartier
      g.fillStyle = '#7cc85a'; g.fillRect(0, H * 0.55, W, H * 0.45); g.fillStyle = '#a8dcff'; g.fillRect(0, 0, W, H * 0.55);
      g.fillStyle = '#5a5e66'; g.fillRect(0, H * 0.72, W, 26);
      for (let i = 0; i < 5; i++) { const x = 20 + i * 100; g.fillStyle = PASTEL[(i + (opts.seed || 0)) % 4]; g.fillRect(x, H * 0.33, 80, 70); g.fillStyle = '#8a8f9a'; g.beginPath(); g.moveTo(x - 6, H * 0.33); g.lineTo(x + 40, H * 0.2); g.lineTo(x + 86, H * 0.33); g.fill(); }
      if (opts.people) { g.fillStyle = '#f2c21e'; g.fillRect(250, H * 0.6, 12, 26); g.fillStyle = '#2f5aa8'; g.fillRect(230, H * 0.58, 14, 30); g.fillStyle = '#e2cfa8'; g.fillRect(272, H * 0.58, 14, 30); }
      g.fillStyle = 'rgba(255,255,255,0.08)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
      g.fillStyle = '#ff3030'; g.beginPath(); g.arc(24, 22, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 20px monospace'; g.fillText(opts.label || `QUARTIER ${String(opts.seed || 1).padStart(3, '0')}`, 40, 29);
    } else if (kind === 'loop') { // schéma de la boucle spatiale
      g.strokeStyle = '#3ae0ff'; g.lineWidth = 3; g.strokeRect(30, 110, W - 60, H - 220);
      g.setLineDash([10, 8]); g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.32, H * 0.25, 0, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(W / 2, H / 2 - H * 0.25, 10, 0, 7); g.fill(); g.beginPath(); g.arc(W / 2, H / 2 + H * 0.25, 10, 0, 7); g.fill();
      g.fillStyle = '#3ae0ff'; g.textAlign = 'center'; g.font = 'bold 30px monospace'; g.fillText('REPLIEMENT', W / 2, 50); g.fillText('SPATIAL', W / 2, 88); g.fillText('SORTIE ►', W / 2, H - 70); g.fillText('RETOUR AU 47', W / 2, H - 32);
    } else if (kind === 'file') { // dossier
      g.fillStyle = '#0a1a24'; g.fillRect(0, 0, W, H); const fs = opts.tall ? 38 : 30; g.font = `bold ${fs}px monospace`; g.textAlign = opts.tall ? 'center' : 'left';
      (opts.lines || []).forEach((l, i) => { g.fillStyle = l[1] || '#3ae0ff'; g.fillText(l[0], opts.tall ? W / 2 : 30, (opts.tall ? 150 : 60) + i * (opts.tall ? 95 : 52)); });
    } else if (kind === 'data') { g.fillStyle = '#3ae0ff'; for (let i = 0; i < 14; i++) g.fillRect(20, 20 + i * 18, 40 + r() * 400, 8); }
    else if (kind === 'red') { g.fillStyle = '#3a0808'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff4040'; g.font = 'bold 40px monospace'; g.fillText('TENTATIVE DE SORTIE', 40, H / 2); }
  });
}
export function makeScreen(tex, w = 1.6, h = 0.9) {
  const g = lab(new THREE.Group(), 'écran');
  const b = bx(w + 0.1, h + 0.1, 0.08, mat('#1a1e24')); g.add(b);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); s.position.z = 0.045; s.userData.keepUV = true; g.add(s); g.screen = s;
  return g;
}
export function buildComplex(S, { exitOpen = 0 } = {}) {
  const scene = S.scene;
  const L = setLight(S, 'complex');
  const metal = surface('metal', { color: '#5a6270', tile: 2 }), dark = surface('metal', { color: '#3a4048', tile: 2 });
  const floor = bx(60, 0.2, 110, surface('tiles', { color: '#3a3e46', tile: 2 })); floor.position.set(0, -0.1, -45); scene.add(lab(floor, 'sol métallique'));
  // couloir 0..-28
  for (const s of [-1, 1]) { const w = bx(0.3, 4, 28, metal); w.position.set(s * 2.6, 2, -14); scene.add(lab(w, 'paroi du couloir')); }
  const ceil = bx(5.5, 0.2, 28, dark); ceil.position.set(0, 4.1, -14); scene.add(lab(ceil, 'plafond'));
  const lights = [];
  for (let z = -2; z > -28; z -= 5) { const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 2.6), new THREE.MeshBasicMaterial({ color: '#cfe8ff' })); strip.position.set(0, 3.98, z); scene.add(strip); const pl = new THREE.PointLight('#bfe0ff', 9, 10, 1.3); pl.position.set(0, 3.6, z); scene.add(pl); lights.push(pl); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const c = bx(0.08, 0.08, 28, mat(['#1a1a1a', '#a02a2a', '#2a5aa0', '#e0a020'][k])); c.position.set(s * 2.35, 3.5 - k * 0.12, -14); scene.add(lab(c, 'câble')); }
  // salle des machines
  const hallW = bx(0.4, 16, 40, dark); hallW.position.set(-24, 8, -48); scene.add(lab(hallW, 'mur'));
  const hallE = bx(0.4, 16, 40, dark); hallE.position.set(24, 8, -48); scene.add(lab(hallE, 'mur'));
  const rings = [];
  for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(5.5 - i * 1.2, 0.35, 10, 48), new THREE.MeshLambertMaterial({ color: '#8a96a8', emissive: '#2a6aff', emissiveIntensity: 0.25 })); ring.position.set(-11, 7, -46); scene.add(lab(ring, 'machine')); rings.push(ring); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14), new THREE.MeshBasicMaterial({ color: '#7ad8ff' })); core.position.set(-11, 7, -46); scene.add(core);
  const coreG = glowSprite('#5ab8ff', 10, 0.7); coreG.position.copy(core.position); scene.add(coreG);
  for (let i = 0; i < 6; i++) { const t = bx(2.2, 9, 2.2, metal, 0.05); t.position.set(10 + (i % 2) * 5, 4.5, -36 - Math.floor(i / 2) * 7); scene.add(lab(t, 'armoire technique')); const st = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6), new THREE.MeshBasicMaterial({ map: screenTex('data', { seed: i }) })); st.position.set(t.position.x - 1.11, 4.8, t.position.z); st.rotation.y = -Math.PI / 2; scene.add(st); }
  for (let i = 0; i < 10; i++) { const p = bx(0.5, 0.5, 30, mat('#2a3038')); p.position.set(-20 + i * 4.4, 13 + (i % 3), -48); scene.add(lab(p, 'conduite')); }
  const hallLight = new THREE.PointLight('#6ab0ff', 60, 50, 1.2); hallLight.position.set(-11, 9, -44); scene.add(hallLight);
  const hallLight2 = new THREE.PointLight('#bfe0ff', 25, 40, 1.3); hallLight2.position.set(8, 10, -40); scene.add(hallLight2);
  // salle de surveillance : mur d'écrans
  const wall = bx(30, 12, 0.4, dark); wall.position.set(0, 6, -70); scene.add(lab(wall, 'mur d\'écrans'));
  const screens = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 12; c++) { const sc = makeScreen(screenTex('cam', { seed: r * 12 + c + 1, people: (r * 12 + c) % 7 === 3 }), 2.0, 1.12); sc.position.set(-12.1 + c * 2.2, 1.6 + r * 1.32, -69.75); scene.add(sc); screens.push(sc); }
  const desk = bx(10, 1.0, 2, mat('#2a3038'), 0.04); desk.position.set(0, 0.5, -64); scene.add(lab(desk, 'pupitre'));
  const deskScreens = []; for (let i = 0; i < 3; i++) { const sc = makeScreen(screenTex('data', { seed: 20 + i }), 1.2, 0.7); sc.position.set(-2.6 + i * 2.6, 1.55, -64.6); sc.rotation.x = -0.2; scene.add(sc); deskScreens.push(sc); }
  const roomLight = new THREE.PointLight('#5ab8ff', 30, 30, 1.3); roomLight.position.set(0, 4, -62); scene.add(roomLight);
  // sortie de secours (mur est du couloir de service, x = 14)
  const exitWall = bx(0.4, 5, 10, metal); exitWall.position.set(14, 2.5, -24); scene.add(lab(exitWall, 'mur'));
  const exitDoor = new THREE.Group(); exitDoor.position.set(13.75, 0, -25.2); scene.add(lab(exitDoor, 'porte de secours'));
  const leaf = bx(0.12, 2.6, 1.6, mat('#3a7a4a'), 0.03); leaf.position.set(0, 1.3, 0.8); exitDoor.add(leaf);
  const bar = bx(0.12, 0.1, 1.3, mat('#d8d8d8')); bar.position.set(-0.12, 1.15, 0.8); exitDoor.add(lab(bar, 'barre de secours'));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), new THREE.MeshBasicMaterial({ map: signTex([['SORTIE DE SECOURS', 52, '#ffffff', 75]], { bg: '#1aa04a', fg: '#ffffff', w: 512, h: 160 }) })); sign.position.set(13.7, 3.1, -24.4); sign.rotation.y = -Math.PI / 2; sign.userData.keepUV = true; scene.add(lab(sign, 'panneau sortie'));
  const signG = glowSprite('#3aff7a', 2.5, 0.5); signG.position.set(13.5, 3.1, -24.4); scene.add(signG);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: '#fff4dc' })); outside.position.set(13.95, 1.3, -24.4); outside.rotation.y = -Math.PI / 2; scene.add(outside);
  const exitLight = new THREE.PointLight('#fff2d8', 0, 12, 1.3); const passL = new THREE.PointLight('#bfe0ff', 12, 12, 1.3); passL.position.set(9, 3.2, -25); scene.add(passL); exitLight.position.set(12.6, 1.6, -24.4); scene.add(exitLight);
  const setExit = k => { exitDoor.rotation.y = k * 1.5; exitLight.intensity = k * 20; };
  setExit(exitOpen);
  // couloir de service vers la sortie : passage entre couloir principal et mur est
  const passFloor = bx(12, 0.2, 4, surface('tiles', { color: '#3a3e46', tile: 2 })); passFloor.position.set(8, -0.09, -24.4); scene.add(passFloor);
  const robot = makeRobotStatic();
  scene.add(robot);
  const ctx = { L, rings, core, screens, deskScreens, exitDoor, setExit, robot, sign, lights, ups: [] };
  ctx.ups.push(t => { rings.forEach((r, i) => { r.rotation.x = t * (0.5 + i * 0.3); r.rotation.y = t * (0.3 + i * 0.2); }); coreG.material.opacity = 0.6 + Math.sin(t * 3) * 0.15; });
  S.ctx.update = t => ctx.ups.forEach(f => f(t));
  return ctx;
}
function makeRobotStatic() { const r = makeRobot(); r.position.set(0, 0, -6); r.rotation.y = Math.PI; return r; }

// ---------------------------------------------------------------- extérieur réel : sortie du complexe sur une vraie route
export function buildOutside(S) {
  const c = buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false, fogN: 25 });
  const road = bx(6.5, 0.12, 120, mat('#5a5c62')); road.position.set(0, 0.08, -20); S.scene.add(lab(road, 'vraie route'));
  for (let z = 30; z > -80; z -= 8) { const d = bx(0.25, 0.02, 3, mat('#f0f0f0')); d.position.set(0, road.position.y + 0.07, z); S.scene.add(d); }
  const bunker = bx(8, 4.5, 6, surface('plaster', { color: '#8a8c90', tile: 2 }), 0.05); bunker.position.set(0, 2.25, 6); S.scene.add(lab(bunker, 'bâtiment technique'));
  const door = bx(1.6, 2.6, 0.12, mat('#3a7a4a')); door.position.set(0, 1.3, 2.96); S.scene.add(lab(door, 'porte de secours'));
  const birds = []; for (let i = 0; i < 5; i++) { const b = makeBird('#3a3030'); b.scale.setScalar(0.5); S.scene.add(b); birds.push(b); }
  const prev = S.ctx.update;
  S.ctx.update = t => { prev && prev(t); birds.forEach((b, i) => { const a = t * (0.3 + i * 0.13) + i * 2.1; b.position.set(Math.cos(a) * (12 + i * 3), 10 + Math.sin(t * 0.7 + i) * 2 + i, -10 + Math.sin(a * 1.3) * (8 + i)); b.rotation.y = -a; b.setFlap(Math.sin(t * (9 + i)) * 0.6); }); };
  return { ...c, road, door, bunker };
}
