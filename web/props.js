import * as THREE from 'three';
import { mat, rng, lerp, clamp01, makeChar } from './base.js';
import { bx, cyl, woodMat } from './train.js';
import { glowSprite, makePuffs } from './env.js';

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ------------------------------------------------------------ clock & watch faces
export function clockFace(hh, mm, { cracks = 0, glow = false, roman = true } = {}) {
  return tex(512, 512, (g, W, H) => {
    const c = W / 2;
    g.fillStyle = '#f4ead2'; g.beginPath(); g.arc(c, c, 250, 0, 7); g.fill();
    const grd = g.createRadialGradient(c, c, 100, c, c, 250); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(90,60,20,0.35)');
    g.fillStyle = grd; g.beginPath(); g.arc(c, c, 250, 0, 7); g.fill();
    g.fillStyle = '#2a1e12'; g.font = 'bold 48px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const R = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 - Math.PI / 2;
      g.fillText(roman ? R[i] : String(i || 12), c + Math.cos(a) * 195, c + Math.sin(a) * 195);
    }
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; g.fillRect(c + Math.cos(a) * 232 - 2, c + Math.sin(a) * 232 - 2, 4, 4); }
    const hand = (ang, len, w, col) => { g.save(); g.translate(c, c); g.rotate(ang); g.fillStyle = col; g.beginPath(); g.moveTo(-w, 20); g.lineTo(0, -len); g.lineTo(w, 20); g.fill(); g.restore(); };
    hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, 120, 12, '#1a120a');
    hand(mm / 60 * Math.PI * 2, 185, 8, '#1a120a');
    g.fillStyle = '#b08a3a'; g.beginPath(); g.arc(c, c, 16, 0, 7); g.fill();
    if (cracks > 0) {
      const r = rng(5);
      g.strokeStyle = glow ? 'rgba(140,230,255,1)' : 'rgba(40,30,20,0.9)'; g.lineWidth = 5; g.shadowColor = '#6fe0ff'; g.shadowBlur = glow ? 18 : 0;
      for (let k = 0; k < 7; k++) {
        if (k / 7 > cracks) break;
        let x = c + (r() - 0.5) * 60, y = c + (r() - 0.5) * 60; g.beginPath(); g.moveTo(x, y);
        const a0 = r() * 6.28;
        for (let s = 0; s < 6; s++) { x += Math.cos(a0 + (r() - 0.5) * 1.2) * 40; y += Math.sin(a0 + (r() - 0.5) * 1.2) * 40; g.lineTo(x, y); }
        g.stroke();
      }
    }
  });
}

export function makeStationClock() {
  const g = new THREE.Group();
  const post = cyl(0.18, 0.22, 6, mat('#2a2a36')); post.position.y = 3; g.add(post);
  const head = new THREE.Group(); head.position.y = 6.6; g.add(head);
  const body = cyl(1.25, 1.25, 0.5, mat('#232634'), 32); body.rotation.x = Math.PI / 2; head.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.1, 8, 32), mat('#c9a24a')); rim.position.z = 0.27; head.add(rim);
  const faceM = new THREE.MeshLambertMaterial({ map: clockFace(23, 59), emissive: '#ffe8b0', emissiveIntensity: 0.25, emissiveMap: null });
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.12, 32), faceM); face.position.z = 0.26; head.add(face);
  const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -0.26; head.add(back);
  const gl = glowSprite('#ffe2a0', 5, 0.35); gl.position.z = 0.6; head.add(gl);
  g.userData = { head };
  return g;
}

export function makeWatch({ open = true } = {}) {
  const g = new THREE.Group();
  const gold = mat('#d6a73a', { emissive: '#4a3208', emissiveIntensity: 0.4 });
  const caseM = cyl(1, 1, 0.38, gold, 32); caseM.rotation.x = Math.PI / 2; g.add(caseM);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 32), gold); rim.position.z = 0.19; g.add(rim);
  const faceM = new THREE.MeshLambertMaterial({ map: clockFace(23, 59, { roman: true }) });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), faceM); face.position.z = 0.2; g.add(face);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.92, 24, 8, 0, Math.PI * 2, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.12 })); glass.rotation.x = Math.PI / 2; glass.position.z = -0.25; g.add(glass);
  const crown = cyl(0.14, 0.14, 0.3, gold, 12); crown.position.y = 1.15; g.add(crown);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 16), gold); ring.position.y = 1.42; g.add(ring);
  if (open) {
    const lid = new THREE.Group(); lid.position.set(-1, 0, 0.2); g.add(lid);
    const l = cyl(1, 1, 0.12, gold, 32); l.rotation.x = Math.PI / 2; l.position.set(-1, 0, 0); lid.add(l);
    lid.rotation.y = -2.2;
  }
  // chain
  for (let i = 0; i < 10; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 4, 8), gold); c.position.set(Math.sin(i * 0.4) * 0.6 + 0.2, 1.6 + i * 0.18, -0.1); c.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(c); }
  const glow = glowSprite('#6fd8ff', 6, 0); glow.position.z = 0.5; g.add(glow);
  g.userData = { faceM, glow };
  g.setGlow = (k) => { glow.material.opacity = k; glow.scale.setScalar(3 + k * 6); };
  g.setFace = (opts) => { faceM.map = clockFace(23, 59, opts); faceM.needsUpdate = true; };
  return g;
}

