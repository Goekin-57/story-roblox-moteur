import * as THREE from 'three';
import { surface } from './textures.js';
import { blockGeo, addOutline, OUTLINE_MAT } from './style.js';

// ---------------------------------------------------------------- helpers
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const R = rng(7);
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
export const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = t => Math.max(0, Math.min(1, t));

const OUTLINE = OUTLINE_MAT;
const matCache = {};
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache[key]) matCache[key] = new THREE.MeshLambertMaterial({ color, ...opts });
  return matCache[key];
}
function box(w, h, d, material, outline = 0) {
  const m = new THREE.Mesh(blockGeo(w, h, d), material);
  m.castShadow = true; m.receiveShadow = true;
  if (outline) addOutline(m, w, h, d, outline);
  return m;
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// ---------------------------------------------------------------- faces
const faceCache = {};
export function faceTex(skin, e) {
  const key = skin + JSON.stringify(e);
  if (faceCache[key]) return faceCache[key];
  const t = canvasTex(256, 256, (g, W, H) => {
    // rounded corners so the face decal never sticks out of the rounded head
    g.fillStyle = skin; g.beginPath(); g.roundRect(0, 0, W, H, 18); g.fill();
    const lx = (e.look?.[0] || 0) * 10, ly = (e.look?.[1] || 0) * 10;
    const eyeY = 118, ex = [80, 176];
    // blush
    if (e.blush !== false) {
      g.fillStyle = 'rgba(255,90,110,0.45)';
      for (const x of [56, 200]) { g.beginPath(); g.ellipse(x, 160, 22, 12, 0, 0, 7); g.fill(); }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [i, x] of ex.entries()) {
      const eye = e.eye || 'open';
      g.strokeStyle = '#2a1a1a'; g.fillStyle = '#2a1a1a'; g.lineWidth = 9;
      if (eye === 'closed') {
        // closed eyes: thick curved lid + 3 lashes so they never read as "no eyes"
        g.lineWidth = 12; g.beginPath(); g.moveTo(x - 24, eyeY + 2); g.quadraticCurveTo(x, eyeY + 20, x + 24, eyeY + 2); g.stroke();
        g.lineWidth = 6; for (const k of [-14, 0, 14]) { g.beginPath(); g.moveTo(x + k, eyeY + 11 + (k ? 0 : 3)); g.lineTo(x + k * 1.25, eyeY + 22 + (k ? 0 : 3)); g.stroke(); }
      } else if (eye === 'happy') {
        g.beginPath(); g.moveTo(x - 22, eyeY + 8); g.quadraticCurveTo(x, eyeY - 16, x + 22, eyeY + 8); g.stroke();
      } else {
        const big = eye === 'wide' ? 1.25 : eye === 'squint' ? 0.75 : 1;
        const rw = 24 * big, rh = (eye === 'squint' ? 16 : 30) * big;
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, eyeY, rw, rh, 0, 0, 7); g.fill();
        g.lineWidth = 5; g.stroke();
        g.fillStyle = '#3b2412'; g.beginPath(); g.ellipse(x + lx, eyeY + ly + 3, rw * 0.62, rh * 0.66, 0, 0, 7); g.fill();
        g.fillStyle = '#120806'; g.beginPath(); g.ellipse(x + lx, eyeY + ly + 4, rw * 0.32, rh * 0.36, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx - 6, eyeY + ly - 8, 7 * big, 0, 7); g.fill();
        g.beginPath(); g.arc(x + lx + 7, eyeY + ly + 9, 3.5 * big, 0, 7); g.fill();
        if (eye !== 'squint') { // lashes
          g.lineWidth = 5; g.beginPath();
          const s = i ? 1 : -1; g.moveTo(x + s * rw * 0.8, eyeY - rh * 0.6); g.lineTo(x + s * (rw + 8), eyeY - rh * 0.9); g.stroke();
        }
      }
      // brows
      const b = e.brow || 'neutral';
      g.lineWidth = 9; g.beginPath();
      const s = i ? 1 : -1;
      let y0 = eyeY - 46, y1 = eyeY - 46;
      if (b === 'up') { y0 -= 12; y1 -= 4; }
      if (b === 'angry') { y0 += 10; y1 -= 10; }
      if (b === 'worried') { y0 -= 12; y1 += 6; }
      // inner end y0, outer end y1
      g.moveTo(x - s * 8, y0); g.lineTo(x + s * 26, y1); g.stroke();
    }
    if (e.beard) {
      g.fillStyle = e.beard; g.globalAlpha = 0.45;
      for (let i = 0; i < 420; i++) { const a = Math.random() * Math.PI, rr = 0.8 + Math.random() * 0.2; const x = 128 - Math.cos(a) * 112 * rr, y = 150 + Math.sin(a) * 100 * rr; if (y > 160) g.fillRect(x, y, 5, 5); }
      g.globalAlpha = 0.6; g.fillRect(96, 170, 64, 9); g.globalAlpha = 1;
    }
    // mustache
    if (e.mustache) {
      g.fillStyle = e.mustache;
      g.beginPath(); g.ellipse(106, 178, 28, 12, -0.25, 0, 7); g.fill();
      g.beginPath(); g.ellipse(150, 178, 28, 12, 0.25, 0, 7); g.fill();
    }
    if (e.tears) {
      g.fillStyle = 'rgba(120,200,255,0.95)';
      for (const x of [62, 194]) { g.beginPath(); g.moveTo(x, 140); g.quadraticCurveTo(x - 10, 168, x, 176); g.quadraticCurveTo(x + 10, 168, x, 140); g.fill(); }
    }
    // mouth
    const m = e.mouth || 'smile', my = 196;
    g.lineWidth = 8; g.strokeStyle = '#2a1a1a'; g.fillStyle = '#5a1414';
    const filled = (path) => { g.beginPath(); path(); g.closePath(); g.fill(); g.stroke(); };
    if (m === 'smile') { g.beginPath(); g.moveTo(104, my - 4); g.quadraticCurveTo(128, my + 16, 152, my - 4); g.stroke(); }
    else if (m === 'flat') { g.beginPath(); g.moveTo(110, my + 2); g.lineTo(146, my + 2); g.stroke(); }
    else if (m === 'frown') { g.beginPath(); g.moveTo(108, my + 10); g.quadraticCurveTo(128, my - 8, 148, my + 10); g.stroke(); }
    else if (m === 'o') filled(() => g.ellipse(128, my + 4, 12, 15, 0, 0, 7));
    else if (m === 'talk') filled(() => g.ellipse(128, my + 2, 18, 11, 0, 0, 7));
    else if (m === 'scream') {
      filled(() => g.ellipse(128, my + 6, 26, 30, 0, 0, 7));
      g.fillStyle = '#ff7b8a'; g.beginPath(); g.ellipse(128, my + 24, 14, 8, 0, 0, 7); g.fill();
    } else if (m === 'bigsmile' || m === 'grin') {
      filled(() => { g.moveTo(96, my - 8); g.quadraticCurveTo(128, my + 38, 160, my - 8); g.lineTo(96, my - 8); });
      g.fillStyle = '#fff'; g.fillRect(104, my - 6, 48, 8);
      if (m === 'bigsmile') { g.fillStyle = '#ff7b8a'; g.beginPath(); g.ellipse(128, my + 14, 12, 6, 0, 0, 7); g.fill(); }
    } else if (m === 'wavy' || m === 'chatter') {
      g.fillStyle = '#fff'; g.beginPath(); g.rect(100, my - 8, 56, 18); g.fill(); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(100, my + 1);
      for (let k = 0; k <= 8; k++) g.lineTo(100 + k * 7, my + 1 + (k % 2 ? -5 : 5));
      g.stroke();
    }
  });
  faceCache[key] = t;
  return t;
}

// blend two poses: every joint is interpolated, the face switches at the middle
const _snap = [];
function poseBlend(ch, a, b, k) {
  k = Math.min(1, Math.max(0, k));
  if (k <= 0.001) return posePerso(ch, a);
  if (k >= 0.999) return posePerso(ch, b);
  // joints only: the root keeps the heading set by the caller (blending it could flip the yaw past 90°)
  const parts = [ch.torso, ch.neck, ...ch.arms, ...ch.legs];
  const rootY = ch.root.position.y;
  posePerso(ch, { ...a, _noFace: k >= 0.5 });
  _snap.length = 0;
  for (const o of parts) _snap.push([o.quaternion.clone(), o.position.y, o.scale.y]);
  const r0 = [ch.root.rotation.x, ch.root.rotation.z, ch.root.position.y];
  ch.root.position.y = rootY;
  posePerso(ch, { ...b, _noFace: k < 0.5 });
  parts.forEach((o, i) => {
    const [q, y, sy] = _snap[i];
    o.quaternion.copy(q).slerp(o.quaternion.clone(), k);
    o.position.y = y + (o.position.y - y) * k; o.scale.y = sy + (o.scale.y - sy) * k;
  });
  ch.root.rotation.x = r0[0] + (ch.root.rotation.x - r0[0]) * k; ch.root.rotation.z = r0[1] + (ch.root.rotation.z - r0[1]) * k;
  ch.root.position.y = r0[2] + (ch.root.position.y - r0[2]) * k;
}

function shade(hex, k) { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); }

