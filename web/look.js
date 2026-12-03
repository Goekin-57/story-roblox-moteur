// Automatic finishing pass, run once after each shot is built (index.html calls polish()).
// - textures: sharp filtering, and no stretched textures on blocks (UVs follow the real size of each face)
// - outlines and helper meshes are excluded from the QC
// - shadows: clean bias on every shadow-casting light
// Opt out per object with obj.userData.keepUV = true.
import * as THREE from 'three';
import { worldUV } from './textures.js';
import { faceList, coplanarOverlap } from './qc.js';
import { detail } from './detail.js';

const isBox = g => !!g && (g instanceof THREE.BoxGeometry || /Box/.test(g.type));
const isPlane = g => !!g && g.type === 'PlaneGeometry';

function stretchFix(mesh, map) {
  const g = mesh.geometry; g.computeBoundingBox();
  const sc = new THREE.Vector3(); mesh.getWorldScale(sc);
  const d = g.boundingBox.getSize(new THREE.Vector3()).multiply(new THREE.Vector3(Math.abs(sc.x), Math.abs(sc.y), Math.abs(sc.z)));
  const D = [d.x, d.y, d.z];
  if (Math.min(...D) <= 0) return false;
  const [rx, ry] = [map.repeat.x, map.repeat.y];
  // faces: [u axis, v axis, area]
  const faces = [[2, 1, d.z * d.y], [0, 2, d.x * d.z], [0, 1, d.x * d.y]];
  const main = faces.reduce((a, b) => (b[2] > a[2] ? b : a));
  const tile = [0, 0, 0];
  tile[main[0]] = D[main[0]] / rx; tile[main[1]] = D[main[1]] / ry;
  const other = 3 - main[0] - main[1]; tile[other] = (tile[main[0]] + tile[main[1]]) / 2;
  // is any sizeable face stretched compared to the main face?
  let bad = false;
  for (const f of faces) {
    if (f === main || f[2] < main[2] * 0.12) continue;
    const asp = (D[f[0]] / rx) / (D[f[1]] / ry), ref = tile[f[0]] / tile[f[1]];
    const r = asp / ref;
    if (r > 1.6 || r < 0.62) bad = true;
  }
  if (!bad) return false;
  return worldUV(mesh, tile, [rx, ry]);
}

export function polish(S, renderer) {
  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
  const stats = { uvFixed: 0, world: 0 };
  S.scene.traverse(o => {
    if (o.isLight && o.castShadow && o.shadow) {
      if (o.shadow.radius < 2.5) o.shadow.radius = 2.5; // softer shadow edges
      if (o.isPointLight || o.isSpotLight) { o.shadow.bias = Math.min(o.shadow.bias, -0.0005); o.shadow.normalBias = Math.max(o.shadow.normalBias, 0.02); }
    }
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m) return;
    // outline shells (BackSide basic material) never count as obstacles for the QC
    if (m.isMeshBasicMaterial && m.side === THREE.BackSide) { o.userData.qcIgnore = true; o.castShadow = false; }
    const map = m.map;
    if (!map) return;
    if (map.anisotropy < maxAniso) { map.anisotropy = maxAniso; map.needsUpdate = true; }
    if (o.userData.keepUV || o.isInstancedMesh) return;
    if (m.userData && m.userData.tile && (isBox(o.geometry) || isPlane(o.geometry))) {
      if (worldUV(o, m.userData.tile)) stats.world++;
    } else if (isBox(o.geometry) && map.wrapS === THREE.RepeatWrapping) {
      if (stretchFix(o, map)) stats.uvFixed++;
    }
  });
  // z-fighting: when two boxes share a surface, shrink the smaller one very slightly
  if (S.fixZFight !== false) {
    const boxes = [];
    S.scene.updateMatrixWorld(true);
    S.scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.qcIgnore && isBox(o.geometry)) boxes.push(o); });
    const bb = boxes.map(m => new THREE.Box3().setFromObject(m).expandByScalar(0.005));
    const vol = boxes.map(m => { const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); return s.x * s.y * s.z; });
    const shrunk = new Set();
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      if (!bb[i].intersectsBox(bb[j])) continue;
      const k = vol[i] < vol[j] ? i : j;
      // every axis on which the two boxes share a face (a sofa arm can share its bottom AND its front with the seat)
      const hits = new Map();
      for (const F of faceList(boxes[i])) for (const G of faceList(boxes[j])) if (F.n.dot(G.n) > 0 && coplanarOverlap(F, G) > 0) { const H = k === i ? F : G; hits.set(H.k, H); }
      const m = boxes[k];
      for (const [kk, H] of hits) {
        const ax = ['x', 'y', 'z'][kk]; if (shrunk.has(m.uuid + ax)) continue;
        // pull the smaller box's two faces on that axis inward by 2.5 mm (invisible, kills the flicker)
        m.scale[ax] *= Math.max(0.9, 1 - 0.0025 / Math.max(H.hk, 0.001)); m.updateMatrixWorld(true);
        shrunk.add(m.uuid + ax); stats.zfix = (stats.zfix || 0) + 1;
      }
    }
  }
  if (S.detail !== false) stats.detail = detail(S);
  S.polishStats = stats;
  return stats;
}