// ------------------------------------------------------------ station
export function makeStation({ night = true, sunrise = false } = {}) {
  const g = new THREE.Group(); // platform along x, track at z=0, platform at z = +4.6
  const stone = mat('#7a7586'), plank = woodMat('#5a4a3a', '#3a2e24', [6, 1]);
  const plat = bx(60, 1.2, 6, stone, 0.06); plat.position.set(0, 0.6, 5.6); g.add(plat);
  const edge = bx(60, 0.15, 0.6, mat('#d8c890')); edge.position.set(0, 1.25, 2.9); g.add(edge);
  const snow = bx(60, 0.12, 5.2, mat(sunrise ? '#fff4ea' : '#e4ecff')); snow.position.set(0, 1.28, 6.0); g.add(snow);
  // canopy
  for (let i = 0; i < 6; i++) {
    const x = -15 + i * 6;
    const p = bx(0.35, 5, 0.35, mat('#3a2e28'), 0.04); p.position.set(x, 3.6, 8.4); g.add(p);
    const br = bx(0.2, 0.2, 4.6, mat('#3a2e28')); br.position.set(x, 5.9, 6.2); br.rotation.x = -0.3; g.add(br);
  }
  const roof = bx(33, 0.35, 5.6, plank, 0.06); roof.position.set(-0.0, 6.3, 5.8); roof.rotation.x = -0.12; g.add(roof);
  const roofSnow = bx(33.2, 0.25, 5.4, mat(sunrise ? '#fff6ee' : '#eef3ff')); roofSnow.position.set(0, 6.62, 5.8); roofSnow.rotation.x = -0.12; g.add(roofSnow);
  // broken boards on roof edge
  const r = rng(12);
  for (let i = 0; i < 8; i++) { const b = bx(1.2, 0.1, 0.4, plank); b.position.set(-14 + r() * 28, 6.0, 3.1); b.rotation.z = (r() - 0.5) * 0.6; g.add(b); }
  // station building
  const BX = 30; const bld = bx(14, 7, 7, mat('#8a8094'), 0.08); bld.position.set(BX, 4.7, 12.5); g.add(bld);
  const broof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 4, 4, 1), mat('#3a3448')); broof.rotation.y = Math.PI / 4; broof.scale.set(1, 1, 0.55); broof.position.set(BX, 10.2, 12.5); g.add(broof);
  const broofSnow = new THREE.Mesh(new THREE.ConeGeometry(10.6, 3.2, 4, 1), mat(sunrise ? '#fff6ee' : '#eef3ff')); broofSnow.rotation.y = Math.PI / 4; broofSnow.scale.set(1, 1, 0.55); broofSnow.position.set(BX, 10.7, 12.5); g.add(broofSnow);
  for (let i = 0; i < 4; i++) {
    const w = bx(1.6, 2.2, 0.2, i === 1 && night ? mat('#ffcf7a', { emissive: '#ff9a3a', emissiveIntensity: 0.4 }) : mat('#2a2630')); w.position.set(BX - 5.5 + i * 3.6, 5.2, 8.95); g.add(w);
    if (!(i === 1 && night)) { const bd = bx(1.9, 0.3, 0.25, plank); bd.position.set(BX - 5.5 + i * 3.6, 5.2, 9.05); bd.rotation.z = 0.5 * (i % 2 ? 1 : -1); g.add(bd); }
  }
  const signM = new THREE.MeshLambertMaterial({ map: tex(512, 128, (c, W, H) => { c.fillStyle = '#1d2a4a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d9b45a'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12); c.fillStyle = '#f0e2b8'; c.font = 'bold 62px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VALCROIX', W / 2, H / 2 + 4); }) });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), signM); sign.position.set(BX, 8.0, 8.95); g.add(sign);
  // lamps
  for (const x of [-20, -8, 8, 20]) {
    const p = cyl(0.12, 0.16, 5, mat('#2a2a36')); p.position.set(x, 3.7, 8.3); g.add(p);
    const head = bx(0.6, 0.7, 0.6, mat('#ffd58a', { emissive: '#ffaa44', emissiveIntensity: night || sunrise ? 1.0 : 0 }), 0.05); head.position.set(x, 6.4, 8.3); g.add(head);
    if (night) { const s = glowSprite('#ffc070', 4.5, 0.7); s.position.set(x, 6.4, 8.3); g.add(s); }
  }
  // benches
  for (const x of [-11, 11]) { const b = bx(3, 0.25, 1, plank, 0.04); b.position.set(x, 2.0, 8.0); g.add(b); const bb = bx(3, 1, 0.2, plank, 0.04); bb.position.set(x, 2.6, 8.5); g.add(bb); }
  const clock = makeStationClock(); clock.position.set(-12, 1.2, 4.2); g.add(clock);
  g.userData.clock = clock;
  return g;
}

// ------------------------------------------------------------ chalets / village
export function makeChalet({ w = 10, d = 9, floors = 2, wall = '#8a5a3a', lit = true, seed = 1, warm = '#ffc26a' } = {}) {
  const g = new THREE.Group();
  const r = rng(seed);
  const h = floors * 3.6;
  const stoneB = bx(w + 0.4, 2.4, d + 0.4, mat('#8d8a96'), 0.06); stoneB.position.y = 1.2; g.add(stoneB);
  const body = bx(w, h - 2.2, d, woodMat(wall, '#3a2416', [w / 6, (h - 2.2) / 4]), 0.08); body.position.y = 2.4 + (h - 2.2) / 2 - 0.1; g.add(body);
  // wide roof
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 2, 0); sh.lineTo(0, w * 0.42); sh.lineTo(w / 2 + 2, 0); sh.lineTo(-w / 2 - 2, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: d + 2.4, bevelEnabled: false });
  const roof = new THREE.Mesh(rg, mat('#4a3426')); roof.position.set(0, h + 0.2, -d / 2 - 1.2); roof.castShadow = true; g.add(roof);
  const snowS = new THREE.Shape(); snowS.moveTo(-w / 2 - 2.1, 0.3); snowS.lineTo(0, w * 0.42 + 0.45); snowS.lineTo(w / 2 + 2.1, 0.3); snowS.lineTo(w / 2 + 1.6, 0.0); snowS.lineTo(0, w * 0.42 + 0.1); snowS.lineTo(-w / 2 - 1.6, 0.0);
  const snow = new THREE.Mesh(new THREE.ExtrudeGeometry(snowS, { depth: d + 2.5, bevelEnabled: false }), mat('#f0f4ff')); snow.position.set(0, h + 0.25, -d / 2 - 1.25); g.add(snow);
  // balcony
  const bal = bx(w + 0.6, 0.3, 1.6, mat('#5a3a24'), 0.04); bal.position.set(0, 3.9 + 0.1, d / 2 + 0.8); g.add(bal);
  for (let i = 0; i <= Math.floor(w / 0.8); i++) { const p = bx(0.16, 1.1, 0.16, mat('#6a4a2e')); p.position.set(-w / 2 + i * 0.8, 4.65, d / 2 + 1.5); g.add(p); }
  const rail = bx(w + 0.6, 0.18, 0.2, mat('#5a3a24')); rail.position.set(0, 5.2, d / 2 + 1.5); g.add(rail);
  // windows
  const winOn = mat('#ffcf7a', { emissive: warm, emissiveIntensity: 1.2 }), winOff = mat('#2a3048');
  const cols = Math.max(2, Math.floor(w / 2.6));
  for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (i + 0.5) * w / cols, y = 1.7 + f * 3.4 + (f ? 0.6 : 0);
    if (f === 0 && i === Math.floor(cols / 2)) continue;
    const on = lit && r() < 0.8;
    const wi = bx(1.3, 1.5, 0.12, on ? winOn : winOff, 0.05); wi.position.set(x, y + 0.4, d / 2 + 0.06); g.add(wi);
    for (const s of [-1, 1]) { const sh2 = bx(0.55, 1.6, 0.12, mat('#2f5a3a'), 0.03); sh2.position.set(x + s * 0.95, y + 0.4, d / 2 + 0.08); g.add(sh2); }
    if (on) { const gl = glowSprite(warm, 3.5, 0.45); gl.position.set(x, y + 0.4, d / 2 + 0.6); g.add(gl); }
  }
  const dx = -w / 2 + (Math.floor(cols / 2) + 0.5) * w / cols;
  const door = bx(1.4, 2.2, 0.15, mat('#5a2e1a'), 0.04); door.position.set(dx, 1.1 + 0.2, d / 2 + 0.25); g.add(door);
  const chim = bx(1, 3, 1, mat('#7a6a6a'), 0.05); chim.position.set(w * 0.25, h + w * 0.3, -d * 0.1); g.add(chim);
  const smoke = makePuffs({ n: 18, color: '#c8cce0', opacity: 0.35, size: [1.5, 6], life: 5, emit: (s, a) => new THREE.Vector3(w * 0.25 + a * 4 + (s[0] - 0.5), h + w * 0.3 + 1.8 + a * 10, -d * 0.1 + (s[1] - 0.5)) });
  g.add(smoke); g.userData.smoke = smoke;
  return g;
}

