// Automatic visual QC, run on a rendered frame (window.qc()).
// Each shot declares its subjects with hero(S, name, character, opts) (see helpers.js).
// Checks per subject: in frame / big enough, face turned to camera, face not hidden
// behind another object, face not buried inside another object, eyes closed (info).
// Global check: camera inside an object.
import * as THREE from 'three';

const ray = new THREE.Raycaster();
const tmpBox = new THREE.Box3();

function isIgnorable(o) {
  if (o.userData && o.userData.qcIgnore) return true;
  if (o.isSprite || o.isPoints || o.isLine || o.isLineSegments) return true;
  const m = o.material;
  if (!m) return true;
  const mm = Array.isArray(m) ? m[0] : m;
  if (mm.transparent && mm.opacity < 0.5) return true;
  if (mm.blending === THREE.AdditiveBlending) return true;
  if (mm.visible === false) return true;
  return false;
}
function visibleInTree(o) { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }
function isDescendant(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
function label(o) {
  for (let p = o; p; p = p.parent) if (p.userData && p.userData.label) return p.userData.label;
  for (let p = o; p; p = p.parent) if (p.name) return p.name;
  const g = o.geometry && o.geometry.type ? o.geometry.type.replace('Geometry', '') : 'objet';
  return g;
}

export function facePoint(sub) {
  sub.face.updateWorldMatrix(true, false);
  const p = sub.face.getWorldPosition(new THREE.Vector3());
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(sub.face.getWorldQuaternion(new THREE.Quaternion())).normalize();
  if (sub.faceOffset) p.addScaledVector(n, sub.faceOffset);
  return { p, n };
}

export function runQC(S, renderer) {
  const out = [];
  const cam = S.cam; cam.updateMatrixWorld(true);
  const scene = S.scene; scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && visibleInTree(o) && !isIgnorable(o)) meshes.push(o); });
  const camPos = cam.position.clone();

  // camera inside a solid object
  for (const m of meshes) {
    tmpBox.setFromObject(m);
    const sz = tmpBox.getSize(new THREE.Vector3());
    if (Math.min(sz.x, sz.y, sz.z) < 0.02 || Math.max(sz.x, sz.y, sz.z) > 25) continue;
    if (tmpBox.containsPoint(camPos)) { out.push({ level: 'ERREUR', what: `caméra à l'intérieur de « ${label(m)} »` }); break; }
  }

  for (let sub of (S.subjects || [])) {
    if (!visibleInTree(sub.root)) continue;
    const name = sub.name;
    // S.qc = { focus: ['Nino'] } : only the focus subjects are required in this shot
    if (S.qc && S.qc.focus && !S.qc.focus.includes(name)) sub = { ...sub, required: false };
    const allow = (S.qc && S.qc.allow && S.qc.allow[name]) || [];
    if (allow.includes('back')) sub = { ...sub, allowBack: true };
    if (allow.includes('faceOut')) sub = { ...sub, allowFaceOut: true };
    if (allow.includes('hidden')) sub = { ...sub, allowHidden: true };
    // framing: projected bounding box of the whole subject
    const bb = new THREE.Box3().setFromObject(sub.root);
    const pts = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) pts.push(new THREE.Vector3(x, y, z).project(cam));
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), zs = pts.map(p => p.z);
    const behind = zs.every(z => z > 1);
    const minX = Math.max(-1, Math.min(...xs)), maxX = Math.min(1, Math.max(...xs)), minY = Math.max(-1, Math.min(...ys)), maxY = Math.min(1, Math.max(...ys));
    const visW = maxX - minX, visH = maxY - minY;
    const { p: fp, n: fn } = facePoint(sub);
    const fpS = fp.clone().project(cam);
    const faceIn = fpS.z < 1 && Math.abs(fpS.x) <= 1 && Math.abs(fpS.y) <= 1;
    const lvl = sub.required ? 'ERREUR' : 'info';
    if (behind || visW <= 0 || visH <= 0) { out.push({ level: lvl, what: `${name} hors du cadre` }); continue; }
    if (!faceIn && !sub.allowFaceOut) out.push({ level: lvl, what: `${name} : visage hors du cadre` });
    const hFrac = visH / 2;
    if (hFrac < (sub.minFrac ?? 0.06)) out.push({ level: sub.required ? 'ALERTE' : 'info', what: `${name} trop petit à l'écran (${Math.round(hFrac * 100)} % de la hauteur)` });
    if (!faceIn) continue;
    // facing the camera
    const toCam = camPos.clone().sub(fp).normalize();
    const dot = fn.dot(toCam);
    if (dot < (sub.minFacing ?? 0.15) && !sub.allowBack) out.push({ level: sub.required ? 'ALERTE' : 'info', what: `${name} : visage pas tourné vers la caméra (${dot < -0.2 ? 'de dos' : 'de profil'})` });
    // occlusion camera -> face
    const dist = camPos.distanceTo(fp);
    ray.set(camPos, fp.clone().sub(camPos).normalize()); ray.near = 0.02; ray.far = dist - 0.03;
    const hits = ray.intersectObjects(meshes, false).filter(h => !isDescendant(h.object, sub.root));
    if (hits.length && !sub.allowHidden) out.push({ level: lvl, what: `${name} : visage caché par « ${label(hits[0].object)} »` });
    // face buried in another object (e.g. a duvet over the head)
    const probe = fp.clone().addScaledVector(fn, 0.04);
    for (const m of meshes) {
      if (isDescendant(m, sub.root)) continue;
      tmpBox.setFromObject(m);
      const sz = tmpBox.getSize(new THREE.Vector3());
      if (Math.min(sz.x, sz.y, sz.z) < 0.02 || Math.max(sz.x, sz.y, sz.z) > 25) continue;
      if (!sub.allowHidden && tmpBox.containsPoint(probe) && m.geometry && m.geometry.type.startsWith('Box')) { out.push({ level: lvl, what: `${name} : visage recouvert par « ${label(m)} »` }); break; }
    }
    // eyes
    if (sub.eyesClosed && sub.eyesClosed() && !sub.allowClosed) out.push({ level: 'info', what: `${name} : yeux fermés` });
  }
  return out;
}