// ---------------------------------------------------------------- character animation (v3)
// Moods: face + body attitude in one word. pose({ mood: 'scared' }). p.face still overrides the face.
export const MOODS = {
  neutral: { face: {} },
  happy: { face: { eye: 'happy', brow: 'up', mouth: 'bigsmile' }, bounce: 1 },
  smile: { face: { eye: 'open', brow: 'neutral', mouth: 'smile' } },
  sad: { face: { eye: 'open', brow: 'worried', mouth: 'frown', look: [0, 0.5] }, headDown: 0.28, slump: 1 },
  crying: { face: { eye: 'closed', brow: 'worried', mouth: 'frown', tears: true }, headDown: 0.3, slump: 1, sob: 1 },
  scared: { face: { eye: 'wide', brow: 'worried', mouth: 'o' }, tremble: 0.35, armsIn: 1 },
  terrified: { face: { eye: 'wide', brow: 'worried', mouth: 'scream' }, tremble: 0.7, armsIn: 1, lean: -0.1 },
  surprised: { face: { eye: 'wide', brow: 'up', mouth: 'o' }, lean: -0.08 },
  angry: { face: { eye: 'squint', brow: 'angry', mouth: 'frown' }, lean: 0.1, armsOut: 1 },
  furious: { face: { eye: 'squint', brow: 'angry', mouth: 'scream' }, lean: 0.16, armsOut: 1, tremble: 0.15 },
  worried: { face: { eye: 'open', brow: 'worried', mouth: 'flat' }, headDown: 0.08 },
  thinking: { face: { eye: 'squint', brow: 'up', mouth: 'flat', look: [0.6, -0.6] }, gesture: 'chin' },
  determined: { face: { eye: 'squint', brow: 'angry', mouth: 'flat' }, lean: 0.06 },
  tired: { face: { eye: 'squint', brow: 'neutral', mouth: 'flat' }, headDown: 0.15, tilt: 0.12, slump: 1 },
  suspicious: { face: { eye: 'squint', brow: 'angry', mouth: 'flat', look: [0.75, 0] }, tilt: -0.1 },
  amazed: { face: { eye: 'wide', brow: 'up', mouth: 'bigsmile' }, lean: -0.05 },
  cold: { face: { eye: 'squint', brow: 'worried', mouth: 'flat' }, tremble: 0.5, armsIn: 1, headDown: 0.06 },
};
// Gestures: pose({ gesture: 'scratch', gu: u }) with u going 0 -> 1 over the gesture (in, hold, out).
// Without gu the gesture is held. Names: point, wave, scratch, startle, shrug, facepalm, cover (hands on mouth),
// crossArms, hips, reach, nod, no, clap, hug, cheer, bow, sigh, lookAround, chin (thinking), knock, shush.
export const GESTURES = ['point', 'wave', 'scratch', 'startle', 'shrug', 'facepalm', 'cover', 'crossArms', 'hips', 'reach', 'nod', 'no', 'clap', 'hug', 'cheer', 'bow', 'sigh', 'lookAround', 'chin', 'knock', 'shush'];
const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const _v = new THREE.Vector3();
function posePerso(ch, p) {
  ch._act = p.action || (p.sit ? 'sit' : null);
  const { legs, arms, torso, neck, root, c } = ch;
  const t = p.t || 0, sd = c.seed || 0;
  legs.forEach(l => { l.rotation.set(0, 0, 0); });
  arms.forEach(a => { a.rotation.set(0, 0, 0); });
  torso.position.y = 1.2; torso.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); root.rotation.z = 0; root.rotation.x = 0;
  // undo last frame's lift only if the caller did not place the character again since
  if (ch._lift && root.position.y === ch._posAfter) root.position.y -= ch._lift;
  ch._lift = 0;
  const mood = MOODS[p.mood] || MOODS.neutral;
  torso.scale.y = 1 + Math.sin(t * 2.2 + sd) * 0.02 + (mood.sob ? Math.max(0, Math.sin(t * 7)) * 0.03 : 0);
  // ---- locomotion: p.walk / p.run = steps per second, or p.dist = distance walked (feet never slide)
  const freq = p.run || p.walk;
  if (freq || p.dist !== undefined) {
    const run = !!p.run;
    const ph = p.dist !== undefined ? p.dist / (run ? 3.6 : 2.8) * Math.PI * 2 : t * freq * Math.PI * 2;
    const sw = run ? 1.0 : 0.62, s = Math.sin(ph);
    legs[0].rotation.x = s * sw; legs[1].rotation.x = -s * sw;
    arms[0].rotation.x = -s * (run ? 1.1 : 0.7) - (run ? 0.5 : 0); arms[1].rotation.x = s * (run ? 1.1 : 0.7) - (run ? 0.5 : 0);
    arms[0].rotation.z = -0.07; arms[1].rotation.z = 0.07;
    torso.position.y = 1.2 + Math.abs(Math.cos(ph)) * (run ? 0.14 : 0.07);
    torso.rotation.y = s * (run ? 0.14 : 0.09);           // shoulders counter-rotate the hips
    torso.rotation.x = run ? 0.2 : 0.05;                  // leans into the walk
    torso.rotation.z = s * 0.025;
    neck.rotation.y = -s * 0.07;                          // head stays on target
    neck.rotation.x = -torso.rotation.x * 0.7 + Math.cos(ph * 2) * 0.025;
  } else if (!p.still) {
    // idle: weight shift, small head movements, relaxed arms
    torso.rotation.z = Math.sin(t * 0.6 + sd) * 0.015;
    neck.rotation.y = Math.sin(t * 0.37 + sd * 1.3) * 0.05;
    neck.rotation.x = Math.sin(t * 0.51 + sd * 2.1) * 0.025;
    arms[0].rotation.z = -0.08 + Math.sin(t * 1.7) * 0.03; arms[1].rotation.z = 0.08 - Math.sin(t * 1.7) * 0.03;
  }
  // ---- mood attitude
  if (mood.headDown) neck.rotation.x += mood.headDown;
  if (mood.tilt) neck.rotation.z += mood.tilt;
  if (mood.lean) torso.rotation.x += mood.lean;
  if (mood.slump) { torso.position.y -= 0.04; arms[0].rotation.z += 0.05; arms[1].rotation.z -= 0.05; }
  if (mood.armsIn && !freq) { arms[0].rotation.x = -0.5; arms[1].rotation.x = -0.5; arms[0].rotation.z = 0.25; arms[1].rotation.z = -0.25; }
  if (mood.armsOut && !freq) { arms[0].rotation.z = -0.25; arms[1].rotation.z = 0.25; }
  if (mood.tremble) root.rotation.z = Math.sin(t * 38) * 0.012 * mood.tremble;
  if (mood.bounce && !freq) torso.position.y += Math.abs(Math.sin(t * 4)) * 0.03;
  // ---- legacy options (still supported)
  if (p.armsUp) { const k = p.armsUp; arms[0].rotation.z = -2.6 * k + Math.sin(t * 18) * 0.15 * k; arms[1].rotation.z = 2.6 * k - Math.sin(t * 18) * 0.15 * k; }
  if (p.wave) { arms[1].rotation.z = 2.5 + Math.sin(t * 9) * 0.35; }
  if (p.point) { arms[1].rotation.z = 2.3 * p.point; arms[1].rotation.x = -0.6 * p.point; }
  if (p.pointFwd) { arms[1].rotation.x = -1.4 * p.pointFwd; }
  if (p.hatAdjust) { arms[0].rotation.z = -2.9 * p.hatAdjust; arms[0].rotation.x = -0.2; }
  if (p.chin) { arms[1].rotation.x = -2.2 * p.chin; arms[1].rotation.z = 0.5 * p.chin; }
  if (p.knit) {
    for (const [i, a] of arms.entries()) { a.rotation.x = -1.05 + Math.sin(t * p.knit * 2 + i * Math.PI) * 0.12; a.rotation.z = (i ? 0.35 : -0.35); }
  }
  if (p.sit) { legs.forEach(l => l.rotation.x = -1.5); }
  if (p.shake) { root.rotation.z = Math.sin(t * 40) * 0.03 * p.shake; }
  // ---- gestures
  const g = p.gesture || mood.gesture;
  const face = {};
  if (g) {
    const u = p.gu;
    const e = u === undefined ? 1 : sstep(0, 0.18, u) * (1 - sstep(0.82, 1, u));
    const L = arms[0], R = arms[1], mix = (a, v) => a + (v - a) * e;
    switch (g) {
      case 'point': R.rotation.z = mix(R.rotation.z, 0.2); R.rotation.x = mix(R.rotation.x, -1.5); break;
      case 'wave': R.rotation.z = mix(R.rotation.z, 2.5 + Math.sin(t * 9) * 0.35); break;
      case 'scratch': R.rotation.x = mix(R.rotation.x, -2.75 + Math.sin(t * 14) * 0.1); R.rotation.z = mix(R.rotation.z, 0.3); neck.rotation.z += 0.15 * e; face.brow = 'worried'; face.mouth = 'flat'; break;
      case 'startle': { const k = e * (1 + 0.25 * Math.exp(-((u ?? 0.3) - 0.2) * 12)); L.rotation.z = mix(L.rotation.z, -1.5); R.rotation.z = mix(R.rotation.z, 1.5); L.rotation.x = R.rotation.x = -0.7 * e; torso.rotation.x -= 0.2 * k; torso.position.y += 0.1 * e; face.eye = 'wide'; face.brow = 'up'; face.mouth = 'o'; break; }
      case 'shrug': L.rotation.z = mix(L.rotation.z, -0.55); R.rotation.z = mix(R.rotation.z, 0.55); L.rotation.x = R.rotation.x = -0.7 * e; torso.position.y += 0.06 * e; neck.rotation.z += 0.18 * e; face.brow = 'up'; face.mouth = 'flat'; break;
      case 'facepalm': R.rotation.x = mix(R.rotation.x, -2.55); R.rotation.z = mix(R.rotation.z, -0.35); neck.rotation.x += 0.3 * e; face.eye = 'closed'; break;
      case 'cover': L.rotation.x = R.rotation.x = -2.0 * e; L.rotation.z = mix(L.rotation.z, 0.55); R.rotation.z = mix(R.rotation.z, -0.55); face.eye = 'wide'; face.brow = 'worried'; break;
      case 'crossArms': L.rotation.x = R.rotation.x = -1.25 * e; L.rotation.z = mix(L.rotation.z, 0.75); R.rotation.z = mix(R.rotation.z, -0.75); break;
      case 'hips': L.rotation.z = mix(L.rotation.z, -0.6); R.rotation.z = mix(R.rotation.z, 0.6); L.rotation.x = R.rotation.x = 0.25 * e; break;
      case 'reach': L.rotation.x = R.rotation.x = -1.45 * e; L.rotation.z = mix(L.rotation.z, 0.1); R.rotation.z = mix(R.rotation.z, -0.1); torso.rotation.x += 0.1 * e; break;
      case 'nod': neck.rotation.x += Math.sin(t * 8) * 0.2 * e; break;
      case 'no': neck.rotation.y += Math.sin(t * 9) * 0.35 * e; break;
      case 'clap': L.rotation.x = R.rotation.x = -1.35 * e; { const k = 0.32 + Math.sin(t * 14) * 0.22; L.rotation.z = mix(L.rotation.z, k); R.rotation.z = mix(R.rotation.z, -k); } face.eye = 'happy'; face.mouth = 'bigsmile'; break;
      case 'hug': L.rotation.x = R.rotation.x = -1.5 * e; L.rotation.z = mix(L.rotation.z, 0.42); R.rotation.z = mix(R.rotation.z, -0.42); break;
      case 'cheer': L.rotation.z = mix(L.rotation.z, -2.6 + Math.sin(t * 16) * 0.12); R.rotation.z = mix(R.rotation.z, 2.6 - Math.sin(t * 16) * 0.12); torso.position.y += Math.abs(Math.sin(t * 8)) * 0.08 * e; face.eye = 'happy'; face.mouth = 'bigsmile'; break;
      case 'bow': torso.rotation.x += 0.55 * e; neck.rotation.x += 0.2 * e; break;
      case 'sigh': { const k = Math.sin(Math.min(1, u ?? 0.5) * Math.PI); torso.position.y += 0.05 * k - 0.05 * e; neck.rotation.x += 0.25 * e; face.eye = 'closed'; break; }
      case 'lookAround': neck.rotation.y += Math.sin(t * 1.6) * 0.85 * e; break;
      case 'chin': R.rotation.x = mix(R.rotation.x, -2.2); R.rotation.z = mix(R.rotation.z, 0.5); break;
      case 'knock': R.rotation.x = mix(R.rotation.x, -1.7 + Math.max(0, Math.sin(t * 12)) * 0.35); break;
      case 'shush': R.rotation.x = mix(R.rotation.x, -2.45); R.rotation.z = mix(R.rotation.z, -0.3); face.mouth = 'o'; break;
    }
  }
  // ---- look at a point (head first, then shoulders; the eyes follow)
  if (p.lookAt) {
    root.updateMatrixWorld();
    root.worldToLocal(_v.copy(p.lookAt));
    const hy = 1.2 + 1.15 + 0.55;
    let yaw = Math.atan2(_v.x, _v.z), pitch = Math.atan2(_v.y - hy, Math.hypot(_v.x, _v.z));
    const k = p.lookAmount ?? 1; yaw *= k; pitch *= k;
    const body = Math.sign(yaw) * Math.max(0, Math.abs(yaw) - 0.9);
    torso.rotation.y += Math.max(-0.6, Math.min(0.6, body));
    neck.rotation.y += Math.max(-0.9, Math.min(0.9, yaw - torso.rotation.y));
    neck.rotation.x += Math.max(-0.5, Math.min(0.45, -pitch));
    const q = x => Math.round(Math.max(-1, Math.min(1, x)) * 4) / 4;
    face.look = [q((yaw - neck.rotation.y - torso.rotation.y) * 1.5), q(-pitch * 0.8)];
  }
  if (p.lookYaw !== undefined) neck.rotation.y = p.lookYaw;
  if (p.lookUp) neck.rotation.x = -p.lookUp;
  if (p.tilt) neck.rotation.z = p.tilt;
  // ---- v4 full-body actions: pose({ action: 'jump', au: u }) with au 0 -> 1 over the action.
  // The body is lifted/rotated here; the caller keeps setting root.position on the ground each frame.
  if (p.action) {
    const u = Math.min(1, Math.max(0, p.au ?? 0.5)), L = arms[0], R = arms[1];
    let lift = 0;
    switch (p.action) {
      case 'jump': { // crouch, take off, airborne, land (height p.height, default 1.1)
        const h = p.height ?? 1.1;
        if (u < 0.2) { const k = sstep(0, 0.2, u); torso.position.y -= 0.18 * k; torso.rotation.x += 0.25 * k; L.rotation.x = R.rotation.x = 0.6 * k; }
        else if (u < 0.85) { const k = (u - 0.2) / 0.65; lift = 4 * h * k * (1 - k); legs[0].rotation.x = -0.45; legs[1].rotation.x = 0.35; L.rotation.z = -1.2; R.rotation.z = 1.2; L.rotation.x = R.rotation.x = -0.6; }
        else { const k = 1 - sstep(0.85, 1, u); torso.position.y -= 0.16 * k; torso.rotation.x += 0.2 * k; }
        face.mouth = face.mouth || 'o'; break;
      }
      case 'climb': { const ph = (p.dist ?? (p.t || 0) * 1.6) * Math.PI; const s2 = Math.sin(ph); L.rotation.x = -2.6 + s2 * 0.35; R.rotation.x = -2.6 - s2 * 0.35; legs[0].rotation.x = -0.6 - s2 * 0.5; legs[1].rotation.x = -0.6 + s2 * 0.5; torso.rotation.x -= 0.05; break; }
      case 'sit': { const k = sstep(0, 1, u); legs.forEach(l => l.rotation.x = -1.5 * k); L.rotation.x = R.rotation.x = -0.35 * k; break; }
      case 'sleep': { root.rotation.x = -Math.PI / 2; lift = 0.36; torso.scale.y = 1 + Math.sin((p.t || 0) * 1.3) * 0.025; face.eye = 'closed'; face.mouth = face.mouth || 'flat'; L.rotation.z = -0.1; R.rotation.z = 0.1; break; }
      case 'fall': { // trips forward and ends lying face down
        const k = sstep(0.1, 0.75, u); root.rotation.x = k * Math.PI / 2; lift = 0.3 * k; L.rotation.x = R.rotation.x = -2.4 * Math.min(1, u * 3); legs[1].rotation.x = 0.4 * (1 - k); face.eye = 'wide'; face.mouth = 'o'; break;
      }
      case 'getUp': { const k = 1 - sstep(0.1, 0.8, u); root.rotation.x = k * Math.PI / 2; lift = 0.3 * k; L.rotation.x = R.rotation.x = -1.2 * k; break; }
      case 'carry': L.rotation.x = R.rotation.x = -1.25; L.rotation.z = 0.32; R.rotation.z = -0.32; torso.rotation.x -= 0.05; break;
      case 'hold': R.rotation.x = -1.0; R.rotation.z = -0.12; break;
      case 'push': L.rotation.x = R.rotation.x = -1.5; torso.rotation.x += 0.28; legs[0].rotation.x = 0.35; legs[1].rotation.x = -0.25; break;
      case 'pull': L.rotation.x = R.rotation.x = -1.4; torso.rotation.x -= 0.22; legs[0].rotation.x = -0.3; legs[1].rotation.x = 0.3; break;
      case 'crouch': torso.position.y -= 0.35 * sstep(0, 1, u); torso.rotation.x += 0.35 * sstep(0, 1, u); L.rotation.x = R.rotation.x = -0.9 * sstep(0, 1, u); break;
      case 'hide': torso.position.y -= 0.4; torso.rotation.x += 0.45; L.rotation.x = R.rotation.x = -2.2; L.rotation.z = 0.5; R.rotation.z = -0.5; face.eye = face.eye || 'wide'; break;
      case 'kneel': legs[0].rotation.x = -1.5; torso.position.y -= 0.55; break;
    }
    if (lift) { root.position.y += lift; ch._lift = lift; }
  }
  // ---- knitting (combines with sitting): both forearms forward, hands meet in front, needles click
  if (p.knit !== undefined && p.knit !== false) {
    const L = arms[0], R = arms[1], kt = typeof p.knit === 'number' ? p.knit : (p.t || 0), w = Math.sin(kt * 9);
    L.rotation.x = -1.05 + w * 0.06; R.rotation.x = -1.05 - w * 0.06; L.rotation.z = 0.42 + w * 0.03; R.rotation.z = -0.42 + w * 0.03;
    if (!p.lookAt) neck.rotation.x = Math.max(neck.rotation.x, 0.22);
  }
  ch._posAfter = root.position.y;
  // arms never exactly against the torso sides (coplanar faces flicker)
  if (Math.abs(arms[0].rotation.z) < 0.035) arms[0].rotation.z = -0.035; if (Math.abs(arms[1].rotation.z) < 0.035) arms[1].rotation.z = 0.035;
  // ---- v4 reach: aim an arm at a world point (grab, give, open, touch). p.reachR / p.reachL = Vector3, p.reachK = 0..1
  for (const [key, arm] of [['reachR', arms[1]], ['reachL', arms[0]]]) {
    if (!p[key]) continue;
    root.updateMatrixWorld(true);
    const tl = torso.worldToLocal(_v.copy(p[key])).sub(arm.position).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), tl);
    arm.quaternion.slerp(q, Math.min(1, Math.max(0, p.reachK ?? 1)));
  }
  // ---- face: mood < gesture < explicit p.face
  const base = { ...mood.face, ...face, ...(p.face || {}) };
  if (p.talk) {
    const k = Math.sin(t * 22) + Math.sin(t * 13.7);
    if (k > 0.3) base.mouth = p.talkMouth || 'talk';
  }
  const blinkPh = (t + sd * 0.37) % 3.3;
  // blinking is opt-in (p.blink): random blinks were landing on close-ups and short shots
  if (p.blink && blinkPh < 0.12 && !base.eye) base.eye = 'closed';
  if (p._noFace) return;
  const key = JSON.stringify(base);
  if (key !== ch._last) { ch._last = key; ch.setFace(base); }
}

