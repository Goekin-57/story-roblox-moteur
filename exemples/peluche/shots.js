import * as THREE from 'three';
import {
  V, makeNino, makeEmma, makeMother, makeArtisan, buildBedroom, buildStreet, buildMemoryRoom, buildAlley, buildWorkshop,
  makeNightmare, lieInBed, sitInBed, rel, familyPhotoTex, blanketTex, makePlush,
  easeOut, easeIn, linear, lerp, clamp01, ease, aimSun, glowSprite, makePuffs, mat,
} from './pel.js';
import { starFabricTex } from './nino.js';
import { clockFace } from './props.js';
import { faceToward, heroLight } from './helpers.js';

const NS = 0.8;
const sm = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
function rig(cam, k, pos, look, e = ease) {
  const kk = e(clamp01(k));
  const P = pos.length > 2 ? new THREE.CatmullRomCurve3(pos.map(p => V(...p))).getPoint(kk) : V(...pos[0]).lerp(V(...pos[pos.length - 1]), kk);
  const T = look.length > 2 ? new THREE.CatmullRomCurve3(look.map(p => V(...p))).getPoint(kk) : V(...look[0]).lerp(V(...look[look.length - 1]), kk);
  cam.position.copy(P); cam.lookAt(T);
}
const fov = (S, f) => { if (S.cam.fov !== f) { S.cam.fov = f; S.cam.updateProjectionMatrix(); } };
const wp = (o) => { o.updateWorldMatrix(true, false); return o.getWorldPosition(V()); };
const look = (S, f, p, tg) => { fov(S, f); S.cam.position.copy(p); S.cam.lookAt(tg); };
const after = (S, fn) => (t, d) => { fn(t, d, t / d); S.ctx.update?.(t, S.cam); if (S.ctx.L && S.ctx.L.sun.intensity > 0) aimSun(S.ctx.L, S.cam, S.sunDist || 10); S.extra?.forEach(f => f(t)); };
const addN = (S, st, p, ry = 0, sc = NS) => { const n = makeNino(st); n.root.scale.setScalar(sc); n.root.position.copy(p); n.root.rotation.y = ry; S.scene.add(n.root); return n; };
const addC = (S, c, p, ry = 0) => { c.root.position.copy(p); c.root.rotation.y = ry; S.scene.add(c.root); return c; };
const SICK = { eye: 'squint', brow: 'worried', mouth: 'flat' };
const SLEEP = { eye: 'closed', mouth: 'smile' };
const SLEEP_SAD = { eye: 'closed', brow: 'worried', mouth: 'flat' };

// Emma lying in bed + helpers
function emmaInBed(S, c, outfit = 'pyjama') { const e = makeEmma(outfit); S.scene.add(e.root); lieInBed(e, c); return e; }
const HEAD = V(-3.5, 1.8, -5.25);          // centre of Emma's head when lying
const FOREHEAD = V(-3.5, 2.17, -5.35);
const BESIDE = V(-2.6, 1.42, -4.75);       // on the mattress beside her head
const STAND = V(-0.95, 1.6, -4.55);         // nightstand front edge

// warm/cold grading via fog-free light tweaks
function grade(c, { hemi, amb, sun } = {}) { if (hemi) { c.L.hemi.color.set(hemi[0]); c.L.hemi.intensity = hemi[1]; } if (amb) { c.L.amb.color.set(amb[0]); c.L.amb.intensity = amb[1]; } if (sun) { c.L.sun.color.set(sun[0]); c.L.sun.intensity = sun[1]; } }

