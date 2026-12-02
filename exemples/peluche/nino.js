import * as THREE from 'three';
import { clamp01, lerp, rng } from './base.js';
import { glowSprite } from './env.js';

// ------------------------------------------------------------ fur texture
const furCache = {};
function furTex(base, seed = 1) {
  const key = base + seed;
  if (furCache[key]) return furCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const r = rng(seed);
  for (let i = 0; i < 2600; i++) {
    const x = r() * 256, y = r() * 256, l = 3 + r() * 6, a = r() * 6.28;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,30,10,0.12)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  furCache[key] = t; return t;
}

function starShape(R = 1, r = 0.45) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  s.closePath(); return s;
}
function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * s); h.bezierCurveTo(-1.2 * s, -0.1 * s, -0.9 * s, 0.9 * s, 0, 0.45 * s); h.bezierCurveTo(0.9 * s, 0.9 * s, 1.2 * s, -0.1 * s, 0, -0.9 * s);
  return h;
}
export function starFabricTex(base = '#3a62b8') {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#ffffff';
  const r = rng(12);
  for (let i = 0; i < 22; i++) { const x = r() * 256, y = r() * 256, R = 6 + r() * 8; g.beginPath(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? R * 0.45 : R; g.lineTo(x + Math.cos(a) * rr, y - Math.sin(a) * rr); } g.closePath(); g.fill(); }
  for (let y = 0; y < 256; y += 6) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(0, y, 256, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ------------------------------------------------------------ states
const STATES = {
  1: { fur: '#c98a4a', belly: '#f0d7b0', scarf: '#2f7ae0', shine: 1.0, droop: 0, seams: 0, tear: 0, fray: 0, lid: 0 },
  2: { fur: '#b98d63', belly: '#e6d2b4', scarf: '#4a7cc4', shine: 0.85, droop: 0.05, seams: 1, tear: 0, fray: 0.2, lid: 0.05 },
  3: { fur: '#9c8c7c', belly: '#d8ccb8', scarf: '#5a76a4', shine: 0.6, droop: 0.45, seams: 3, tear: 0, fray: 0.5, lid: 0.2 },
  4: { fur: '#877e76', belly: '#cbc2b4', scarf: '#5c6a86', shine: 0.3, droop: 0.6, seams: 5, tear: 1, fray: 1, lid: 0.45 },
  5: { fur: '#8f8173', belly: '#d2c6b2', scarf: '#4a74c0', shine: 0.9, droop: 0.35, seams: 6, tear: 0, fray: 0.2, lid: 0.0, heart: 1 },
};

export function makeNino(state = 1) {
  const S = { ...STATES[state] };
  const g = new THREE.Group();          // root; feet at y=0, ~1.15 tall
  const furM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: furTex(S.fur, 3), roughness: 1, metalness: 0 });
  const bellyM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: furTex(S.belly, 5), roughness: 1 });
  const darkM = new THREE.MeshStandardMaterial({ color: '#2a1608', roughness: 0.6 });
  const eyeM = new THREE.MeshStandardMaterial({ color: '#0a0806', roughness: 0.15, metalness: 0.1 });
  const seamM = new THREE.MeshBasicMaterial({ color: '#4a3220' });
  const sph = (r, m, ws = 24, hs = 18) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.castShadow = true; o.receiveShadow = true; return o; };

  const body = new THREE.Group(); body.position.y = 0.0; g.add(body);
  const torso = sph(0.33, furM); torso.scale.set(1, 1.08, 0.9); torso.position.y = 0.42; body.add(torso);
  const belly = sph(0.25, bellyM); belly.scale.set(0.85, 0.95, 0.5); belly.position.set(0, 0.4, 0.2); body.add(belly);
  // head
  const head = new THREE.Group(); head.position.set(0, 0.86, 0); body.add(head);
  const skull = sph(0.31, furM); skull.scale.set(1.05, 0.95, 0.95); head.add(skull);
  const muzzle = sph(0.13, bellyM); muzzle.scale.set(1.2, 0.85, 0.8); muzzle.position.set(0, -0.08, 0.26); head.add(muzzle);
  const nose = sph(0.045, darkM); nose.scale.set(1.3, 0.9, 0.8); nose.position.set(0, -0.04, 0.36); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 4, 10, Math.PI), darkM); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.11, 0.355); head.add(mouth);
  const eyes = [], lids = [], shines = [];
  for (const s of [-1, 1]) {
    const e = sph(0.058, eyeM, 16, 12); e.position.set(s * 0.12, 0.05, 0.27); e.scale.z = 0.7; head.add(e); eyes.push(e);
    const sh = sph(0.018, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: S.shine }), 8, 6); sh.position.set(s * 0.12 - 0.02, 0.075, 0.315); head.add(sh); shines.push(sh);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), furM); lid.position.set(s * 0.12, 0.05, 0.268); lid.rotation.x = 0; head.add(lid); lids.push(lid);
  }
  const ears = [];
  for (const s of [-1, 1]) {
    const ep = new THREE.Group(); ep.position.set(s * 0.22, 0.22, -0.02); head.add(ep);
    const ear = sph(0.1, furM, 16, 12); ear.scale.set(1, 1, 0.5); ep.add(ear);
    const inner = sph(0.06, bellyM, 12, 10); inner.scale.set(1, 1, 0.4); inner.position.z = 0.03; ep.add(inner);
    ears.push({ ep, s });
  }
  // arms / legs (soft capsules)
  const limb = (r, l, m) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); o.castShadow = true; return o; };
  const arms = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 0.3, 0.6, 0.02); body.add(p);
    const a = limb(0.085, 0.2, furM); a.position.y = -0.14; p.add(a);
    const pad = sph(0.06, bellyM, 12, 10); pad.scale.set(1, 1, 0.5); pad.position.set(0, -0.26, 0.05); p.add(pad);
    p.rotation.z = s * 0.45; arms.push(p);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 0.15, 0.22, 0.05); body.add(p);
    const l = limb(0.1, 0.1, furM); l.position.y = -0.1; p.add(l);
    const foot = sph(0.085, bellyM, 12, 10); foot.scale.set(1, 0.5, 1.1); foot.position.set(0, -0.2, 0.05); p.add(foot);
    legs.push(p);
  }
  // embroidered star on the left paw
  const starM = new THREE.MeshStandardMaterial({ color: '#f2d36a', emissive: '#7fc8ff', emissiveIntensity: 0, roughness: 0.5 });
  const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.045, 0.02)), starM);
  star.position.set(0, -0.26, 0.085); arms[0].add(star);
  const starGlow = glowSprite('#8fd8ff', 0.6, 0); starGlow.position.copy(star.position); starGlow.position.z += 0.05; arms[0].add(starGlow);
  // scarf
  const scarfM = new THREE.MeshStandardMaterial({ color: S.scarf, roughness: 0.9 });
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 10, 24), scarfM); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.68; scarf.scale.set(1.05, 1, 0.9); body.add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.04), scarfM); tail.position.set(0.1, 0.55, 0.22); tail.rotation.z = 0.2; body.add(tail);
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.045), new THREE.MeshBasicMaterial({ color: '#ffffff' })); st.position.set(0.1 + i * 0.002, 0.62 - i * 0.05, 0.222); st.rotation.z = 0.2; body.add(st); }
  const fringe = [];
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05 + (i % 2) * 0.03, 0.012), scarfM); f.position.set(0.075 + i * 0.012 + 0.03, 0.42, 0.22); body.add(f); fringe.push(f); }
  // seams (visible stitches), added progressively
  const seamDefs = [
    { p: [[0, 0.62, 0.3], [0, 0.22, 0.27]], parent: body },            // belly seam (state 2)
    { p: [[0.19, 0.2, 0.1], [0.24, 0.3, 0.06]], parent: head },        // ear seam
    { p: [[-0.24, 0.6, 0.12], [-0.3, 0.42, 0.06]], parent: body },     // shoulder
    { p: [[0.1, 0.2, 0.16], [0.2, 0.08, 0.2]], parent: body },         // hip
    { p: [[-0.17, 0.12, 0.23], [-0.06, 0.2, 0.28]], parent: head },    // cheek
    { p: [[0.24, 0.55, 0.12], [0.18, 0.7, 0.18]], parent: body },      // chest
  ];
  const seams = seamDefs.map(({ p, parent }) => {
    const a = new THREE.Vector3(...p[0]), b = new THREE.Vector3(...p[1]);
    const grp = new THREE.Group(); parent.add(grp);
    const n = 6;
    for (let i = 0; i <= n; i++) { const q = a.clone().lerp(b, i / n); const st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.008), seamM); st.position.copy(q); st.lookAt(q.clone().add(new THREE.Vector3(0, 0, 1))); st.rotation.z += 0.7; grp.add(st); }
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, a.distanceTo(b), 4), seamM); line.position.copy(a.clone().lerp(b, 0.5)); line.lookAt(b); line.rotateX(Math.PI / 2); grp.add(line);
    grp.visible = false; return grp;
  });
  // belly tear: a frayed split with one cotton tuft poking out
  const tear = new THREE.Group(); body.add(tear);
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.022), new THREE.MeshBasicMaterial({ color: '#5a4030' })); slit.position.set(0.05, 0.33, 0.327); slit.rotation.z = -0.35; tear.add(slit);
  const tuft = sph(0.03, new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 1 }), 10, 8); tuft.scale.set(1.3, 0.8, 0.7); tuft.position.set(0.06, 0.335, 0.33); tear.add(tuft);
  for (const [x, y, r] of [[-0.02, 0.36, 0.6], [0.13, 0.3, -0.4]]) { const th = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 4), seamM); th.position.set(x, y, 0.33); th.rotation.z = r; tear.add(th); }
  // heart patch (blanket fabric)
  const heartM = new THREE.MeshStandardMaterial({ map: starFabricTex('#3a62b8'), roughness: 0.9, emissive: '#ffcc66', emissiveIntensity: 0 });
  const heart = new THREE.Mesh(new THREE.ShapeGeometry(heartShape(0.11), 24), heartM);
  heart.position.set(0.02, 0.36, 0.328); heart.rotation.x = -0.12; body.add(heart);
  heart.geometry.computeBoundingBox();
  const hb = heart.geometry.boundingBox; const uv = heart.geometry.attributes.uv, pos = heart.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - hb.min.x) / (hb.max.x - hb.min.x), (pos.getY(i) - hb.min.y) / (hb.max.y - hb.min.y));
  const hpts = heartShape(0.118).getPoints(40).map(p => new THREE.Vector3(p.x, p.y, 0.004));
  const heartStitch = new THREE.Group(); heartStitch.position.copy(heart.position); heartStitch.rotation.copy(heart.rotation); body.add(heartStitch);
  const stitchM = new THREE.MeshBasicMaterial({ color: '#f4e8c8' }); heartStitch.material = stitchM;
  for (let i = 0; i < hpts.length - 1; i += 2) { const a = hpts[i], b = hpts[i + 1]; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, a.distanceTo(b) * 1.1, 4), stitchM); st.position.copy(a.clone().lerp(b, 0.5)); st.lookAt(heartStitch.localToWorld ? b.clone() : b); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); heartStitch.add(st); }
  heartStitch.setUpto = (u) => heartStitch.children.forEach((c, i) => c.visible = i / heartStitch.children.length <= u);
  const heartGlow = glowSprite('#ffd27a', 0.9, 0); heartGlow.position.set(0.02, 0.36, 0.42); body.add(heartGlow);

  const N = {
    root: g, body, head, ears, arms, legs, eyes, lids, shines, star, starM, starGlow, scarf, scarfM, tail, fringe, seams, tear, heart, heartM, heartGlow, heartStitch, furM, bellyM,
    state: state, S,
  };
  N.setState = (st, opts = {}) => {
    const T = { ...STATES[st] };
    N.state = st; N.S = T;
    furM.map = furTex(T.fur, 3); bellyM.map = furTex(T.belly, 5); furM.needsUpdate = bellyM.needsUpdate = true;
    scarfM.color.set(T.scarf);
    shines.forEach(s => s.material.opacity = T.shine);
    seams.forEach((s, i) => s.visible = i < T.seams);
    tear.visible = !!T.tear;
    const hasHeart = !!(T.heart || opts.heart);
    heart.visible = heartStitch.visible = hasHeart; heartGlow.visible = hasHeart;
    fringe.forEach((f, i) => f.visible = T.fray > i / 5);
    ears[1].ep.rotation.z = -T.droop * 1.2; ears[1].ep.position.y = 0.22 - T.droop * 0.06;
    N.baseLid = T.lid;
  };
  N.mixState = (a, b, k) => { // smooth colour blend between two states (for aging shots)
    const A = STATES[a], B = STATES[b];
    const ca = new THREE.Color(A.fur), cb = new THREE.Color(B.fur);
    N.setState(k < 0.5 ? a : b);
    furM.color.copy(new THREE.Color('#ffffff').lerp(new THREE.Color(cb.r / ca.r, cb.g / ca.g, cb.b / ca.b), 0)); // keep map, tint below
    furM.map = furTex(k < 0.5 ? A.fur : B.fur, 3);
  };
  // pose: t time, options
  N.pose = (p = {}) => {
    const t = p.t || 0;
    const soft = Math.sin(t * 2.4) * 0.015;
    body.scale.set(1 + soft * (p.alive ? 1 : 0), 1 - soft * (p.alive ? 1 : 0), 1);
    body.position.y = 0; body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    arms[0].rotation.set(0, 0, -0.45); arms[1].rotation.set(0, 0, 0.45);
    legs.forEach(l => l.rotation.set(0, 0, 0));
    if (p.sit) { legs.forEach(l => l.rotation.x = -1.45); body.position.y = -0.05; }
    if (p.lying) { body.rotation.x = -Math.PI / 2 + 0.1; body.position.set(0, 0.32, 0); }
    if (p.walk) {
      const ph = t * p.walk * Math.PI * 2;
      legs[0].rotation.x = Math.sin(ph) * 0.5; legs[1].rotation.x = -Math.sin(ph) * 0.5;
      body.rotation.z = Math.sin(ph) * 0.12; body.position.y = Math.abs(Math.sin(ph)) * 0.05;
      arms[0].rotation.x = -Math.sin(ph) * 0.4; arms[1].rotation.x = Math.sin(ph) * 0.4;
      body.scale.y = 1 - Math.abs(Math.cos(ph)) * 0.04; body.scale.x = 1 + Math.abs(Math.cos(ph)) * 0.03;
    }
    if (p.reach !== undefined) { arms[0].rotation.x = -1.6 * p.reach; arms[0].rotation.z = -0.2; }
    if (p.armsOpen) { const k = p.armsOpen; arms[0].rotation.z = -0.45 - k * 1.4; arms[1].rotation.z = 0.45 + k * 1.4; arms[0].rotation.x = arms[1].rotation.x = -0.5 * k; }
    if (p.hug) { const k = p.hug; arms[0].rotation.x = arms[1].rotation.x = -1.4 * k; arms[0].rotation.z = -0.45 + 0.5 * k; arms[1].rotation.z = 0.45 - 0.5 * k; }
    if (p.climb) { const ph = t * 3; arms[0].rotation.x = -2.6 + Math.sin(ph) * 0.4; arms[1].rotation.x = -2.6 - Math.sin(ph) * 0.4; legs[0].rotation.x = -0.6 + Math.sin(ph) * 0.4; legs[1].rotation.x = -0.6 - Math.sin(ph) * 0.4; body.rotation.x = -0.25; }
    if (p.tremble) { body.rotation.z += Math.sin(t * 38) * 0.04 * p.tremble; head.rotation.z = Math.sin(t * 31) * 0.05 * p.tremble; }
    if (p.lookUp) head.rotation.x = -p.lookUp;
    if (p.lookDown) head.rotation.x = p.lookDown;
    if (p.tilt) head.rotation.z = p.tilt;
    if (p.yaw) head.rotation.y = p.yaw;
    if (p.slump) { body.rotation.x = 0.25 * p.slump; head.rotation.x = 0.35 * p.slump; arms.forEach(a => a.rotation.z *= 0.3); }
    // ears wiggle when alive
    if (p.alive) { ears[0].ep.rotation.z = Math.sin(t * 5) * 0.12; }
    // eyes open amount (0 closed .. 1 open)
    const open = p.eyes === undefined ? 1 : p.eyes; N.lastEyes = open;
    const lid = clamp01(1 - open + (N.baseLid || 0) * open);
    lids.forEach(l => { l.rotation.x = lerp(-Math.PI / 2, Math.PI / 2, lid); l.visible = lid > 0.02; });
    shines.forEach(s => s.visible = open > 0.3);
    // magic
    const glow = p.starGlow || 0;
    starM.emissiveIntensity = glow * 2.2; starGlow.material.opacity = glow; starGlow.scale.setScalar(0.4 + glow * 0.8);
    const hg = p.heartGlow || 0;
    heartM.emissiveIntensity = hg * 0.5; heartGlow.material.opacity = hg * 0.32; heartGlow.scale.setScalar(0.3 + hg * 0.45);
  };
  N.name = 'Nino'; N.hero = true; g.userData.char = N;
  N.setState(state);
  N.pose({});
  return N;
}