// ---------------------------------------------------------------- characters
export function makeChar(o) {
  const c = {
    skin: '#c98654', shirt: '#2fc4b2', stripe: null, pants: '#2b2f4a', shoes: '#c73a3a',
    hair: '#3a2418', hairStyle: 'messy', hat: null, ...o,
  };
  const root = new THREE.Group();
  const OL = 0.05;
  const skinM = mat(c.skin), shirtM = mat(c.shirt), pantsM = mat(c.pants), shoeM = mat(c.shoes), hairM = mat(c.hair);

  let shirtMat = shirtM;
  // v3 clothing patterns: c.pattern = 'stripes' | 'plaid' | 'dots' | 'check' (c.stripe = second colour)
  if (c.pattern && c.pattern !== 'stripes') {
    const c2 = c.stripe || '#ffffff';
    shirtMat = new THREE.MeshLambertMaterial({
      map: canvasTex(128, 128, (g, W, H) => {
        g.fillStyle = c.shirt; g.fillRect(0, 0, W, H);
        if (c.pattern === 'plaid') {
          g.globalAlpha = 0.45; g.fillStyle = c2; for (let k = 0; k < W; k += 32) { g.fillRect(k, 0, 12, H); g.fillRect(0, k, W, 12); }
          g.globalAlpha = 0.35; g.fillStyle = '#000'; for (let k = 16; k < W; k += 32) { g.fillRect(k, 0, 3, H); g.fillRect(0, k, W, 3); }
        } else if (c.pattern === 'dots') {
          g.fillStyle = c2; for (let y = 0; y < H; y += 24) for (let x = (y / 24) % 2 * 12; x < W; x += 24) { g.beginPath(); g.arc(x + 6, y + 6, 5, 0, 7); g.fill(); }
        } else if (c.pattern === 'check') {
          g.fillStyle = c2; for (let y = 0; y < H; y += 32) for (let x = (y / 32) % 2 * 32; x < W; x += 64) g.fillRect(x, y, 32, 32);
        }
      }),
    });
  }
  if (c.stripe && (!c.pattern || c.pattern === 'stripes')) {
    shirtMat = new THREE.MeshLambertMaterial({
      map: canvasTex(64, 64, (g, W, H) => {
        g.fillStyle = c.shirt; g.fillRect(0, 0, W, H);
        g.fillStyle = c.stripe; for (let y = 0; y < H; y += 16) g.fillRect(0, y, W, 8);
      }),
    });
  }
  // legs (pivot at hip)
  const legs = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 0.26, 1.2, 0);
    const l = box(0.48, 1.0, 0.5, pantsM, OL); l.position.y = -0.5; p.add(l);
    const sh = box(0.5, 0.22, 0.56, shoeM, OL); sh.position.set(0, -1.08, 0.03); p.add(sh);
    root.add(p); legs.push(p);
  }
  const torso = new THREE.Group(); torso.position.y = 1.2; root.add(torso);
  const body = box(1.04, 1.15, 0.56, shirtMat, OL); body.position.y = 0.575; torso.add(body);
  if (c.dress) { const d = box(1.2, 0.7, 0.7, mat(c.dress), OL); d.position.y = 0.1; torso.add(d); }
  if (c.sash) { // tricolour sash
    const cols = ['#2a4fd0', '#ffffff', '#e0303a'];
    cols.forEach((col, i) => {
      const s = box(0.16, 1.5, 0.6, mat(col)); s.rotation.z = 0.75; s.position.set(-0.05 + (i - 1) * 0.13, 0.55, 0.0); torso.add(s);
    });
  }
  if (c.apron) { const a = box(0.8, 0.9, 0.05, mat('#ffffff'), 0.03); a.position.set(0, 0.4, 0.3); torso.add(a); }
  // v3 tops and accessories: c.top = 'jacket' (c.jacket colour) | 'hoodie' | 'overalls' (c.overalls) | 'vest' (c.vest)
  // c.backpack, c.scarf, c.tie = colour
  const sleeveMat = c.top === 'jacket' ? mat(c.jacket || '#3a4a6a') : shirtMat;
  if (c.top === 'jacket') {
    const jm = mat(c.jacket || '#3a4a6a');
    for (const s of [-1, 1]) { const pnl = box(0.4, 1.17, 0.08, jm, 0.03); pnl.position.set(s * 0.33, 0.575, 0.29); torso.add(pnl); }
    const bk = box(1.08, 1.17, 0.08, jm, 0.03); bk.position.set(0, 0.575, -0.29); torso.add(bk);
    for (const s of [-1, 1]) { const col = box(0.3, 0.12, 0.6, jm, 0.03); col.position.set(s * 0.36, 1.13, 0.02); col.rotation.z = s * 0.3; torso.add(col); }
  } else if (c.top === 'vest') {
    const vm = mat(c.vest || '#5a3a2a');
    for (const s of [-1, 1]) { const pnl = box(0.36, 0.95, 0.07, vm, 0.03); pnl.position.set(s * 0.34, 0.62, 0.29); torso.add(pnl); }
  } else if (c.top === 'hoodie') {
    const dk = mat(shade(c.shirt, 0.78));
    const hood = box(0.95, 0.34, 0.26, shirtMat, 0.03); hood.position.set(0, 0.99, -0.41); torso.add(hood);
    const pk = box(0.66, 0.3, 0.05, dk, 0.02); pk.position.set(0, 0.3, 0.3); torso.add(pk);
    for (const s of [-1, 1]) { const st = box(0.05, 0.35, 0.04, mat('#f2f2f2')); st.position.set(s * 0.14, 0.92, 0.31); torso.add(st); }
  } else if (c.top === 'overalls') {
    const om = mat(c.overalls || '#3b5f9a');
    const bib = box(0.62, 0.55, 0.06, om, 0.03); bib.position.set(0, 0.62, 0.3); torso.add(bib);
    const low = box(1.06, 0.36, 0.6, om, 0.03); low.position.set(0, 0.16, 0); torso.add(low);
    for (const s of [-1, 1]) { const st = box(0.14, 0.6, 0.62, om); st.position.set(s * 0.3, 0.88, 0); torso.add(st); const bt = box(0.1, 0.1, 0.04, mat('#e8c64a')); bt.position.set(s * 0.22, 0.86, 0.34); torso.add(bt); }
  }
  if (c.tie) { const tm = mat(c.tie); const knot = box(0.16, 0.14, 0.05, tm); knot.position.set(0, 1.05, 0.3); torso.add(knot); const tie = box(0.18, 0.7, 0.04, tm, 0.02); tie.position.set(0, 0.62, 0.3); torso.add(tie); }
  if (c.scarf) { const sm = mat(c.scarf); const sc = box(1.12, 0.24, 0.66, sm, 0.03); sc.position.set(0, 1.12, 0); torso.add(sc); const end = box(0.22, 0.55, 0.08, sm, 0.03); end.position.set(0.24, 0.8, 0.33); end.rotation.z = 0.1; torso.add(end); }
  if (c.backpack) {
    const bm = mat(c.backpack), bd = mat(shade(c.backpack, 0.75));
    const bp = box(0.82, 0.92, 0.36, bm, OL); bp.position.set(0, 0.6, -0.48); torso.add(bp);
    const fl = box(0.84, 0.3, 0.38, bd, 0.03); fl.position.set(0, 1.0, -0.48); torso.add(fl);
    const pk = box(0.56, 0.32, 0.1, bd, 0.03); pk.position.set(0, 0.36, -0.69); torso.add(pk);
    for (const s of [-1, 1]) { const st = box(0.12, 1.05, 0.05, bd); st.position.set(s * 0.3, 0.6, 0.3); torso.add(st); }
  }
  const arms = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 0.74, 1.05, 0);
    const a = box(0.42, 1.0, 0.46, sleeveMat, OL); a.position.y = -0.42; p.add(a);
    const h = box(0.4, 0.26, 0.44, skinM, OL); h.position.y = -1.03; p.add(h);
    const grip = new THREE.Group(); grip.position.set(0, -1.12, 0.05); grip.name = 'main'; p.add(grip); p.userData.grip = grip;
    torso.add(p); arms.push(p);
  }
  const neck = new THREE.Group(); neck.position.y = 1.15; torso.add(neck);
  const head = box(1.0, 1.0, 1.0, skinM, OL); head.position.y = 0.55; neck.add(head);
  const faceM = new THREE.MeshLambertMaterial({ map: faceTex(c.skin, {}), transparent: false, alphaTest: 0.5 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), faceM);
  face.position.set(0, 0.53, 0.505); neck.add(face);
  // hair
  const hairG = new THREE.Group(); hairG.position.y = 0.55; neck.add(hairG);
  const hr = rng(c.seed || 3);
  if (c.hairStyle === 'messy') {
    const top = box(1.08, 0.3, 1.08, hairM, OL); top.position.y = 0.58; hairG.add(top);
    const back = box(1.08, 0.7, 0.2, hairM, OL); back.position.set(0, 0.25, -0.48); hairG.add(back);
    for (let i = 0; i < 9; i++) {
      const b = box(0.28 + hr() * 0.15, 0.2 + hr() * 0.2, 0.3 + hr() * 0.2, hairM, 0.04);
      b.position.set(-0.4 + hr() * 0.8, 0.72 + hr() * 0.12, -0.4 + hr() * 0.85); b.rotation.y = hr(); hairG.add(b);
    }
    const fr = box(1.08, 0.22, 0.2, hairM, OL); fr.position.set(0, 0.42, 0.48); hairG.add(fr);
  } else if (c.hairStyle === 'bun') {
    const top = box(1.08, 0.24, 1.08, hairM, OL); top.position.y = 0.56; hairG.add(top);
    const back = box(1.08, 0.8, 0.2, hairM, OL); back.position.set(0, 0.2, -0.48); hairG.add(back);
    for (const s of [-1, 1]) { const side = box(0.12, 0.6, 1.0, hairM, 0.03); side.position.set(s * 0.53, 0.28, -0.05); hairG.add(side); }
    const bun = box(0.5, 0.45, 0.5, hairM, OL); bun.position.set(0, 0.86, -0.15); bun.rotation.y = 0.5; hairG.add(bun);
  } else if (c.hairStyle === 'short') {
    const top = box(1.06, 0.2, 1.06, hairM, OL); top.position.y = 0.55; hairG.add(top);
    const back = box(1.06, 0.5, 0.16, hairM, OL); back.position.set(0, 0.3, -0.48); hairG.add(back);
  }
  else if (c.hairStyle === 'long' || c.hairStyle === 'bob') {
    const long = c.hairStyle === 'long';
    const top = box(1.08, 0.26, 1.08, hairM, OL); top.position.y = 0.56; hairG.add(top);
    const back = box(1.1, long ? 1.45 : 0.85, 0.24, hairM, OL); back.position.set(0, long ? -0.1 : 0.18, -0.48); hairG.add(back);
    for (const s of [-1, 1]) { const side = box(0.14, long ? 1.2 : 0.75, 0.9, hairM, 0.03); side.position.set(s * 0.54, long ? 0.0 : 0.2, -0.04); hairG.add(side); }
    const fr = box(1.08, 0.24, 0.2, hairM, OL); fr.position.set(-0.08, 0.42, 0.48); fr.rotation.z = 0.08; hairG.add(fr);
  } else if (c.hairStyle === 'ponytail' || c.hairStyle === 'pigtails') {
    const top = box(1.08, 0.24, 1.08, hairM, OL); top.position.y = 0.56; hairG.add(top);
    const back = box(1.08, 0.75, 0.2, hairM, OL); back.position.set(0, 0.22, -0.48); hairG.add(back);
    const fr = box(1.08, 0.2, 0.18, hairM, OL); fr.position.set(0, 0.44, 0.48); hairG.add(fr);
    const tails = c.hairStyle === 'ponytail' ? [[0, -0.66]] : [[-0.58, -0.25], [0.58, -0.25]];
    for (const [x, z] of tails) {
      const tie = box(0.2, 0.14, 0.2, mat(c.hairTie || '#e0405a')); tie.position.set(x, 0.42, z); hairG.add(tie);
      const tl = box(0.3, 0.85, 0.3, hairM, OL); tl.position.set(x * 1.08, -0.05, z * 1.05); tl.rotation.x = x ? 0 : 0.18; tl.rotation.z = x ? -Math.sign(x) * 0.2 : 0; hairG.add(tl);
    }
  } else if (c.hairStyle === 'spiky') {
    const top = box(1.06, 0.2, 1.06, hairM, OL); top.position.y = 0.55; hairG.add(top);
    const back = box(1.06, 0.5, 0.16, hairM, OL); back.position.set(0, 0.3, -0.48); hairG.add(back);
    for (let i = 0; i < 11; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42 + hr() * 0.2, 4), hairM);
      sp.position.set(-0.4 + (i % 4) * 0.27 + hr() * 0.05, 0.78, -0.38 + Math.floor(i / 4) * 0.38); sp.rotation.set(-0.3 + hr() * 0.25, hr(), (hr() - 0.5) * 0.4); hairG.add(sp);
    }
  } else if (c.hairStyle === 'curly' || c.hairStyle === 'afro') {
    const big = c.hairStyle === 'afro' ? 1.35 : 1;
    for (let i = 0; i < (big > 1 ? 34 : 22); i++) {
      const a = hr() * Math.PI * 2, rr = 0.42 * big + hr() * 0.1, y = 0.45 + hr() * 0.5 * big;
      const z = Math.sin(a) * rr; if (z > 0.35 && y < 0.62) continue; // keep the face free
      const b = box(0.34, 0.3, 0.34, hairM, 0.03); b.position.set(Math.cos(a) * rr, y, z); b.rotation.set(hr(), hr(), hr()); hairG.add(b);
    }
    const cap = box(1.08 * Math.min(big, 1.2), 0.32, 1.08 * Math.min(big, 1.2), hairM, OL); cap.position.y = 0.6 + (big - 1) * 0.3; hairG.add(cap);
  } else if (c.hairStyle === 'bald') {
    // nothing: the head shows
  }
  if (c.glasses) {
    const gm = mat(c.glassesColor || '#c03030');
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 16), gm);
      f.position.set(s * 0.19, 0.6, 0.53); neck.add(f);
    }
    const br = box(0.12, 0.04, 0.04, gm); br.position.set(0, 0.62, 0.53); neck.add(br);
  }
  const hat = new THREE.Group(); hat.position.y = 1.08; neck.add(hat);
  if (c.hat === 'top') {
    const brim = box(1.4, 0.08, 1.4, mat('#1f2a6b'), OL); hat.add(brim);
    const cr = box(0.9, 0.95, 0.9, mat('#1f2a6b'), OL); cr.position.y = 0.5; hat.add(cr);
    const band = box(0.94, 0.16, 0.94, mat('#d23a3a')); band.position.y = 0.14; hat.add(band);
  } else if (c.hat === 'toque') {
    const b = box(1.0, 0.35, 1.0, mat('#ffffff'), OL); b.position.y = 0.05; hat.add(b);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 8), mat('#ffffff')); p.scale.y = 0.75; p.position.y = 0.48; hat.add(p);
  } else if (c.hat === 'conductor') {
    const b = box(1.08, 0.34, 1.08, mat('#1c2550'), OL); b.position.y = 0.02; hat.add(b);
    const top = box(1.18, 0.12, 1.18, mat('#1c2550'), 0.03); top.position.y = 0.22; hat.add(top);
    const band = box(1.1, 0.1, 1.1, mat('#d4a93a')); band.position.y = -0.08; hat.add(band);
    const v = box(0.95, 0.06, 0.42, mat('#111427'), 0.03); v.position.set(0, -0.15, 0.68); hat.add(v);
    const badge = box(0.22, 0.18, 0.04, mat('#ffd76a', { emissive: '#7a5a10', emissiveIntensity: 0.4 })); badge.position.set(0, 0.06, 0.56); hat.add(badge);
  } else if (c.hat === 'flat') {
    const b = box(1.08, 0.26, 1.1, mat(c.hatColor || '#6a4a32'), OL); b.position.y = -0.02; hat.add(b);
    const v = box(0.9, 0.06, 0.36, mat(c.hatColor || '#6a4a32'), 0.03); v.position.set(0, -0.12, 0.66); hat.add(v);
  } else if (c.hat === 'cap') {
    const b = box(1.06, 0.3, 1.06, mat('#2d5bd0'), OL); b.position.y = 0.0; hat.add(b);
    const v = box(0.9, 0.06, 0.4, mat('#1d3d90'), 0.03); v.position.set(0, -0.12, 0.66); hat.add(v);
    const badge = box(0.24, 0.16, 0.04, mat('#ffd23a')); badge.position.set(0, 0.03, 0.54); hat.add(badge);
  }
  else if (c.hat === 'beanie') {
    const hm = mat(c.hatColor || '#c0303a');
    const b = box(1.1, 0.5, 1.1, hm, OL); b.position.y = 0.12; hat.add(b);
    const band = box(1.14, 0.18, 1.14, mat(shade(c.hatColor || '#c0303a', 0.75)), 0.03); band.position.y = -0.1; hat.add(band);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat('#f4f0e8')); pom.position.y = 0.48; hat.add(pom);
  } else if (c.hat === 'straw') {
    const sm = surface('fabric', { color: '#e2c27a', tile: 0.3 });
    const brim = box(1.7, 0.06, 1.7, sm, OL); brim.position.y = -0.02; hat.add(brim);
    const cr = box(0.95, 0.42, 0.95, sm, OL); cr.position.y = 0.22; hat.add(cr);
    const band = box(0.99, 0.12, 0.99, mat(c.hatColor || '#b03a2a')); band.position.y = 0.08; hat.add(band);
  } else if (c.hat === 'cowboy') {
    const hm = mat(c.hatColor || '#7a5232');
    const brim = box(1.75, 0.07, 1.4, hm, OL); brim.position.y = 0.0; hat.add(brim);
    for (const s of [-1, 1]) { const up = box(0.2, 0.18, 1.4, hm, 0.03); up.position.set(s * 0.86, 0.09, 0); up.rotation.z = -s * 0.5; hat.add(up); }
    const cr = box(0.9, 0.55, 0.95, hm, OL); cr.position.y = 0.3; hat.add(cr);
    const dent = box(0.5, 0.1, 0.7, mat(shade(c.hatColor || '#7a5232', 0.8))); dent.position.y = 0.58; hat.add(dent);
  }
  if (c.hat) hairG.visible = false;
  if (c.hat) { const hb = box(1.06, 0.5, 0.16, hairM, OL); hb.position.set(0, 0.85, -0.47); neck.add(hb); for (const s of [-1, 1]) { const sb = box(0.1, 0.35, 0.5, hairM); sb.position.set(s * 0.52, 0.9, -0.15); neck.add(sb); } }

  const ch = {
    root, legs, arms, torso, neck, head, face, faceM, hat, c, expr: {},
    // Scale the whole head (head block + face + hair + hat), never head.scale alone:
    // the face and the hair are attached to the neck and would end up buried inside the head.
    setHeadScale(k) { neck.scale.setScalar(k); },
    // v4: hand anchor (side 'R' or 'L') to hold objects: perso.hand('R').add(objet), or use grab()/release() in helpers
    hand(side = 'R') { return arms[side === 'L' ? 0 : 1].userData.grip; },
    // v4: smooth transition between two poses (k = 0 -> a, 1 -> b): moods, gestures, actions all blend
    poseBlend(a, b, k) { poseBlend(this, a, b, k); },
    setFace(e) { this.expr = e; faceM.map = faceTex(c.skin, { mustache: c.mustache, beard: c.beard, ...e }); faceM.needsUpdate = true; },
    pose(p = {}) { posePerso(this, p); },
  };
  ch.name = c.name || 'Personnage'; ch.hero = !!c.hero; root.userData.char = ch;
  ch.setFace({});
  return ch;
}