function labelTex() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const g = cv.getContext('2d');
  g.fillStyle = '#efe3c8'; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(120,90,50,${Math.random() * 0.06})`; g.fillRect(Math.random() * 1024, Math.random() * 640, 3, 1); }
  g.strokeStyle = '#b89858'; g.lineWidth = 6; g.setLineDash([18, 12]); g.strokeRect(26, 26, 972, 588); g.setLineDash([]);
  g.fillStyle = '#e0b83a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 34 : 78; g.lineTo(512 + Math.cos(a) * rr, 150 - Math.sin(a) * rr); } g.fill();
  g.fillStyle = '#4a2c18'; g.textAlign = 'center';
  g.font = 'bold 76px Georgia, serif'; g.fillText("L'Atelier", 512, 330);
  g.font = 'italic bold 70px Georgia, serif'; g.fillText('des amis oubliés', 512, 420);
  g.font = '50px Georgia, serif'; g.fillText('3, ruelle des Lanternes', 512, 530);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function addLabel(n) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.125), new THREE.MeshLambertMaterial({ map: labelTex() }));
  m.position.set(-0.04, 0.53, 0.33); m.rotation.x = -0.15; n.body.add(m); return m;
}
function makeBag(color = '#e86a8a') {
  const g = new THREE.Group(); g.userData.label = 'sac';
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 0.45), mat(color)); b.position.y = 0.3; b.castShadow = true; g.add(b);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.2), mat('#c8506e')); flap.position.set(0, 0.62, -0.18); g.add(flap);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 24, Math.PI), mat('#c8506e')); strap.position.y = 0.6; g.add(strap);
  const st = new THREE.Mesh(new THREE.CircleGeometry(0.08, 5), mat('#ffd23a')); st.position.set(0.2, 0.32, 0.23); g.add(st);
  return g;
}
function makeScissors() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 0.3), mat('#d0d4dc')); bl.position.set(0, 0, 0.15); const p = new THREE.Group(); p.add(bl); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 14), mat('#ff7a9a')); ring.rotation.x = Math.PI / 2; ring.position.set(s * 0.05, 0, -0.08); p.add(ring); p.userData.s = s; g.add(p); }
  g.snip = (k) => g.children.forEach(p => p.rotation.y = p.userData.s * (0.08 + Math.abs(Math.sin(k)) * 0.25));
  return g;
}
const heartPts = (cx, cz, s) => Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI * 2; const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return V(cx + x * s / 16, 0, cz - y * s / 16); });

export const SHOTS = {
  // ================================================================ SEQ 1
  // 1 ECU: aged Nino at the bed's edge, light flickers in his eyes
  p1(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    const n = addN(S, 4, V(-2.2, 1.42, -4.75), 1.1);
    return after(S, (t, d, k) => {
      n.pose({ t, sit: true, eyes: 0.75 + 0.25 * sm(0.3, 0.6, k) });
      const fl = sm(0.45, 0.6, k) * (1 - sm(0.75, 0.95, k));
      n.shines.forEach(s => { s.material.opacity = 0.3 + fl * 0.9; s.scale.setScalar(1 + fl * 1.5); });
      n.starM.emissiveIntensity = fl * 1.2;
      fov(S, 38); rig(S.cam, k, [[-0.95, 2.3, -4.15], [-1.2, 2.2, -4.3]], [[-2.2, 1.85, -4.75], [-2.2, 1.85, -4.75]], linear);
    });
  },
  // 2 same framing: years ago, new and bright -> back to now
  p2(S) {
    const c = room(S, { preset: 'room_day' });
    const n = addN(S, 1, V(-2.2, 1.42, -4.75), 1.1);
    const flash = glowSprite('#ffffff', 6, 0); S.scene.add(flash); flash.position.set(-1.7, 1.95, -4.5);
    return after(S, (t, d, k) => {
      const old = k > 0.62;
      if (old && n.state !== 4) { n.setState(4); grade(c, { hemi: ['#a8b4d0', 0.9], amb: ['#8090b0', 0.25], sun: ['#c0c8e0', 0.6] }); }
      n.pose({ t, sit: true });
      flash.material.opacity = Math.max(0, 1 - Math.abs(k - 0.62) / 0.07);
      fov(S, 38); rig(S.cam, k, [[-0.9, 2.3, -4.1], [-1.1, 2.25, -4.25]], [[-2.2, 1.85, -4.75], [-2.2, 1.85, -4.75]], linear);
    });
  },
  // 3 Emma ill in bed; mother brings water and tucks the duvet; Nino beside her
  p3(S) {
    const c = room(S, { preset: 'room_day' }); grade(c, { hemi: ['#ffe8d0', 1.3] });
    const e = emmaInBed(S, c);
    const m = addC(S, makeMother(), V(-1.0, 0, -3.9), -Math.PI / 2); m.root.scale.setScalar(0.95);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.28, 12), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.6, roughness: 0.1 }));
    S.scene.add(glass);
    const n = addN(S, 3, BESIDE.clone(), -0.6);
    return after(S, (t, d, k) => {
      e.pose({ t, face: { ...SICK, eye: k > 0.5 ? 'open' : 'squint' } });
      m.pose({ t, pointFwd: 0.8 - 0.3 * k, face: { mouth: 'smile', brow: 'worried' } }); m.neck.rotation.x = 0.3;
      glass.position.copy(rel(m, 0.74, 1.15, 1.0));
      c.duvet.position.z = 0.75 - 0.12 * sm(0.4, 0.9, k);
      n.pose({ t, sit: true });
      fov(S, 66); rig(S.cam, k, [[-5.2, 4.1, -1.4], [-5.0, 3.9, -1.8]], [[-2.3, 2.2, -4.5], [-2.3, 2.2, -4.5]], linear);
    });
  },
  // 4 dark room, close on Nino: his eyes open slowly while Emma sleeps
  p4(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, STAND.clone(), 0.75);
    return after(S, (t, d, k) => {
      e.pose({ t, face: SLEEP });
      n.pose({ t, sit: true, eyes: sm(0.25, 0.8, k) });
      fov(S, 40); rig(S.cam, k, [[0.15, 2.3, -3.2], [-0.05, 2.25, -3.45]], [[-1.0, 1.95, -4.6], [-1.0, 1.95, -4.6]], linear);
    });
  },
  // ================================================================ SEQ 2 (memories)
  // 5 baby room: mother lays the new bear by the baby
  p5(S) {
    const c = S.ctx = buildMemoryRoom(S.scene, 'baby');
    const m = addC(S, makeMother(), V(1.4, 0, -2.6), -Math.PI / 2); m.root.scale.setScalar(0.95);
    const n = addN(S, 1, V(0, 0, 0), 0, 0.55);
    return after(S, (t, d, k) => {
      m.pose({ t, pointFwd: 1.0, face: { mouth: 'smile', eye: k > 0.6 ? 'happy' : 'open' } });
      m.arms[1].rotation.x = -1.2 - 0.25 * Math.sin(k * 2);
      const p = rel(m, 0.74, 1.0, 1.2); const down = V(-0.4, 1.56, -2.35); const u = sm(0.2, 0.75, k);
      n.root.position.copy(p.lerp(down, u)); n.root.position.y += Math.sin(Math.PI * u) * 0.9; // arc over the crib rail
      n.root.rotation.y = lerp(-1.2, 0.35, sm(0.55, 0.85, k));
      n.pose({ t, sit: k > 0.7 });
      fov(S, 48); rig(S.cam, k, [[1.2, 5.4, 0.9], [0.9, 5.2, 0.5]], [[-1.3, 1.9, -2.6], [-1.3, 1.9, -2.6]], linear);
    });
  },
  // 6 living room: toddler Emma takes her first steps hugging Nino
  p6(S) {
    const c = S.ctx = buildMemoryRoom(S.scene, 'living');
    const e = addC(S, makeEmma('sweater', 2), V(0, 0, 0), 0.3);
    const m = addC(S, makeMother(), V(-1.8, 0, -2.6), 0.4); m.root.scale.setScalar(0.95);
    const n = addN(S, 1, V(), 0, 0.5);
    return after(S, (t, d, k) => {
      const z = lerp(-1.2, 0.8, k); e.root.position.set(-0.4 + 0.3 * k, 0, z);
      e.pose({ t, walk: 0.9, face: { mouth: 'bigsmile', eye: 'happy' } });
      e.root.rotation.z = Math.sin(t * 5.6) * 0.06;
      e.arms.forEach((a, i) => { a.rotation.x = -1.3; a.rotation.z = i ? -0.35 : 0.35; });
      n.root.position.copy(rel(e, 0, 1.55, 0.75)); n.root.rotation.y = e.root.rotation.y;
      n.pose({ t, hug: 0.4 });
      m.pose({ t, face: { mouth: 'bigsmile', eye: 'happy' } }); m.arms.forEach((a, i) => { a.rotation.x = -1.0; a.rotation.z = i ? 0.5 : -0.5; });
      fov(S, 52); rig(S.cam, k, [[1.0, 1.6, 4.6], [0.8, 1.6, 4.2]], [[-0.5, 1.4, -0.6], [-0.3, 1.3, 0.2]], linear);
    });
  },
  // 7 birthday in the garden: balloons, cake, kids; Nino next to Emma
  p7(S) {
    const c = S.ctx = buildMemoryRoom(S.scene, 'garden');
    const e = addC(S, makeEmma('sweater', 5), V(-0.6, 0, -0.1), 0);
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat('#ffffff')); chair.position.set(0.5, 0.4, -0.3); S.scene.add(chair);
    const n = addN(S, 1, V(0.5, 0.8, -0.3), 0.2, 0.7);
    return after(S, (t, d, k) => {
      e.pose({ t, armsUp: 0.6 + 0.2 * Math.sin(t * 6), face: { mouth: 'bigsmile', eye: 'happy' } });
      c.kids.forEach((kd, i) => kd.pose({ t: t + i, armsUp: i === 1 ? 0.7 : 0, wave: i === 0, face: { mouth: 'bigsmile', eye: 'happy' } }));
      n.pose({ t, sit: true, tilt: 0.15 });
      fov(S, 50); rig(S.cam, k, [[1.0, 2.4, 5.6], [0.4, 2.6, 4.8]], [[0, 1.8, -1.2], [0, 1.9, -1.2]], linear);
    });
  },
  // 8 stormy night: little Emma hugs Nino, flashes, then calms
  p8(S) {
    const c = S.ctx = buildMemoryRoom(S.scene, 'storm');
    const e = addC(S, makeEmma('pyjama', 5), V(-2.5, 0.0, -3.4), 0);
    e.root.position.y = 1.1 + 0.2 - 1.2 * 0.6;
    const n = addN(S, 1, V(), 0, 0.6);
    return after(S, (t, d, k) => {
      const calm = sm(0.55, 0.95, k);
      e.pose({ t, sit: true, shake: 1 - calm, face: calm > 0.5 ? { eye: 'closed', mouth: 'smile' } : { eye: 'wide', brow: 'worried', mouth: 'o' } });
      e.arms.forEach((a, i) => { a.rotation.x = -1.2; a.rotation.z = i ? -0.55 : 0.55; });
      n.root.position.copy(rel(e, 0, 1.5, 0.7)); n.pose({ t, hug: 0.6 });
      c.flash.intensity *= (1 - calm);
      fov(S, 48); rig(S.cam, k, [[0.4, 3.2, 1.0], [-0.4, 3.0, 0.2]], [[-2.5, 2.0, -3.2], [-2.5, 2.0, -3.2]], linear);
    });
  },
  // ================================================================ SEQ 3
  // 9 ECU on Nino's ear: a stitch comes loose
  p9(S) {
    const c = room(S, { preset: 'room_morning' });
    const n = addN(S, 2, STAND.clone(), 0.2);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), mat('#4a3220')); n.head.add(thread);
    S.qc = { allow: { Nino: ['faceOut'] } };  // macro on the ear
    return after(S, (t, d, k) => {
      n.pose({ t, sit: true });
      n.seams[1].visible = true;
      const p = sm(0.35, 0.7, k); thread.position.set(0.25, 0.25 - p * 0.05, 0.02); thread.rotation.z = 0.4 + p * 0.8;
      n.ears[1].ep.rotation.z = -p * 0.12;
      const ear = wp(n.ears[1].ep);
      look(S, 30, ear.clone().add(V(0.75, 0.25, 0.65 - k * 0.1)), ear.clone().add(V(-0.1, -0.08, 0)));
    });
  },
  // 10 Emma compares Nino with an old photo (colours have faded)
  p10(S) {
    const c = room(S, { preset: 'room_day' });
    const e = addC(S, makeEmma('sweater'), V(3.2, 0.17, -1.0), Math.PI / 2);
    const n = addN(S, 2, V(4.35, 1.53, -1.0), -Math.PI / 2);
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.41), new THREE.MeshBasicMaterial({ map: familyPhotoTex('nino_new'), side: THREE.DoubleSide })); S.scene.add(ph);
    return after(S, (t, d, k) => {
      e.pose({ t, sit: true, face: { brow: 'worried', mouth: 'flat', eye: 'open' } });
      e.arms[1].rotation.x = -1.6; e.arms[1].rotation.z = 0.3;
      ph.position.copy(rel(e, -0.9, 2.15, 1.15)); ph.lookAt(S.cam.position);
      n.pose({ t, sit: true });
      fov(S, 46); rig(S.cam, k, [[2.4, 3.2, 1.4], [2.5, 3.1, 1.1]], [[4.0, 1.85, -0.9], [4.05, 1.85, -0.9]], linear);
    });
  },
  // 11 successive mornings, locked camera: Nino ages step by step
  p11(S) {
    const c = room(S, { preset: 'room_morning' });
    const n = addN(S, 1, STAND.clone(), 0.75);
    const flash = glowSprite('#fff4e0', 8, 0); flash.position.set(-0.7, 2.2, -4.0); S.scene.add(flash);
    return after(S, (t, d, k) => {
      const step = Math.min(3, 1 + Math.floor(k * 3)); if (n.state !== step) n.setState(step);
      const f = (k * 3) % 1; flash.material.opacity = k > 0.3 ? Math.max(0, 0.9 - f * 6) : 0;
      grade(c, { sun: ['#ffd8a0', 2.0 - step * 0.35] });
      n.pose({ t, sit: true, eyes: 1 });
      fov(S, 40); S.cam.position.set(0.3, 2.4, -3.2); S.cam.lookAt(-0.95, 1.95, -4.55);
    });
  },
  // 12 Emma studies her bear; mother reassures her
  p12(S) {
    const c = room(S, { preset: 'room_day' }); grade(c, { hemi: ['#f0e4dc', 1.3] });
    const e = addC(S, makeEmma('sweater'), V(-2.9, 0.9, -1.4), 0);
    const m = addC(S, makeMother(), V(-0.7, 0.0, -2.2), -1.0); m.root.scale.setScalar(0.95);
    const n = addN(S, 3, V(), 0);
    return after(S, (t, d, k) => {
      e.pose({ t, sit: true, lookYaw: k < 0.55 ? 0 : 0.6 * sm(0.55, 0.7, k), face: { brow: 'worried', mouth: k > 0.7 ? 'frown' : 'flat', eye: 'open' } });
      e.neck.rotation.x = k < 0.55 ? 0.3 : 0.05;
      e.arms.forEach((a, i) => { a.rotation.x = -1.1; a.rotation.z = i ? -0.25 : 0.25; });
      n.root.position.copy(rel(e, 0, 1.42, 1.05)); n.root.rotation.y = -0.3; n.pose({ t, eyes: 0.9 });
      m.pose({ t, talk: k < 0.75, face: { mouth: 'smile', brow: 'neutral' } }); m.arms[0].rotation.x = -0.7;
      fov(S, 58); rig(S.cam, k, [[-0.4, 3.3, 2.9], [-0.6, 3.2, 2.5]], [[-1.8, 2.2, -1.6], [-1.8, 2.2, -1.6]], linear);
    });
  },
  // ================================================================ SEQ 4
  // 13 house at night, camera glides toward Emma's lit window
  p13(S) {
    const c = S.ctx = buildStreet(S.scene, { preset: 'street_night' });
    return after(S, (t, d, k) => { fov(S, 50); rig(S.cam, k, [[-4, 9, 22], [3, 6.5, 10], [6.6, 4.5, 2.6]], [[8, 4, 0], [9, 4, 0.6], [9.4, 4.0, 0.8]], easeOut); });
  },
  // 14 Emma in bed, eyes shut but awake; nightlight glow
  p14(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, STAND.clone(), 0.2);
    return after(S, (t, d, k) => {
      const peek = (k > 0.55 && k < 0.7);
      e.pose({ t, face: { eye: peek ? 'squint' : 'closed', mouth: 'flat', brow: 'neutral' } });
      n.pose({ t, sit: true, eyes: 0.05 });
      fov(S, 50); rig(S.cam, k, [[-1.6, 4.6, -2.8], [-2.0, 4.3, -3.4]], [[-2.8, 1.8, -5.0], [-2.9, 1.8, -5.0]], linear);
    });
  },
  // 15 ECU on the clock: midnight, it rings
  p15(S) {
    const c = room(S, { preset: 'room_night' });
    const clock = c.clockG; const faceM = c.ckFaceM;
    S.clockFace = clockFace;
    let last = '';
    return after(S, (t, d, k) => {
      const mm = k < 0.45 ? 59 : 0, hh = k < 0.45 ? 11 : 0;
      const key = hh + ':' + mm;
      if (key !== last) { last = key; faceM.map = clockFace(hh, mm, { roman: false }); faceM.needsUpdate = true; }
      const ring = k > 0.45 ? Math.sin(t * 60) * 0.06 * (1 - sm(0.8, 1, k)) : 0;
      clock.rotation.z = ring;
      const cp = wp(c.clockG);
      look(S, 30, cp.clone().add(V(0.25, 0.25, lerp(1.7, 1.35, k))), cp.clone().add(V(0, 0.05, 0)));
    });
  },
  // 16 Nino stirs on the nightstand, lowers himself to the floor; Emma peeks
  p16(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, STAND.clone(), 0.3);
    return after(S, (t, d, k) => {
      const down = sm(0.45, 0.8, k);
      n.root.position.set(-0.95 + down * 0.15, lerp(1.6, 0, easeIn(down)), lerp(-4.55, -4.0, down));
      n.pose({ t, sit: k < 0.45, reach: k < 0.45 ? sm(0.1, 0.35, k) * 0.6 : 0, armsOpen: down > 0 && down < 1 ? 0.6 : 0, alive: true });
      e.pose({ t, face: { eye: k > 0.78 ? 'squint' : 'closed', mouth: 'flat', brow: 'up' } });
      fov(S, 52); rig(S.cam, k, [[0.4, 2.3, -2.7], [0.3, 1.9, -2.8]], [[-1.4, 1.6, -4.6], [-1.4, 1.2, -4.4]], linear);
    });
  },
  // ================================================================ SEQ 5
  // 17 floor-level low angle: Nino walks across the rug, tiny in the big room
  p17(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    const n = addN(S, 3, V(), 0);
    return after(S, (t, d, k) => {
      n.root.position.set(lerp(-0.6, -1.3, k), 0, lerp(-4.0, -2.4, k)); n.root.rotation.y = -0.4;
      n.pose({ t, walk: 1.3, alive: true });
      fov(S, 56); rig(S.cam, k, [[-0.3, 0.15, 0.2], [-0.7, 0.18, 0.4]], [[-0.9, 0.9, -3.3], [-1.4, 1.0, -2.6]], linear);
    });
  },
  // 18 side view: he climbs the blanket hanging from the bed, slips, keeps going
  p18(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    const n = addN(S, 3, V(), -Math.PI / 2);
    return after(S, (t, d, k) => {
      let h = sm(0, 0.45, k) * 0.9; h -= sm(0.45, 0.55, k) * 0.3; h += sm(0.6, 1, k) * 0.95;
      n.root.position.set(-1.36, h, -2.2);
      n.pose({ t, climb: true, alive: true, lookUp: 0.3 });
      fov(S, 48); rig(S.cam, k, [[0.1, 1.2, -0.5], [0.0, 1.6, -0.6]], [[-1.5, 0.8, -2.3], [-1.5, 1.3, -2.3]], linear);
    });
  },
  // 19 he crosses the bed toward Emma's face, gentle and attentive
  p19(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, V(), Math.PI);
    return after(S, (t, d, k) => {
      e.pose({ t, face: SLEEP_SAD });
      n.root.position.set(-2.5, k < 0.78 ? 2.12 : lerp(2.12, 1.42, sm(0.78, 0.95, k)), lerp(-2.3, -4.65, k));
      n.root.rotation.y = Math.PI - 0.35 * k;
      n.pose({ t, walk: 1.2, alive: true, tilt: 0.12 });
      fov(S, 50); rig(S.cam, k, [[-3.2, 3.5, -5.75], [-3.1, 3.4, -5.75]], [[-2.6, 1.9, -2.8], [-2.7, 1.8, -3.8]], linear);
    });
  },
  // 20 ECU: little paw on Emma's forehead, the star lights up blue
  p20(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, V(-2.8, 1.72, -5.32), -Math.PI / 2);
    return after(S, (t, d, k) => {
      e.pose({ t, face: SLEEP_SAD });
      n.pose({ t, alive: true, starGlow: sm(0.3, 0.7, k) });
      n.body.rotation.x = 0.35; n.arms[0].rotation.x = -1.35 * sm(0, 0.35, k); n.arms[0].rotation.z = -0.1; n.arms[0].scale.y = 1.7;
      look(S, 46, V(lerp(-4.35, -4.25, k), lerp(3.25, 3.15, k), -4.45), V(-3.1, 2.0, -5.2));
    });
  },
  // ================================================================ SEQ 6
  // 21 purple wisps rise above Emma; abstract dream fragments turn slowly
  p21(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, V(-2.95, 1.42, -5.0), -Math.PI / 2 - 0.3);
    const nm = makeNightmare(V(-3.5, 2.3, -5.3), { n: 40, size: [0.25, 0.9], spread: 0.9 }); S.scene.add(nm);
    return after(S, (t, d, k) => {
      e.pose({ t, face: SLEEP_SAD });
      n.pose({ t, alive: true, starGlow: 0.6, lookUp: 0.4 }); n.arms[0].rotation.x = -1.6;
      nm.update(t, 0, 0.6 + 0.6 * k);
      fov(S, 52); rig(S.cam, k, [[-4.3, 3.7, -2.6], [-4.1, 3.6, -3.0]], [[-3.2, 2.6, -5.1], [-3.2, 2.7, -5.1]], linear);
    });
  },
  // 22 Nino opens his paws; the smoke is drawn into his glowing star
  p22(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 3, V(-2.95, 1.42, -5.0), -Math.PI / 2 - 0.3);
    const star = V(-3.05, 1.85, -5.05);
    const nm = makeNightmare(V(-3.5, 2.3, -5.3), { n: 40, size: [0.25, 0.9], spread: 0.9, target: star }); S.scene.add(nm);
    return after(S, (t, d, k) => {
      e.pose({ t, face: { eye: 'closed', mouth: k > 0.6 ? 'smile' : 'flat' } });
      n.pose({ t, alive: true, armsOpen: sm(0, 0.3, k), starGlow: 0.6 + 0.4 * sm(0.2, 0.6, k), lookUp: 0.3 });
      star.copy(wp(n.starGlow));
      nm.update(t, sm(0.15, 0.85, k), 1.0);
      fov(S, 46); rig(S.cam, k, [[-4.1, 2.9, -3.7], [-3.95, 2.8, -3.95]], [[-3.0, 2.2, -5.0], [-3.0, 2.1, -5.0]], linear);
    });
  },
  // 23 macro on the fur: hairs turn grey, a new seam appears
  p23(S) {
    const c = room(S, { preset: 'room_night' });
    const n = addN(S, 3, V(-2.95, 1.42, -5.0), -Math.PI / 2 - 0.3);
    const warm = new THREE.PointLight('#ffe0c0', 3, 3, 1.5); warm.position.set(-3.5, 2.4, -4.4); S.scene.add(warm);
    S.qc = { allow: { Nino: ['faceOut'] } };  // macro on the fur
    const ash = makePuffs({ n: 30, color: '#d8d0e8', opacity: 0.8, size: [0.01, 0.025], life: 1.6, additive: true, fog: false, emit: (s, a) => V(-2.95 + (s[0] - 0.5) * 0.4, 1.7 + a * 0.4 + s[1] * 0.3, -5.0 + (s[2] - 0.5) * 0.3) });
    S.scene.add(ash);
    return after(S, (t, d, k) => {
      const g = sm(0.2, 0.8, k);
      n.furM.color.set(new THREE.Color('#ffffff').lerp(new THREE.Color('#aab0b8'), g)); n.bellyM.color.copy(n.furM.color);
      n.seams[4].visible = k > 0.45; n.seams[3].visible = k > 0.65;
      n.pose({ t, eyes: 0.6, starGlow: 0.3 * (1 - k), tremble: 0.3 });
      ash.update(t);
      const h = wp(n.head);
      look(S, 34, V(-3.75, 2.25, -4.35).lerp(V(-3.65, 2.2, -4.45), k), h.clone().add(V(0, -0.2, 0)));
    });
  },
  // 24 exhausted, he tugs the duvet up and returns to his place; Emma opens her eyes, moved
  p24(S) {
    const c = room(S, { preset: 'room_night' });
    const e = emmaInBed(S, c);
    const n = addN(S, 4, V(), 0); n.tear.visible = false;
    return after(S, (t, d, k) => {
      const back = sm(0.35, 0.85, k);
      n.root.position.set(lerp(-2.75, -2.0, back), 1.42, lerp(-4.6, -4.75, back)); n.root.rotation.y = lerp(Math.PI, Math.PI / 2, sm(0.3, 0.45, k));
      n.pose({ t, hug: k < 0.32 ? 0.7 : 0, walk: back > 0 && back < 1 ? 0.8 : 0, slump: 0.6, eyes: 0.5 });
      c.duvet.position.z = 0.75 - 0.15 * sm(0.05, 0.3, k);
      e.pose({ t, face: k > 0.7 ? { eye: 'wide', brow: 'worried', mouth: 'o', tears: k > 0.85 } : SLEEP });
      fov(S, 56); rig(S.cam, k, [[-4.4, 2.9, -3.9], [-4.3, 2.85, -4.05]], [[-3.0, 1.95, -5.0], [-2.9, 1.95, -5.0]], linear);
    });
  },
  // ================================================================ SEQ 7 (cold)
  // 25 the house in heavy rain, lightning, swaying trees
  p25(S) {
    const c = S.ctx = buildStreet(S.scene, { preset: 'street_rain', rain: true });
    return after(S, (t, d, k) => { fov(S, 52); rig(S.cam, k, [[-2, 4.5, 12], [1.5, 4.8, 7.0]], [[9, 4.2, 0.8], [9.4, 4.0, 0.8]], linear); });
  },
  // 26 mother cares for Emma, stays until she sleeps; Nino watches from the nightstand
  p26(S) {
    const c = room(S, { preset: 'room_night', rain: true }); grade(c, { hemi: ['#a8b4d8', 1.15], amb: ['#9098c0', 0.3] });
    const e = emmaInBed(S, c);
    const m = addC(S, makeMother(), V(-1.35, 0, -3.15), 0); m.root.scale.setScalar(0.95); faceToward(m.root, V(-4.6, 1.8, -3.0));
    const n = addN(S, 4, STAND.clone(), 0); n.tear.visible = false; faceToward(n.root, V(-3.0, 1.8, -3.6));
    return after(S, (t, d, k) => {
      e.pose({ t, face: k < 0.6 ? SICK : SLEEP_SAD });
      m.pose({ t, face: { brow: 'worried', mouth: 'flat', eye: k > 0.7 ? 'closed' : 'open' } }); m.neck.rotation.x = 0.35;
      m.arms[1].rotation.x = -1.45; m.arms[1].rotation.z = 0.15 - 0.08 * Math.sin(t * 1.5);
      n.pose({ t, sit: true, eyes: 0.7 });
      fov(S, 66); rig(S.cam, k, [[-5.2, 4.1, -1.3], [-5.0, 3.9, -1.6]], [[-2.4, 2.2, -4.5], [-2.4, 2.2, -4.5]], linear);
    });
  },
  // 27 the room falls quiet: Nino tries to stand, legs trembling, leans on the lamp
  p27(S) {
    const c = room(S, { preset: 'room_night', rain: true }); grade(c, { hemi: ['#a0acd0', 0.8] }); c.nl.intensity *= 0.2; c.L.hemi.intensity = 0.7;
    const e = emmaInBed(S, c); e.pose({ face: SLEEP_SAD });
    const n = addN(S, 4, V(), 0.4); n.tear.visible = false;
    return after(S, (t, d, k) => {
      const up = sm(0, 0.5, k);
      n.root.position.set(lerp(-0.95, -0.75, up), 1.6, lerp(-4.55, -4.75, up));
      n.pose({ t, sit: up < 0.3, tremble: 1.0, slump: 1 - up * 0.6, eyes: 0.55 });
      n.arms[1].rotation.z = 0.45 + 1.0 * up; n.arms[1].rotation.x = -0.3;
      fov(S, 40); rig(S.cam, k, [[0.6, 2.4, -3.0], [0.45, 2.3, -3.25]], [[-0.8, 1.95, -4.75], [-0.8, 1.95, -4.75]], linear);
    });
  },
  // 28 he reaches Emma; a bigger cloud; he gathers his last strength
  p28(S) {
    const c = room(S, { preset: 'room_night', rain: true }); grade(c, { hemi: ['#a0a8d8', 1.1] });
    const e = emmaInBed(S, c);
    const n = addN(S, 4, V(-2.95, 1.42, -5.0), -Math.PI / 2 - 0.3); n.tear.visible = false;
    const star = V();
    const nm = makeNightmare(V(-3.5, 2.4, -5.3), { n: 70, size: [0.35, 1.4], spread: 1.4, target: star }); S.scene.add(nm);
    return after(S, (t, d, k) => {
      e.pose({ t, face: k < 0.6 ? SLEEP_SAD : SLEEP });
      n.pose({ t, armsOpen: sm(0.15, 0.4, k), starGlow: 0.5 + 0.5 * sm(0.3, 0.7, k) - 0.6 * sm(0.85, 1, k), tremble: 0.8, lookUp: 0.35 });
      star.copy(wp(n.starGlow));
      if (k > 0.82) n.tear.visible = true;
      nm.update(t, sm(0.3, 0.9, k), 1.4);
      fov(S, 52); rig(S.cam, k, [[-4.4, 3.8, -2.7], [-4.1, 3.3, -3.4]], [[-3.1, 2.4, -5.1], [-3.0, 2.1, -5.0]], linear);
    });
  },
  // ================================================================ SEQ 8
  // 29 morning sun through the curtains, Emma wakes softly
  p29(S) {
    const c = room(S, { preset: 'room_morning' }); grade(c, { hemi: ['#f4ead8', 1.3] });
    const e = emmaInBed(S, c);
    const n = addN(S, 4, V(-2.6, 1.7, -4.55), 0);
    return after(S, (t, d, k) => {
      e.pose({ t, face: k < 0.45 ? SLEEP : { eye: k < 0.6 ? 'squint' : 'open', mouth: 'smile' } });
      n.pose({ eyes: 0 }); n.root.rotation.set(-Math.PI / 2 + 0.1, 0, 0.3);
      fov(S, 52); rig(S.cam, k, [[-1.4, 4.5, -2.4], [-1.7, 4.2, -2.9]], [[-3.0, 1.9, -5.0], [-3.1, 1.85, -5.1]], linear);
    });
  },
  // 30 she sees Nino lying by her pillow, extremely old and tired
  p30(S) {
    const c = room(S, { preset: 'room_cold' });
    const e = emmaInBed(S, c);
    const n = addN(S, 4, V(-2.6, 1.7, -4.55), 0);
    return after(S, (t, d, k) => {
      e.pose({ t, lookYaw: -0.5, face: { eye: 'open', brow: 'worried', mouth: 'o' } });
      n.pose({ eyes: 0 }); n.root.rotation.set(-Math.PI / 2 + 0.1, 0, 0.3);
      fov(S, 46); rig(S.cam, k, [[-3.0, 3.75, -3.55], [-3.05, 3.65, -3.7]], [[-3.15, 1.85, -5.15], [-3.15, 1.85, -5.15]], linear);
    });
  },
  // 31 Emma holds Nino in her hands, touches the star: it stays dark
  p31(S) {
    const c = room(S, { preset: 'room_cold' });
    const e = makeEmma('pyjama'); S.scene.add(e.root); sitInBed(e, c);
    const n = addN(S, 4, V(), 0);
    return after(S, (t, d, k) => {
      e.pose({ t, sit: true, face: { eye: 'open', brow: 'worried', mouth: 'frown' } });
      e.neck.rotation.x = 0.45;
      e.arms.forEach((a, i) => { a.rotation.x = -1.25; a.rotation.z = i ? -0.3 : 0.3; });
      n.root.position.copy(rel(e, 0, 1.3, 1.25)); n.root.rotation.set(-1.0, 0, 0);
      n.pose({ eyes: 0, slump: 0.6 }); n.arms[0].rotation.z = -0.9;
      fov(S, 42); rig(S.cam, k, [[-2.5, 3.3, -2.3], [-2.65, 3.2, -2.6]], [[-3.45, 2.3, -4.2], [-3.45, 2.3, -4.2]], linear);
    });
  },
  // 32 emotional close-up: a tear, she hugs him tight
  p32(S) {
    const c = room(S, { preset: 'room_cold' });
    const e = makeEmma('pyjama'); S.scene.add(e.root); sitInBed(e, c);
    const n = addN(S, 4, V(), Math.PI);
    return after(S, (t, d, k) => {
      const hug = sm(0.35, 0.65, k);
      e.pose({ t, sit: true, face: { eye: hug > 0.5 ? 'closed' : 'open', brow: 'worried', mouth: 'frown', tears: true } });
      e.neck.rotation.x = 0.2 * (1 - hug) + 0.1 * hug; e.neck.rotation.z = 0.15 * hug;
      e.arms.forEach((a, i) => { a.rotation.x = lerp(-1.25, -1.4, hug); a.rotation.z = (i ? -1 : 1) * lerp(0.3, 0.7, hug); });
      n.root.position.copy(rel(e, 0, lerp(1.2, 1.25, hug), lerp(1.35, 0.8, hug))); n.root.rotation.set(lerp(-0.5, 0.1, hug), Math.PI, 0);
      n.pose({ eyes: 0, slump: 0.4 });
      fov(S, 44); rig(S.cam, k, [[-1.8, 3.0, -3.2], [-1.9, 2.95, -3.4]], [[-3.5, 2.45, -4.5], [-3.5, 2.4, -4.5]], linear);
    });
  },
  // ================================================================ SEQ 9
  // 33 Emma sets Nino gently on her desk, fabric scraps and a sewing box nearby
  p33(S) {
    const c = room(S, { preset: 'room_cold' });
    const e = addC(S, makeEmma('sweater'), V(2.7, 0, -1.0), Math.PI / 2);
    const n = addN(S, 4, V(), -Math.PI / 2);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.3), mat(['#f4a8c0', '#a8d8f4', '#f4e0a8', '#c8f4b0'][i])); f.position.set(4.3 + (i % 2) * 0.35, 1.54 + i * 0.02, -0.15 + Math.floor(i / 2) * 0.3); f.rotation.y = i * 0.5; S.scene.add(f); }
    return after(S, (t, d, k) => {
      const put = sm(0, 0.55, k);
      e.pose({ t, face: { brow: 'worried', mouth: 'flat' } }); e.arms.forEach((a, i) => { a.rotation.x = -1.3 + put * 0.2; a.rotation.z = i ? -0.25 : 0.25; });
      n.root.position.copy(rel(e, 0, 1.35, 1.25).lerp(V(4.35, 1.53, -1.1), put));
      faceToward(n.root, S.cam.position.clone().lerp(e.root.position, 0.5));
      n.pose({ sit: put > 0.9, eyes: 0, slump: 0.5 });
      fov(S, 46); rig(S.cam, k, [[5.6, 2.7, 1.4], [5.4, 2.6, 1.0]], [[3.7, 1.7, -1.1], [3.8, 1.65, -1.1]], linear);
    });
  },
  // 34 lifting the scarf: an old label with the same star
  p34(S) {
    const c = room(S, { preset: 'room_cold' }); grade(c, { hemi: ['#e8e4dc', 1.35] });
    const n = addN(S, 4, V(4.35, 1.53, -1.1), -Math.PI / 2);
    const lab = addLabel(n);
    return after(S, (t, d, k) => {
      const lift = sm(0.15, 0.55, k);
      n.pose({ sit: true, eyes: 0 });
      n.tail.rotation.set(-lift * 1.5, 0, 0.2); n.tail.position.set(0.1, 0.55 + lift * 0.1, 0.22 + lift * 0.08);
      n.fringe.forEach(f => f.visible = lift < 0.2);
      const lp = wp(lab);
      look(S, 34, lp.clone().add(V(-0.9 + 0.15 * k, 0.18, 0.05)), lp.clone().add(V(0, 0.05, 0)));
    });
  },
  // 35 extreme close-up: the address, fully legible
  p35(S) {
    const c = room(S, { preset: 'room_day' }); grade(c, { hemi: ['#fff4e8', 1.4] });
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshLambertMaterial({ map: labelTex() }));
    lab.position.set(0, 3.0, 0); S.scene.add(lab);
    const fur = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), mat('#8a7e74')); fur.position.set(0, 3.0, -0.05); S.scene.add(fur);
    const glow = glowSprite('#ffe08a', 1.2, 0); glow.position.set(0, 3.47, 0.1); S.scene.add(glow);
    return after(S, (t, d, k) => {
      glow.material.opacity = 0.7 * sm(0.2, 0.5, k);
      fov(S, 40); rig(S.cam, k, [[0.05, 2.98, 2.0], [0.0, 3.0, 1.75]], [[0, 3.0, 0], [0, 3.0, 0]], linear);
    });
  },
  // 36 Emma shows the label to her mother, who agrees; Nino travels in her little bag
  p36(S) {
    const c = room(S, { preset: 'room_day' });
    const e = addC(S, makeEmma('coat'), V(0.6, 0, 0.6), -0.5);
    const m = addC(S, makeMother(), V(-1.0, 0, -0.4), 0.7); m.root.scale.setScalar(0.95);
    const bag = makeBag(); S.scene.add(bag);
    const n = addN(S, 4, V(), 0, 0.55); n.tear.visible = false;
    return after(S, (t, d, k) => {
      e.pose({ t, lookYaw: -0.3, face: { mouth: 'smile', brow: 'up' } }); e.arms[0].rotation.x = -1.0 * (1 - sm(0.4, 0.6, k)) - 0.3;
      m.pose({ t, face: { mouth: 'smile', eye: k > 0.3 && k < 0.45 ? 'happy' : 'open' } }); m.neck.rotation.x = Math.sin(clamp01((k - 0.25) / 0.25) * Math.PI * 2) * 0.15;
      bag.position.copy(rel(e, 0.95, 0.75, 0.3)); bag.rotation.y = e.root.rotation.y;
      n.root.position.copy(bag.position).add(V(0, 0.12, 0)); n.root.rotation.y = e.root.rotation.y; n.pose({ eyes: 0, sit: true });
      fov(S, 50); rig(S.cam, k, [[1.8, 2.2, 4.4], [1.5, 2.0, 3.7]], [[-0.1, 1.6, -0.2], [0.2, 1.4, 0.2]], linear);
    });
  },
  // ================================================================ SEQ 10 (warm)
  // 37 aerial over the old shopping district
  p37(S) {
    const c = S.ctx = buildAlley(S.scene, { preset: 'street_day' });
    return after(S, (t, d, k) => { fov(S, 55); rig(S.cam, k, [[30, 46, 40], [12, 30, 6], [0, 20, -24]], [[0, 0, 0], [-8, 0, -24], [-24, 0, -42]], linear); });
  },
  // 38 tracking behind Emma and her mother through a narrow alley
  p38(S) {
    const c = S.ctx = buildAlley(S.scene, { preset: 'street_day' }); grade(c, { sun: ['#ffd8a8', 1.8] });
    const e = addC(S, makeEmma('coat'), V(), -Math.PI / 2);
    const m = addC(S, makeMother(), V(), -Math.PI / 2); m.root.scale.setScalar(0.95);
    const bag = makeBag(); S.scene.add(bag);
    return after(S, (t, d, k) => {
      const x = lerp(-12, -31, k);
      e.root.position.set(x, 0, -41.3); m.root.position.set(x + 0.4, 0, -43.0);
      e.pose({ t, walk: 1.5, lookYaw: Math.sin(t) * 0.2 }); m.pose({ t, walk: 1.3 });
      bag.position.copy(rel(e, -0.95, 0.75, 0)); bag.rotation.y = e.root.rotation.y;
      fov(S, 55); S.cam.position.set(x + 6.2, 3.2, -42.2); S.cam.lookAt(x - 6, 2.4, -42.1);
    });
  },
  // 39 the shop front: wooden sign of a bear holding a star, plushes in the windows
  p39(S) {
    const c = S.ctx = buildAlley(S.scene, { preset: 'street_day' }); grade(c, { sun: ['#ffd8a8', 1.6] });
    return after(S, (t, d, k) => { fov(S, 52); rig(S.cam, k, [[-28, 4.0, -40.5], [-31.5, 4.6, -41.2]], [[-40, 4.6, -42], [-40, 5.0, -42]], linear); });
  },
  // 40 Emma opens the door, the camera follows her in, golden light floods
  p40(S) {
    const c = S.ctx = buildAlley(S.scene, { preset: 'street_day' }); grade(c, { sun: ['#ffd8a8', 1.5] });
    const e = addC(S, makeEmma('coat'), V(), -Math.PI / 2);
    const bloom = glowSprite('#ffc860', 30, 0); bloom.renderOrder = 10; bloom.position.set(-39.3, 2.0, -42); S.scene.add(bloom);
    return after(S, (t, d, k) => {
      const o = sm(0.1, 0.45, k);
      c.door.rotation.y = -o * 1.6;
      e.root.position.set(lerp(-37.0, -38.85, sm(0.3, 0.9, k)), 0, -42.2); e.pose({ t, walk: k > 0.3 ? 1.2 : 0 }); e.arms[1].rotation.x = -1.3 * (1 - o);
      bloom.material.opacity = sm(0.35, 0.95, k) * 0.7; bloom.scale.setScalar(6 + 12 * sm(0.35, 1, k));
      fov(S, 54); rig(S.cam, k, [[-32.5, 2.6, -42.4], [-37.0, 2.4, -42.2]], [[-40, 2.2, -42], [-41, 2.0, -42]], easeIn);
    });
  },
  // ================================================================ SEQ 11
  // 41 spectacular panorama of the workshop
  p41(S) {
    const c = S.ctx = buildWorkshop(S.scene);
    return after(S, (t, d, k) => { fov(S, 62); rig(S.cam, k, [[-6, 2.6, 13], [0, 5.5, 11], [6, 8.5, 9]], [[-6, 4, -12], [0, 5, -16], [6, 5.5, -12]], linear); });
  },
  // 42 down the aisles: a rabbit, a lion, an elephant secretly busy; they freeze when Mum turns
  p42(S) {
    const c = S.ctx = buildWorkshop(S.scene);
    const m = addC(S, makeMother(), V(-8.5, 0, 2.5), Math.PI + 0.4); m.root.scale.setScalar(0.95);
    const L = c.living;
    return after(S, (t, d, k) => {
      const frozen = k > 0.72;
      const a = frozen ? 0 : 1;
      L.rabbit.rotation.z = a * Math.sin(t * 6) * 0.18; L.rabbit.position.y = 3.18 + a * Math.abs(Math.sin(t * 5)) * 0.08;
      L.lion.rotation.y = Math.PI / 2 + a * Math.sin(t * 4) * 0.5;
      L.elephant.rotation.z = a * Math.sin(t * 3) * 0.15; L.small.position.y = 1.28 + a * Math.abs(Math.sin(t * 3)) * 0.35;
      L.small.position.z = 0.2 - a * 0.25;
      m.root.rotation.y = lerp(Math.PI + 0.4, Math.PI / 2 + 0.2, sm(0.62, 0.75, k));
      m.pose({ t, lookYaw: frozen ? 0.4 : 0, face: { eye: 'open', brow: frozen ? 'up' : 'neutral', mouth: 'flat' } });
      fov(S, 50); rig(S.cam, k, [[-7.2, 3.0, -9.0], [-8.4, 2.9, -3.5], [-8.6, 3.0, 1.2]], [[-12, 2.8, -5.5], [-12, 2.6, -2.5], [-12, 2.2, -0.5]], linear);
    });
  },
  // 43 the old craftsman examines Nino, shows heart-shaped repairs on old plushes
  p43(S) {
    const c = S.ctx = buildWorkshop(S.scene);
    const a = addC(S, makeArtisan(), V(4.3, 0, -3.6), Math.PI - 0.9); a.root.scale.setScalar(0.95);
    const e = addC(S, makeEmma('coat'), V(2.4, 0, -3.2), Math.PI - 0.5);
    const n = addN(S, 4, V(4.4, 1.73, -5.0), 0.3);
    return after(S, (t, d, k) => {
      const pt = sm(0.45, 0.6, k);
      a.pose({ t, talk: k > 0.5, point: pt * 0.7, lookYaw: -0.3 * (1 - pt) + 0.3 * pt, face: { mouth: 'smile', eye: 'open' } });
      a.neck.rotation.x = 0.4 * (1 - pt);
      e.pose({ t, face: { eye: 'wide', mouth: 'o', brow: 'up' } });
      n.pose({ sit: true, eyes: 0, slump: 0.4 });
      fov(S, 58); rig(S.cam, k, [[8.4, 3.5, -1.2], [8.0, 3.3, -1.6]], [[4.0, 2.4, -4.3], [4.2, 2.4, -4.5]], linear);
    });
  },
  // 44 an old photograph: Nino brand new, before Emma was born
  p44(S) {
    const c = S.ctx = buildWorkshop(S.scene);
    const a = addC(S, makeArtisan(), V(4.6, 0, -3.6), Math.PI + 0.9); a.root.scale.setScalar(0.95);
    const e = addC(S, makeEmma('coat'), V(2.5, 0, -3.5), Math.PI);
    return after(S, (t, d, k) => {
      a.pose({ t, talk: true, face: { mouth: 'smile', eye: 'happy' } });
      e.pose({ t, lookYaw: k > 0.55 ? -0.7 * sm(0.55, 0.7, k) : 0, face: { eye: 'wide', mouth: k > 0.6 ? 'smile' : 'o' } });
      e.neck.rotation.x = k > 0.55 ? 0 : 0.35;
      fov(S, 40); rig(S.cam, k, [[2.6, 2.4, -4.25], [2.9, 2.5, -4.6], [3.4, 2.6, -5.9]], [[2.55, 1.98, -5.1], [2.6, 2.1, -4.8], [2.6, 2.3, -3.4]], linear);
    });
  },
  // ================================================================ SEQ 12
  // 45 the craftsman opens a box of glowing heart-shaped fabric pieces
  p45(S) {
    const c = S.ctx = buildWorkshop(S.scene);
    const a = addC(S, makeArtisan(), V(-5.8, 0, -4.6), 2.3); a.root.scale.setScalar(0.95);
    return after(S, (t, d, k) => {
      const o = sm(0.1, 0.45, k);
      c.hbLid.rotation.x = -o * 1.9;
      c.hearts.forEach((h, i) => { h.position.y = 0.37 + o * (0.03 + Math.sin(t * 2 + i) * 0.02); });
      a.pose({ t, pointFwd: 0.6, face: { mouth: 'smile', eye: 'open' } }); a.neck.rotation.x = 0.45;
      fov(S, 44); rig(S.cam, k, [[-2.9, 3.1, -3.9], [-3.1, 3.0, -4.2]], [[-4.0, 1.85, -5.6], [-4.0, 1.85, -5.6]], linear);
    });
  },
  // 47 back home, Emma holds her favourite blanket and gazes at it
  p47(S) {
    const c = room(S, { preset: 'room_day' }); grade(c, { hemi: ['#ffe0b8', 1.35], sun: ['#ffc880', 1.8] });
    const e = makeEmma('sweater'); S.scene.add(e.root); e.root.position.set(-2.4, 0.89, -1.4); e.root.rotation.y = 0.25;
    const bl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.1, 10, 8), new THREE.MeshLambertMaterial({ map: blanketTex(false), side: THREE.DoubleSide }));
    { const p = bl.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3) * 0.06 + (p.getY(i) < -0.2 ? (p.getY(i) + 0.2) * -0.6 : 0)); bl.geometry.computeVertexNormals(); }
    S.scene.add(bl);
    return after(S, (t, d, k) => {
      e.pose({ t, sit: true, face: { eye: 'open', mouth: 'smile', brow: 'worried' } }); e.neck.rotation.x = 0.4;
      e.arms.forEach((a, i) => { a.rotation.x = -1.2; a.rotation.z = i ? -0.2 : 0.2; });
      bl.position.copy(rel(e, 0, 1.55, 1.05)); bl.rotation.set(-0.9, e.root.rotation.y, 0);
      fov(S, 46); rig(S.cam, k, [[-0.9, 3.0, 1.2], [-1.1, 2.9, 0.9]], [[-2.2, 1.95, -1.0], [-2.2, 1.95, -1.0]], linear);
    });
  },
  // 46 memory: baby Emma wrapped in the starry blanket, Nino by her side
  p46(S) {
    const c = S.ctx = buildMemoryRoom(S.scene, 'baby'); c.mobile.visible = false;
    const n = addN(S, 1, V(-1.55, 1.95, -2.1), -0.6, 0.5);
    const glow = glowSprite('#fff0c8', 5, 0.35); glow.position.set(-1.6, 2.6, -2.6); S.scene.add(glow);
    return after(S, (t, d, k) => {
      n.pose({ t, sit: true, tilt: -0.2 });
      fov(S, 40); rig(S.cam, k, [[-1.0, 5.8, -0.9], [-1.1, 5.5, -1.2]], [[-1.85, 1.95, -2.5], [-1.85, 1.95, -2.5]], linear);
    });
  },
  // 48 with Mum's help, Emma cuts a heart from the blanket
  p48(S) {
    const c = room(S, { preset: 'room_day' }); grade(c, { hemi: ['#ffe0b8', 1.4] });
    const bl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshLambertMaterial({ map: blanketTex(false) })); bl.rotation.x = -Math.PI / 2; bl.position.set(4.5, 1.535, -1.0); S.scene.add(bl);
    const sc = makeScissors(); S.scene.add(sc);
    const pts = heartPts(4.5, -1.0, 0.22);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => p.clone().setY(1.545))), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.03, gapSize: 0.02 })); line.computeLineDistances(); S.scene.add(line);
    return after(S, (t, d, k) => {
      const u = sm(0, 0.9, k) * 40; const i0 = Math.floor(u), f = u - i0;
      const p = pts[Math.min(40, i0)].clone().lerp(pts[Math.min(40, i0 + 1)], f);
      sc.position.set(p.x, 1.58, p.z); sc.rotation.y = Math.atan2(pts[Math.min(40, i0 + 1)].x - p.x, pts[Math.min(40, i0 + 1)].z - p.z) + Math.PI;
      sc.snip(t * 14);
      line.geometry.setDrawRange(0, i0 + 1);
      fov(S, 40); rig(S.cam, k, [[4.55, 3.0, 0.1], [4.5, 2.9, -0.1]], [[4.5, 1.55, -1.0], [4.5, 1.55, -1.0]], linear);
    });
  },
  // ================================================================ SEQ 13
  // 49 macro: the blanket heart is sewn over the tear
  p49(S) {
    const c = room(S, { preset: 'room_day' }); grade(c, { hemi: ['#ffe4c0', 1.4] });
    const n = addN(S, 4, V(4.35, 1.53, -1.1), -Math.PI / 2);
    n.heart.visible = n.heartStitch.visible = true; n.tear.visible = false;
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.002, 0.14, 6), new THREE.MeshStandardMaterial({ color: '#e0e4ec', metalness: 0.8, roughness: 0.2 })); S.scene.add(needle);
    return after(S, (t, d, k) => {
      n.pose({ sit: true, eyes: 0 });
      n.heartStitch.setUpto(lerp(0.15, 1, k));
      const a = k * Math.PI * 2 * 1.2; const r = 0.1;
      const local = V(0.02 + Math.sin(a) * r, 0.36 + Math.cos(a) * r * 0.9 + 0.02, 0.34 + Math.max(0, Math.sin(t * 9)) * 0.05);
      n.body.updateMatrixWorld(true); needle.position.copy(n.body.localToWorld(local.clone())); needle.rotation.set(0, 0, 0.7);
      const h = wp(n.heart);
      look(S, 30, h.clone().add(V(-0.75, 0.25, 0.12)), h);
    });
  },
  // 51 mending the blue scarf together while daylight turns to evening
  p51(S) {
    const c = room(S, { preset: 'room_day' });
    const e = addC(S, makeEmma('sweater'), V(3.2, 0.17, -1.0), Math.PI / 2);
    const m = addC(S, makeMother(), V(2.5, 0, -2.5), 0.7); m.root.scale.setScalar(0.95);
    const n = addN(S, 5, V(4.35, 1.53, -1.1), -Math.PI / 2);
    const warm = new THREE.Color('#ffe8c8'), eve = new THREE.Color('#ff9a5a');
    return after(S, (t, d, k) => {
      e.pose({ t, sit: true, knit: 6, face: { mouth: 'smile', brow: 'neutral' } }); e.neck.rotation.x = 0.35;
      m.pose({ t, face: { mouth: 'smile' } }); m.neck.rotation.x = 0.4; m.arms[1].rotation.x = -1.2;
      n.pose({ sit: true, eyes: 0 });
      c.L.sun.color.copy(warm).lerp(eve, k); c.L.sun.intensity = lerp(1.8, 1.1, k); c.L.hemi.intensity = lerp(1.5, 1.1, k);
      c.desk.children.forEach(o => { if (o.isPointLight) o.intensity = 10 * k; });
      fov(S, 50); rig(S.cam, k, [[5.4, 2.8, 1.8], [5.3, 2.75, 1.5]], [[3.7, 1.8, -1.2], [3.7, 1.8, -1.2]], linear);
    });
  },
  // 52 fully repaired; she lays him on her pillow. The star stays dark.
  p52(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true }); grade(c, { hemi: ['#b8b8e0', 1.25] });
    const e = addC(S, makeEmma('pyjama'), V(-1.3, 0, -4.2), -Math.PI / 2 + 0.2);
    const n = addN(S, 5, V(), 0);
    return after(S, (t, d, k) => {
      const lay = sm(0.1, 0.6, k);
      e.pose({ t, face: { mouth: 'smile', brow: 'worried' } }); e.arms.forEach((a, i) => { a.rotation.x = -1.3 + lay * 0.3; a.rotation.z = i ? -0.2 : 0.2; });
      e.neck.rotation.x = 0.4;
      n.root.position.copy(rel(e, 0, 1.35, 1.3).lerp(V(-2.7, 1.7, -4.95), lay));
      n.root.rotation.set(lerp(0, -Math.PI / 2 + 0.1, sm(0.5, 0.65, k)), lerp(-Math.PI / 2, 0, lay), 0);
      n.pose({ eyes: 0 });
      fov(S, 56); rig(S.cam, k, [[-0.7, 3.7, -1.3], [-0.9, 3.5, -1.7]], [[-2.3, 2.0, -4.6], [-2.4, 1.95, -4.7]], linear);
    });
  },
  // ================================================================ SEQ 14 (soft)
  // 53 soft blue room: Emma asleep, Nino resting beside her
  p53(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    const n = addN(S, 5, V(-2.6, 1.42, -4.95), 0);
    return after(S, (t, d, k) => {
      n.pose({ lying: true, eyes: 0 }); n.root.position.y = 1.62; n.root.rotation.set(0, 0.5, 0);
      fov(S, 48); rig(S.cam, k, [[-1.0, 4.2, -2.0], [-1.4, 3.9, -2.6]], [[-3.0, 1.8, -5.0], [-3.0, 1.8, -5.0]], linear);
    });
  },
  // 54 ECU on the heart: its stars start to shine, gold light runs along the stitches
  p54(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true });
    const n = addN(S, 5, V(-2.6, 1.7, -4.55), 0);
    return after(S, (t, d, k) => {
      n.pose({ eyes: 0, heartGlow: sm(0.15, 0.85, k) }); n.root.rotation.set(-Math.PI / 2 + 0.1, 0, 0);
      n.heartStitch.material.color.set(new THREE.Color('#f4e8c8').lerp(new THREE.Color('#ffd040'), sm(0.3, 0.9, k)));
      const h = wp(n.heart);
      look(S, 30, h.clone().add(V(0.1, 0.75 - 0.15 * k, 0.35)), h);
    });
  },
  // 55 Nino opens his eyes, looks at his paws, then his new heart, and touches it
  p55(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true }); grade(c, { hemi: ['#b8c0f0', 1.3] });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    const n = addN(S, 5, V(-2.6, 1.42, -4.85), Math.PI / 2);
    return after(S, (t, d, k) => {
      const eyes = sm(0.05, 0.3, k), paws = sm(0.3, 0.45, k) * (1 - sm(0.55, 0.65, k)), touch = sm(0.65, 0.85, k);
      n.pose({ t, sit: true, alive: eyes > 0.5, eyes, heartGlow: 0.8, starGlow: 0.5 * touch, lookDown: 0.35 * paws + 0.5 * touch * (1 - sm(0.9, 1, k)) });
      n.arms.forEach(a => a.rotation.x = -1.0 * paws); n.arms[0].rotation.x += -1.1 * touch; n.arms[0].rotation.z += 0.7 * touch;
      fov(S, 44); rig(S.cam, k, [[-1.55, 2.4, -4.75], [-1.65, 2.35, -4.8]], [[-2.6, 1.85, -4.85], [-2.6, 1.85, -4.85]], linear);
    });
  },
  // 56 Emma wakes, sees him sitting there, smiles and hugs him; he hugs back
  p56(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true }); grade(c, { hemi: ['#c8c8f4', 1.4], amb: ['#ffc8a0', 0.4] });
    const e = makeEmma('pyjama'); S.scene.add(e.root); sitInBed(e, c);
    c.duvet.position.y = 1.9; c.duvet.scale.set(1, 1.2, 1);
    const n = addN(S, 5, V(), Math.PI);
    return after(S, (t, d, k) => {
      const hug = sm(0.3, 0.55, k);
      e.pose({ t, sit: true, face: hug > 0.5 ? { eye: 'happy', mouth: 'bigsmile', tears: true } : { eye: 'wide', mouth: 'o', brow: 'up' } });
      e.arms.forEach((a, i) => { a.rotation.x = lerp(-0.2, -1.4, hug); a.rotation.z = (i ? -1 : 1) * lerp(0.05, 0.75, hug); });
      n.root.position.copy(V(-3.5, 2.12, -3.6).lerp(rel(e, 0, 1.6, 0.75), hug)); n.root.rotation.set(0, Math.PI, 0);
      n.pose({ t, alive: true, hug: hug, heartGlow: 0.8, sit: hug < 0.2 });
      fov(S, 50); rig(S.cam, k, [[-1.7, 3.0, -2.5], [-1.85, 2.95, -2.7]], [[-3.4, 2.6, -4.3], [-3.4, 2.65, -4.4]], linear);
    });
  },
  // ================================================================ SEQ 15
  // 57 Emma sleeps; Nino under a tiny blanket starts trembling in his sleep
  p57(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    const n = addN(S, 5, V(-2.6, 1.7, -4.4), 0);
    const mini = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.5), new THREE.MeshLambertMaterial({ map: starFabricTex('#e88aa8') })); mini.position.set(-2.6, 2.02, -4.62); S.scene.add(mini);
    return after(S, (t, d, k) => {
      const tr = sm(0.3, 0.7, k);
      n.pose({ t, eyes: 0, tremble: tr, heartGlow: 0.25 }); n.root.rotation.set(-Math.PI / 2 + 0.1, 0, 0);
      n.head.rotation.z = Math.sin(t * 31) * 0.06 * tr;
      mini.rotation.z = Math.sin(t * 38) * 0.02 * tr;
      fov(S, 44); rig(S.cam, k, [[-1.5, 3.1, -3.5], [-1.7, 2.95, -3.8]], [[-2.9, 1.95, -5.0], [-2.9, 1.95, -5.0]], linear);
    });
  },
  // 58 a tiny purple wisp above Nino; Emma wakes and takes him in her arms
  p58(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true });
    const e = makeEmma('pyjama'); S.scene.add(e.root); lieInBed(e, c);
    const n = addN(S, 5, V(), 0);
    const nm = makeNightmare(V(-2.6, 2.2, -5.0), { n: 18, size: [0.08, 0.3], spread: 0.35 }); S.scene.add(nm);
    const lieP = V(-2.6, 1.7, -4.4);
    return after(S, (t, d, k) => {
      const up = sm(0.3, 0.55, k), hug = sm(0.5, 0.8, k);
      e.root.rotation.x = -Math.PI / 2 * (1 - up); e.root.position.set(-3.5, lerp(1.78, 1.42 + 0.2 - 1.2 * 0.72, up), lerp(-3.16, -4.7, up));
      e.pose({ t, sit: up > 0.5, face: up < 0.2 ? SLEEP : { eye: 'open', brow: 'worried', mouth: hug > 0.6 ? 'smile' : 'o' } });
      e.arms.forEach((a, i) => { a.rotation.x = lerp(0, -1.4, hug); a.rotation.z = (i ? -1 : 1) * lerp(0.05, 0.75, hug); });
      n.root.position.copy(lieP.clone().lerp(rel(e, 0, 1.45, 0.95), hug)); n.root.rotation.set(lerp(-Math.PI / 2 + 0.1, 0, hug), 0, 0);
      n.pose({ t, eyes: 0, tremble: 1 - hug * 0.7, heartGlow: 0.3 });
      nm.position.copy(n.root.position).sub(lieP); nm.update(t, 0, 0.4 * (1 - hug * 0.6));
      fov(S, 50); rig(S.cam, k, [[-1.6, 3.4, -2.2], [-1.8, 3.2, -2.4]], [[-3.0, 2.1, -4.8], [-3.2, 2.3, -4.4]], linear);
    });
  },
  // 59 close on Nino in her arms: the wisp fades, his face relaxes, the heart lights up
  p59(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true }); grade(c, { amb: ['#ffc8a0', 0.4] });
    const e = makeEmma('pyjama'); S.scene.add(e.root); sitInBed(e, c);
    c.duvet.position.y = 1.9; c.duvet.scale.set(1, 1.2, 1);
    const n = addN(S, 5, V(), 0);
    const nm = makeNightmare(V(), { n: 14, size: [0.06, 0.22], spread: 0.3 }); S.scene.add(nm);
    return after(S, (t, d, k) => {
      e.pose({ t, sit: true, face: { eye: 'closed', mouth: 'smile' } }); e.neck.rotation.x = 0.3; e.neck.rotation.z = 0.1;
      e.arms.forEach((a, i) => { a.rotation.x = -1.3; a.rotation.z = (i ? -1 : 1) * 0.6; });
      n.root.position.copy(rel(e, 0, 1.45, 0.95)); n.root.rotation.set(0, 0, 0);
      n.pose({ t, eyes: 0, tremble: 0.4 * (1 - sm(0.1, 0.4, k)), heartGlow: 0.3 + 0.7 * sm(0.35, 0.8, k) });
      nm.position.copy(n.root.position).add(V(0, 0.6, 0)); nm.update(t, 0, 0.3 * (1 - sm(0.0, 0.45, k)) + 0.001); nm.visible = k < 0.5;
      const h = wp(n.head);
      look(S, 40, h.clone().add(V(0.4, 0.2, 1.9 - 0.2 * k)), h.clone().add(V(0, -0.15, 0)));
    });
  },
  // 60 final pull-back: both asleep, moonlight, baby photo on the nightstand, the little heart glows
  p60(S) {
    const c = room(S, { preset: 'room_night', blanketCut: true }); grade(c, { amb: ['#ffc8a0', 0.35] });
    const e = emmaInBed(S, c); e.pose({ face: SLEEP });
    e.arms[1].rotation.x = -0.6;
    const n = addN(S, 5, V(-3.0, 2.12, -4.35), 0);
    return after(S, (t, d, k) => {
      n.pose({ eyes: 0, heartGlow: 0.85 + Math.sin(t * 2) * 0.1 }); n.root.rotation.set(-Math.PI / 2 + 0.2, 0, 0.25); n.root.position.set(-2.75, 1.95, -4.75);
      fov(S, 50); rig(S.cam, k, [[-3.05, 3.7, -3.4], [-2.6, 4.3, -2.3], [-1.4, 5.4, 0.2]], [[-3.1, 1.95, -5.05], [-3.0, 1.95, -5.1], [-2.8, 1.9, -5.1]], easeOut);
    });
  },
};

// memory montage while sewing (four short flashes)
SHOTS.p50a = (S) => { const f = SHOTS.p7(S); return f; };
SHOTS.p50b = (S) => { const f = SHOTS.p8(S); return (t, d) => f(t + 1.4, d + 1.4); };
SHOTS.p50c = (S) => {   // first day of school: Emma with backpack, Nino peeking from her bag, waving
  const c = S.ctx = buildStreet(S.scene, { preset: 'street_day' });
  const e = addC(S, makeEmma('sweater', 5), V(4, 0, -2), -0.4);
  const m = addC(S, makeMother(), V(5.4, 0, -1.4), -0.5); m.root.scale.setScalar(0.95);
  const bag = makeBag('#5ab0ff'); S.scene.add(bag);
  const n = addN(S, 2, V(), 0, 0.45);
  const school = new THREE.Group(); school.position.set(0, 0, -16); S.scene.add(school);
  const sb = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 4), mat('#f4d8a8')); sb.position.y = 3; school.add(sb);
  const sr = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.6, 4.4), mat('#d8704a')); sr.position.y = 6.3; school.add(sr);
  return after(S, (t, d, k) => {
    e.pose({ t, wave: true, face: { mouth: 'bigsmile', eye: 'happy' } }); m.pose({ t, face: { mouth: 'smile', eye: 'happy' } });
    bag.position.copy(rel(e, -0.95, 0.75, 0)); bag.rotation.y = e.root.rotation.y;
    n.root.position.copy(bag.position).add(V(0, 0.1, 0)); n.pose({ sit: true });
    fov(S, 50); rig(S.cam, k, [[1.5, 2.0, 5.5], [1.8, 2.0, 5.0]], [[4.3, 1.6, -2], [4.3, 1.6, -2]], linear);
  });
};
SHOTS.p50d = (S) => {   // Emma hugging Nino after a bad dream
  const c = room(S, { preset: 'room_night' });
  const e = makeEmma('pyjama', 5); S.scene.add(e.root); sitInBed(e, c); e.root.position.y = 1.42 + 0.2 - 1.2 * 0.6;
  const n = addN(S, 2, V(), Math.PI, 0.7);
  return after(S, (t, d, k) => {
    e.pose({ t, sit: true, face: { eye: 'closed', mouth: 'smile', brow: 'worried' } }); e.neck.rotation.z = 0.15;
    e.arms.forEach((a, i) => { a.rotation.x = -1.4; a.rotation.z = (i ? -1 : 1) * 0.75; });
    n.root.position.copy(rel(e, 0, 1.6, 0.75)); n.pose({ hug: 0.6 });
    fov(S, 48); rig(S.cam, k, [[-2.0, 2.7, -2.8], [-2.1, 2.65, -3.0]], [[-3.5, 2.25, -4.4], [-3.5, 2.25, -4.4]], linear);
  });
};

function room(S, o) { const c = S.ctx = buildBedroom(S.scene, o); return c; }

function thumb(S, st) {
  const c = room(S, { preset: 'room_morning' }); grade(c, { hemi: ['#fff0e0', 1.45], amb: ['#ffd8b0', 0.4] });
  const e = makeEmma('pyjama'); S.scene.add(e.root); sitInBed(e, c);
  c.duvet.position.y = 1.9; c.duvet.scale.set(1, 1.2, 1);
  const n = addN(S, st, V(), 0); if (st === 4) n.tear.visible = true;
  const key = new THREE.PointLight('#fff4e8', 6, 8, 1.2); S.scene.add(key);
  return after(S, (t) => {
    e.pose({ t: 0.5, sit: true, face: { eye: 'happy', mouth: 'bigsmile' } }); e.neck.rotation.z = 0.12; e.neck.rotation.x = 0.05;
    e.arms.forEach((a, i) => { a.rotation.x = -1.3; a.rotation.z = (i ? -1 : 1) * 0.6; });
    n.root.position.copy(rel(e, 0, 1.45, 0.95)); n.root.rotation.set(0, 0, 0);
    n.pose({ t: 0.5, eyes: 1, tilt: 0.12, alive: true });
    const h = wp(n.head);
    key.position.copy(h).add(V(0.5, 0.8, 1.5));
    look(S, 44, h.clone().add(V(0.15, 0.15, 2.5)), h.clone().add(V(0, 0.15, 0)));
  });
}
SHOTS.thumbA = (S) => thumb(S, 1);
SHOTS.thumbB = (S) => thumb(S, 4);

// ---- intentional framings, declared for the automatic QC (see README, "Options par plan")
const QC_DECL = {
  p1: { focus: ['Nino'] }, p2: { focus: ['Nino'], matchCut: true }, p4: { focus: ['Nino'] },
  p5: { allow: { Nino: ['back', 'hidden', 'clip'] } },            // handed over the crib rail
  p7: { allow: { Nino: ['hidden'] } }, p8: { allow: { Emma: ['clip'] } }, p50b: { allow: { Emma: ['clip'] } }, // sitting under the covers
  p10: { allow: { Emma: ['back'] } }, p12: { focus: ['Emma', 'Maman'] }, p14: { focus: ['Emma'] },
  p16: { allow: { Emma: ['hidden', 'back'] } }, p17: { focus: ['Nino'] }, p3: { allow: { Nino: ['hidden'] } }, p18: { focus: ['Nino'], allow: { Nino: ['back', 'faceOut'] }, allowFlip: true, allowCam: ['fast'] },
  p19: { focus: ['Nino'], allow: { Nino: ['faceOut'] }, allowCam: ['fast'] }, p22: { focus: ['Nino'] }, p24: { allow: { Nino: ['back', 'faceOut'], Emma: ['faceOut'] } },
  p27: { focus: ['Nino'] }, p32: { allow: { Nino: ['hidden', 'back'] } }, p33: { allow: { Emma: ['clip'], Nino: ['back'] } },
  p36: { allow: { Nino: ['hidden', 'clip'] } }, p38: { allow: { Emma: ['back', 'clip'] } }, p40: { allow: { Emma: ['back'] } },
  p43: { allow: { Emma: ['back'] } }, p44: { focus: ['Emma'], allowCam: ['fast'], allow: { Emma: ['faceOut'] } }, p46: { allow: { Nino: ['back'] } },
  p49: { focus: ['Nino'], allow: { Nino: ['faceOut'] } }, p51: { allow: { Nino: ['back'] } }, p50a: { allow: { Nino: ['hidden'] } },
  p50c: { allow: { Nino: ['hidden', 'clip'], Emma: ['clip'] } }, p50d: { allow: { Nino: ['hidden', 'back'], Emma: ['hidden'] } },
  p52: { allow: { Nino: ['hidden', 'back', 'clip'], Emma: ['back', 'clip'] }, allowCam: ['fast'] },
  p54: { focus: ['Nino'], allow: { Nino: ['faceOut'] } }, p55: { allow: { Emma: ['hidden', 'back'] } },
  p56: { allow: { Nino: ['hidden', 'back'], Emma: ['hidden'] } }, p58: { allow: { Nino: ['faceOut'] } },
  p59: { allow: { Emma: ['hidden'] } }, p60: { allowFlip: true },
};
for (const [id, q] of Object.entries(QC_DECL)) {
  const f = SHOTS[id]; if (!f) continue;
  SHOTS[id] = S => { const u = f(S); S.qc = { ...(S.qc || {}), ...q }; return u; };
}
