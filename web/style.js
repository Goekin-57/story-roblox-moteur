// Global look of the blocks: rounded edges and outline thickness.
// Change STYLE once for the whole video (e.g. in shots.js: STYLE.round = 0 for sharp blocks).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const STYLE = {
  round: 0.07,      // corner radius as a fraction of the smallest side
  roundMax: 0.05,   // max radius in world units
  roundSeg: 2,      // smoothness of the corners
  outline: 0.65,    // multiplier on every outline thickness (1 = old look, 0 = none)
};

export const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x1a1020, side: THREE.BackSide });

const cache = new Map();
// Box geometry with softly rounded edges (cached by size).
export function blockGeo(w, h, d, round = STYLE.round) {
  const r = Math.min(STYLE.roundMax, Math.min(w, h, d) * round);
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${r.toFixed(4)}`;
  if (cache.has(key)) return cache.get(key);
  const g = r < 0.008 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, STYLE.roundSeg, r);
  cache.set(key, g);
  return g;
}

// Outline shell around a box mesh; ignored by the QC and by shadows.
export function addOutline(mesh, w, h, d, thickness, material = OUTLINE_MAT) {
  const t = thickness * STYLE.outline;
  if (t <= 0) return null;
  const o = new THREE.Mesh(mesh.geometry, material);
  o.scale.set(1 + t / w, 1 + t / h, 1 + t / d);
  o.userData.qcIgnore = true; o.userData.outline = true;
  o.castShadow = false; o.receiveShadow = false;
  mesh.add(o);
  return o;
}

export function isBoxLike(g) { return !!g && (g instanceof THREE.BoxGeometry || /Box/.test(g.type)); }