// ---------------------------------------------------------------- textures
const cobble = () => canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#5b5687'; g.fillRect(0, 0, W, H);
  const r = rng(11);
  const cols = ['#8b86c0', '#7e79b5', '#958fcb', '#746fa8', '#a29dd4'];
  for (let y = 0; y < H; y += 32) {
    const off = (y / 32) % 2 ? 0 : 20;
    for (let x = -40; x < W + 40; x += 40) {
      g.fillStyle = pick(cols, r);
      g.beginPath(); g.roundRect(x + off + 2, y + 2, 36, 28, 9); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.roundRect(x + off + 6, y + 4, 26, 8, 4); g.fill();
    }
  }
}, [10, 40]);

function wallTex(base, beam, timber) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 60; i++) g.fillRect(Math.random() * W, Math.random() * H, 6, 3);
    if (!timber) return;
    g.fillStyle = beam;
    g.fillRect(0, 0, W, 14); g.fillRect(0, H / 2 - 7, W, 14); g.fillRect(0, H - 14, W, 14);
    for (let x = 0; x <= W; x += 64) g.fillRect(x - 7, 0, 14, H);
    g.lineWidth = 11; g.strokeStyle = beam;
    for (let x = 0; x < W; x += 128) {
      g.beginPath(); g.moveTo(x, H / 2); g.lineTo(x + 64, 0); g.stroke();
      g.beginPath(); g.moveTo(x + 64, H); g.lineTo(x + 128, H / 2); g.stroke();
    }
  });
}

