// v4.1 knitted things and a face-moon (story.json props / creatures)
//   props: sock (giant knitted sock), yarn (continuous thread along a path, ends can follow entities),
//          needles (two knitting needles with a small swatch), yarnball (ball of wool)
//   creature: moon (sphere with craters and an expressive face, no limbs; moods: cold, happy, neutral…)
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sst = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
function rngS(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- knitted fabric texture: rows of V stitches, polka dots, white ribbed cuff band ----------
function knitCanvas({ color = '#d8262e', dots = '#f6f2ea', cuff = '#f6f2ea', cuffFrom = 0.86, cols = 48, rows = 120, seed = 3, dotsOn = true, aspect = 1, dotR = 2.3, dotGap = 9 }) {
  const W = 1024, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = rngS(seed);
  const cw = W / cols, rh = H / rows;
  const col = new THREE.Color(color), dot = new THREE.Color(dots), cf = new THREE.Color(cuff);
  // dot centres in stitch units (wrap around horizontally)
  const dc = [];
  // stitches are `aspect` times wider than tall in the world, so dots span aspect times more rows than columns (round, not flat)
  const vg = Math.round(dotGap * aspect * 0.9);
  if (dotsOn) for (let r = Math.round(dotR * aspect) + 1, i = 0; r < rows * cuffFrom - dotR * aspect - 1; r += vg, i++) for (let k = 0; k < cols; k += dotGap) dc.push([k + (i % 2) * dotGap / 2 + (R() - 0.5) * 0.6, r + (R() - 0.5)]);
  const inDot = (k, r) => dc.some(([x, y]) => { let dx = Math.abs(k - x); dx = Math.min(dx, cols - dx); const dy = (r - y) / aspect; return dx * dx + dy * dy < dotR * dotR; });
  g.fillStyle = '#' + col.clone().multiplyScalar(0.55).getHexString(); g.fillRect(0, 0, W, H);
  for (let r = 0; r < rows; r++) {
    const v = 1 - (r + 0.5) / rows;              // canvas y goes down; texture v goes up (v=1 at the cuff)
    const isCuff = (1 - v) < 1 - cuffFrom ? false : true;
    for (let k = 0; k < cols; k++) {
      const cuffRow = v > cuffFrom, rib = cuffRow && (k % 4 < 2);
      const base = cuffRow ? cf.clone().multiplyScalar(rib ? 1 : 0.86) : inDot(k, rows - 1 - r) ? dot : col;
      const x = k * cw, y = r * rh, jit = 0.92 + R() * 0.14;
      for (const side of [0, 1]) {   // a stitch = two leaning loops (V)
        g.save(); g.translate(x + cw * (side ? 0.72 : 0.28), y + rh * 0.5); g.rotate(side ? -0.5 : 0.5);
        const gr = g.createLinearGradient(-cw * 0.3, 0, cw * 0.3, 0);
        const cc = base.clone().multiplyScalar(jit);
        gr.addColorStop(0, '#' + cc.clone().multiplyScalar(0.72).getHexString()); gr.addColorStop(0.5, '#' + cc.clone().multiplyScalar(1.08).getHexString()); gr.addColorStop(1, '#' + cc.clone().multiplyScalar(0.8).getHexString());
        g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, cw * 0.3, rh * 0.72, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      void isCuff;
    }
  }
  // fuzz
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.06})`; g.fillRect(R() * W, R() * H, 1 + R() * 2, 1); }
  return c;
}
function bumpFrom(src) {
  const c = document.createElement('canvas'); c.width = src.width / 2; c.height = src.height / 2; const g = c.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.6)'; g.drawImage(src, 0, 0, c.width, c.height); return c;
}

// ---------- giant sock ----------
// spec: { height: 11, color, dots, cuff, seed }. Local frame: the foot points +x, the sole on y=0, the cuff opening on top.
// obj.userData.points: toe, cuff (local), cuffRadius. obj.userData.flex(t, speed, k): soft sway while it moves.
export function makeSock(spec = {}) {
  const H = spec.height ?? 11, Rr = H * 0.19, legL = H - Rr, footL = H * 0.5;
  const g = new THREE.Group(); g.userData.label = 'chaussette'; g.userData.soft = true;
  const N = 90, M = 40;
  // spine from the toe (s=0) to the cuff (s=1)
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(footL, Rr * 0.86, 0), new THREE.Vector3(footL * 0.55, Rr * 0.9, 0), new THREE.Vector3(footL * 0.12, Rr * 0.95, 0),
    new THREE.Vector3(-Rr * 0.15, Rr * 1.35, 0), new THREE.Vector3(-Rr * 0.18, Rr * 2.4, 0), new THREE.Vector3(-Rr * 0.05, legL * 0.62, 0), new THREE.Vector3(0.05 * Rr, H - 0.02, 0)], false, 'centripetal');
  const radius = s => {
    let r = s < 0.07 ? Math.sqrt(clamp(1 - Math.pow(1 - s / 0.07, 2))) * 0.97 + 0.03 : 0.94;
    r *= 1 + 0.07 * Math.exp(-Math.pow((s - 0.36) / 0.06, 2)) - 0.05 * Math.exp(-Math.pow((s - 0.5) / 0.07, 2)) + 0.03 * sst(0.9, 1, s);
    return r * Rr;
  };
  const frames = spine.computeFrenetFrames(N, false);
  const pos = new Float32Array((N + 1) * (M + 1) * 3), uv = new Float32Array((N + 1) * (M + 1) * 2), idx = [];
  const rest = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N, P = spine.getPointAt(s), Nn = frames.normals[i], B = frames.binormals[i], r = radius(s);
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // soft folds: a few wrinkles around the ankle and small irregularities
      const fold = 1 + 0.025 * Math.sin(a * 3 + s * 40) * sst(0.38, 0.55, s) * (1 - sst(0.55, 0.7, s)) + 0.012 * Math.sin(a * 7 + s * 23);
      const flat = s < 0.42 ? 0.88 : 1;            // the foot is a bit flatter than the leg
      const v = new THREE.Vector3().copy(P).addScaledVector(Nn, ca * r * fold * (Math.abs(Nn.y) > 0.5 ? flat : 1)).addScaledVector(B, sa * r * fold * (Math.abs(B.y) > 0.5 ? flat : 1));
      const k = (i * (M + 1) + j) * 3; pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
      uv[(i * (M + 1) + j) * 2] = j / M; uv[(i * (M + 1) + j) * 2 + 1] = s;
      rest.push(v.x, v.y, v.z);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const cols = 56, rows = 150, aspect = (2 * Math.PI * Rr * 0.94 / cols) / (spine.getLength() / rows);
  const cv = knitCanvas({ color: spec.color, dots: spec.dots, cuff: spec.cuff, seed: spec.seed ?? 3, cols, rows, aspect, dotR: 2.2, dotGap: 9 });
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.wrapS = THREE.RepeatWrapping;
  const bt = new THREE.CanvasTexture(bumpFrom(cv)); bt.wrapS = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tx, bumpMap: bt, bumpScale: 2.2, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.keepUV = true; mesh.userData.noDetail = true; mesh.userData.soft = true; mesh.userData.label = 'chaussette'; g.add(mesh);
  // thick rolled rim at the opening + dark inside
  const top = spine.getPointAt(1);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius(1), Rr * 0.07, 10, 48), new THREE.MeshStandardMaterial({ color: spec.cuff || '#f6f2ea', roughness: 1, bumpMap: bt, bumpScale: 1 }));
  rim.rotation.x = Math.PI / 2; rim.position.copy(top); rim.userData.label = 'chaussette'; rim.userData.soft = true; g.add(rim);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(radius(1) * 0.98, 40), new THREE.MeshLambertMaterial({ color: '#4a0e12' })); inner.rotation.x = -Math.PI / 2; inner.position.copy(top).add(new THREE.Vector3(0, -Rr * 0.9, 0)); inner.userData.qcIgnore = true; g.add(inner);
  g.userData.points = { toe: spine.getPointAt(0).add(new THREE.Vector3(Rr * 0.03, -Rr * 0.4, 0)), cuff: top.clone() };
  g.userData.cuffRadius = radius(1); g.userData.height = H;
  // soft deformation while moving: the foot lags and waves, the leg bends a little (depends only on t and speed)
  const arr = geo.attributes.position.array;
  g.userData.flex = (t, speed = 0, sway = 0) => {
    const amp = clamp(speed) * 0.12 + sway * 0.05;
    for (let i = 0; i <= N; i++) {
      const s = i / N, w = (1 - s) * (1 - s);           // the toe end moves most, the cuff least
      const dy = -amp * H * w * 0.6 + Math.sin(t * 2.2 - s * 5) * amp * Rr * 0.6 * w;
      const dz = Math.sin(t * 1.7 - s * 4) * amp * Rr * 1.2 * (1 - s * 0.7);
      for (let j = 0; j <= M; j++) { const k = (i * (M + 1) + j) * 3; arr[k] = rest[k]; arr[k + 1] = rest[k + 1] + dy; arr[k + 2] = rest[k + 2] + dz; }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  return g;
}

// ---------- yarn: a continuous thread through world points; ends may follow an entity point each frame ----------
export function makeYarn(spec = {}) {
  const g = new THREE.Group(); g.userData.label = 'fil'; g.userData.soft = true; g.userData.qcIgnore = true;
  const m = new THREE.MeshStandardMaterial({ color: spec.color || '#c8202a', roughness: 0.95 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.castShadow = true; mesh.userData.qcIgnore = true; mesh.userData.label = 'fil'; mesh.userData.noDetail = true; g.add(mesh);
  const pts = (spec.path || []).map(p => p.length > 2 ? new THREE.Vector3(...p) : new THREE.Vector3(p[0], 0.08, p[1]));
  g.userData.setEnds = (a, b) => {
    const P = [...(a ? [a] : []), ...pts, ...(b ? [b] : [])];
    if (P.length < 2) return;
    // a little sag between points that are high above the ground
    const Q = [];
    for (let i = 0; i < P.length - 1; i++) { Q.push(P[i]); const mid = P[i].clone().lerp(P[i + 1], 0.5); const L = P[i].distanceTo(P[i + 1]); if (mid.y > 0.4) mid.y -= Math.min(mid.y - 0.1, L * 0.04); Q.push(mid); }
    Q.push(P[P.length - 1]);
    const curve = new THREE.CatmullRomCurve3(Q, false, 'centripetal');
    const L = curve.getLength();
    mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, Math.min(900, Math.max(40, Math.round(L * 6))), spec.radius ?? 0.06, 6, false);
  };
  g.userData.setEnds(null, null);
  return g;
}

// ---------- needles with a small knitted swatch; userData.points.tip = where the thread arrives ----------
export function makeNeedles(spec = {}) {
  const g = new THREE.Group(); g.userData.label = 'aiguilles';
  const wm = new THREE.MeshStandardMaterial({ color: spec.color || '#d9b26a', roughness: 0.5, metalness: 0.2 });
  for (const s of [-1, 1]) {
    const n = new THREE.Group(); n.name = s < 0 ? 'aiguille_g' : 'aiguille_d';
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), wm); rod.rotation.z = Math.PI / 2; n.add(rod);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: '#c8202a' })); knob.position.x = s * 0.55; n.add(knob);
    n.position.set(0, 0, 0); n.rotation.y = s * 0.35; g.add(n);
  }
  const cv = knitCanvas({ color: spec.swatch || '#d8262e', dotsOn: true, cuffFrom: 2, cols: 12, rows: 12, seed: 7 });
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const sw = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.05), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 })); sw.position.set(0, -0.23, 0.03); sw.userData.keepUV = true; sw.userData.soft = true; g.add(sw);
  g.userData.points = { tip: new THREE.Vector3(0.1, -0.02, 0.05) };
  return g;
}

// ---------- ball of wool ----------
export function makeYarnBall(spec = {}, S) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); const R = rngS(spec.seed ?? 5);
  const col = new THREE.Color(spec.color || '#d8262e');
  x.fillStyle = '#' + col.clone().multiplyScalar(0.8).getHexString(); x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 260; i++) { x.strokeStyle = '#' + col.clone().multiplyScalar(0.7 + R() * 0.5).getHexString(); x.lineWidth = 2 + R() * 2; x.beginPath(); const y0 = R() * 128; x.moveTo(0, y0); x.bezierCurveTo(80, y0 + (R() - 0.5) * 60, 170, y0 + (R() - 0.5) * 60, 256, y0 + (R() - 0.5) * 30); x.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const r = spec.radius ?? 0.32;
  const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshStandardMaterial({ map: tx, roughness: 1 }));
  b.position.y = r; b.userData.keepUV = true; b.userData.soft = true;
  const g = new THREE.Group(); g.add(b); g.userData.label = 'pelote';
  if (spec.spin && S) (S.ticks = S.ticks || []).push(t => { b.rotation.x = t * spec.spin; b.rotation.z = Math.sin(t * 0.9) * 0.2; });
  return g;
}

// ---------- the Moon: sphere, craters, face; no arms, no legs ----------
function moonFace(mood, t = 0) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 512);
  const cold = mood === 'cold' || mood === 'scared' || mood === 'sad' || mood === 'worried';
  const happy = mood === 'happy' || mood === 'smile' || mood === 'amazed';
  const sleepy = mood === 'tired';
  // cheeks
  x.fillStyle = cold ? 'rgba(170,190,255,0.55)' : 'rgba(255,120,150,0.55)';
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 135, 300, 52, 34, 0, 0, Math.PI * 2); x.fill(); }
  x.lineCap = 'round'; x.strokeStyle = '#3a2a40'; x.fillStyle = '#2a2030';
  for (const s of [-1, 1]) {
    const ex = 256 + s * 92, ey = 225;
    if (happy || sleepy) { x.lineWidth = 16; x.beginPath(); if (happy) x.arc(ex, ey + 12, 34, Math.PI * 1.1, Math.PI * 1.9); else x.arc(ex, ey - 6, 34, Math.PI * 0.15, Math.PI * 0.85); x.stroke(); }
    else {
      x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(ex, ey, 34, 44, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 6; x.strokeStyle = '#3a2a40'; x.stroke();
      x.fillStyle = '#2a2030'; x.beginPath(); x.ellipse(ex + (cold ? 0 : 4), ey + (cold ? 8 : 4), 20, 26, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(ex - 7, ey - 6, 7, 0, Math.PI * 2); x.fill();
      // brows: worried when cold
      x.strokeStyle = '#3a2a40'; x.lineWidth = 10; x.beginPath();
      if (cold) { x.moveTo(ex - s * 38, ey - 58); x.lineTo(ex + s * 30, ey - 72); } else { x.moveTo(ex - 32, ey - 66); x.quadraticCurveTo(ex, ey - 80, ex + 32, ey - 66); }
      x.stroke();
    }
  }
  x.lineWidth = 12; x.strokeStyle = '#3a2a40';
  if (cold) { // chattering teeth: small zigzag mouth
    x.fillStyle = '#ffffff'; x.fillRect(196, 318, 120, 36); x.strokeRect(196, 318, 120, 36);
    x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 6; i++) x.lineTo(196 + i * 20, 336 + (i % 2 ? -10 : 10)); x.stroke();
  } else if (happy) { x.fillStyle = '#7a2a3a'; x.beginPath(); x.arc(256, 315, 62, 0.1 * Math.PI, 0.9 * Math.PI); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ff8aa0'; x.beginPath(); x.ellipse(256, 352, 26, 12, 0, 0, Math.PI * 2); x.fill(); }
  else { x.beginPath(); x.arc(256, 300, 46, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
function craterTex(seed = 2) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); const R = rngS(seed);
  x.fillStyle = '#f3ecd0'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '120,110,90' : '255,255,240'},${R() * 0.08})`; x.fillRect(R() * 1024, R() * 512, 2 + R() * 6, 2 + R() * 6); }
  for (let i = 0; i < 70; i++) {
    const cx = R() * 1024, cy = 40 + R() * 432, r = 6 + Math.pow(R(), 2) * 46;
    if (cx > 330 && cx < 700 && cy > 150 && cy < 380) continue;   // keep the face area smooth
    const gr = x.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
    gr.addColorStop(0, 'rgba(150,140,115,0.55)'); gr.addColorStop(0.8, 'rgba(185,175,150,0.4)'); gr.addColorStop(1, 'rgba(255,255,245,0.55)');
    x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
export function makeMoon(opts = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const r = 1;
  const tex = craterTex(opts.seed ?? 2), bump = craterTex((opts.seed ?? 2));
  const sm = new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 3, roughness: 0.95, emissive: new THREE.Color('#fff2c0'), emissiveIntensity: 0.35, emissiveMap: tex });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), sm); sphere.castShadow = false; sphere.userData.label = 'Lune'; sphere.userData.keepUV = true; sphere.userData.noDetail = true;
  sphere.position.y = r; body.add(sphere);
  // the face lives on a thin shell over the front (texture swapped with the mood)
  const faceM = new THREE.MeshBasicMaterial({ map: moonFace('neutral'), transparent: true, depthWrite: false, toneMapped: false });
  const faceShell = new THREE.Mesh(new THREE.SphereGeometry(r * 1.004, 48, 32, Math.PI * 0.5 - 0.95, 1.9, Math.PI * 0.5 - 0.95, 1.9), faceM);
  faceShell.position.y = r; faceShell.userData.qcIgnore = true; faceShell.userData.noDetail = true; body.add(faceShell);
  const glowC = document.createElement('canvas'); glowC.width = glowC.height = 128; const gx = glowC.getContext('2d'); const gg = gx.createRadialGradient(64, 64, 20, 64, 64, 64); gg.addColorStop(0, 'rgba(255,240,190,0.55)'); gg.addColorStop(1, 'rgba(255,240,190,0)'); gx.fillStyle = gg; gx.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glowC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(r * 4.2); glow.position.y = r; glow.userData.qcIgnore = true; body.add(glow);
  const light = new THREE.PointLight('#fff0c0', 0, 0, 0); light.position.set(0, r, r * 4);   // moonlight: no falloff, lights the whole village softly body.add(light);
  const size = opts.size ?? 1; root.scale.setScalar(size);
  const moon = {
    root, body, kind: 'moon', creature: true, D: { leg: 0, body: [r, r, r], biped: false }, eyeHeight: r, faceM, _last: '',
    pose(p = {}) {
      const t = p.t || 0, mood = p.mood || 'neutral';
      const cold = ['cold', 'scared', 'sad', 'worried'].includes(mood), happy = ['happy', 'smile', 'amazed', 'tired'].includes(mood);
      const key = mood; if (key !== this._last) { this._last = key; faceM.map = moonFace(mood); faceM.needsUpdate = true; }
      sm.color.set(cold ? '#c6d6ff' : happy ? '#fff4d0' : '#ffffff');
      sm.emissive.set(cold ? '#7a9aff' : happy ? '#ffd27a' : '#fff2c0'); sm.emissiveIntensity = cold ? 0.22 : happy ? 0.45 : 0.3;
      glow.material.color.set(cold ? '#9ab4ff' : '#fff0c0'); glow.material.opacity = cold ? 0.5 : happy ? 0.85 : 0.65;
      light.intensity = happy ? 1.8 : cold ? 0.5 : 0.8; light.color.set(cold ? '#a8c0ff' : '#ffd890');
      // shiver when cold, gentle sway otherwise; looks toward a point a little
      body.position.set(cold ? Math.sin(t * 46) * 0.035 : 0, cold ? Math.abs(Math.sin(t * 37)) * 0.02 : Math.sin(t * 1.3) * 0.03, 0);
      body.rotation.set(0, 0, cold ? Math.sin(t * 41) * 0.025 : Math.sin(t * 0.8) * 0.03);
      if (p.lookAt) { const lp = root.worldToLocal(p.lookAt.clone()); body.rotation.y = clamp(Math.atan2(lp.x, lp.z), -0.5, 0.5) * (p.lookAmount ?? 1) * 0.6; body.rotation.x = clamp(-Math.atan2(lp.y - r, Math.hypot(lp.x, lp.z)), -0.4, 0.4) * 0.5; }
      this._act = p.action || null;
    },
  };
  root.userData.creature = moon; root.userData.label = opts.name || 'Lune';
  return moon;
}
