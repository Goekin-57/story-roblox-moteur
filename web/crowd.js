// v3: crowds of extras (« figurants ») with varied looks, some walking back and forth, some chatting in pairs.
// Positions depend only on t, so any frame can be rendered on its own (workers, resume).
//   const crowd = makeCrowd(S.scene, { area: [-10, -6, 10, 6], n: 14, seed: 3 });
//   in update(t): crowd.update(t);
// Extras are left out of the QC subjects (they are not the story), and out of the ground dressing.
import * as THREE from 'three';
import { makeChar, rng } from './base.js';

export const LOOKS = {
  skins: ['#f1c9a5', '#e2a878', '#c98654', '#a8693e', '#7a4a2a', '#5a3620'],
  hairs: ['#1a1410', '#3a2418', '#5a3418', '#8a5a2a', '#c89a4a', '#d8c8a8', '#a03a20'],
  shirts: ['#e04a4a', '#2fc4b2', '#f2c14e', '#4a7ae0', '#9a5ad0', '#f08a3a', '#58b05a', '#e8e8e8', '#2a2a3a', '#f0a0b0'],
  pants: ['#2b2f4a', '#3a3a3a', '#4a3a2c', '#3b5f9a', '#6a6a72', '#2a4a3a'],
  shoes: ['#2a1e16', '#c73a3a', '#f2f2f2', '#333333', '#6a4a32'],
};
const HAIR = ['messy', 'short', 'bun', 'long', 'bob', 'ponytail', 'pigtails', 'spiky', 'curly', 'afro', 'bald'];
const TOPS = [null, null, null, 'jacket', 'hoodie', 'vest', 'overalls'];
const PATTERNS = [null, null, null, 'stripes', 'plaid', 'dots', 'check'];
const HATS = [null, null, null, null, 'beanie', 'cap', 'flat', 'straw'];

// random but coherent outfit (same seed = same person); override anything with `over`
export function randomLook(seed, over = {}) {
  const R = rng(seed * 7919 + 13), pick = a => a[(R() * a.length) | 0];
  const shirt = pick(LOOKS.shirts);
  const pattern = pick(PATTERNS);
  const dark = new THREE.Color(shirt).multiplyScalar(0.62).getStyle();
  const o = {
    name: 'Figurant', seed, skin: pick(LOOKS.skins), hair: pick(LOOKS.hairs), hairStyle: pick(HAIR),
    shirt, stripe: pattern ? pick(['#ffffff', '#2a2a3a', dark]) : null, pattern, top: pick(TOPS),
    jacket: pick(['#3a4a6a', '#6a3a2a', '#2a2a2a', '#5a6a3a', '#8a7a5a']), vest: pick(['#5a3a2a', '#2a3a5a', '#6a6a6a']),
    overalls: pick(['#3b5f9a', '#6a4a2a']), pants: pick(LOOKS.pants), shoes: pick(LOOKS.shoes),
    hat: pick(HATS), hatColor: pick(['#c0303a', '#2a4a8a', '#3a3a3a', '#d8a84a']),
    glasses: R() < 0.15, backpack: R() < 0.12 ? pick(['#e05a3a', '#3a6ae0', '#58b05a']) : null,
    scarf: R() < 0.1 ? pick(['#e04a4a', '#f2c14e', '#4a7ae0']) : null,
  };
  if (o.hat === 'straw' && R() < 0.5) o.hat = null;
  return { ...o, ...over };
}

export function makeCrowd(scene, { area = [-8, -8, 8, 8], n = 12, seed = 1, walkers = 0.6, ground = null, scale = 1, avoid = [], looks = {} } = {}) {
  const R = rng(seed * 31 + 7);
  const [x0, z0, x1, z1] = area;
  const extras = [];
  const group = new THREE.Group(); group.name = 'foule'; scene.add(group);
  const free = (x, z) => avoid.every(([ax, az, ar]) => Math.hypot(x - ax, z - az) > ar);
  for (let i = 0; i < n; i++) {
    const ch = makeChar(randomLook(seed * 100 + i, looks));
    ch.extra = true; ch.root.userData.noDress = true; ch.root.scale.setScalar(scale * (0.92 + R() * 0.12));
    group.add(ch.root);
    let x, z, tries = 0;
    do { x = x0 + R() * (x1 - x0); z = z0 + R() * (z1 - z0); tries++; } while (!free(x, z) && tries < 30);
    const e = { ch, x, z, phase: R() * 100 };
    if (R() < walkers) {
      const alongX = R() < 0.5, len = Math.min(alongX ? x1 - x0 : z1 - z0, 4 + R() * 8);
      e.walk = { alongX, len, v: 0.9 + R() * 0.5, start: R() * len };
      if (alongX) e.x = Math.min(x, x1 - len); else e.z = Math.min(z, z1 - len);
    } else {
      e.mood = ['neutral', 'smile', 'happy', 'thinking'][(R() * 4) | 0];
      e.yaw = R() * Math.PI * 2;
      e.talk = R() < 0.6;
    }
    extras.push(e);
  }
  // idle extras close to each other turn to talk together
  for (const a of extras) if (!a.walk) {
    let best = null;
    for (const b of extras) if (b !== a && !b.walk) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 3 && (!best || d < best.d)) best = { b, d }; }
    if (best) a.yaw = Math.atan2(best.b.x - a.x, best.b.z - a.z);
  }
  function update(t) {
    for (const e of extras) {
      const { ch } = e;
      if (e.walk) {
        const w = e.walk, s = (w.start + t * w.v) % (2 * w.len), fwd = s < w.len, d = fwd ? s : 2 * w.len - s;
        const x = w.alongX ? e.x + d : e.x, z = w.alongX ? e.z : e.z + d;
        ch.root.position.set(x, ground ? ground(x, z) : 0, z);
        ch.root.rotation.y = w.alongX ? (fwd ? Math.PI / 2 : -Math.PI / 2) : (fwd ? 0 : Math.PI);
        ch.pose({ t: t + e.phase, dist: w.start + t * w.v });
      } else {
        ch.root.position.set(e.x, ground ? ground(e.x, e.z) : 0, e.z);
        ch.root.rotation.y = e.yaw;
        ch.pose({ t: t + e.phase, mood: e.mood, talk: e.talk && Math.sin((t + e.phase) * 0.8) > 0 });
      }
    }
  }
  update(0);
  return { group, extras, update };
}