export function sockTex() {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = '#e8363f'; g.fillRect(0, 0, W, H);
    // knit lines
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3;
    for (let y = 0; y < H; y += 10) { g.beginPath(); for (let x = 0; x <= W; x += 10) g.lineTo(x, y + (x / 10 % 2 ? 4 : 0)); g.stroke(); }
    g.fillStyle = '#ffffff';
    for (let y = 20; y < H; y += 64) for (let x = (y / 64 % 2) * 32 + 20; x < W; x += 64) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  }, [2, 2]);
}

// ---------------------------------------------------------------- sky
export function makeSky(top, mid, bottom) {
  const g = new THREE.SphereGeometry(400, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h>0.15 ? mix(mid, top, smoothstep(0.15,0.7,h)) : mix(bottom, mid, smoothstep(-0.05,0.15,h)); gl_FragColor = vec4(c,1.0);} ',
  });
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; return s;
}

const moonFaceCache = {};
export function moonFace(e) {
  const key = JSON.stringify(e);
  if (moonFaceCache[key]) return moonFaceCache[key];
  moonFaceCache[key] = canvasTex(512, 512, (g, W, H) => {
    const grd = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W / 2);
    grd.addColorStop(0, e.cold ? '#e6f2ff' : '#fff8dc'); grd.addColorStop(1, e.cold ? '#a9c8f0' : '#f5df9a');
    g.fillStyle = grd; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill();
    g.fillStyle = e.cold ? 'rgba(90,120,180,0.18)' : 'rgba(180,150,70,0.18)';
    for (const [x, y, r] of [[150, 140, 40], [370, 170, 28], [330, 380, 50], [120, 350, 22], [260, 90, 18]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    if (!e.face) return;
    g.strokeStyle = '#3a2a2a'; g.lineWidth = 14; g.lineCap = 'round';
    for (const x of [190, 322]) {
      if (e.eyes === 'happy') { g.beginPath(); g.moveTo(x - 30, 250); g.quadraticCurveTo(x, 205, x + 30, 250); g.stroke(); }
      else if (e.eyes === 'closed') { g.beginPath(); g.moveTo(x - 30, 238); g.quadraticCurveTo(x, 262, x + 30, 238); g.stroke(); }
      else {
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 235, 34, 42, 0, 0, 7); g.fill(); g.lineWidth = 7; g.stroke();
        g.fillStyle = '#2b3c7a'; g.beginPath(); g.ellipse(x, 245, 20, 26, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 7, 232, 9, 0, 7); g.fill();
        g.lineWidth = 14;
      }
    }
    if (e.cold) { // worried brows
      g.lineWidth = 10;
      g.beginPath(); g.moveTo(160, 170); g.lineTo(215, 160); g.stroke();
      g.beginPath(); g.moveTo(352, 170); g.lineTo(297, 160); g.stroke();
    }
    g.fillStyle = 'rgba(255,120,140,0.5)';
    for (const x of [140, 372]) { g.beginPath(); g.ellipse(x, 310, 34, 18, 0, 0, 7); g.fill(); }
    g.lineWidth = 12;
    if (e.mouth === 'chatter') {
      g.fillStyle = '#fff'; g.beginPath(); g.rect(206, 320, 100, 34); g.fill(); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.moveTo(206, 337); for (let k = 0; k <= 10; k++) g.lineTo(206 + k * 10, 337 + (k % 2 ? -8 : 8)); g.stroke();
    } else if (e.mouth === 'bigsmile') {
      g.fillStyle = '#6a1a24'; g.beginPath(); g.moveTo(190, 315); g.quadraticCurveTo(256, 410, 322, 315); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ff8a9a'; g.beginPath(); g.ellipse(256, 352, 26, 13, 0, 0, 7); g.fill();
    } else { g.beginPath(); g.moveTo(215, 330); g.quadraticCurveTo(256, 360, 297, 330); g.stroke(); }
  });
  return moonFaceCache[key];
}