// ------------------------------------------------------------ grandma's interior
export function photoTex({ sepia = true, who = 'gabriel' } = {}) {
  return tex(512, 640, (g, W, H) => {
    g.fillStyle = '#efe4c8'; g.fillRect(0, 0, W, H);
    const x0 = 30, y0 = 30, w = W - 60, h = H - 130;
    const grd = g.createLinearGradient(0, y0, 0, y0 + h); grd.addColorStop(0, '#9a8a6a'); grd.addColorStop(1, '#5a4a36');
    g.fillStyle = grd; g.fillRect(x0, y0, w, h);
    // mountains
    g.fillStyle = '#7a6c56'; g.beginPath(); g.moveTo(x0, y0 + h * 0.5); g.lineTo(x0 + w * 0.25, y0 + h * 0.18); g.lineTo(x0 + w * 0.5, y0 + h * 0.42); g.lineTo(x0 + w * 0.75, y0 + h * 0.12); g.lineTo(x0 + w, y0 + h * 0.45); g.lineTo(x0 + w, y0 + h); g.lineTo(x0, y0 + h); g.fill();
    // locomotive
    g.fillStyle = '#2e2a24'; g.fillRect(x0 + 20, y0 + h * 0.48, w * 0.62, h * 0.3);
    g.beginPath(); g.arc(x0 + 20 + w * 0.62, y0 + h * 0.63, h * 0.15, -Math.PI / 2, Math.PI / 2); g.fill();
    g.fillRect(x0 + 40, y0 + h * 0.34, 60, h * 0.16); g.fillRect(x0 + w * 0.5, y0 + h * 0.36, 26, h * 0.14);
    g.fillStyle = '#c9b48a'; g.beginPath(); g.arc(x0 + w * 0.68, y0 + h * 0.56, 12, 0, 7); g.fill();
    g.fillStyle = '#1e1a16'; for (const xx of [0.15, 0.3, 0.45]) { g.beginPath(); g.arc(x0 + w * xx + 20, y0 + h * 0.8, 26, 0, 7); g.fill(); }
    // blocky conductor in front
    const cx = x0 + w * 0.72, cy = y0 + h * 0.98;
    g.fillStyle = '#3a3428'; g.fillRect(cx - 40, cy - 190, 80, 110); // body
    g.fillStyle = '#c9b496'; g.fillRect(cx - 34, cy - 262, 68, 68); // head
    g.fillStyle = '#2a2620'; g.fillRect(cx - 38, cy - 282, 76, 22); g.fillRect(cx - 30, cy - 262, 60, 6);
    g.fillStyle = '#1a1612'; g.fillRect(cx - 18, cy - 236, 8, 10); g.fillRect(cx + 10, cy - 236, 8, 10);
    g.fillStyle = '#8a8478'; g.fillRect(cx - 20, cy - 214, 40, 8);
    g.fillStyle = '#3a3428'; g.fillRect(cx - 34, cy - 80, 28, 80); g.fillRect(cx + 6, cy - 80, 28, 80);
    // grain
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`; g.fillRect(x0 + Math.random() * w, y0 + Math.random() * h, 2, 2); }
    const v = g.createRadialGradient(W / 2, y0 + h / 2, 80, W / 2, y0 + h / 2, W * 0.7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,20,0,0.5)'); g.fillStyle = v; g.fillRect(x0, y0, w, h);
    g.fillStyle = '#4a3a24'; g.font = 'italic 34px serif'; g.textAlign = 'center'; g.fillText('Gabriel — 1996', W / 2, H - 50);
  });
}

export function makeInterior() {
  const g = new THREE.Group();
  const wall = woodMat('#8a5a36', '#5a3a20', [4, 2]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), woodMat('#6a4026', '#4a2a16', [6, 6])); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(24, 9), wall); back.position.set(0, 4.5, -8); back.receiveShadow = true; g.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), wall); left.rotation.y = Math.PI / 2; left.position.set(-12, 4.5, 1); g.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), wall); right.rotation.y = -Math.PI / 2; right.position.set(12, 4.5, 1); g.add(right);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), mat('#4a3020')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 9; g.add(ceil);
  for (let i = 0; i < 5; i++) { const b = bx(24, 0.5, 0.6, mat('#3a2414')); b.position.set(0, 8.7, -7 + i * 4); g.add(b); }
  // fireplace
  const fp = new THREE.Group(); fp.position.set(-5, 0, -7.4); g.add(fp);
  const st = mat('#8a8494');
  const base = bx(6, 0.6, 2, st, 0.05); base.position.y = 0.3; fp.add(base);
  for (const s of [-1, 1]) { const c = bx(1.2, 4, 1.6, st, 0.05); c.position.set(s * 2.4, 2.6, 0); fp.add(c); }
  const lintel = bx(6, 1, 1.8, st, 0.05); lintel.position.y = 5.1; fp.add(lintel);
  const mantel = bx(6.8, 0.35, 2.2, mat('#5a3a24'), 0.04); mantel.position.y = 5.75; fp.add(mantel);
  const chim = bx(4, 3.4, 1.4, st, 0.05); chim.position.set(0, 7.5, -0.2); fp.add(chim);
  const hole = bx(3.6, 3.6, 0.2, mat('#140a08')); hole.position.set(0, 2.6, -0.6); fp.add(hole);
  for (let i = 0; i < 3; i++) { const lg = cyl(0.25, 0.25, 2.4, mat('#4a2a18'), 8); lg.rotation.z = Math.PI / 2; lg.rotation.y = (i - 1) * 0.4; lg.position.set(0, 0.9, -0.1 + i * 0.15); fp.add(lg); }
  const flames = [];
  for (let i = 0; i < 7; i++) { const f = glowSprite(i % 2 ? '#ff7a1a' : '#ffc04a', 1.6, 0.9); f.position.set(-1 + i * 0.33, 1.6, 0.1); fp.add(f); flames.push(f); }
  const fireLight = new THREE.PointLight('#ff9a4a', 30, 22, 1.6); fireLight.position.set(0, 2.2, 1.6); fp.add(fireLight);
  // photos on mantel & wall
  const pm = new THREE.MeshLambertMaterial({ map: photoTex() });
  const frameM = mat('#c9a24a');
  const photo = new THREE.Group(); photo.position.set(-5, 6.85, -6.55); g.add(photo);
  const fr = bx(1.5, 1.85, 0.12, frameM, 0.03); photo.add(fr);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.56), pm); pic.position.z = 0.07; photo.add(pic);
  photo.rotation.x = -0.12;
  const others = [];
  const r = rng(8);
  for (let i = 0; i < 9; i++) {
    const pg = new THREE.Group(); pg.position.set(2 + (i % 3) * 2.6 + r() * 0.4, 3.2 + Math.floor(i / 3) * 1.9 + r() * 0.2, -7.92);
    const f2 = bx(1.6 + r() * 0.4, 1.3 + r() * 0.4, 0.08, i % 2 ? mat('#5a3a24') : frameM, 0.03); pg.add(f2);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), new THREE.MeshLambertMaterial({ map: photoTex(), color: '#ffffff' })); p2.position.z = 0.05; pg.add(p2);
    g.add(pg); others.push(pg);
  }
  // window with snow
  const win = new THREE.Group(); win.position.set(11.9, 4.4, -1); win.rotation.y = -Math.PI / 2; g.add(win);
  const wf = bx(4.4, 3.6, 0.3, mat('#4a2e1a'), 0.04); win.add(wf);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3), new THREE.MeshBasicMaterial({ color: '#1d2a56' })); glass.position.z = 0.16; win.add(glass);
  const mull = bx(0.15, 3.0, 0.32, mat('#4a2e1a')); win.add(mull); const mull2 = bx(3.8, 0.15, 0.32, mat('#4a2e1a')); win.add(mull2);
  // furniture
  const arm = new THREE.Group(); arm.position.set(-1.0, 0, -3.5); arm.rotation.y = 0.5; g.add(arm);
  const seat = bx(2.4, 1.0, 2.2, mat('#7a2a2a'), 0.05); seat.position.y = 1.2; arm.add(seat);
  const backr = bx(2.4, 2.4, 0.6, mat('#7a2a2a'), 0.05); backr.position.set(0, 2.4, -0.8); arm.add(backr);
  for (const s of [-1, 1]) { const a = bx(0.5, 1.4, 2.2, mat('#6a2222'), 0.04); a.position.set(s * 1.3, 1.6, 0); arm.add(a); }
  const table = new THREE.Group(); table.position.set(3.0, 0, -1.0); g.add(table);
  const top = cyl(1.6, 1.6, 0.2, mat('#5a3a24'), 20); top.position.y = 2.4; table.add(top);
  const leg = cyl(0.2, 0.3, 2.4, mat('#4a2a18'), 8); leg.position.y = 1.2; table.add(leg);
  const lamp = cyl(0.5, 0.7, 0.8, mat('#ffd58a', { emissive: '#ffb050', emissiveIntensity: 1 })); lamp.position.set(-0.8, 3.4, -0.4); table.add(lamp);
  const lampL = new THREE.PointLight('#ffc070', 12, 14, 1.6); lampL.position.set(-0.8, 3.6, -0.4); table.add(lampL);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(4, 32), mat('#8a2a3a')); rug.rotation.x = -Math.PI / 2; rug.position.set(0.5, 0.02, -1.5); g.add(rug);
  // box (coffret)
  const coffret = new THREE.Group(); coffret.position.set(2.4, 2.5, -0.6); table.add(coffret); coffret.position.set(-0.2, 2.5, 0.3);
  const cb = bx(1.0, 0.5, 0.7, woodMat('#5a2a14', '#3a1a0a', [1, 1]), 0.03); cb.position.y = 0.25; coffret.add(cb);
  const lidP = new THREE.Group(); lidP.position.set(0, 0.5, -0.35); coffret.add(lidP);
  const lid = bx(1.04, 0.14, 0.74, woodMat('#6a321a', '#3a1a0a', [1, 1]), 0.03); lid.position.set(0, 0.07, 0.35); lidP.add(lid);
  const velvet = bx(0.9, 0.05, 0.6, mat('#7a1a2a')); velvet.position.y = 0.46; coffret.add(velvet);
  const shelf = bx(6, 0.25, 1, mat('#5a3a24'), 0.04); shelf.position.set(8, 2.7, -7.4); g.add(shelf);
  g.userData = { flames, fireLight, photo, coffret, lidP, table, win };
  g.update = (t) => {
    flames.forEach((f, i) => { const k = 0.7 + Math.sin(t * 13 + i * 2.1) * 0.2 + Math.sin(t * 7.3 + i) * 0.15; f.scale.set(1.4 * k, 2.2 * k, 1); f.position.y = 1.5 + k * 0.4; });
    fireLight.intensity = 26 + Math.sin(t * 17) * 4 + Math.sin(t * 7) * 3;
  };
  return g;
}

// ------------------------------------------------------------ carriage interior
export function makeCarInterior({ outside = '#6fd3d6', lampsOn = true } = {}) {
  const g = new THREE.Group(); // aisle along z, width 7 (x -3.5..3.5), height 6
  const L = 30;
  const panel = woodMat('#6a2e18', '#4a1e0c', [8, 2]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.4, L), new THREE.MeshLambertMaterial({ map: (() => { const t = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#5a1a22'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#c9a24a'; x.fillRect(0, 0, 4, 256); x.fillRect(60, 0, 4, 256); x.fillStyle = '#7a2632'; for (let y = 0; y < 256; y += 32) x.fillRect(10, y + 6, 44, 20); return c; })()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 8); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, L, 20, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: '#efe2c4', side: THREE.BackSide }));
  ceil.rotation.x = Math.PI / 2; ceil.rotation.y = 0; ceil.scale.set(1, 1, 0.35); ceil.position.y = 5.6; g.add(ceil);
  const lowerM = woodMat('#5a2412', '#3a1408', [8, 1]);
  const outM = new THREE.MeshBasicMaterial({ color: outside, fog: false });
  const parts = { seats: [], tables: [], lamps: [] };
  for (const s of [-1, 1]) {
    const lower = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.2), lowerM); lower.position.set(s * 3.7, 1.1, 0); lower.rotation.y = -s * Math.PI / 2; g.add(lower);
    const upper = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.2), panel); upper.position.set(s * 3.7, 4.9, 0); upper.rotation.y = -s * Math.PI / 2; g.add(upper);
    // windows: outside view + pillars
    const outside3 = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.2), outM); outside3.position.set(s * 3.95, 3.3, 0); outside3.rotation.y = -s * Math.PI / 2; g.add(outside3);
    for (let i = 0; i <= 10; i++) {
      const z = -L / 2 + i * (L / 10);
      const p = bx(0.3, 2.3, 0.6, panel, 0.02); p.position.set(s * 3.72, 3.3, z); g.add(p);
      const cu = bx(0.15, 2.3, 0.45, mat('#9a1626'), 0.02); cu.position.set(s * 3.55, 3.3, z + 0.55); g.add(cu);
      const cu2 = bx(0.15, 2.3, 0.45, mat('#9a1626'), 0.02); cu2.position.set(s * 3.55, 3.3, z - 0.55); g.add(cu2);
    }
    const trim = bx(0.1, 0.12, L, mat('#d6a73a')); trim.position.set(s * 3.6, 2.2, 0); g.add(trim);
    const trim2 = bx(0.1, 0.12, L, mat('#d6a73a')); trim2.position.set(s * 3.6, 4.4, 0); g.add(trim2);
    // luggage rack
    const rack = bx(1.0, 0.1, L, mat('#c9a24a')); rack.position.set(s * 3.1, 5.0, 0); g.add(rack);
    const r = rng(s > 0 ? 3 : 4);
    for (let i = 0; i < 9; i++) { const b = bx(0.9 + r() * 0.5, 0.6 + r() * 0.4, 1.2 + r() * 0.8, mat(['#6a3a22', '#2a4a6a', '#7a2a2a', '#4a5a3a'][i % 4]), 0.03); b.position.set(s * 3.1, 5.4, -13 + i * 3.1); g.add(b); }
    // seats + tables in bays every 6 m
    for (let i = 0; i < 5; i++) {
      const z0 = -12 + i * 6;
      for (const dz of [-1.9, 1.9]) {
        const seat = new THREE.Group(); seat.position.set(s * 2.4, 0, z0 + dz); seat.rotation.y = dz < 0 ? 0 : Math.PI; g.add(seat);
        const sb = bx(2.2, 1.0, 1.4, mat('#a3162a'), 0.04); sb.position.y = 1.3; seat.add(sb);
        const bk = bx(2.2, 2.4, 0.4, mat('#a3162a'), 0.04); bk.position.set(0, 2.6, -0.7); seat.add(bk);
        const pip = bx(2.25, 0.12, 0.45, mat('#d6a73a')); pip.position.set(0, 3.85, -0.7); seat.add(pip);
        parts.seats.push(seat);
      }
      const tbl = new THREE.Group(); tbl.position.set(s * 2.6, 0, z0); g.add(tbl);
      const top = bx(1.8, 0.15, 1.6, mat('#efe6d6'), 0.03); top.position.y = 2.3; tbl.add(top);
      const leg = bx(0.2, 2.2, 0.2, mat('#3a2414')); leg.position.y = 1.15; tbl.add(leg);
      const lamp = cyl(0.25, 0.35, 0.5, mat('#ffd58a', { emissive: '#ffb050', emissiveIntensity: lampsOn ? 1.2 : 0.2 })); lamp.position.set(s * 0.5, 2.7, 0); tbl.add(lamp);
      const ls = glowSprite('#ffc070', 2.2, lampsOn ? 0.6 : 0.1); ls.position.set(s * 0.5, 2.9, 0); tbl.add(ls);
      parts.tables.push(tbl); parts.lamps.push(lamp);
    }
  }
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight('#ffcf8a', 10, 12, 1.5); l.position.set(0, 5.0, -12 + i * 6); g.add(l); const s2 = glowSprite('#ffe0a8', 1.6, 0.8); s2.position.copy(l.position); g.add(s2); const sh = cyl(0.4, 0.2, 0.3, mat('#d6a73a')); sh.position.set(0, 5.3, -12 + i * 6); g.add(sh); }
  // end wall with door + clock
  for (const z of [-L / 2, L / 2]) {
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 6), panel); ew.position.set(0, 3, z); ew.rotation.y = z > 0 ? Math.PI : 0; g.add(ew);
  }
  const endDoor = new THREE.Group(); endDoor.position.set(0, 0, -L / 2 + 0.05); g.add(endDoor);
  const ed = bx(2.2, 4.4, 0.2, woodMat('#4a1e0c', '#2a0e04', [1, 2]), 0.04); ed.position.y = 2.2; endDoor.add(ed);
  const edw = bx(1.2, 1.4, 0.24, mat('#ffe8b8', { emissive: '#ffd080', emissiveIntensity: 0.8 })); edw.position.y = 3.2; endDoor.add(edw);
  const ck = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshLambertMaterial({ map: clockFace(23, 59) })); ck.position.set(2.4, 4.6, -L / 2 + 0.06); g.add(ck);
  g.userData = parts;
  return g;
}

// ------------------------------------------------------------ cab interior
export function gaugeTex(val = 0.6, red = false) {
  return tex(256, 256, (g, W, H) => {
    g.fillStyle = '#f2e6c8'; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
    g.strokeStyle = '#2a1e12'; g.lineWidth = 6; g.stroke();
    g.strokeStyle = '#c0302a'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 96, Math.PI * 0.25, Math.PI * 0.6); g.stroke();
    for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5; g.lineWidth = 4; g.strokeStyle = '#2a1e12'; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); g.stroke(); }
    const a = Math.PI * 0.75 + val * Math.PI * 1.5; g.strokeStyle = red ? '#c0302a' : '#1a120a'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); g.stroke();
    g.fillStyle = '#b08a3a'; g.beginPath(); g.arc(128, 128, 12, 0, 7); g.fill();
  });
}

export function makeCab({ redAlert = false } = {}) {
  const g = new THREE.Group(); // driver faces +z (front window), backhead at z=+2.5
  const navy = mat('#16235a');
  const floor = bx(8, 0.3, 9, woodMat('#4a3020', '#2a1a10', [3, 3])); floor.position.y = -0.15; g.add(floor);
  const left = bx(0.3, 6, 9, navy); left.position.set(-4, 3, 0); g.add(left);
  const right = bx(0.3, 6, 9, navy); right.position.set(4, 3, 0); g.add(right);
  const roof = bx(8.4, 0.3, 9.4, mat('#0d1430')); roof.position.y = 6.1; g.add(roof);
  // backhead (boiler end)
  const bh = cyl(2.6, 2.6, 0.6, mat('#2a2e3a'), 28); bh.rotation.x = Math.PI / 2; bh.position.set(0, 3.0, 4.2); g.add(bh);
  const fire = bx(1.6, 1.2, 0.3, mat('#ff7a2a', { emissive: '#ff5a10', emissiveIntensity: 1.5 }), 0.04); fire.position.set(0, 1.4, 3.85); g.add(fire);
  const fireGlow = glowSprite('#ff7a2a', 5, 0.7); fireGlow.position.set(0, 1.4, 3.4); g.add(fireGlow);
  const fl = new THREE.PointLight('#ff8a3a', 25, 12, 1.6); fl.position.set(0, 1.6, 2.6); g.add(fl);
  const gauges = [];
  for (const [x, y, v] of [[-1.2, 4.4, 0.55], [0, 4.9, 0.7], [1.2, 4.4, 0.4], [-1.8, 3.2, 0.3], [1.8, 3.2, 0.62]]) {
    const gm = new THREE.MeshLambertMaterial({ map: gaugeTex(v), emissive: '#ffe8b0', emissiveIntensity: 0.25 });
    const gg = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), gm); gg.position.set(x, y, 3.85); gg.rotation.y = Math.PI; g.add(gg);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 6, 24), mat('#d6a73a')); rim.position.copy(gg.position); rim.position.z -= 0.02; g.add(rim);
    gauges.push(gm);
  }
  for (const [x, y] of [[-2.2, 2.2], [2.2, 2.4], [0.6, 2.6]]) { const lv = bx(0.15, 1.6, 0.15, mat('#c9a24a')); lv.position.set(x, y, 3.4); lv.rotation.x = 0.5; g.add(lv); const k = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mat('#b5242c')); k.position.set(x, y + 0.75, 3.0); g.add(k); }
  const pipes = cyl(0.12, 0.12, 5, mat('#d6a73a'), 8); pipes.rotation.z = Math.PI / 2; pipes.position.set(0, 5.6, 3.9); g.add(pipes);
  // side windows (outside glow)
  for (const s of [-1, 1]) { const w = bx(0.1, 1.8, 2.4, new THREE.MeshBasicMaterial({ color: '#6fd3d6' })); w.position.set(s * 3.84, 4.0, 0.5); g.add(w); }
  // rear door (luminous) for the reveal
  for (const s of [-1, 1]) { const p = bx(2.6, 5.4, 0.3, mat('#0d1430')); p.position.set(s * 2.7, 2.7, -4.4); g.add(p); } const lint = bx(8, 0.8, 0.3, mat('#0d1430')); lint.position.set(0, 5.6, -4.4); g.add(lint);
  const cabL = new THREE.PointLight('#ffd8a0', 14, 14, 1.4); cabL.position.set(0, 5.4, -1.0); g.add(cabL);
  const alarm = new THREE.PointLight('#ff2a1a', redAlert ? 18 : 0, 14, 1.6); alarm.position.set(0, 5.4, 0); g.add(alarm);
  const alarmS = glowSprite('#ff3a2a', 2.5, redAlert ? 0.9 : 0); alarmS.position.set(0, 5.7, 2.5); g.add(alarmS);
  g.userData = { gauges, alarm, alarmS, fire, fireGlow, fl };
  g.update = (t, alert = 0) => {
    fl.intensity = 22 + Math.sin(t * 11) * 4; fireGlow.material.opacity = 0.6 + Math.sin(t * 9) * 0.15;
    const blink = alert * (Math.sin(t * 8) > 0 ? 1 : 0.25);
    alarm.intensity = 20 * blink; alarmS.material.opacity = blink;
  };
  return g;
}

// ------------------------------------------------------------ bridges, tunnel, switch
export function makeTrussBridge(len = 60, { broken = 0 } = {}) {
  const g = new THREE.Group(); // along +x from 0..len, deck at y=0
  const steel = mat('#4a3a3e'), dark = mat('#2a2226');
  const seg = 8; const n = Math.round(len / seg);
  const pieces = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group(); p.position.set(i * seg + seg / 2, 0, 0); g.add(p); pieces.push(p);
    const deck = bx(seg, 0.6, 5.2, dark, 0.05); deck.position.y = -0.3; p.add(deck);
    for (const s of [-1, 1]) {
      const top = bx(seg, 0.4, 0.4, steel, 0.04); top.position.set(0, 6, s * 2.7); p.add(top);
      const bot = bx(seg, 0.4, 0.4, steel, 0.04); bot.position.set(0, 0.2, s * 2.7); p.add(bot);
      const v = bx(0.35, 6, 0.35, steel, 0.03); v.position.set(-seg / 2, 3.1, s * 2.7); p.add(v);
      const dg = bx(0.3, 9.8, 0.3, steel, 0.03); dg.position.set(0, 3.1, s * 2.7); dg.rotation.z = (i % 2 ? 1 : -1) * 0.92; p.add(dg);
    }
    const tie = bx(0.3, 0.3, 5.8, steel); tie.position.set(0, 6, 0); p.add(tie);
    // rails
    for (const s of [-1.1, 1.1]) { const r = bx(seg, 0.2, 0.18, mat('#9aa0b0')); r.position.set(0, 0.5, s); p.add(r); }
  }
  // stone piers at ends and middle
  for (const x of [0, len]) { const pr = bx(6, 60, 7, mat('#7a7586'), 0.08); pr.position.set(x, -30.3, 0); g.add(pr); }
  g.userData = { pieces, seg };
  // break: remove middle pieces (they fall)
  g.setBroken = (k, t = 0) => {
    const mid = Math.floor(n / 2);
    pieces.forEach((p, i) => {
      const d = Math.abs(i - mid + 0.5);
      if (d < 1.6) {
        const f = clamp01(k - d * 0.08);
        p.position.y = -f * f * 90;
        p.rotation.x = f * (i % 2 ? 0.8 : -0.6); p.rotation.z = f * (i - mid) * 0.5;
        p.visible = f < 0.98;
      }
    });
  };
  return g;
}

export function makeTunnelPortal({ lit = false } = {}) {
  const g = new THREE.Group(); // faces +x? portal opening faces +z, track enters going -z
  const stone = mat('#6a6474');
  const w = 7.5, h = 8.5;
  for (const s of [-1, 1]) { const p = bx(2.4, h, 4, stone, 0.07); p.position.set(s * (w / 2 + 1.2), h / 2, 0); g.add(p); }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 1.2, 1.2, 8, 20, Math.PI), stone); arch.position.set(0, h, 0); arch.scale.z = 1.6; g.add(arch);
  const top = bx(w + 6, 5, 4, stone, 0.07); top.position.set(0, h + 4.6, 0); g.add(top);
  const keystone = bx(1.4, 1.8, 4.3, mat('#8a8494'), 0.05); keystone.position.set(0, h + w / 2 + 1.0, 0); g.add(keystone);
  const plate = bx(4, 1, 0.2, mat('#2a2a3a')); plate.position.set(0, h + 3.2, 2.1); g.add(plate);
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(w, h + w / 2), new THREE.MeshBasicMaterial({ color: lit ? '#ffffff' : '#08060c', fog: false }));
  inside.position.set(0, (h + w / 2) / 2, -1.6); g.add(inside);
  const glow = glowSprite('#fff3d0', 30, lit ? 1 : 0); glow.position.set(0, 5, 0); g.add(glow);
  g.userData = { inside, glow };
  g.setLight = (k) => { inside.material.color.set(k > 0 ? new THREE.Color('#08060c').lerp(new THREE.Color('#fff8e8'), k) : '#08060c'); glow.material.opacity = k; glow.scale.setScalar(10 + k * 40); };
  return g;
}

export function makeSwitchStand() {
  const g = new THREE.Group();
  const base = bx(1.6, 0.6, 1.2, mat('#2a2a30'), 0.05); base.position.y = 0.3; g.add(base);
  const post = cyl(0.12, 0.12, 2.2, mat('#3a3a44')); post.position.y = 1.6; g.add(post);
  const target = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), mat('#e8e2d0')); target.position.set(0, 2.8, 0.05); g.add(target);
  const tr = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.5, 20), mat('#c0302a')); tr.position.set(0, 2.8, 0.06); g.add(tr);
  const lever = new THREE.Group(); lever.position.set(0, 0.7, 0.4); g.add(lever);
  const arm = bx(0.2, 2.6, 0.2, mat('#b5242c'), 0.03); arm.position.y = 1.3; lever.add(arm);
  const grip = bx(0.25, 0.6, 0.25, mat('#e8e2d0')); grip.position.y = 2.6; lever.add(grip);
  const weight = bx(0.6, 0.5, 0.5, mat('#1a1a22')); weight.position.y = 0.4; lever.add(weight);
  lever.rotation.x = 0.7;
  g.userData = { lever };
  g.setLever = (k) => { lever.rotation.x = lerp(0.7, -0.7, k); };
  return g;
}

// ------------------------------------------------------------ nature
export function makeBird(color = '#2a2a3a') {
  const g = new THREE.Group();
  const b = bx(0.5, 0.4, 1.1, mat(color)); g.add(b);
  const h = bx(0.4, 0.4, 0.4, mat(color)); h.position.set(0, 0.2, 0.6); g.add(h);
  const beak = bx(0.12, 0.12, 0.3, mat('#ffb03a')); beak.position.set(0, 0.15, 0.9); g.add(beak);
  const wings = [];
  for (const s of [-1, 1]) { const wp = new THREE.Group(); wp.position.set(s * 0.25, 0.1, 0); g.add(wp); const w = bx(1.4, 0.08, 0.7, mat(color)); w.position.x = s * 0.7; wp.add(w); wings.push({ wp, s }); }
  g.setFlap = (a) => { for (const { wp, s } of wings) wp.rotation.z = s * a; };
  return g;
}

export function makeWaterfall({ height = 60, width = 14 } = {}) {
  const g = new THREE.Group();
  const t = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 128, 0); grd.addColorStop(0, 'rgba(220,250,255,0)'); grd.addColorStop(0.2, 'rgba(220,250,255,0.85)'); grd.addColorStop(0.8, 'rgba(220,250,255,0.85)'); grd.addColorStop(1, 'rgba(220,250,255,0)');
    x.fillStyle = grd; x.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`; x.fillRect(10 + Math.random() * 108, Math.random() * 512, 2 + Math.random() * 3, 20 + Math.random() * 60); }
    for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(120,200,220,0.35)'; x.fillRect(10 + Math.random() * 108, Math.random() * 512, 3, 40); }
    const tt = new THREE.CanvasTexture(c); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(1, 2); return tt;
  })();
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const sheets = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(width * (1 - i * 0.15), height, 1, 8), m.clone());
    const pos = p.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setZ(k, Math.pow((height / 2 - y) / height, 2) * 6 + i * 0.6); }
    p.position.set(0, height / 2, i * 0.4); g.add(p); sheets.push(p);
  }
  const mist = makePuffs({ n: 30, color: '#effcff', opacity: 0.5, size: [4, 14], life: 4, emit: (s, a) => new THREE.Vector3((s[0] - 0.5) * width * 1.4, a * 8, 7 + s[1] * 6) });
  g.add(mist);
  // frozen droplets
  const dropsG = new THREE.Group(); g.add(dropsG);
  const r = rng(3);
  for (let i = 0; i < 80; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.25 + r() * 0.3, 6, 5), new THREE.MeshBasicMaterial({ color: '#e8ffff', transparent: true, opacity: 0.85 })); d.position.set((r() - 0.5) * width * 1.3, r() * height, 5 + r() * 6); dropsG.add(d); }
  g.update = (t, flow = 0) => { sheets.forEach((p, i) => { p.material.map.offset.y = t * flow * (0.6 + i * 0.15); }); mist.update(t * Math.max(flow, 0.0001) + 1.0); dropsG.visible = flow < 0.5; };
  return g;
}

