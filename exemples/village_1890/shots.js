// « Le village bloqué en 1890 » : 49 plans.
import * as THREE from 'three';
import {
  V, sm, lerp, clamp01, aimSun, glowSprite, mat,
  makeNoah, makePere, makeChef, makeEmma, makeVillager, makeTeam,
  buildVillage, buildInterior, buildForest, buildTunnel, buildModern, buildOverview,
  makePhone, phoneScreenTex, photoTex, makeTablet, makeLantern, makeFrame, legendTex, makeCar,
  valleyH, forestH, modernH, PLATEAU, setLight,
} from './village.js';
import { camPath, faceToward, frameAll } from './helpers.js';
import { makeHouse } from './base.js';
import { bx } from './train.js';

// ---------------------------------------------------------------- outils communs
const fov = (S, f) => { if (S.cam.fov !== f) { S.cam.fov = f; S.cam.updateProjectionMatrix(); } };
const wp = o => { o.updateWorldMatrix(true, false); return o.getWorldPosition(V()); };
const facePos = ch => { ch.root.updateMatrixWorld(true); return wp(ch.face); };
const after = (S, fn) => (t, d) => { fn(t, d, t / d); S.ctx.update?.(t, S.cam); if (S.ctx.L && S.ctx.L.sun.intensity > 0) aimSun(S.ctx.L, S.cam, S.sunDist || 14); };
const put = (S, ch, x, y, z, ry = 0) => { ch.root.position.set(x, y, z); ch.root.rotation.y = ry; S.scene.add(ch.root); return ch; };
// caméra devant le visage d'un personnage : yaw relatif à son regard, distance, hauteur
function portrait(S, ch, { dist = 1.6, yaw = 0.35, up = 0.05, f = 40, off = [0, 0, 0] } = {}) {
  const p = facePos(ch), th = ch.root.rotation.y + yaw;
  fov(S, f); S.cam.position.set(p.x + Math.sin(th) * dist, p.y + up, p.z + Math.cos(th) * dist);
  S.cam.up.set(0, 1, 0); S.cam.lookAt(p.x + off[0], p.y + off[1], p.z + off[2]);
}
// tenir un objet à deux mains devant soi
function holdForward(ch, k = 1) { ch.arms[0].rotation.x = -1.25 * k; ch.arms[1].rotation.x = -1.25 * k; ch.arms[0].rotation.z = 0.22 * k; ch.arms[1].rotation.z = -0.22 * k; }
function holdPhone(ch, phone) { ch.root.add(phone); phone.position.set(0, 2.12, 1.2); phone.rotation.set(-0.35, Math.PI, 0); phone.scale.setScalar(0.88); return phone; }
function holdLantern(ch, lamp) { ch.root.add(lamp); lamp.position.set(0.78, 0.95, 0.25); lamp.scale.setScalar(1.6); return lamp; }
const P = (pos, look, f) => ({ pos, look, fov: f });
// plan à plusieurs : cadre tous les visages (le format 9:16 est étroit) et tourne légèrement chacun vers la caméra
function group(S, chars, dir, { f = 40, margin = 1.35, cheat = 0.7, lift = 0 } = {}) {
  const faces = chars.map(facePos);
  const c = frameAll(S.cam, faces, V(...dir), { margin, fov: f });
  S.cam.position.y += lift; S.cam.lookAt(c);
  if (cheat) chars.forEach((ch, i) => {
    const others = faces.filter((_, j) => j !== i); if (!others.length) return;
    const o = others.reduce((a, b) => a.add(b), V()).multiplyScalar(1 / others.length);
    const toO = o.sub(faces[i]).setY(0).normalize(), toC = S.cam.position.clone().sub(faces[i]).setY(0).normalize();
    const fdir = toO.add(toC.multiplyScalar(cheat)); ch.root.rotation.y = Math.atan2(fdir.x, fdir.z);
  });
  return c;
}
const SERIOUS = { brow: 'worried', mouth: 'flat' }, AMAZED = { eye: 'wide', brow: 'up', mouth: 'o' };