export function makeMoon(r = 14) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ map: moonFace({ face: true }), transparent: true, fog: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), m);
  g.add(disc);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(r * 1.6, 48), new THREE.MeshBasicMaterial({
    map: canvasTex(256, 256, (c, W, H) => {
      const grd = c.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W / 2);
      grd.addColorStop(0, 'rgba(255,250,220,0.55)'); grd.addColorStop(1, 'rgba(255,250,220,0)');
      c.fillStyle = grd; c.fillRect(0, 0, W, H);
    }), transparent: true, depthWrite: false, fog: false,
  }));
  glow.position.z = -0.1; g.add(glow);
  g.userData = { disc, m, r };
  g.setFace = (e) => { m.map = moonFace({ face: true, ...e }); m.needsUpdate = true; };
  return g;
}

// ---------------------------------------------------------------- sparkles
export function makeSparkles(n, box3, colors = ['#fff6c8', '#ffd1f0', '#c8f4ff', '#fff']) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const r = rng(99);
  const seeds = [];
  for (let i = 0; i < n; i++) {
    const p = [lerp(box3[0], box3[3], r()), lerp(box3[1], box3[4], r()), lerp(box3[2], box3[5], r())];
    seeds.push([...p, r() * 6.28, 0.3 + r()]);
    const c = new THREE.Color(pick(colors, r)); col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tex = canvasTex(64, 64, (g, W, H) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
  });
  const m = new THREE.PointsMaterial({ size: 0.35, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(geo, m);
  pts.update = (t) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      pos[i * 3] = s[0] + Math.sin(t * 0.5 * s[4] + s[3]) * 0.6;
      pos[i * 3 + 1] = s[1] + Math.sin(t * 0.7 * s[4] + s[3] * 2) * 0.5 + (t * 0.15 * s[4]) % 2;
      pos[i * 3 + 2] = s[2] + Math.cos(t * 0.4 * s[4] + s[3]) * 0.6;
    }
    geo.attributes.position.needsUpdate = true;
    m.opacity = 0.9;
  };
  pts.frustumCulled = false;
  return pts;
}

