// Procedural texture library with a consistent scale for every surface.
// surface('wood', { color: '#b07a4a', tile: 1.5 }) -> material whose texture repeats every `tile` world units,
// on every face of the object, without stretching (UVs are computed from the object's real size).
// Kinds: wood, planks, fabric, knit, brick, stone, cobble, grass, dirt, sand, tiles, plaster, carpet, metal, paper, leaves, water.
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function hexToRgb(h) { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; }
function shade([r, g, b], k) { return `rgb(${Math.max(0, Math.min(255, r * k)) | 0},${Math.max(0, Math.min(255, g * k)) | 0},${Math.max(0, Math.min(255, b * k)) | 0})`; }
function noise(g, W, H, base, amt, n, R, size = [1, 3]) {
  for (let i = 0; i < n; i++) { g.fillStyle = shade(base, 1 + (R() - 0.5) * amt); const s = size[0] + R() * (size[1] - size[0]); g.fillRect(R() * W, R() * H, s, s); }
}

const DRAW = {
  wood(g, W, H, c, R) {
    g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const y = R() * H; g.strokeStyle = shade(c, 0.78 + R() * 0.3); g.lineWidth = 1 + R() * 2.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3); g.stroke(); }
    for (let i = 0; i < 3; i++) { const x = R() * W, y = R() * H; g.fillStyle = shade(c, 0.6); g.beginPath(); g.ellipse(x, y, 9, 4, 0, 0, 7); g.fill(); }
  },
  planks(g, W, H, c, R) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const k = 0.88 + R() * 0.22; g.fillStyle = shade(c, k); g.fillRect(0, i * H / n, W, H / n);
      for (let j = 0; j < 10; j++) { const y = i * H / n + R() * H / n; g.strokeStyle = shade(c, k * (0.82 + R() * 0.12)); g.lineWidth = 1 + R() * 1.5; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + (R() - 0.5) * 6); g.stroke(); }
      g.fillStyle = shade(c, 0.55); g.fillRect(0, i * H / n, W, 3);
      const cut = R() * W; g.fillRect(cut, i * H / n, 3, H / n);
    }
  },
  fabric(g, W, H, c, R) {
    g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 4) { g.fillStyle = shade(c, 0.93 + (x % 8 ? 0.05 : 0)); g.fillRect(x, 0, 2, H); }
    for (let y = 0; y < H; y += 4) { g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.03})`; g.fillRect(0, y, W, 1); }
    noise(g, W, H, c, 0.12, 900, R, [1, 2]);
  },
  knit(g, W, H, c, R) {
    g.fillStyle = shade(c, 0.85); g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) {
      g.fillStyle = shade(c, 1 + (R() - 0.5) * 0.08);
      g.beginPath(); g.ellipse(x + 4, y + 8, 4, 8, 0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + 12, y + 8, 4, 8, -0.5, 0, 7); g.fill();
    }
  },
  brick(g, W, H, c, R) {
    g.fillStyle = '#d8cfc2'; g.fillRect(0, 0, W, H);
    const bh = H / 8, bw = W / 4;
    for (let r = 0; r < 8; r++) for (let i = -1; i < 5; i++) {
      const x = i * bw + (r % 2 ? bw / 2 : 0); g.fillStyle = shade(c, 0.82 + R() * 0.3); g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
    }
    noise(g, W, H, c, 0.3, 500, R);
  },
  stone(g, W, H, c, R) {
    g.fillStyle = shade(c, 0.6); g.fillRect(0, 0, W, H);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { g.fillStyle = shade(c, 0.85 + R() * 0.3); const x = i * W / 4 + (r % 2) * W / 8, y = r * H / 5; g.beginPath(); g.roundRect(x + 3, y + 3, W / 4 - 6, H / 5 - 6, 8); g.fill(); g.beginPath(); g.roundRect(x - W + 3, y + 3, W / 4 - 6, H / 5 - 6, 8); g.fill(); }
    noise(g, W, H, c, 0.25, 700, R);
  },
  cobble(g, W, H, c, R) {
    g.fillStyle = shade(c, 0.5); g.fillRect(0, 0, W, H);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = shade(c, 0.8 + R() * 0.35); g.beginPath(); g.ellipse(x * W / 8 + W / 16 + (y % 2) * W / 32, y * H / 8 + H / 16, W / 18, H / 19, R(), 0, 7); g.fill(); }
  },
  grass(g, W, H, c, R) {
    g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2200; i++) { g.strokeStyle = shade(c, 0.75 + R() * 0.5); g.lineWidth = 1.2; const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - 3 - R() * 5); g.stroke(); }
  },
  dirt(g, W, H, c, R) { g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H); noise(g, W, H, c, 0.4, 2500, R, [1, 4]); },
  sand(g, W, H, c, R) { g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H); noise(g, W, H, c, 0.18, 4000, R, [1, 2]); },
  tiles(g, W, H, c, R) {
    g.fillStyle = shade(c, 0.7); g.fillRect(0, 0, W, H);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = shade(c, 0.97 + R() * 0.06); g.fillRect(x * W / 4 + 2, y * H / 4 + 2, W / 4 - 4, H / 4 - 4); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x * W / 4 + 6, y * H / 4 + 6, W / 4 - 30, 6); }
  },
  plaster(g, W, H, c, R) { g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H); noise(g, W, H, c, 0.06, 1800, R, [2, 6]); },
  carpet(g, W, H, c, R) { g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H); noise(g, W, H, c, 0.16, 6000, R, [1, 2]); },
  metal(g, W, H, c, R) {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, shade(c, 1.1)); gr.addColorStop(1, shade(c, 0.85)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.05})`; g.fillRect(0, R() * H, W, 1); }
  },
  paper(g, W, H, c, R) { g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H); noise(g, W, H, c, 0.04, 1200, R, [1, 3]); },
  leaves(g, W, H, c, R) {
    g.fillStyle = shade(c, 0.7); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { g.fillStyle = shade(c, 0.8 + R() * 0.45); g.beginPath(); g.ellipse(R() * W, R() * H, 6 + R() * 6, 3 + R() * 3, R() * 3, 0, 7); g.fill(); }
  },
  water(g, W, H, c, R) {
    g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${0.08 + R() * 0.15})`; g.lineWidth = 2; const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 22, y); g.stroke(); }
  },
};
export const KINDS = Object.keys(DRAW);

const texCache = {};
export function surfaceTex(kind, color, seed = 1) {
  const key = `${kind}|${color}|${seed}`;
  if (texCache[key]) return texCache[key];
  if (!DRAW[kind]) throw new Error(`surface inconnue: ${kind} (dispo: ${KINDS.join(', ')})`);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  DRAW[kind](c.getContext('2d'), 256, 256, hexToRgb(color), rng(seed * 977 + kind.length));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.userData.worldTile = true;
  return (texCache[key] = t);
}

// Material + world scale: the texture repeats every `tile` world units on every face.
export function surface(kind, { color = '#cccccc', tile = 1, seed = 1, ...opts } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: surfaceTex(kind, color, seed), ...opts });
  m.userData.tile = tile;
  return m;
}

// Rewrite the UVs of a flat-faced mesh (box, rounded box, plane) so its texture keeps the same
// world size on every face. w = world size of one texture tile along [x, y, z] (or one number),
// rep = the texture's own repeat (already applied by three.js on top of the UVs).
export function worldUV(mesh, w, rep = [1, 1]) {
  const g = mesh.geometry.clone(); mesh.geometry = g;
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  if (!pos || !nor || !uv) return false;
  const W = Array.isArray(w) ? w : [w, w, w];
  const s = new THREE.Vector3(); mesh.getWorldScale(s);
  g.computeBoundingBox(); const mn = g.boundingBox.min;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const P = [(pos.getX(i) - mn.x) * Math.abs(s.x), (pos.getY(i) - mn.y) * Math.abs(s.y), (pos.getZ(i) - mn.z) * Math.abs(s.z)];
    let a, b; // face axes mapped to (u, v), same convention as BoxGeometry
    if (nx >= ny && nx >= nz) { a = 2; b = 1; } else if (ny >= nz) { a = 0; b = 2; } else { a = 0; b = 1; }
    uv.setXY(i, P[a] / (W[a] * rep[0]), P[b] / (W[b] * rep[1]));
  }
  uv.needsUpdate = true;
  return true;
}