export function makeViaduct(curve, from, to, groundY) {
  const g = new THREE.Group();
  const stone = mat('#8f8a9a'), dark = mat('#6a6474');
  const L = curve.getLength() * (to - from);
  const n = Math.floor(L / 16);
  for (let i = 0; i <= n; i++) {
    const u = lerp(from, to, i / n);
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const gy = groundY(p.x, p.z);
    const h = p.y - gy + 2;
    if (h < 3) continue;
    const pier = bx(4.5, h, 6.5, stone, 0.08); pier.position.set(p.x, gy + h / 2 - 2, p.z); pier.lookAt(p.x + t.x, pier.position.y, p.z + t.z); g.add(pier);
    const cap = bx(5.5, 1, 7.5, dark, 0.05); cap.position.set(p.x, p.y - 1.4, p.z); cap.rotation.copy(pier.rotation); g.add(cap);
    if (i < n) {
      const u2 = lerp(from, to, (i + 0.5) / n); const q = curve.getPointAt(u2); const tq = curve.getTangentAt(u2);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.3, 6, 16, Math.PI), stone);
      arch.position.set(q.x, q.y - 7.5, q.z); arch.scale.set(1, 1.1, 2.4);
      arch.lookAt(q.x + tq.z, q.y - 7.5, q.z - tq.x); g.add(arch);
    }
  }
  // deck
  const pts = []; for (let i = 0; i <= 60; i++) pts.push(curve.getPointAt(lerp(from, to, i / 60)).clone().add(new THREE.Vector3(0, -0.6, 0)));
  const dc = new THREE.CatmullRomCurve3(pts);
  const shape = new THREE.Shape(); shape.moveTo(-3.6, -1.2); shape.lineTo(3.6, -1.2); shape.lineTo(3.6, 0.6); shape.lineTo(3.0, 0.6); shape.lineTo(3.0, -0.2); shape.lineTo(-3.0, -0.2); shape.lineTo(-3.0, 0.6); shape.lineTo(-3.6, 0.6);
  const deck = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { steps: 120, extrudePath: dc, bevelEnabled: false }), stone); deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
  return g;
}