// ---------------------------------------------------------------- village
const WALLS = ['#f7a8c4', '#9fe3cf', '#ffd98a', '#c7b3f5', '#ffbf94', '#9cc9ff', '#f4f0e6', '#b5e48c'];
const ROOFS = ['#d6453d', '#5a4fcf', '#b8475a', '#e0782f', '#3f6fd8', '#8a3fbf'];
const BEAMS = ['#6b3d2a', '#4a2c22', '#7a4a33'];

export function makeHouse(o, r = R) {
  const w = o.w || 5, d = o.d || 5, floors = o.floors || 2 + Math.floor(r() * 2);
  const h = floors * 2.4;
  const g = new THREE.Group();
  const wall = o.wall || pick(WALLS, r);
  const timber = o.timber ?? r() < 0.6;
  const wt = wallTex(wall, pick(BEAMS, r), timber); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(w / 4.8, floors / 2);
  const body = box(w, h, d, new THREE.MeshLambertMaterial({ map: wt }), 0.08);
  body.position.y = h / 2; g.add(body);
  // base stone
  const base = box(w + 0.2, 0.6, d + 0.2, mat('#8d86a8'), 0.05); base.position.y = 0.3; g.add(base);
  // roof: triangular prism along x (ridge parallel to street face)
  const roofC = o.roof || pick(ROOFS, r);
  const shape = new THREE.Shape(); shape.moveTo(-d / 2 - 0.5, 0); shape.lineTo(0, 2.6); shape.lineTo(d / 2 + 0.5, 0); shape.lineTo(-d / 2 - 0.5, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: w + 0.6, bevelEnabled: false });
  const roof = new THREE.Mesh(rg, mat(roofC)); roof.castShadow = true;
  roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 0.3, h, 0);
  const ro = new THREE.Mesh(rg, OUTLINE); ro.scale.set(1.02, 1.03, 1.01); roof.add(ro);
  g.add(roof);
  if (r() < 0.5) { const ch = box(0.6, 1.4, 0.6, mat('#a35a4a'), 0.05); ch.position.set(w * 0.25, h + 1.8, -d * 0.15); g.add(ch); }
  // windows on front face (+z)
  const winM = o.night ? mat('#ffcf6b', { emissive: '#ffb347', emissiveIntensity: 0.9 }) : mat('#8fd3ff', { emissive: '#3a6d9a', emissiveIntensity: 0.2 });
  const frameM = mat('#ffffff');
  const cols = Math.max(1, Math.floor(w / 1.8));
  for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
    const x = -w / 2 + (i + 0.5) * (w / cols);
    if (f === 0 && i === Math.floor(cols / 2)) continue;
    const y = f * 2.4 + 1.4;
    const fr = box(0.95, 1.15, 0.12, frameM, 0.04); fr.position.set(x, y, d / 2 + 0.04); g.add(fr);
    const wi = box(0.75, 0.95, 0.1, winM); wi.position.set(x, y, d / 2 + 0.08); g.add(wi);
    const mul = box(0.06, 0.95, 0.12, frameM); mul.position.set(x, y, d / 2 + 0.1); g.add(mul);
    if (r() < 0.55) {
      const fb = box(1.0, 0.25, 0.35, mat('#7a4a33'), 0.03); fb.position.set(x, y - 0.65, d / 2 + 0.2); g.add(fb);
      for (let k = 0; k < 4; k++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), mat(pick(['#ff5fa2', '#ffd23a', '#ff7a3a', '#ffffff', '#c05cff'], r)));
        fl.position.set(x - 0.36 + k * 0.24, y - 0.42, d / 2 + 0.22); g.add(fl);
      }
      const lv = box(0.95, 0.12, 0.3, mat('#3fae5a')); lv.position.set(x, y - 0.5, d / 2 + 0.2); g.add(lv);
    }
  }
  // door
  const doorC = o.door || pick(['#2f9e5a', '#c0392b', '#2d5bd0', '#7b3fbf', '#e08a2e'], r);
  const dx = -w / 2 + (Math.floor(cols / 2) + 0.5) * (w / cols);
  const door = box(1.1, 1.9, 0.14, mat(doorC), 0.05); door.position.set(dx, 1.0 + 0.15, d / 2 + 0.06); g.add(door);
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16, 1, false, 0, Math.PI), mat(doorC));
  arch.rotation.x = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.rotation.z = Math.PI / 2; arch.position.set(dx, 2.1, d / 2 + 0.06);
  g.add(arch);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat('#ffd23a')); knob.position.set(dx + 0.35, 1.1, d / 2 + 0.16); g.add(knob);
  g.userData.h = h; g.userData.door = new THREE.Vector3(dx, 0, d / 2);
  return g;
}

export function makeTree(r = R, s = 1) {
  const g = new THREE.Group();
  const tr = box(0.5, 1.6, 0.5, mat('#7a4a2a'), 0.04); tr.position.y = 0.8; g.add(tr);
  const greens = ['#3fae5a', '#58c46b', '#2e9448'];
  for (let i = 0; i < 6; i++) {
    const sz = 1.0 + r() * 0.7;
    const b = box(sz, sz, sz, mat(pick(greens, r)), 0.06);
    b.position.set((r() - 0.5) * 1.3, 2.0 + r() * 1.2, (r() - 0.5) * 1.3); b.rotation.y = r(); b.userData.foliage = true; g.add(b);
  }
  g.scale.setScalar(s);
  return g;
}

export function makeLamp(night) {
  const g = new THREE.Group();
  const p = box(0.18, 3.4, 0.18, mat('#2b2440'), 0.03); p.position.y = 1.7; g.add(p);
  const top = box(0.5, 0.6, 0.5, night ? mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.2 }) : mat('#fff3c4', { emissive: '#ffcf6b', emissiveIntensity: 0.3 }), 0.04);
  top.position.y = 3.6; g.add(top);
  const cap = box(0.7, 0.15, 0.7, mat('#2b2440')); cap.position.y = 3.98; g.add(cap);
  return g;
}

export function makeLanterns(a, b, n, sag, night, r = R) {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.03, 4), mat('#2b2440')); g.add(line);
  const cols = ['#ff6fae', '#ffd23a', '#6fe3ff', '#9dff7a', '#ff9a4a', '#c49bff'];
  for (let i = 1; i < n; i++) {
    const p = curve.getPoint(i / n);
    const c = pick(cols, r);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: night ? 1.0 : 0.45 }));
    l.scale.y = 1.25; l.position.copy(p); l.position.y -= 0.3; g.add(l);
  }
  return g;
}

export function makeMailbox() {
  const g = new THREE.Group();
  const post = box(0.25, 1.4, 0.25, mat('#3a3550'), 0.03); post.position.y = 0.7; g.add(post);
  const bx = box(1.5, 1.3, 1.2, mat('#ffcf2e'), 0.06); bx.position.y = 2.0; g.add(bx);
  const lid = new THREE.Group(); lid.position.set(0, 2.68, -0.62); g.add(lid);
  const lidB = box(1.6, 0.18, 1.3, mat('#f0b400'), 0.05); lidB.position.set(0, 0.04, 0.62); lid.add(lidB);
  const slot = box(0.8, 0.1, 0.05, mat('#3a2a10')); slot.position.set(0, 2.3, 0.62); g.add(slot);
  const logo = box(0.7, 0.35, 0.04, mat('#2d5bd0')); logo.position.set(0, 1.85, 0.62); g.add(logo);
  g.userData.lid = lid;
  return g;
}

export function makeSock(scale = 1) {
  const g = new THREE.Group();
  const tex = sockTex();
  const m = new THREE.MeshLambertMaterial({ map: tex });
  const cuffM = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  // leg of the sock (vertical), foot pointing +z
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 5.2, 24), m); leg.position.y = 4.0; leg.castShadow = true; g.add(leg);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.9, 24), cuffM); cuff.position.y = 6.7; cuff.castShadow = true; g.add(cuff);
  const heel = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), m); heel.position.y = 1.5; heel.castShadow = true; g.add(heel);
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(1.45, 2.6, 8, 20), m); foot.rotation.x = Math.PI / 2; foot.position.set(0, 1.45, 1.9); foot.castShadow = true; g.add(foot);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(1.48, 20, 14), new THREE.MeshLambertMaterial({ color: '#ffffff' })); toe.position.set(0, 1.45, 3.35); toe.scale.set(1, 1, 0.6); g.add(toe);
  for (const o of [leg, cuff, heel, foot]) { const ol = new THREE.Mesh(o.geometry, OUTLINE); ol.scale.setScalar(1.03); o.add(ol); }
  g.scale.setScalar(scale);
  return g;
}

// yarn path from the sock to Mamie's porch
export function yarnCurve() {
  const pts = [
    [0.4, 7.0, 0.2], [1.6, 3.5, -0.5], [1.8, 0.1, -2.5], [0.5, 0.08, -8], [-1.5, 0.08, -14], [1.2, 0.08, -20],
    [-0.8, 0.08, -26], [0.6, 0.08, -32], [0.2, -0.3, -36.5], [0, -1.8, -40], [0.2, -0.3, -43.5], [-0.5, 0.08, -48],
    [1.0, 0.3, -56], [-0.6, 0.9, -63], [0.4, 1.6, -69], [0.9, 1.85, -72.6], [0.7, 2.5, -74.2],
  ].map(p => new THREE.Vector3(...p));
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
}

