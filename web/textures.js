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
      const k = 0.86 + R() * 0.24, y0 = i * H / n; g.fillStyle = shade(c, k); g.fillRect(0, y0, W, H / n);
      for (let j = 0; j < 12; j++) { const y = y0 + R() * H / n; g.strokeStyle = shade(c, k * (0.8 + R() * 0.14)); g.lineWidth = 0.8 + R() * 1.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + j) * 1.5); g.stroke(); }
      if (R() < 0.5) { g.fillStyle = shade(c, k * 0.6); g.beginPath(); g.ellipse(R() * W, y0 + H / n / 2, 6, 3, 0, 0, 7); g.fill(); }
      g.fillStyle = shade(c, k * 1.12); g.fillRect(0, y0 + 3, W, 1.5);
      g.fillStyle = shade(c, 0.45); g.fillRect(0, y0, W, 3);
      const cut = R() * W; g.fillRect(cut, y0, 3, H / n);
      g.fillStyle = shade(c, 0.35); for (const nx of [cut - 7, cut + 9]) { g.fillRect(nx, y0 + 10, 3, 3); g.fillRect(nx, y0 + H / n - 13, 3, 3); }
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
    g.fillStyle = '#cfc5b6'; g.fillRect(0, 0, W, H);
    const bh = H / 8, bw = W / 4;
    for (let r = 0; r < 8; r++) for (let i = -1; i < 5; i++) {
      const x = i * bw + (r % 2 ? bw / 2 : 0), y = r * bh, k = 0.8 + R() * 0.32;
      g.fillStyle = shade(c, k); g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = shade(c, k * 1.15); g.fillRect(x + 2, y + 2, bw - 4, 2);          // lit top edge
      g.fillStyle = shade(c, k * 0.7); g.fillRect(x + 2, y + bh - 4, bw - 4, 2);       // shaded bottom edge
      if (R() < 0.3) { g.fillStyle = shade(c, k * 0.82); g.fillRect(x + 4 + R() * (bw - 16), y + 4 + R() * (bh - 10), 6 + R() * 8, 2 + R() * 3); }
    }
    noise(g, W, H, c, 0.3, 500, R);
  },
  stone(g, W, H, c, R) {
    g.fillStyle = shade(c, 0.55); g.fillRect(0, 0, W, H);
    for (let r = 0; r < 5; r++) for (let i = -1; i < 5; i++) {
      const w = W / 4 * (0.8 + R() * 0.4), x = i * W / 4 + (r % 2) * W / 8, y = r * H / 5, k = 0.8 + R() * 0.35;
      for (const ox of [0, W]) {
        const gr = g.createLinearGradient(0, y, 0, y + H / 5); gr.addColorStop(0, shade(c, k * 1.12)); gr.addColorStop(1, shade(c, k * 0.82));
        g.fillStyle = gr; g.beginPath(); g.roundRect(x + 3 - ox, y + 3, w - 6, H / 5 - 6, 9); g.fill();
      }
    }
    noise(g, W, H, c, 0.25, 700, R);
  },
  cobble(g, W, H, c, R) {
    // irregular stones on a jittered grid, each with its own tone, a lit top edge and a dark joint
    g.fillStyle = shade(c, 0.55); g.fillRect(0, 0, W, H);
    const n = 6, cs = W / n;
    for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
      const cx = (x + 0.5 + (y % 2 ? 0.5 : 0)) * cs + (R() - 0.5) * cs * 0.4, cy = (y + 0.5) * cs + (R() - 0.5) * cs * 0.35;
      const rx = cs * (0.52 + R() * 0.14), ry = cs * (0.46 + R() * 0.14), rot = (R() - 0.5) * 1.6, k = 0.74 + R() * 0.44;
      const pts = []; const ns = 5 + ((R() * 4) | 0); for (let a = 0; a < ns; a++) { const t = (a + R() * 0.5) / ns * Math.PI * 2, j = 0.8 + R() * 0.22; pts.push([Math.cos(t) * rx * j, Math.sin(t) * ry * j]); }
      for (const [ox, oy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) {
        g.save(); g.translate(cx + ox, cy + oy); g.rotate(rot);
        g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath();
        const gr = g.createLinearGradient(-rx, -ry, rx, ry); gr.addColorStop(0, shade(c, k * 1.18)); gr.addColorStop(0.55, shade(c, k)); gr.addColorStop(1, shade(c, k * 0.72));
        g.fillStyle = gr; g.fill(); g.strokeStyle = shade(c, 0.45); g.lineWidth = 1.6; g.stroke(); g.restore();
      }
    }
  },
  grass(g, W, H, c, R) {
    g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { const x = R() * W, y = R() * H, r = 20 + R() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); const k = R() < 0.5 ? 0.86 : 1.1; gr.addColorStop(0, shade(c, k)); gr.addColorStop(1, shade(c, 1)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 2600; i++) { g.strokeStyle = shade(c, 0.72 + R() * 0.55); g.lineWidth = 1.1; const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - 3 - R() * 5); g.stroke(); }
  },
  dirt(g, W, H, c, R) {
    g.fillStyle = shade(c, 1); g.fillRect(0, 0, W, H); noise(g, W, H, c, 0.4, 2500, R, [1, 4]);
    for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * H, r = 1.5 + R() * 3.5, k = 0.8 + R() * 0.5; g.fillStyle = shade(c, k * 0.7); g.beginPath(); g.ellipse(x + 1, y + 1, r, r * 0.8, 0, 0, 7); g.fill(); g.fillStyle = shade(c, k * 1.15); g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, 7); g.fill(); }
  },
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