// ------------------------------------------------------------ characters
export function addBackpack(ch, color = '#d8c59a') {
  const b = bx(0.9, 1.0, 0.45, mat(color), 0.04); b.position.set(0, 0.6, -0.5); ch.torso.add(b);
  const f = bx(0.7, 0.4, 0.15, mat('#c4ad7a'), 0.02); f.position.set(0, 0.35, -0.78); ch.torso.add(f);
  for (const s of [-1, 1]) { const st = bx(0.12, 1.1, 0.12, mat('#8a6a3a')); st.position.set(s * 0.32, 0.6, 0.3); ch.torso.add(st); }
}
export function addScarf(ch, color = '#d8c7a0') {
  const s = bx(1.15, 0.32, 0.7, mat(color), 0.04); s.position.set(0, 1.12, 0); ch.torso.add(s);
  const tail = bx(0.3, 0.9, 0.12, mat(color), 0.03); tail.position.set(0.25, 0.7, 0.34); ch.torso.add(tail);
}
export function addButtons(ch, color = '#e0b84a') {
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const b = bx(0.1, 0.1, 0.05, mat(color, { emissive: '#4a3208', emissiveIntensity: 0.4 })); b.position.set(s * 0.18, 0.95 - i * 0.3, 0.29); ch.torso.add(b); }
}
export function addJacketDetail(ch, inner = '#2a2a3a') {
  const zip = bx(0.08, 1.1, 0.05, mat('#c9c9d0')); zip.position.set(0, 0.6, 0.29); ch.torso.add(zip);
  const collar = bx(1.1, 0.25, 0.65, mat('#5a1018'), 0.03); collar.position.set(0, 1.1, 0); ch.torso.add(collar);
}