export function makeYarn(curve, upto = 1) {
  const n = 300;
  const geo = new THREE.TubeGeometry(curve, n, 0.07, 6, false);
  const m = new THREE.Mesh(geo, mat('#ff3b4a', { emissive: '#ff2030', emissiveIntensity: 0.15 }));
  m.castShadow = true;
  m.setUpto = (u) => { geo.setDrawRange(0, Math.floor(clamp01(u) * n) * 6 * 6); };
  m.setUpto(upto);
  return m;
}

// ---------------------------------------------------------------- whole world
export function buildWorld(scene, { night = false } = {}) {
  const r = rng(42);
  const W = {};
  scene.fog = new THREE.Fog(night ? '#3a2d78' : '#c9a6e8', 30, 120);
  const sky = night ? makeSky('#120c3a', '#3b2a86', '#7a4fb0') : makeSky('#6b4fd8', '#b58cf0', '#ffc4e1');
  scene.add(sky); W.sky = sky;

  const hemi = new THREE.HemisphereLight(night ? '#8f8cff' : '#e9dcff', night ? '#3a2350' : '#a07a8a', night ? 1.2 : 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(night ? '#b8c4ff' : '#fff1dc', night ? 1.0 : 2.0);
  sun.position.set(-20, 30, 15); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 100 });
  sun.shadow.bias = -0.0008;
  scene.add(sun); scene.add(sun.target); W.sun = sun;
  if (night) { const amb = new THREE.AmbientLight('#ffb37a', 0.35); scene.add(amb); }

  // ground
  const groundT = cobble();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(26, 120), new THREE.MeshLambertMaterial({ map: groundT }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -40); ground.receiveShadow = true; scene.add(ground);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), mat(night ? '#2f5a4a' : '#5cc46e'));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; grass.receiveShadow = true; scene.add(grass);

  // houses
  const placeZ = [-7, 9];
  for (const side of [-1, 1]) {
    let z = 16;
    while (z > -68) {
      const w = 4.2 + r() * 1.6;
      const inPlace = z - w / 2 < placeZ[1] && z + w / 2 > placeZ[0];
      const nearCanal = Math.abs(z - w / 2 - (-40)) < 4 || Math.abs(z + w / 2 - (-40)) < 4 || (z > -44 && z < -36);
      if (!nearCanal) {
        const h = makeHouse({ w, d: 5, night }, r);
        h.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        h.position.set(side * (inPlace ? 13.5 : 9.5), 0, z - w / 2);
        scene.add(h);
      }
      z -= w + 0.15;
    }
  }
  // back of the place: the mairie, facing +z? the camera looks -z; put the mairie behind the camera side (z=16) facing -z
  const mairie = makeHouse({ w: 10, d: 6, floors: 3, wall: '#f4e6c8', roof: '#3f4fb8', door: '#c0392b', timber: false, night }, r);
  mairie.rotation.y = Math.PI; mairie.position.set(0, 0, 18); scene.add(mairie); W.mairie = mairie;
  // flag on mairie
  ['#2a4fd0', '#ffffff', '#e0303a'].forEach((c, i) => { const f = box(0.5, 1.0, 0.05, mat(c)); f.position.set(-0.5 + i * 0.5, 9.8, 14.7); scene.add(f); });

  // canal + bridge at z=-40
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 6), mat('#4fb3e8', { emissive: '#1f5f9a', emissiveIntensity: night ? 0.4 : 0.15 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -2.2, -40); scene.add(water);
  const canalWall = (x) => { const c = box(60, 2.3, 0.6, mat('#8d86a8'), 0.05); c.position.set(0, -1.1, x); scene.add(c); };
  canalWall(-36.8); canalWall(-43.2);
  // cut ground over canal: put dark boxes for depth
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(60, 6.2), mat('#3a3266')); pit.rotation.x = -Math.PI / 2; pit.position.set(0, -2.25, -40); scene.add(pit);
  // bridge: arched deck
  const bridge = new THREE.Group();
  for (let i = 0; i < 11; i++) {
    const t = i / 10, z = -36.2 - t * 7.6, y = Math.sin(t * Math.PI) * 0.9 + 0.05;
    const s = box(6, 0.35, 0.8, mat(i % 2 ? '#b0a8cc' : '#a39bc0'), 0.04); s.position.set(0, y, z); bridge.add(s);
  }
  for (const sx of [-3.1, 3.1]) for (let i = 0; i < 11; i++) {
    const t = i / 10, z = -36.2 - t * 7.6, y = Math.sin(t * Math.PI) * 0.9 + 0.55;
    const s = box(0.3, 0.7, 0.8, mat('#8d86a8'), 0.03); s.position.set(sx, y, z); bridge.add(s);
  }
  const archG = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.5, 6, 20, Math.PI), mat('#8d86a8'));
  archG.rotation.y = Math.PI / 2; archG.position.set(0, -2.2, -40); archG.scale.set(1, 0.85, 1);
  for (const sx of [-3, 3]) { const a2 = archG.clone(); a2.position.x = sx; bridge.add(a2); }
  // make the street ground skip the canal: move 'ground' into two parts
  scene.add(bridge);
  ground.geometry = new THREE.PlaneGeometry(26, 120); // keep (canal walls hide edges)
  const g1 = new THREE.Mesh(new THREE.PlaneGeometry(26, 56), new THREE.MeshLambertMaterial({ map: groundT })); g1.rotation.x = -Math.PI / 2; g1.position.set(0, 0.0, -9.0); g1.receiveShadow = true;
  const g2 = new THREE.Mesh(new THREE.PlaneGeometry(26, 40), new THREE.MeshLambertMaterial({ map: groundT })); g2.rotation.x = -Math.PI / 2; g2.position.set(0, 0.0, -63.2); g2.receiveShadow = true;
  scene.remove(ground); scene.add(g1, g2);
  grass.position.y = -0.06;
  // hide grass under canal: lower plane already; cover canal with pit

  // Mamie's house at the end, on a little hill
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 1.6, 24), mat(night ? '#3c6a52' : '#64cf78')); hill.position.set(0, 0.7, -80); hill.receiveShadow = true; scene.add(hill);
  const mamie = makeHouse({ w: 7, d: 6, floors: 2, wall: '#ffb3cf', roof: '#5a4fcf', door: '#2f9e5a', timber: true, night }, r);
  mamie.position.set(0, 1.5, -80.5); scene.add(mamie); W.mamieHouse = mamie;
  const porch = box(7.5, 0.3, 3.4, mat('#a5704a'), 0.05); porch.position.set(0, 1.6, -75.5); porch.receiveShadow = true; scene.add(porch);
  for (const t of [[-6, -78], [6.5, -79], [-7.5, -84]]) { const tr = makeTree(r, 1.1); tr.position.set(t[0], 1.4, t[1]); scene.add(tr); }
  // fence
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const f = box(0.18, 0.9, 0.18, mat('#ffffff'), 0.02); f.position.set(s * (3.6 + i * 0.45), 1.9, -73.6); scene.add(f); }

  // trees and lamps along street
  for (let z = 10; z > -66; z -= 9) for (const s of [-1, 1]) {
    if (Math.abs(z + 40) < 5) continue;
    const l = makeLamp(night); l.position.set(s * 6.6, 0, z - (s > 0 ? 4 : 0)); scene.add(l);
  }
  for (const p of [[-10.5, 7.5], [10.5, -6.5], [-11.5, -6.5], [10.5, 7.8]]) { const tr = makeTree(r, 1.0); tr.position.set(p[0], 0, p[1]); scene.add(tr); }
  // background hills + trees beyond houses
  for (let i = 0; i < 40; i++) {
    const s = r() < 0.5 ? -1 : 1; const tr = makeTree(r, 1.4 + r()); tr.position.set(s * (18 + r() * 25), 0, 20 - r() * 110); scene.add(tr);
  }
  // clock tower far away
  const tower = new THREE.Group();
  const tb = box(4, 16, 4, mat('#f4e6c8'), 0.1); tb.position.y = 8; tower.add(tb);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), mat('#ffffff', { emissive: night ? '#ffe7a0' : '#000000', emissiveIntensity: 0.6 })); clock.position.set(0, 13, 2.02); tower.add(clock);
  const tr2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5, 4), mat('#5a4fcf')); tr2.rotation.y = Math.PI / 4; tr2.position.y = 18.5; tower.add(tr2);
  tower.position.set(-14, 0, -100); scene.add(tower);

  // lanterns across street
  for (let z = 12; z > -66; z -= 7) {
    if (Math.abs(z + 40) < 5) continue;
    const wide = z < 9 && z > -7;
    const x = wide ? 11 : 7;
    const L = makeLanterns(new THREE.Vector3(-x, 7, z), new THREE.Vector3(x, 7, z - 1.5), 9, 1.4, night, r);
    L.userData.z = z; scene.add(L); (W.lanterns = W.lanterns || []).push(L);
  }
  // clouds (day)
  if (!night) for (let i = 0; i < 12; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 6; k++) { const b = box(2 + r() * 2, 1.5 + r(), 2 + r() * 1.5, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 }), 0); b.position.set(k * 1.4 - 3.5, r() * 0.8, r() * 1.5); c.add(b); }
    c.position.set(-60 + r() * 120, 28 + r() * 14, -60 - r() * 80); scene.add(c);
  }
  W.ground = g1;
  return W;
}
