// « Le quartier sans sortie » : 36 plans.
import * as THREE from 'three';
import {
  V, sm, lerp, aimSun, glowSprite, mat, makeCar, makePhone, makeSecurityCam, forestH,
  makeLucas, makePere, makeMere, makeAgent, makeFamily, makeForSale, makeRobot, makeFoodBox, makeScreen, screenTex, signTex,
  buildSuburb, buildComplex, buildOutside, setLight,
} from './quartier.js';
import { camPath, faceToward, frameAll } from './helpers.js';
import { makeChar, rng } from './base.js';
import { bx, cyl } from './train.js';
import { surface } from './textures.js';

const fov = (S, f) => { if (S.cam.fov !== f) { S.cam.fov = f; S.cam.updateProjectionMatrix(); } };
const wp = o => { o.updateWorldMatrix(true, false); return o.getWorldPosition(V()); };
const facePos = ch => { ch.root.updateMatrixWorld(true); return wp(ch.face); };
const after = (S, fn) => (t, d) => { fn(t, d, t / d); S.ctx.update?.(t, S.cam); if (S.ctx.L && S.ctx.L.sun.intensity > 0) aimSun(S.ctx.L, S.cam, S.sunDist || 16); };
const put = (S, ch, x, y, z, ry = 0) => { ch.root.position.set(x, y, z); ch.root.rotation.y = ry; S.scene.add(ch.root); return ch; };
const P = (pos, look, f) => ({ pos, look, fov: f });
function portrait(S, ch, { dist = 1.6, yaw = 0.35, up = 0.05, f = 40, off = [0, 0, 0] } = {}) {
  const p = facePos(ch), th = ch.root.rotation.y + yaw;
  fov(S, f); S.cam.position.set(p.x + Math.sin(th) * dist, p.y + up, p.z + Math.cos(th) * dist); S.cam.up.set(0, 1, 0); S.cam.lookAt(p.x + off[0], p.y + off[1], p.z + off[2]);
}
function group(S, chars, dir, { f = 40, margin = 1.35, cheat = 0.7 } = {}) {
  const faces = chars.map(facePos);
  const c = frameAll(S.cam, faces, V(...dir), { margin, fov: f }); S.cam.lookAt(c);
  if (cheat) chars.forEach((ch, i) => {
    const others = faces.filter((_, j) => j !== i); if (!others.length) return;
    const o = others.reduce((a, b) => a.add(b), V()).multiplyScalar(1 / others.length);
    const toO = o.sub(faces[i]).setY(0).normalize(), toC = S.cam.position.clone().sub(faces[i]).setY(0).normalize();
    const fd = toO.add(toC.multiplyScalar(cheat)); ch.root.rotation.y = Math.atan2(fd.x, fd.z);
  });
  return c;
}
function holdForward(ch, k = 1) { ch.arms[0].rotation.x = -1.25 * k; ch.arms[1].rotation.x = -1.25 * k; ch.arms[0].rotation.z = 0.22 * k; ch.arms[1].rotation.z = -0.22 * k; }
function holdPhone(ch, phone) { ch.root.add(phone); phone.position.set(0, 2.12, 1.2); phone.rotation.set(-0.35, Math.PI, 0); phone.scale.setScalar(0.88); return phone; }
function phoneTex(kind) {
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 720; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 720); gr.addColorStop(0, '#1a2a4a'); gr.addColorStop(1, '#3a1a4a'); g.fillStyle = gr; g.fillRect(0, 0, 360, 720);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  if (kind === 'nosignal') { g.font = 'bold 30px sans-serif'; g.fillText('Aucun service', 180, 60); g.font = 'bold 120px sans-serif'; g.fillText('✕', 180, 330); g.font = '28px sans-serif'; g.fillText('Recherche du réseau…', 180, 430); }
  else if (kind === 'videos') { g.font = 'bold 26px sans-serif'; g.fillText('Comparer', 180, 50); for (let i = 0; i < 2; i++) { const y = 90 + i * 310; const s = g.createLinearGradient(0, y, 0, y + 270); s.addColorStop(0, '#5ab4f0'); s.addColorStop(1, '#e8f6ff'); g.fillStyle = s; g.fillRect(20, y, 320, 270); g.fillStyle = '#fff'; [[90, 70, 60], [200, 120, 50], [270, 60, 40]].forEach(([x, yy, r]) => { g.beginPath(); g.ellipse(20 + x, y + yy, r, r * 0.45, 0, 0, 7); g.fill(); }); g.fillStyle = '#111'; g.font = 'bold 26px monospace'; g.fillText(i ? '17:42' : '08:13', 300, y + 255); } }
  else if (kind === 'call') { g.font = 'bold 26px sans-serif'; g.fillText('4G ▮▮▮▮', 180, 50); g.font = 'bold 44px sans-serif'; g.fillText('Appel en cours', 180, 260); g.font = 'bold 70px sans-serif'; g.fillText('112', 180, 360); g.fillStyle = '#e03a3a'; g.beginPath(); g.arc(180, 600, 50, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const UNEASY = { brow: 'worried', mouth: 'flat' }, SCARED = { eye: 'wide', brow: 'worried', mouth: 'o' }, FAKE = { eye: 'happy', mouth: 'bigsmile' };
const D47 = S => S.ctx.h47Door;
function suburb(S, o = {}) { const c = buildSuburb(S, o); const d = c.h47.userData.door; S.ctx.h47Door = V(c.h47.position.x + d.x, 0, c.h47.position.z + d.z); return c; }

// pièce moderne simple (bureau de vente / salon) : murs pastel, fenêtre au fond
function room(S, { color = '#efe6da', window = true } = {}) {
  setLight(S, 'suburb'); const L = S.ctx.L; L.hemi.intensity = 1.1;
  const fl = bx(10, 0.2, 9, surface('planks', { color: '#c8a878', tile: 1.4 })); fl.position.y = -0.1; S.scene.add(fl);
  const wm = surface('plaster', { color, tile: 2 });
  const back = []; if (window) { const a = bx(3.2, 4, 0.2, wm); a.position.set(-3.4, 2, -4.5); const b = bx(3.2, 4, 0.2, wm); b.position.set(3.4, 2, -4.5); const c = bx(3.6, 1.0, 0.2, wm); c.position.set(0, 0.5, -4.5); const d = bx(3.6, 1.0, 0.2, wm); d.position.set(0, 3.5, -4.5); back.push(a, b, c, d); const fr = bx(3.6, 2.0, 0.04, new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.12 })); fr.position.set(0, 2, -4.62); fr.userData.qcIgnore = true; back.push(fr); }
  else { const a = bx(10, 4, 0.2, wm); a.position.set(0, 2, -4.5); back.push(a); }
  back.forEach(o => S.scene.add(o));
  for (const s of [-1, 1]) { const w = bx(0.2, 4, 9, wm); w.position.set(s * 5, 2, 0); S.scene.add(w); }
  const lamp = new THREE.PointLight('#fff4e0', 8, 14, 1.2); lamp.position.set(0, 3.5, 1); S.scene.add(lamp);
  S.ctx.update = () => {};
}