export function makeDog() {
  const g = new THREE.Group();
  const fur = mat('#d9a05a'), dark = mat('#8a5a2a'), white = mat('#f4ead8');
  const body = bx(0.9, 0.8, 1.8, fur, 0.05); body.position.y = 1.0; g.add(body);
  const chest = bx(0.7, 0.6, 0.3, white); chest.position.set(0, 0.95, 0.85); g.add(chest);
  const head = new THREE.Group(); head.position.set(0, 1.55, 1.05); g.add(head);
  const hb = bx(0.85, 0.8, 0.8, fur, 0.05); head.add(hb);
  const snout = bx(0.5, 0.35, 0.4, white, 0.03); snout.position.set(0, -0.15, 0.55); head.add(snout);
  const nose = bx(0.18, 0.14, 0.1, mat('#1a1010')); nose.position.set(0, -0.05, 0.78); head.add(nose);
  for (const s of [-1, 1]) { const e = bx(0.12, 0.16, 0.05, mat('#120808')); e.position.set(s * 0.22, 0.1, 0.42); head.add(e); const hl = bx(0.05, 0.05, 0.02, mat('#ffffff')); hl.position.set(s * 0.22 - 0.03, 0.14, 0.45); head.add(hl); const ear = bx(0.22, 0.45, 0.3, dark, 0.03); ear.position.set(s * 0.38, 0.35, -0.1); ear.rotation.z = s * 0.3; head.add(ear); }
  const tongue = bx(0.16, 0.08, 0.2, mat('#e86a7a')); tongue.position.set(0, -0.34, 0.62); head.add(tongue);
  const legs = [];
  for (const [x, z] of [[-0.3, 0.6], [0.3, 0.6], [-0.3, -0.6], [0.3, -0.6]]) { const lp = new THREE.Group(); lp.position.set(x, 0.75, z); g.add(lp); const l = bx(0.25, 0.75, 0.25, fur, 0.03); l.position.y = -0.37; lp.add(l); legs.push(lp); }
  const tail = new THREE.Group(); tail.position.set(0, 1.3, -0.9); g.add(tail); const tb = bx(0.18, 0.18, 0.7, fur, 0.03); tb.position.z = -0.3; tb.rotation.x = 0.6; tail.add(tb);
  g.setJump = (k) => { // k in 0..1 (0 ground, 0.5 apex)
    const air = Math.sin(clamp01(k) * Math.PI);
    g.position.y = air * 1.6; g.rotation.x = -0.35 * Math.cos(clamp01(k) * Math.PI);
    legs.forEach((l, i) => l.rotation.x = (i < 2 ? -1 : 1) * 0.9 * air);
    tail.rotation.x = 0.4 * air;
  };
  return g;
}