// ---------------------------------------------------------------- S01 un village étrange
export const SHOTS = {
  p01(S) { // vue aérienne du village entouré de montagnes
    buildVillage(S, {});
    S.qc = { focus: [] };
    const K = [P([75, 46, 100], [-12, 14, -50], 48), P([48, 34, 74], [-14, 12, -46], 46)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p02(S) { // rue animée : chevaux, charrettes, habitants
    buildVillage(S, {});
    S.qc = { focus: [] };
    const K = [P([-19, 5.2, 4.2], [0, 1.4, -1.5], 50), P([-11, 4.8, 4.0], [8, 1.2, -1.5], 50)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p03(S) { // intérieur éclairé à la bougie
    const c = buildInterior(S, { night: true });
    const pere = put(S, makePere(), -2.5, 0, 0.6, Math.PI / 2);
    const noah = put(S, makeNoah(), 0.9, 0, 0.9, -Math.PI / 2);
    S.qc = { focus: ['Père'], allow: { Noah: ['back', 'faceOut', 'hidden'] } };
    return after(S, (t, d, k) => { pere.pose({ t, talk: true, face: { mouth: 'smile' } }); pere.arms[1].rotation.x = -0.8; noah.pose({ t, face: { mouth: 'smile' } });
      portrait(S, pere, { dist: lerp(2.6, 2.2, k), yaw: 0.55, up: 0.1, f: 44, off: [0.5, -0.25, 0] }); });
  },
  p04(S) { // macro calendrier 1890
    const c = buildInterior(S, { night: true });
    const l = new THREE.PointLight('#ffc070', 4, 4, 1.4); l.position.set(-3.6, 2.6, -0.4); S.scene.add(l);
    S.qc = { focus: [] };
    const K = [P([-3.55, 2.45, -1.0], [-4.85, 2.4, -1.2], 42), P([-3.95, 2.42, -1.12], [-4.85, 2.4, -1.2], 40)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },

  // ---------------------------------------------------------------- S02 la frontière interdite
  p05(S) { // le chef raconte la catastrophe aux enfants
    buildVillage(S, { teams: false, people: false });
    const chef = put(S, makeChef(), -6.4, 0, 5.6, Math.PI / 2);
    const noah = put(S, makeNoah(), -3.0, 0, 6.3, -Math.PI / 2 - 0.25);
    const kids = [0, 1, 2].map(i => put(S, makeVillager(300 + i, { kid: true }), -3.6 + i * 0.5, 0, 4.4 + i * 0.6, -Math.PI / 2));
    S.qc = { focus: ['Chef'], allow: { Noah: ['back', 'faceOut'] } };
    return after(S, (t, d, k) => {
      chef.pose({ t, talk: true, point: 0.4 + Math.sin(t * 1.4) * 0.2, face: { brow: 'worried' } });
      noah.pose({ t, face: { eye: 'wide' } }); kids.forEach(c => c.pose({ t, face: { eye: 'wide', mouth: 'o' } }));
      fov(S, 46); S.cam.position.set(lerp(-0.6, -1.0, k), 1.55, 3.6); S.cam.lookAt(-5.4, 1.15, 5.5);
    });
  },
  p07(S) { // vue panoramique des montagnes
    buildVillage(S, { people: false });
    S.qc = { focus: [] };
    const K = [P([4, 17, 24], [-70, 70, -260], 52), P([4, 18, 24], [70, 72, -260], 52)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p06(S) { // gravure ancienne : villes détruites, présentée comme une légende
    buildInterior(S, { night: true });
    const fr = makeFrame(legendTex(), 0.82, 1.05, 'gravure'); fr.position.set(-0.8, 2.0, 0.2); fr.rotation.x = -0.25; S.scene.add(fr);
    const l = new THREE.PointLight('#ffc070', 5, 4, 1.4); l.position.set(-0.2, 2.6, 1.4); S.scene.add(l);
    S.qc = { focus: [] };
    const K = [P([-0.76, 2.25, 2.15], [-0.8, 1.98, 0.2], 40), P([-0.78, 2.15, 1.85], [-0.8, 1.98, 0.2], 40)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p08(S) { // panneau d'interdiction devant le sentier forestier
    buildForest(S, { night: false, fence: false, cam: false, tunnel: false, fogN: 30 });
    S.qc = { focus: [] };
    const K = [P([1.4, 1.7, -1.6], [-2.0, 2.2, -8], 42), P([0.8, 2.0, -4.0], [-2.0, 2.3, -8], 40)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },

  // ---------------------------------------------------------------- S03 les bruits nocturnes
  p09(S) { // village nocturne, fenêtres éclairées
    buildVillage(S, { night: true, people: false, teams: false });
    S.qc = { focus: [], allowImage: ['dark'] };
    const K = [P([22, 9, 26], [0, 2, 0], 46), P([14, 7, 20], [-2, 2.5, 0], 46)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p10(S) { // Noah regarde les étoiles depuis sa chambre
    const c = buildInterior(S, { night: true });
    const noah = put(S, makeNoah(), 1.5, 0, -2.2, Math.PI);
    const moon = new THREE.PointLight('#a8c0ff', 5, 6, 1.2); moon.position.set(1.5, 2.3, -3.6); S.scene.add(moon);
    S.qc = { allowCam: ['close'] };
    return after(S, (t, d, k) => {
      noah.pose({ t, lookUp: 0.35, face: { eye: 'open', look: [0, -0.5], mouth: 'flat' } });
      portrait(S, noah, { dist: lerp(1.3, 1.15, k), yaw: 0.6, up: 0.12, f: 44, off: [-0.1, 0, 0] });
    });
  },
  p11(S) { // deux lumières blanches traversent les arbres
    const c = buildForest(S, { night: true, fence: false, cam: false, tunnel: false, sign: false, lights: true, fogDensity: 0.012 });
    S.qc = { focus: [], allowImage: ['dark'] };
    const K = [P([0, 1.8, 6], [0, 2.4, -60], 46), P([0, 1.8, 4.5], [2, 2.4, -60], 44)];
    return after(S, (t, d, k) => { camPath(S.cam, K, k); c.headlights(Math.sin(Math.PI * sm(0.15, 0.85, k)) * 0.9, lerp(-40, 30, k)); });
  },
  p12(S) { // le père ferme les volets, inquiet
    const c = buildInterior(S, { night: true });
    const pere = put(S, makePere(), 1.5, 0, -3.0, Math.PI - 0.6);
    const l = new THREE.PointLight('#ffb060', 4, 5, 1.3); l.position.set(2.6, 2.4, -1.8); S.scene.add(l);
    return after(S, (t, d, k) => {
      c.setShutters(lerp(0.8, 1, sm(0.05, 0.5, k)));
      pere.pose({ t, face: SERIOUS });
      pere.arms[1].rotation.x = -0.9 * (1 - sm(0.4, 0.6, k));
      portrait(S, pere, { dist: 2.3, yaw: -0.95, up: 0.1, f: 44, off: [0, -0.2, 0] });
    });
  },
  p12b(S) { // mais le ciel était toujours dégagé
    buildVillage(S, { night: true, people: false, teams: false });
    S.qc = { focus: [], allowImage: ['dark'] };
    const K = [P([2, 2, 16], [0, 30, -100], 55), P([2, 2.2, 16], [10, 45, -100], 55)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },

  // ---------------------------------------------------------------- S04 l'objet impossible
  p13(S) { // travelling dans la forêt
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: true });
    const noah = put(S, makeNoah(), 0, 0, 2, Math.PI);
    return after(S, (t, d, k) => {
      const z = 2 - t * 1.2; noah.root.position.set(0.2, forestH(0.2, z), z); noah.pose({ t, walk: 1.3, lookYaw: Math.sin(t * 0.9) * 0.4, face: { mouth: 'smile' } });
      fov(S, 46); S.cam.position.set(0.9, forestH(0, z - 4) + 1.5, z - 4.2); S.cam.lookAt(0.2, noah.root.position.y + 1.1, z);
    });
  },
  p14(S) { // objet noir dissimulé sous quelques feuilles
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false });
    const ph = makePhone(); ph.rotation.x = -Math.PI / 2; ph.rotation.z = 0.5; ph.position.set(0.7, forestH(0.7, -12) + 0.06, -12); S.scene.add(ph);
    const r = (a => () => (a = (a * 9301 + 49297) % 233280) / 233280)(7);
    for (let i = 0; i < 9; i++) { const lf = bx(0.18 + r() * 0.1, 0.01, 0.12, mat(['#c8822a', '#a8501e', '#d8a23a'][i % 3])); lf.position.set(0.7 + (r() - 0.5) * 0.6, ph.position.y + 0.03 + r() * 0.02, -12 + (r() - 0.5) * 0.7); lf.rotation.y = r() * 3; S.scene.add(lf); }
    const glint = glowSprite('#ffffff', 0.4, 0); glint.position.copy(ph.position).add(V(0.05, 0.05, 0.1)); S.scene.add(glint);
    S.qc = { focus: [] };
    const K = [P([1.0, ph.position.y + 1.5, -10.6], [0.7, ph.position.y, -12], 40), P([0.85, ph.position.y + 1.1, -11.1], [0.7, ph.position.y, -12], 38)];
    return after(S, (t, d, k) => { camPath(S.cam, K, k); glint.material.opacity = Math.max(0, Math.sin(t * 3)) * 0.8; });
  },
  p15(S) { // Noah récupère le téléphone et allume l'écran
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false });
    const noah = put(S, makeNoah(), 1.3, forestH(1.3, -11), -11, Math.PI);
    const ph = holdPhone(noah, makePhone());
    const glow = new THREE.PointLight('#9ab0ff', 0, 2.5, 1.2); S.scene.add(glow);
    const lock = phoneScreenTex('lock');
    return after(S, (t, d, k) => {
      const on = sm(0.5, 0.62, k);
      noah.pose({ t, lookUp: -0.35, face: on > 0.5 ? { eye: 'wide', mouth: 'o' } : { brow: 'up', mouth: 'flat' } }); holdForward(noah);
      if (on > 0.01 && !ph.on) { ph.setScreen(lock, 1); ph.on = true; }
      glow.position.copy(wp(ph)).add(V(0, 0.1, -0.2)); glow.intensity = on * 3;
      portrait(S, noah, { dist: lerp(1.6, 1.35, k), yaw: 0.45, up: -0.15, f: 42, off: [0, -0.22, 0] });
    });
  },
  p16(S) { // gros plan sur son visage stupéfait
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false });
    const noah = put(S, makeNoah(), 1.3, forestH(1.3, -11), -11, Math.PI);
    const ph = holdPhone(noah, makePhone(phoneScreenTex('lock'))); ph.setScreen(ph.screen.material.map, 1);
    const glow = new THREE.PointLight('#9ab0ff', 3, 2.5, 1.2); S.scene.add(glow);
    return after(S, (t, d, k) => {
      noah.pose({ t, lookUp: -0.3, face: AMAZED }); holdForward(noah); glow.position.copy(wp(ph)).add(V(0, 0.1, -0.2));
      portrait(S, noah, { dist: lerp(1.0, 0.8, k), yaw: 0.15, up: 0.0, f: 40 });
    });
  },

  // ---------------------------------------------------------------- S05 la date
  p17(S) { // macro sur l'écran : 02/12/2026
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false, fogN: 20 });
    const ph = makePhone(phoneScreenTex('lock')); ph.setScreen(ph.screen.material.map, 1); ph.position.set(0, 1.4, -11); ph.rotation.x = -0.2; S.scene.add(ph);
    S.qc = { focus: [] };
    const K = [P([0.05, 1.5, -10.15], [0, 1.4, -11], 38), P([0.0, 1.47, -10.38], [0, 1.43, -11], 36)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p20(S) { // Noah compare l'écran à son calendrier de 1890
    buildInterior(S, { night: false });
    const noah = put(S, makeNoah(), -3.7, 0, -0.75, Math.PI / 2 - 0.3);
    const ph = holdPhone(noah, makePhone(phoneScreenTex('lock'))); ph.setScreen(ph.screen.material.map, 1);
    const l = new THREE.PointLight('#fff0d0', 4, 5, 1.3); l.position.set(-2.4, 2.8, 0.4); S.scene.add(l);
    return after(S, (t, d, k) => {
      noah.pose({ t, lookYaw: k < 0.5 ? 0 : -0.9, face: { brow: 'worried', mouth: 'flat' } }); holdForward(noah);
      fov(S, 46); S.cam.position.set(lerp(-1.5, -1.8, k), 2.05, lerp(0.6, 0.35, k)); S.cam.lookAt(-4.3, 1.95, -1.05);
    });
  },
  p18(S) { // photographie d'une ville moderne
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false, fogN: 20 });
    const ph = makePhone(photoTex('city')); ph.setScreen(ph.screen.material.map, 1); ph.position.set(0, 1.4, -11); ph.rotation.x = -0.2; S.scene.add(ph);
    S.qc = { focus: [] };
    const K = [P([0.0, 1.48, -10.4], [0, 1.4, -11], 40), P([0.0, 1.46, -10.55], [0, 1.41, -11], 38)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p19(S) { // photos de voitures, trains et immeubles
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false, fogN: 20 });
    const ph = makePhone(photoTex('cars')); ph.setScreen(ph.screen.material.map, 1); ph.position.set(0, 1.4, -11); ph.rotation.set(-0.2, 0.15, 0); S.scene.add(ph);
    const grid = phoneScreenTex('photos'); let sw = false;
    S.qc = { focus: [] };
    const K = [P([0.15, 1.5, -10.35], [0, 1.4, -11], 40), P([0.05, 1.47, -10.5], [0, 1.41, -11], 38)];
    return after(S, (t, d, k) => { camPath(S.cam, K, k); if (k > 0.55 && !sw) { ph.setScreen(grid, 1); sw = true; } });
  },

  // ---------------------------------------------------------------- S06 la décision
  p21(S) { // Noah montre le téléphone à son père
    buildInterior(S, { night: true });
    const pere = put(S, makePere(), -2.5, 0, 0.9, Math.PI / 2 + 0.35);
    const noah = put(S, makeNoah(), -0.9, 0, 1.6, -Math.PI / 2 - 0.45);
    S.qc = { allow: { Noah: ['back', 'faceOut', 'hidden'] }, matchCut: true };
    const ph = holdPhone(noah, makePhone(phoneScreenTex('lock'))); ph.setScreen(ph.screen.material.map, 1);
    const g = new THREE.PointLight('#9ab0ff', 2, 2.5, 1.2); S.scene.add(g);
    return after(S, (t, d, k) => {
      pere.pose({ t, face: k < 0.5 ? {} : { eye: 'wide', brow: 'worried', mouth: 'flat' } });
      noah.pose({ t, talk: k < 0.6, face: { brow: 'up' } }); holdForward(noah); g.position.copy(wp(ph)).add(V(-0.2, 0.1, 0));
      const pf = facePos(pere); fov(S, 42); S.cam.position.set(lerp(2.2, 1.9, k), 1.85, 1.25); S.cam.lookAt(pf.x + 0.2, pf.y - 0.2, pf.z + 0.3);
    });
  },
  p22(S) { // le père reconnaît l'objet, inquiet
    buildInterior(S, { night: true });
    const pere = put(S, makePere(), -2.5, 0, 0.9, Math.PI / 2 + 0.35);
    const g = new THREE.PointLight('#9ab0ff', 2.5, 2.5, 1.2); g.position.set(-1.6, 1.6, 1.4); S.scene.add(g);
    return after(S, (t, d, k) => {
      pere.pose({ t, lookYaw: 0.15, face: { brow: 'worried', mouth: k > 0.5 ? 'talk' : 'flat', eye: k < 0.4 ? 'wide' : 'open' } });
      portrait(S, pere, { dist: lerp(1.5, 1.2, k), yaw: 0.35, up: 0.05, f: 40 });
    });
  },
  p23(S) { // Noah prépare son sac et sa lanterne
    const c = buildInterior(S, { night: true });
    const noah = put(S, makeNoah(), 3.0, 0, 0.6, -0.6);
    const lamp = makeLantern(true); lamp.position.set(3.4, 1.12, -0.6); S.scene.add(lamp);
    return after(S, (t, d, k) => {
      noah.pose({ t, lookYaw: -0.3 + sm(0.5, 0.8, k) * 0.5, face: { brow: 'angry', mouth: 'flat' } });
      noah.arms[1].rotation.x = -1.0 * (1 - sm(0.6, 0.9, k)) - 0.4;
      portrait(S, noah, { dist: 2.2, yaw: lerp(-0.2, 0.15, k), up: 0.1, f: 44, off: [0, -0.4, 0] });
    });
  },
  p24(S) { // il quitte discrètement le village endormi
    buildVillage(S, { night: true, people: false, teams: false });
    const noah = put(S, makeNoah(), 6, 0, 1.0, Math.PI / 2);
    holdLantern(noah, makeLantern(true));
    S.qc = { allow: { Noah: ['back', 'faceOut'] } };
    return after(S, (t, d, k) => {
      const x = 6 + t * 1.4; noah.root.position.set(x, 0, 0.8); noah.pose({ t, walk: 1.2, lookYaw: Math.sin(t * 1.3) * 0.5 });
      fov(S, 46); S.cam.position.set(x - 5.5, 2.2, 3.2); S.cam.lookAt(x + 3, 1.0, 0.2);
    });
  },

  // ---------------------------------------------------------------- S07 la forêt surveillée
  p25(S) { // caméra derrière Noah dans la forêt brumeuse
    buildForest(S, { night: true, fence: true, cam: true, tunnel: true });
    const noah = put(S, makeNoah(), 0, 0, -24, Math.PI);
    holdLantern(noah, makeLantern(true));
    S.qc = { allow: { Noah: ['back', 'faceOut'] }, allowImage: ['dark'] };
    return after(S, (t, d, k) => {
      const z = -24 - t * 1.3; noah.root.position.set(0.1, forestH(0.1, z), z); noah.pose({ t, walk: 1.1, lookYaw: Math.sin(t * 1.1) * 0.6 });
      fov(S, 48); S.cam.position.set(0.9, noah.root.position.y + 1.8, z + 3.6); S.cam.lookAt(0, noah.root.position.y + 1.0, z - 6);
    });
  },
  p26(S) { // révélation d'une clôture métallique cachée par la végétation
    buildForest(S, { night: true, fence: true, cam: true, tunnel: true });
    const noah = put(S, makeNoah(), 0, forestH(0, -43.6), -43.6, Math.PI);
    holdLantern(noah, makeLantern(true));
    return after(S, (t, d, k) => {
      noah.pose({ t, lookYaw: Math.sin(t * 0.8) * 0.3, face: AMAZED });
      fov(S, 42); S.cam.position.set(lerp(1.2, 0.8, k), 1.35, -46.7); S.cam.lookAt(0, 1.05, -43.6);
    });
  },
  p27(S) { // macro : la caméra de surveillance motorisée suit ses mouvements
    const c = buildForest(S, { night: true, fence: true, cam: true, tunnel: true });
    S.qc = { focus: [] };
    return after(S, (t, d, k) => {
      c.secCam.head.rotation.y = lerp(-0.9, 0.5, sm(0.1, 0.8, k)); c.secCam.head.rotation.x = 0.25; c.secCam.led(t);
      fov(S, 40); S.cam.position.set(lerp(1.0, 1.25, k), 3.15, lerp(-42.1, -42.5, k)); S.cam.lookAt(2.6, 3.45, -44.5);
    });
  },
  p28(S) { // contre-plongée sur un tunnel de service éclairé
    const c = buildForest(S, { night: true, fence: false, cam: false, tunnel: true, sign: false, fogDensity: 0.02 });
    const noah = put(S, makeNoah(), 0.4, forestH(0.4, -60), -60, Math.PI);
    holdLantern(noah, makeLantern(true));
    S.qc = { allow: { Noah: ['back', 'faceOut'] } };
    return after(S, (t, d, k) => {
      const z = -60 - t * 0.9; noah.root.position.set(0.4, forestH(0.4, z), z); noah.pose({ t, walk: 0.9 });
      fov(S, 52); S.cam.position.set(lerp(1.2, 0.8, k), forestH(1, -55) + 0.45, -55); S.cam.lookAt(0, 4.2, -72);
    });
  },

  // ---------------------------------------------------------------- S08 l'autre monde
  p29(S) { // Noah avance dans le tunnel, la lumière grandit
    const c = buildTunnel(S, { len: 80 });
    const noah = put(S, makeNoah(), 0, 0, -20, Math.PI);
    const front = new THREE.PointLight('#fff8ec', 0, 12, 1.2); S.scene.add(front);
    return after(S, (t, d, k) => {
      const z = -20 - t * 1.6; noah.root.position.z = z; noah.pose({ t, walk: 1.1, face: { eye: 'squint', brow: 'up', mouth: 'flat' } });
      front.position.set(0, 2, z - 3); front.intensity = lerp(4, 22, k); c.endGlow.material.opacity = lerp(0.6, 1, k);
      fov(S, 46); S.cam.position.set(0.5, 1.15, z - 3.2); S.cam.lookAt(0, 1.0, z);
    });
  },
  p30(S) { // révélation d'une route moderne depuis la sortie
    const c = buildModern(S, { dusk: true });
    const noah = put(S, makeNoah(), 0, PLATEAU + 0.12, 4.6, 0);
    S.qc = { allow: { Noah: ['back', 'faceOut'] } };
    const K = [P([0.5, PLATEAU + 2.4, 0.7], [0, PLATEAU - 3, 60], 50), P([0.7, PLATEAU + 3.2, 1.2], [0, PLATEAU - 7, 90], 52)];
    return after(S, (t, d, k) => { noah.pose({ t }); camPath(S.cam, K, k); });
  },
  p31(S) { // vue panoramique d'une ville contemporaine illuminée
    buildModern(S, { dusk: true, cars: 20 });
    S.qc = { focus: [] };
    const K = [P([-50, 36, 30], [0, 26, 230], 50), P([20, 40, 34], [10, 26, 230], 50)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },
  p32(S) { // Noah observe les véhicules, bouleversé
    buildModern(S, { dusk: true });
    const noah = put(S, makeNoah(), 0, PLATEAU + 0.12, 3.0, 0.2);
    const sweep = new THREE.PointLight('#fff4e0', 0, 6, 1.2); S.scene.add(sweep);
    return after(S, (t, d, k) => {
      noah.pose({ t, face: AMAZED, lookYaw: Math.sin(t * 0.7) * 0.25 });
      sweep.position.set(Math.sin(t * 1.6) * 3, PLATEAU + 2, 5); sweep.intensity = 2 + Math.max(0, Math.sin(t * 1.6)) * 3;
      portrait(S, noah, { dist: lerp(1.6, 1.35, k), yaw: -0.4, up: -0.75, f: 44, off: [0, 0.1, 0] });
    });
  },

  // ---------------------------------------------------------------- S09 la vérité
  p33(S) { // Emma, employée de la réserve, rencontre Noah
    buildModern(S, { dusk: true });
    const noah = put(S, makeNoah(), 0.4, PLATEAU + 0.12, 4.0, 0);
    const emma = put(S, makeEmma(), 1.6, PLATEAU + 0.12, 6.6, 0);
    faceToward(noah.root, emma.root.position); faceToward(emma.root, noah.root.position);
    return after(S, (t, d, k) => {
      emma.pose({ t, talk: k > 0.35, walk: k < 0.3 ? 1.1 : 0, face: { mouth: 'smile' } }); noah.pose({ t, face: { eye: 'wide', mouth: 'flat' } });
      group(S, [noah, emma], [-1, 0.12, 0.25], { f: 40, margin: lerp(1.6, 1.4, k) });
    });
  },
  p34(S) { // elle lui montre une carte de la réserve sur une tablette
    buildModern(S, { dusk: true });
    const noah = put(S, makeNoah(), 0.4, PLATEAU + 0.12, 4.0, 0);
    const emma = put(S, makeEmma(), 1.4, PLATEAU + 0.12, 5.9, 0);
    faceToward(noah.root, emma.root.position); faceToward(emma.root, noah.root.position);
    const tab = makeTablet(); emma.root.add(tab); tab.position.set(0, 2.05, 1.25); tab.rotation.set(-0.5, Math.PI, 0); tab.scale.setScalar(0.9);
    const tl = new THREE.PointLight('#cfe0ff', 1.5, 2, 1.2); S.scene.add(tl);
    S.qc = { allow: { Noah: ['back', 'faceOut'], Emma: ['hidden'] } };
    return after(S, (t, d, k) => {
      emma.pose({ t, talk: true, face: { mouth: 'smile', brow: 'worried' } }); holdForward(emma); noah.pose({ t, lookUp: -0.25 });
      tl.position.copy(wp(tab)).add(V(0, 0.2, 0));
      const tp = wp(tab), np = facePos(noah);
      const ef = facePos(emma), back = np.clone().sub(ef).setY(0).normalize(), side = V(back.z, 0, -back.x);
      fov(S, 40); S.cam.position.copy(np).addScaledVector(back, 1.1).addScaledVector(side, 0.45).add(V(0, 0.3, 0)); S.cam.lookAt(tp.x * 0.5 + ef.x * 0.5, tp.y * 0.5 + ef.y * 0.5, tp.z * 0.5 + ef.z * 0.5);
    });
  },
  p35(S) { // flashback : les fondateurs construisent volontairement le village
    buildVillage(S, { people: false, teams: false });
    const site = V(33, 0, -21);
    const frame = new THREE.Group(); frame.position.copy(site); frame.position.y = valleyH(site.x, site.z); S.scene.add(frame); frame.userData.label = 'charpente';
    for (const [x, z] of [[-2.5, -2], [2.5, -2], [-2.5, 2], [2.5, 2]]) { const p = bx(0.3, 4.6, 0.3, mat('#a07a4a'), 0.03); p.position.set(x, 2.3, z); frame.add(p); }
    for (const z of [-2, 2]) { const b = bx(5.3, 0.3, 0.3, mat('#a07a4a'), 0.03); b.position.set(0, 4.6, z); frame.add(b); }
    const truck = makeCar('#e8e2d0', { lights: false }); truck.position.set(26, valleyH(26, -18), -18); truck.rotation.y = 0.3; S.scene.add(truck);
    const cam = V(37, 3.2, -11);
    const builders = [[30.5, -17], [34, -17.5], [36, -19], [32, -18.6]].map(([x, z], i) => { const b = put(S, makeVillager(500 + i), x, valleyH(x, z), z, 0); faceToward(b.root, cam); b.root.rotation.y += (i - 1.5) * 0.35; return b; });
    const plank = bx(3, 0.15, 0.4, mat('#b08a5a')); S.scene.add(plank); plank.userData.label = 'planche';
    S.qc = { focus: [] };
    const K = [P([37, 3.2, -11], [32.5, 2.0, -19], 46), P([35.5, 2.9, -11.6], [32.5, 2.1, -19], 46)];
    return after(S, (t, d, k) => {
      builders.forEach((b, i) => b.pose({ t, armsUp: i === 0 ? 0.75 : 0, talk: i === 1, face: { mouth: 'smile' } }));
      plank.position.copy(wp(builders[0].root)).add(V(0, 1.75, 0)); plank.rotation.y = builders[0].root.rotation.y + Math.PI / 2;
      camPath(S.cam, K, k);
    });
  },
  p36(S) { // vue aérienne : la réserve entourée du monde moderne
    buildOverview(S, { dusk: true, open: false });
    S.qc = { focus: [] };
    const K = [P([-150, 300, 330], [20, 0, 0], 50), P([-80, 380, 400], [30, 0, 0], 52)];
    return after(S, (t, d, k) => camPath(S.cam, K, k));
  },

  // ---------------------------------------------------------------- S10 le secret de son père
  p37(S) { // Noah entend une voix et se retourne
    buildModern(S, { dusk: true });
    const noah = put(S, makeNoah(), 0.6, PLATEAU + 0.12, 4.5, 0.3);
    S.qc = { allow: { Noah: ['back'] } };
    return after(S, (t, d, k) => {
      noah.root.rotation.y = lerp(0.3, Math.PI - 0.35, sm(0.25, 0.65, k));
      noah.pose({ t, face: k > 0.45 ? { eye: 'wide', brow: 'up', mouth: 'o' } : { mouth: 'flat' } });
      fov(S, 42); S.cam.position.set(-0.4, PLATEAU + 1.35, 2.0); S.cam.lookAt(0.6, PLATEAU + 1.1, 4.5);
    });
  },
  p38(S) { // son père apparaît à la sortie du tunnel
    buildModern(S, { dusk: true });
    const pere = put(S, makePere(), 0, PLATEAU + 0.12, 0, 0);
    holdLantern(pere, makeLantern(true));
    return after(S, (t, d, k) => {
      const z = lerp(0.3, 2.4, sm(0, 0.8, k)); pere.root.position.z = z; pere.pose({ t, walk: k < 0.8 ? 1 : 0, face: { brow: 'worried', mouth: 'flat' } });
      fov(S, 46); S.cam.position.set(0.9, PLATEAU + 0.9, 6.2); S.cam.lookAt(0, PLATEAU + 2.3, z - 1);
    });
  },
  p39(S) { // flashback : le père découvrait autrefois le monde moderne
    buildModern(S, { dusk: false });
    const pere = put(S, makePere(), 0.3, PLATEAU + 0.12, 4, 0.1);
    return after(S, (t, d, k) => {
      pere.pose({ t, face: AMAZED, lookYaw: Math.sin(t * 0.8) * 0.3 });
      portrait(S, pere, { dist: lerp(2.6, 2.1, k), yaw: 0.5, up: 0.2, f: 44, off: [0, -0.2, 0] });
    });
  },
  p40(S) { // père et fils se retrouvent, Noah réclame des explications
    buildModern(S, { dusk: true });
    const pere = put(S, makePere(), 0, PLATEAU + 0.12, 2.6, 0);
    const noah = put(S, makeNoah(), 0.5, PLATEAU + 0.12, 4.4, 0);
    faceToward(pere.root, noah.root.position); faceToward(noah.root, pere.root.position);
    return after(S, (t, d, k) => {
      noah.pose({ t, talk: true, point: 0.3, face: { brow: 'angry', mouth: 'talk' } }); pere.pose({ t, face: { brow: 'worried', mouth: 'flat' } });
      group(S, [pere, noah], [1, 0.12, 0.35], { f: 40, margin: lerp(1.55, 1.4, k) });
    });
  },

  // ---------------------------------------------------------------- S11 le véritable cadeau
  p41(S) { // flashback : le père dépose le téléphone sous les feuilles
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false });
    const pere = put(S, makePere(), 1.3, forestH(1.3, -12.9), -12.9, 0);
    const ph = makePhone(); S.scene.add(ph);
    return after(S, (t, d, k) => {
      pere.pose({ t, lookUp: -0.6, face: { brow: 'worried', mouth: 'flat' } }); pere.root.rotation.x = 0;
      pere.arms[1].rotation.x = -0.9; pere.torso.rotation.x = 0.35;
      const hand = wp(pere.root).add(V(0.25, lerp(0.9, 0.12, sm(0.1, 0.7, k)), 0.75));
      ph.position.copy(hand); ph.rotation.set(-Math.PI / 2 * sm(0.3, 0.7, k), 0, 0.5);
      fov(S, 44); S.cam.position.set(3.4, forestH(3.4, -9.6) + 1.2, -9.6); S.cam.lookAt(1.4, forestH(1.3, -12.9) + 0.8, -12.4);
    });
  },
  p42(S) { // il observe Noah emprunter son chemin habituel
    buildForest(S, { morning: true, fence: false, cam: false, tunnel: false, sign: false });
    const pere = put(S, makePere(), -4.2, forestH(-4.2, -14), -14, Math.PI / 2 - 0.3);
    const noah = put(S, makeNoah(), 0.2, 0, -6, Math.PI);
    S.qc = { focus: ['Père'], allow: { Noah: ['back', 'faceOut', 'hidden'] } };
    return after(S, (t, d, k) => {
      const z = -6 - t * 1.2; noah.root.position.set(0.2, forestH(0.2, z), z); noah.pose({ t, walk: 1.2 });
      pere.pose({ t, face: { mouth: 'smile', brow: 'worried' }, lookYaw: 0.25 });
      const pf = facePos(pere); fov(S, 44); S.cam.position.set(-1.7, pf.y + 0.2, -12.2); S.cam.lookAt(pf.x, pf.y - 0.25, pf.z);
    });
  },
  p43(S) { // retour au présent : le père tend la main à son fils
    buildModern(S, { dusk: true });
    const pere = put(S, makePere(), 0, PLATEAU + 0.12, 2.8, 0);
    const noah = put(S, makeNoah(), 0.4, PLATEAU + 0.12, 4.4, 0);
    faceToward(pere.root, noah.root.position); faceToward(noah.root, pere.root.position);
    return after(S, (t, d, k) => {
      pere.pose({ t, face: { mouth: 'smile', brow: 'worried' } }); pere.arms[1].rotation.x = -1.25 * sm(0.1, 0.5, k);
      noah.pose({ t, face: k > 0.6 ? { mouth: 'smile' } : { brow: 'worried', mouth: 'flat' } }); noah.arms[0].rotation.x = -1.1 * sm(0.55, 0.9, k);
      group(S, [pere, noah], [-1, 0.1, 0.3], { f: 40, margin: lerp(1.6, 1.45, k) });
    });
  },
  p44(S) { // Emma propose de contacter les autorités pour informer les habitants
    buildModern(S, { dusk: true });
    const pere = put(S, makePere(), -0.6, PLATEAU + 0.12, 3.0, 0);
    const noah = put(S, makeNoah(), 0.5, PLATEAU + 0.12, 3.4, 0);
    const emma = put(S, makeEmma(), 0.2, PLATEAU + 0.12, 6.0, Math.PI);
    faceToward(pere.root, emma.root.position); faceToward(noah.root, emma.root.position);
    S.qc = { allow: { Noah: ['back'] }, allowFlip: true };
    const ph = makePhone(phoneScreenTex('lock')); ph.setScreen(ph.screen.material.map, 1); emma.root.add(ph); ph.position.set(0.75, 2.6, 0.45); ph.rotation.y = Math.PI; ph.scale.setScalar(0.9);
    return after(S, (t, d, k) => {
      emma.pose({ t, talk: true, face: { mouth: 'smile' } }); emma.arms[1].rotation.z = 2.2; emma.arms[1].rotation.x = -0.3;
      pere.pose({ t, face: { mouth: 'smile' } }); noah.pose({ t, face: { mouth: 'smile', eye: 'wide' } });
      group(S, [pere, noah, emma], [1, 0.25, -0.5], { f: 42, margin: lerp(1.4, 1.3, k), cheat: 0.5 });
    });
  },

  // ---------------------------------------------------------------- S12 la liberté
  p45(S) { // réunion : les habitants découvrent des preuves du monde moderne
    buildVillage(S, { people: false, teams: false });
    const emma = put(S, makeEmma(), -12, 0, 1.2, Math.PI / 2);
    const chef = put(S, makeChef(), -10.3, 0, 0.2, -Math.PI / 2 - 0.15);
    const tab = makeTablet(); emma.root.add(tab); tab.position.set(0, 2.05, 1.25); tab.rotation.set(-0.3, 0, 0); tab.scale.setScalar(0.9);
    const crowd = [];
    for (let i = 0; i < 9; i++) { const x = -9.6 + (i % 3) * 1.1 + (Math.floor(i / 3) % 2) * 0.5, z = -1.4 + Math.floor(i / 3) * 1.3 + (i % 3) * 0.3; const v = put(S, makeVillager(700 + i, { kid: i % 4 === 3 }), x, 0, z, -Math.PI / 2); crowd.push(v); }
    S.qc = { focus: ['Chef'], allow: { Emma: ['back', 'faceOut'] } };
    return after(S, (t, d, k) => {
      emma.pose({ t, talk: true, face: { mouth: 'smile' } }); holdForward(emma, 0.9);
      chef.pose({ t, face: { eye: 'wide', mouth: 'o', brow: 'up' } });
      crowd.forEach((v, i) => v.pose({ t, face: i % 3 ? { eye: 'wide', mouth: 'o' } : { mouth: 'smile' }, talk: i % 4 === 0 }));
      fov(S, 46); S.cam.position.set(lerp(-14.6, -14.2, k), 3.5, 2.8); S.cam.lookAt(-9.4, 0.9, -0.2);
    });
  },
  p46(S) { // l'ancienne frontière désormais ouverte
    buildForest(S, { morning: true, fence: true, gate: true, cam: false, tunnel: true, sign: false, fogN: 30 });
    const fam = [];
    for (let i = 0; i < 5; i++) { const v = put(S, makeVillager(800 + i, { kid: i === 2 || i === 4 }), (i % 2 ? 0.6 : -0.6), 0, -40 - i * 1.6, Math.PI); fam.push(v); }
    const stay = put(S, makeVillager(820), 2.6, 0, -43, 0.4);
    S.qc = { focus: [] };
    return after(S, (t, d, k) => {
      fam.forEach((v, i) => { const z = -40 - i * 1.6 - t * 1.2; v.root.position.set(v.root.position.x, forestH(v.root.position.x, z), z); v.pose({ t: t + i, walk: 1.2 }); });
      stay.pose({ t, wave: true, face: { mouth: 'smile' } });
      fov(S, 48); S.cam.position.set(2.5, 3.2, -33); S.cam.lookAt(0, 1.4, -52);
    });
  },
  p47(S) { // Noah et son père découvrent ensemble la ville moderne
    buildModern(S, { dusk: false, cars: 18 });
    const pere = put(S, makePere(), -2.0, modernH(0, 38.6), 38.6, Math.PI / 2);
    const noah = put(S, makeNoah(), 0.6, modernH(0, 38.6), 38.6, Math.PI / 2);
    return after(S, (t, d, k) => {
      const x = t * 1.2; pere.root.position.x = -2.0 + x; noah.root.position.x = 0.6 + x;
      pere.pose({ t, walk: 1.1, lookYaw: 0.5, face: { mouth: 'smile' } }); noah.pose({ t, walk: 1.2, lookYaw: 0.7 + Math.sin(t) * 0.2, face: { mouth: 'bigsmile', eye: 'happy' } });
      fov(S, 48); S.cam.position.set(x + 5.8, modernH(x + 5.8, 35.2) + 1.7, 35.2); S.cam.lookAt(x, modernH(x, 38.5) + 1.2, 38.5);
    });
  },
  p48(S) { // vue aérienne finale : la route relie le village ancien à la ville
    buildOverview(S, { dusk: true, open: true });
    S.qc = { focus: [] };
    const K = [P([-150, 70, 110], [-60, 8, 0], 50), P([-90, 150, 210], [20, 0, 0], 52)];
    return after(S, (t, d, k) => camPath(S.cam, K, Math.min(1, k * 1.15)));
  },
};