export const SHOTS = {
  // ---------------------------------------------------------------- S01 la maison à un euro
  q01(S) { // l'annonce : maison à vendre 1 €
    const c = suburb(S, {}); const d = D47(S);
    const sign = makeForSale(); sign.position.set(d.x + 2.4, 0, -7.6); S.scene.add(sign);
    S.qc = { focus: [] };
    const K = [P([d.x + 3.3, 1.9, -2.4], [d.x + 3.0, 2.2, -9.5], 46), P([d.x + 3.3, 1.85, -3.6], [d.x + 3.0, 2.0, -9.0], 44)];
    return after(S, (t, dd, k) => camPath(S.cam, K, k));
  },
  q02(S) { // l'agent accueille la famille devant la maison 47
    const c = suburb(S, {}); const d = D47(S);
    const agent = put(S, makeAgent(), d.x + 2.0, 0, -7.0, -Math.PI / 2);
    const fam = makeFamily(S, V(d.x - 1.4, 0, -7.0), Math.PI / 2);
    const sign = makeForSale(); sign.position.set(d.x + 2.4, 0, -7.6); S.scene.add(sign);
    return after(S, (t, dd, k) => {
      agent.pose({ t, talk: true, armsOpen: 0.5, face: FAKE }); fam.pere.pose({ t, face: { mouth: 'smile' } }); fam.mere.pose({ t, face: { mouth: 'smile' } }); fam.lucas.pose({ t, face: { brow: 'worried', mouth: 'flat' } });
      group(S, [agent, fam.pere, fam.mere, fam.lucas], [0.15, 0.2, 1], { f: 42, margin: lerp(1.45, 1.35, k), cheat: 0.8 });
    });
  },
  q03(S) { // vue aérienne des rues identiques
    suburb(S, { rows: 3, span: 6 });
    S.qc = { focus: [] };
    const K = [P([70, 60, 70], [0, 0, -10], 50), P([45, 75, 55], [0, 0, -12], 50)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q04(S) { // la voiture revient devant la même maison, parents stupéfaits
    const c = suburb(S, { car: false }); const d = D47(S);
    const car = makeCar('#d8343a', { lights: false }); car.rotation.y = Math.PI / 2; S.scene.add(car);
    const pere = makePere(), mere = makeMere(); [pere, mere].forEach((p, i) => { car.add(p.root); p.root.position.set(i ? -0.45 : 0.45, 0.25, 0.1); p.root.scale.setScalar(0.42); });
    S.qc = { allow: { 'Père': ['hidden', 'clip', 'faceOut'], 'Mère': ['hidden', 'clip', 'faceOut'] } };
    return after(S, (t, dd, k) => {
      const x = lerp(-34, d.x - 1.5, sm(0, 0.55, k)); car.position.set(x, 0, -2.0); car.roll(x);
      pere.pose({ t, sit: 1, face: k > 0.55 ? SCARED : {} }); mere.pose({ t, sit: 1, face: k > 0.55 ? SCARED : {} });
      fov(S, 46); S.cam.position.set(d.x + 6.5, 1.6, 2.6); S.cam.lookAt(lerp(d.x - 10, d.x - 1, sm(0, 0.6, k)), 1.4, -4.5);
    });
  },

  // ---------------------------------------------------------------- S02 impossible de partir
  q05(S) { // bureau de visite vide
    room(S, { color: '#e8eef4' });
    const desk = bx(2.6, 1.3, 1.2, mat('#f4f4f4'), 0.03); desk.position.set(0, 0.65, -1.5); S.scene.add(desk); desk.userData.label = 'bureau';
    const chair = bx(0.9, 1.6, 0.9, mat('#3a3e46'), 0.03); chair.position.set(0, 0.8, -2.6); S.scene.add(chair); chair.userData.label = 'chaise';
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), new THREE.MeshBasicMaterial({ map: signTex([['BUREAU DE VENTE', 66, '#2a4a8a', 105]], { bg: '#ffffff', fg: '#2a4a8a', w: 640, h: 170 }) })); sign.position.set(-3.3, 3.3, -4.38); sign.userData.keepUV = true; S.scene.add(sign);
    const papers = bx(0.6, 0.04, 0.4, mat('#ffffff')); papers.position.set(0.4, 1.32, -1.4); S.scene.add(papers);
    S.qc = { focus: [] };
    return after(S, (t, d, k) => {
      fov(S, 48); S.cam.position.set(lerp(-2.6, -2.2, k), 2.3, lerp(4.2, 3.9, k)); S.cam.lookAt(0.4, 1.5, -0.8);
    });
  },
  q06(S) { // neuf tentatives : la voiture repasse devant le 47
    const c = suburb(S, { car: false }); const d = D47(S);
    const car = makeCar('#d8343a', { lights: false }); car.rotation.y = Math.PI / 2; S.scene.add(car);
    S.qc = { focus: [] };
    return after(S, (t, dd, k) => {
      const u = (t * 1.9) % 1; const x = lerp(-30, 30, u); car.position.set(x, 0, -2.0); car.roll(x);
      fov(S, 44); S.cam.position.set(d.x + 1.5, 1.4, 5.5); S.cam.lookAt(d.x, 1.8, -8);
    });
  },
  q07(S) { // la famille revient à pied devant la maison 47
    const c = suburb(S, {}); const d = D47(S);
    const fam = makeFamily(S, V(d.x - 6, 0, -4.6), Math.PI / 2);
    return after(S, (t, dd, k) => {
      const x = d.x - 6 + t * 1.3; fam.all.forEach((ch, i) => { ch.root.position.x = x + (i === 2 ? 0.7 : 0) ; ch.root.position.z = -4.6 + [-0.6, 0.6, 0][i]; ch.pose({ t: t + i, walk: 1.2, face: UNEASY }); });
      group(S, fam.all, [1, 0.2, 0.55], { f: 44, margin: 1.5, cheat: 0 });
    });
  },
  q08(S) { // téléphone sans réseau, rue déserte au crépuscule
    const c = suburb(S, { light: 'suburb_dusk' }); const d = D47(S);
    const ph = makePhone(phoneTex('nosignal')); ph.setScreen(ph.screen.material.map, 1); ph.position.set(d.x + 2, 1.45, -1.2); ph.rotation.set(0, Math.PI / 2 - 0.25, 0.1); S.scene.add(ph);
    const gl = new THREE.PointLight('#9ab0ff', 1.5, 2, 1.3); gl.position.set(d.x + 2.4, 1.5, -1.2); S.scene.add(gl);
    S.qc = { focus: [] };
    const K = [P([d.x + 3.15, 1.65, -0.95], [d.x + 1.4, 1.38, -1.3], 42), P([d.x + 3.0, 1.62, -1.0], [d.x + 1.4, 1.38, -1.3], 40)];
    return after(S, (t, dd, k) => camPath(S.cam, K, k));
  },

  // ---------------------------------------------------------------- S03 quelqu'un les observait
  q09(S) { // lever de soleil artificiel
    suburb(S, { light: 'suburb_dawn' });
    S.qc = { focus: [] };
    const K = [P([-10, 1.6, 1.5], [60, 6, -6], 50), P([-10, 1.8, 1.5], [60, 9, -6], 50)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q10(S) { // une boîte devant la porte
    const c = suburb(S, {}); const d = D47(S);
    const box = makeFoodBox(); box.position.set(d.x, 0.1, d.z + 0.6); S.scene.add(box);
    S.qc = { focus: [] };
    const K = [P([d.x + 1.6, 1.2, d.z + 4.2], [d.x, 0.6, d.z + 0.6], 42), P([d.x + 1.0, 0.9, d.z + 3.0], [d.x, 0.4, d.z + 0.6], 40)];
    return after(S, (t, dd, k) => camPath(S.cam, K, k));
  },
  q11(S) { // macro : les trois prénoms
    const c = suburb(S, {}); const d = D47(S);
    const box = makeFoodBox(); box.position.set(d.x, 0.1, d.z + 0.6); S.scene.add(box);
    S.qc = { focus: [] };
    const K = [P([d.x + 0.05, 1.45, d.z + 1.3], [d.x, 0.45, d.z + 0.6], 44), P([d.x + 0.02, 1.25, d.z + 1.1], [d.x, 0.45, d.z + 0.6], 42)];
    return after(S, (t, dd, k) => camPath(S.cam, K, k));
  },
  q12(S) { // la famille observe les fenêtres vides des voisins
    const c = suburb(S, {}); const d = D47(S);
    const fam = makeFamily(S, V(d.x, 0, -7.4), 0);
    return after(S, (t, dd, k) => {
      fam.all.forEach((ch, i) => ch.pose({ t, lookYaw: Math.sin(t * 0.7 + i * 2) * 0.6, lookUp: 0.1, face: SCARED }));
      group(S, fam.all, [0.25, 0.2, 1], { f: 44, margin: lerp(1.5, 1.35, k), cheat: 0 });
    });
  },

  // ---------------------------------------------------------------- S04 un monde impossible
  q13(S) { // les nuages répètent les mêmes mouvements à différentes heures
    const c = suburb(S, {});
    S.qc = { focus: [] };
    const tones = [['#ffffff', 1.5], ['#fff0c8', 1.3], ['#ffc0a0', 1.1]];
    return after(S, (t, d, k) => {
      const seg = Math.min(2, Math.floor(k * 3)); c.L.hemi.color.set(tones[seg][0]); c.L.hemi.intensity = tones[seg][1];
      const local = (k * 3 - seg) * 0.8; c.clouds.update(local * 8);
      fov(S, 56); S.cam.position.set(0, 2, 6); S.cam.lookAt(-10, 60, -120);
      S.ctx.update = () => {}; // nuages pilotés ici (boucle identique à chaque « heure »)
    });
  },
  q15(S) { // Lucas compare deux vidéos sur son téléphone
    const c = suburb(S, {}); const d = D47(S);
    const ph = makePhone(phoneTex('videos')); ph.setScreen(ph.screen.material.map, 1); ph.position.set(d.x + 2, 1.2, -5.6); ph.rotation.set(-0.25, Math.PI, 0); S.scene.add(ph);
    const lucas = put(S, makeLucas(), d.x + 2, 0, -5.0, Math.PI);
    S.qc = { allow: { Lucas: ['back', 'faceOut', 'hidden'] } };
    const K = [P([d.x + 2.1, 1.55, -6.55], [d.x + 2, 1.2, -5.6], 42), P([d.x + 2.06, 1.48, -6.4], [d.x + 2, 1.2, -5.6], 40)];
    return after(S, (t, dd, k) => { lucas.pose({ t, lookUp: -0.35, face: SCARED }); holdForward(lucas); camPath(S.cam, K, k); });
  },
  q14(S) { // les oiseaux reproduisent la même trajectoire
    const c = suburb(S, {});
    S.qc = { focus: [] };
    c.birds.forEach(b => b.scale.setScalar(1.1));
    const base = S.ctx.update; S.ctx.update = t => { base(t); c.birds.forEach((b, i) => { const a = ((t % 1.3) / 1.3) * Math.PI * 2 + i * 0.5; b.position.set(Math.cos(a) * 7, 14 + i * 0.5, -14 + Math.sin(a) * 4); b.rotation.y = -a; }); };
    return after(S, (t, d, k) => { fov(S, 70); S.cam.position.set(0, 2, 2); S.cam.lookAt(0, 20, -16); });
  },
  q16(S) { // macro : une caméra cachée dans la façade
    const c = suburb(S, {}); const d = D47(S);
    const cam = makeSecurityCam(); cam.children[0].visible = false; cam.position.set(d.x - 2.3, 1.15, d.z + 0.02); cam.scale.setScalar(0.35); S.scene.add(cam);
    cam.head.rotation.y = 0; cam.head.rotation.x = 0.15;
    const lucas = put(S, makeLucas(), d.x - 2.0, 0, d.z + 2.2, Math.PI - 0.2);
    S.qc = { allow: { Lucas: ['back', 'faceOut'] } };
    const lp = V(d.x - 2.3, 2.37, d.z + 0.3);
    return after(S, (t, dd, k) => {
      cam.led(t); cam.head.rotation.y = Math.sin(t * 0.8) * 0.4;
      lucas.pose({ t, lookUp: 0.25, face: SCARED });
      const u = sm(0.0, 0.7, k);
      fov(S, 40); S.cam.position.set(lerp(lp.x + 0.25, d.x - 0.8, u), lerp(lp.y + 0.05, 2.0, u), lerp(lp.z + 0.75, d.z + 4.4, u)); S.cam.lookAt(lerp(lp.x, d.x - 2.1, u), lerp(lp.y, 1.7, u), lerp(lp.z, d.z + 1.4, u));
    });
  },

  // ---------------------------------------------------------------- S05 le mystérieux livreur
  q17(S) { // la famille observe la rue depuis une fenêtre
    room(S, { color: '#f4e4e8' });
    const fam = makeFamily(S, V(0, 0, -3.3), Math.PI);
    S.qc = { allowCam: ['close'] };
    return after(S, (t, d, k) => {
      fam.all.forEach((ch, i) => ch.pose({ t, lookYaw: Math.sin(t * 0.5 + i) * 0.2, face: { brow: 'worried', mouth: 'flat', eye: 'open' } }));
      group(S, fam.all, [0.1, 0.12, -1], { f: 44, margin: lerp(1.5, 1.4, k), cheat: 0 });
    });
  },
  q18(S) { // un robot sort d'un garage
    const c = suburb(S, {}); const g = c.garage;
    const robot = makeRobot(); S.scene.add(robot);
    S.qc = { focus: [] };
    return after(S, (t, d, k) => {
      g.setOpen(sm(0, 0.35, k)); const z = lerp(-11.5, -6.5, sm(0.3, 1, k)); robot.position.set(g.position.x, 0, z); robot.roll(z);
      fov(S, 48); S.cam.position.set(g.position.x - 7.5, 1.7, -0.8); S.cam.lookAt(g.position.x, 1.0, -8.5);
    });
  },
  q19(S) { // livraison devant la maison 47
    const c = suburb(S, {}); const d = D47(S);
    const robot = makeRobot(); S.scene.add(robot); const box = makeFoodBox(); S.scene.add(box);
    S.qc = { focus: [] };
    return after(S, (t, dd, k) => {
      const z = lerp(-5, d.z + 1.6, sm(0, 0.45, k)) + sm(0.65, 1, k) * 3.5; robot.position.set(d.x, 0, z); robot.rotation.y = k < 0.6 ? Math.PI : 0; robot.roll(z);
      if (k < 0.5) { box.position.set(d.x, 0.98, z); } else box.position.set(d.x, 0.1, d.z + 0.6);
      fov(S, 44); S.cam.position.set(d.x + 4.2, 1.5, -2.4); S.cam.lookAt(d.x, 0.9, d.z + 1.5);
    });
  },
  q20(S) { // révélation : derrière la porte, un couloir métallique
    const c = buildComplex(S, {});
    const frame = bx(4.4, 0.3, 0.3, mat('#c8c8cc')); frame.position.set(0, 3.0, 2.0); S.scene.add(frame);
    for (const s of [-1, 1]) { const p = bx(0.4, 3, 0.4, mat('#c8c8cc')); p.position.set(s * 2.1, 1.5, 2.0); S.scene.add(p); }
    const door = bx(3.8, 2.7, 0.12, surface('metal', { color: '#f2f2f2', tile: 1.2 })); S.scene.add(door); door.userData.label = 'porte de garage';
    c.robot.position.set(0, 0, 0); c.robot.rotation.y = Math.PI;
    S.qc = { focus: [] };
    return after(S, (t, d, k) => {
      door.position.set(0, 1.35 + sm(0, 0.4, k) * 2.7, 2.0); c.robot.position.z = -sm(0.2, 1, k) * 8; c.robot.roll(c.robot.position.z);
      fov(S, 50); S.cam.position.set(0.4, 1.5, lerp(6, 4.6, k)); S.cam.lookAt(0, 1.6, -20);
    });
  },

  // ---------------------------------------------------------------- S06 derrière le décor
  q21(S) { // la famille traverse le garage ouvert
    const c = buildComplex(S, {});
    const day = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshBasicMaterial({ color: '#e8f6ff' })); day.position.set(0, 2, 3.5); day.rotation.y = Math.PI; S.scene.add(day);
    const fam = makeFamily(S, V(0, 0, 2.5), Math.PI);
    c.robot.position.z = -9;
    return after(S, (t, d, k) => {
      const z = 2.5 - t * 1.5; fam.all.forEach((ch, i) => { ch.root.position.z = z + (i === 2 ? 0.7 : 0); ch.pose({ t: t + i, walk: 1.3, face: SCARED, lookYaw: Math.sin(t + i) * 0.5 }); });
      fov(S, 46); S.cam.position.set(0.5, 1.4, z - 5.5); S.cam.lookAt(0, 1.2, z);
    });
  },
  q22(S) { // la porte se referme derrière eux
    const c = buildComplex(S, {});
    const day = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshBasicMaterial({ color: '#e8f6ff' })); day.position.set(0, 2, 3.5); day.rotation.y = Math.PI; S.scene.add(day);
    const door = bx(4.6, 4.2, 0.12, surface('metal', { color: '#e8e8ea', tile: 1.2 })); S.scene.add(door); door.userData.label = 'porte de garage';
    const fam = makeFamily(S, V(0, 0, -2.2), 0);
    S.qc = { allow: { 'Père': ['back', 'faceOut'], 'Mère': ['back', 'faceOut'], Lucas: ['back', 'faceOut'] }, allowFlip: true };
    return after(S, (t, d, k) => {
      door.position.set(0, 2.1 + (1 - sm(0, 0.8, k)) * 4, 3.2); fam.all.forEach(ch => ch.pose({ t, face: SCARED }));
      fov(S, 48); S.cam.position.set(0.6, 1.6, -8); S.cam.lookAt(0, 1.6, 2);
    });
  },
  q23(S) { // travelling dans les installations techniques
    const c = buildComplex(S, {});
    S.qc = { focus: [] };
    const K = [P([1, 2, -24], [-6, 5, -46], 52), P([4, 4, -34], [-11, 7, -46], 52)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q24(S) { // révélation de la salle de surveillance
    const c = buildComplex(S, {});
    const fam = makeFamily(S, V(0, 0, -57), Math.PI);
    S.qc0 = 1;
    S.qc = { allow: { 'Père': ['back', 'faceOut'], 'Mère': ['back', 'faceOut'], Lucas: ['back', 'faceOut'] } };
    const K = [P([0.5, 2.2, -50.5], [0, 4, -70], 52), P([0.3, 3.6, -51.5], [0, 6, -70], 56)];
    return after(S, (t, d, k) => { fam.all.forEach(ch => ch.pose({ t, lookUp: 0.3 })); camPath(S.cam, K, k); });
  },

  // ---------------------------------------------------------------- S07 l'expérience
  q25(S) {
    const c = buildComplex(S, {});
    const sc = makeScreen(screenTex('loop', { tall: true }), 0.9, 1.5); sc.position.set(0, 1.6, -64.4); S.scene.add(sc);
    const gl = new THREE.PointLight('#5ab8ff', 3, 3, 1.3); gl.position.set(0, 1.8, -63.4); S.scene.add(gl);
    S.qc = { focus: [] };
    const K = [P([0 + 0.15, 1.65, -61.9], [0, 1.6, -64.4], 44), P([0 + 0.05, 1.62, -62.3], [0, 1.6, -64.4], 42)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q26(S) { // vidéos des tentatives de fuite
    const c = buildComplex(S, {});
    c.screens.forEach((s, i) => { if (i % 5 === 2) s.screen.material.map = screenTex('red'); else if (i % 3 === 0) s.screen.material.map = screenTex('cam', { seed: 47, people: true, label: 'FAMILLE 047 — TENTATIVE' }); });
    S.qc = { focus: [] };
    const K = [P([-6, 3.2, -64.5], [-4, 3.4, -70], 46), P([3, 3.6, -64.5], [5, 3.6, -70], 46)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q27(S) {
    const c = buildComplex(S, {});
    const sc = makeScreen(screenTex('file', { tall: true, lines: [['FAMILLE 047'], ['JOUR 3'], ['ADAPTATION'], ['12 %', '#ffb03a'], ['TENTATIVES : 9', '#ff5a5a']] }), 0.9, 1.5); sc.position.set(-2.6, 1.6, -64.4); S.scene.add(sc);
    const gl = new THREE.PointLight('#5ab8ff', 3, 3, 1.3); gl.position.set(-2.6, 1.8, -63.4); S.scene.add(gl);
    S.qc = { focus: [] };
    const K = [P([-2.6 + 0.15, 1.65, -61.9], [-2.6, 1.6, -64.4], 44), P([-2.6 + 0.05, 1.62, -62.3], [-2.6, 1.6, -64.4], 42)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q28(S) { // Lucas aperçoit un panneau de sortie de secours
    const c = buildComplex(S, {});
    const lucas = put(S, makeLucas(), 6.5, 0, -26.5, 0.4);
    S.qc = { allow: { Lucas: ['faceOut', 'back'] } };
    return after(S, (t, d, k) => {
      lucas.root.rotation.y = lerp(0.4, 1.9, sm(0.15, 0.55, k)); lucas.pose({ t, face: k > 0.5 ? { eye: 'wide', brow: 'up', mouth: 'o' } : UNEASY });
      const lp = facePos(lucas); fov(S, 46); S.cam.position.set(lp.x - 1.6, lp.y + 0.2, lp.z + 1.3); S.cam.lookAt(lerp(lp.x, 13.6, sm(0.4, 0.9, k)), lerp(lp.y, 2.6, sm(0.4, 0.9, k)), lerp(lp.z, -24.4, sm(0.4, 0.9, k)));
    });
  },

  // ---------------------------------------------------------------- S08 la véritable sortie
  q29(S) { // le père actionne la barre de secours
    const c = buildComplex(S, {});
    const pere = put(S, makePere(), 12.6, 0, -24.4, Math.PI / 2);
    const mere = put(S, makeMere(), 10.9, 0, -23.6, Math.PI / 2 - 0.3), lucas = put(S, makeLucas(), 11.2, 0, -25.4, Math.PI / 2 + 0.3);
    S.qc = { allow: { 'Père': ['back', 'faceOut'], 'Mère': ['back', 'hidden', 'faceOut'], Lucas: ['back', 'hidden', 'faceOut'] } };
    return after(S, (t, d, k) => {
      c.setExit(sm(0.35, 0.8, k)); pere.pose({ t, face: SCARED }); holdForward(pere, 1 - sm(0.5, 0.9, k)); mere.pose({ t, face: SCARED }); lucas.pose({ t, face: SCARED });
      fov(S, 46); S.cam.position.set(10.3, 2.0, -28.6); S.cam.lookAt(13.0, 1.5, -24.6);
    });
  },
  q30(S) { // la famille débouche à l'extérieur du complexe
    const c = buildOutside(S);
    const fam = makeFamily(S, V(0, 0, 2.4), Math.PI);
    return after(S, (t, d, k) => {
      const z = 2.4 - t * 1.6; fam.all.forEach((ch, i) => { ch.root.position.set(ch.root.position.x, 0.14, z + (i === 2 ? -0.6 : 0)); ch.pose({ t: t + i, walk: 1.3, face: { eye: 'wide', mouth: 'o', brow: 'up' } }); });
      group(S, fam.all, [0.25, 0.15, -1], { f: 46, margin: 1.5, cheat: 0 });
    });
  },
  q31(S) { // vraie route, arbres irréguliers, oiseaux naturels
    const c = buildOutside(S);
    S.qc = { focus: [] };
    const K = [P([1.6, 1.7, -2], [0, 5, -50], 52), P([1.6, 1.9, -4], [-1, 7, -50], 52)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q32(S) { // le téléphone retrouve du réseau : la famille s'éloigne en appelant les autorités
    const c = buildOutside(S);
    const fam = makeFamily(S, V(0.4, 0, -6), Math.PI);
    const ph = makePhone(phoneTex('call')); ph.setScreen(ph.screen.material.map, 1); fam.pere.root.add(ph); ph.position.set(0.62, 2.9, 0.15); ph.rotation.set(0, Math.PI / 2 + 0.3, 0); ph.scale.setScalar(0.85);
    S.qc = { allow: { 'Père': ['hidden'] } };
    return after(S, (t, d, k) => {
      const z = -6 - t * 1.1; fam.all.forEach((ch, i) => { ch.root.position.y = 0.14; ch.root.position.z = z + (i === 2 ? 0.6 : 0); ch.pose({ t: t + i, walk: 1.1, talk: i === 0, face: i === 0 ? { brow: 'worried', mouth: 'talk' } : { mouth: 'smile', brow: 'worried' } }); });
      fam.pere.arms[1].rotation.x = -2.4; fam.pere.arms[1].rotation.z = -0.4;
      group(S, fam.all, [0.35, 0.15, -1], { f: 44, margin: 1.4, cheat: 0 });
    });
  },

  // ---------------------------------------------------------------- S09 les autres familles
  q33(S) { // retour dans la salle de surveillance
    const c = buildComplex(S, {});
    S.qc = { focus: [] };
    const K = [P([0, 2.4, -56], [0, 4.5, -70], 52), P([0, 2.8, -60], [0, 5, -70], 52)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q34(S) { // mosaïque de centaines de quartiers identiques
    const c = buildComplex(S, {});
    for (let r = 0; r < 6; r++) for (let col = 0; col < 12; col++) for (const s of [-1, 1]) { const sc = makeScreen(screenTex('cam', { seed: 100 + r * 30 + col * 2 + (s > 0 ? 1 : 0) }), 2.0, 1.12); sc.position.set(s * (13.4 + col * 2.2), 1.6 + r * 1.32, -69.75); S.scene.add(sc); }
    S.qc = { focus: [] };
    const K = [P([0, 4.5, -60], [0, 5, -70], 58), P([0, 5, -44], [0, 5, -70], 62)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q35(S) {
    const c = buildComplex(S, {});
    const sc = makeScreen(screenTex('file', { tall: true, lines: [['FAMILLE 112'], ['JOUR 1482'], ['ADAPTATION'], ['100 %', '#5aff8a'], ['TENTATIVES : 0', '#5aff8a']] }), 0.9, 1.5); sc.position.set(2.6, 1.6, -64.4); S.scene.add(sc);
    const gl = new THREE.PointLight('#5ab8ff', 3, 3, 1.3); gl.position.set(2.6, 1.8, -63.4); S.scene.add(gl);
    S.qc = { focus: [] };
    const K = [P([2.6 + 0.15, 1.75, -61.7], [2.6, 1.15, -64.4], 46), P([2.6 + 0.05, 1.72, -62.0], [2.6, 1.2, -64.4], 44)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  q36(S) { // une famille souriante déjeune dans un jardin, caméra cachée au premier plan
    const c = suburb(S, { car: false, numbersShift: 60 }); const d = D47(S);
    const table = bx(2.4, 0.1, 1.3, mat('#ffffff')); table.position.set(d.x + 3, 1.2, -7.5); S.scene.add(table); table.userData.label = 'table de jardin';
    for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) { const l = bx(0.08, 1.2, 0.08, mat('#ffffff')); l.position.set(d.x + 3 + x, 0.6, -7.5 + z); S.scene.add(l); }
    for (let i = 0; i < 3; i++) { const p = cyl(0.25, 0.2, 0.06, mat('#f0f0f0')); p.position.set(d.x + 2.2 + i * 0.8, 1.29, -7.5 + (i % 2 ? 0.3 : -0.3)); S.scene.add(p); }
    const fam = [makeChar({ name: 'Mari', skin: '#c98a5e', shirt: '#7ab0e0', pants: '#3a3a4a', hair: '#1a1410', hairStyle: 'short' }), makeChar({ name: 'Femme', skin: '#c98a5e', shirt: '#f0a0b0', pants: '#4a4a5a', hair: '#1a1410', hairStyle: 'bun' }), makeChar({ name: 'Fille', skin: '#c98a5e', shirt: '#f2e060', pants: '#3a5a8a', hair: '#1a1410', hairStyle: 'bun' })];
    fam[0].root.scale.setScalar(0.58); fam[1].root.scale.setScalar(0.55); fam[2].root.scale.setScalar(0.42);
    put(S, fam[0], d.x + 1.9, 0, -7.0, 0.5); put(S, fam[1], d.x + 4.1, 0, -7.0, -0.5); put(S, fam[2], d.x + 3.0, 0, -6.4, 0);
    const spy = new THREE.Group(); spy.userData.label = 'caméra cachée'; spy.position.set(d.x + 3.75, 0.62, -2.4); S.scene.add(spy);
    const post = bx(0.12, 0.8, 0.12, mat('#f4f4f4')); post.position.y = -0.4; spy.add(post);
    const base = cyl(0.17, 0.17, 0.05, mat('#f4f4f4'), 16); base.position.y = 0.05; spy.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#141820', emissive: '#0a1430', emissiveIntensity: 0.5 })); dome.position.y = 0.06; dome.rotation.x = Math.PI; dome.position.y = 0.2; spy.add(dome);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: '#3a5aa8' })); lens.position.set(-0.08, 0.16, -0.09); lens.lookAt(V(d.x + 3, 1.3, -7)); spy.add(lens);
    const led = glowSprite('#ff2020', 0.25, 0.9); led.position.set(0.1, 0.22, 0.05); spy.add(led);
    spy.led = t => { led.visible = Math.sin(t * 5) > 0; }; spy.head = { rotation: {} };
    S.qc = { focus: [] };
    return after(S, (t, dd, k) => {
      fam.forEach((ch, i) => ch.pose({ t, talk: i === 0 && k < 0.6, face: k < 0.55 ? { eye: 'happy', mouth: 'bigsmile' } : { eye: 'open', mouth: 'smile' } }));
      spy.led(t); spy.head.rotation.y = Math.sin(t * 0.4) * 0.15;
      fov(S, lerp(44, 40, k)); S.cam.position.set(d.x + 3.6, 1.0, lerp(-0.6, -1.1, k)); S.cam.lookAt(d.x + 3.0, 1.3, -7.2);
    });
  },
};