export function makeCup() {
  const g = new THREE.Group();
  const c = cyl(0.32, 0.26, 0.55, mat('#f4f0e8'), 16); g.add(c);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 12), mat('#f4f0e8')); h.position.set(0.36, 0, 0); g.add(h);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 4, 16), mat('#d6a73a')); band.rotation.x = Math.PI / 2; band.position.y = 0.18; g.add(band);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), mat('#7a3a14')); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.22; g.add(tea);
  const drops = [];
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.01, 8, 6), mat('#a0521c')); d.position.set(0.12 * Math.sin(i * 2), 0.4 + i * 0.11, 0.12 * Math.cos(i * 2)); g.add(d); drops.push(d); }
  const saucer = cyl(0.6, 0.5, 0.06, mat('#f4f0e8'), 20); saucer.position.y = -0.4; g.add(saucer);
  g.userData = { drops, saucer };
  return g;
}

export function makeRocks(n, seed = 2, color = '#5a545e') {
  const g = new THREE.Group(); const r = rng(seed); const list = [];
  for (let i = 0; i < n; i++) {
    const s = 0.8 + r() * 2.6;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), new THREE.MeshLambertMaterial({ color, flatShading: true }));
    m.castShadow = true; g.add(m); list.push({ m, seed: [r(), r(), r(), r()] });
  }
  g.userData.list = list; return g;
}