// v3 detail layer: soft stains, fine speckles and, for hard materials, small scratches / chips
const GRIME = { wood: [0.10, 1], planks: [0.12, 1], brick: [0.16, 1], stone: [0.16, 1], cobble: [0.14, 1], tiles: [0.07, 1], plaster: [0.10, 1], metal: [0.08, 1], dirt: [0.10, 0], sand: [0.06, 0], grass: [0.08, 0], fabric: [0.05, 0], knit: [0.04, 0], carpet: [0.06, 0], paper: [0.04, 0], leaves: [0.08, 0], water: [0, 0] };
function grime(g, S, kind, R) {
  const [amt, hard] = GRIME[kind] || [0.08, 0];
  if (!amt) return;
  // large soft stains (tile-safe: drawn on the 9 wrapped copies)
  for (let i = 0; i < 9; i++) {
    const x = R() * S, y = R() * S, r = S * (0.08 + R() * 0.18), dark = R() < 0.7;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, dark ? `rgba(30,22,10,${amt * 0.9})` : `rgba(255,250,235,${amt * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  // fine speckles
  for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${amt * 0.5})` : `rgba(255,255,255,${amt * 0.35})`; g.fillRect(R() * S, R() * S, 1 + R() * 1.5, 1 + R() * 1.5); }
  if (!hard) return;
  // scratches and chips
  for (let i = 0; i < 14; i++) {
    const x = R() * S, y = R() * S, a = R() * Math.PI, l = 8 + R() * 30;
    g.strokeStyle = `rgba(0,0,0,${amt * 1.2})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${amt * 0.8})`; g.beginPath(); g.moveTo(x + 1, y + 1); g.lineTo(x + 1 + Math.cos(a) * l, y + 1 + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(20,15,10,${amt * 1.3})`; g.beginPath(); g.ellipse(R() * S, R() * S, 2 + R() * 4, 1.5 + R() * 3, R() * 3, 0, 7); g.fill(); }
}

const texCache = {};
export function surfaceTex(kind, color, seed = 1) {
  const key = `${kind}|${color}|${seed}`;
  if (texCache[key]) return texCache[key];
  if (!DRAW[kind]) throw new Error(`surface inconnue: ${kind} (dispo: ${KINDS.join(', ')})`);
  // drawn at 512 px (the drawers work in a 256 space, scaled x2), then a detail layer at full resolution
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.save(); g.scale(2, 2);
  const R = rng(seed * 977 + kind.length);
  DRAW[kind](g, 256, 256, hexToRgb(color), R);
  g.restore(); grime(g, 512, kind, R);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.userData.worldTile = true; t.userData.kind = kind;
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
