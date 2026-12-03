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
  // unnamed object: describe it by size and position so it can be found in the code
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const f = v => (Math.round(v * 10) / 10).toString();
  return `objet sans nom ${f(s.x)}×${f(s.y)}×${f(s.z)} à (${f(c.x)}, ${f(c.y)}, ${f(c.z)})`;
}

// ---- oriented-box helpers (exact for rotated objects, unlike Box3)
const _inv = new THREE.Matrix4(), _lp = new THREE.Vector3();
function localBox(m) { const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; }
function insideOBB(m, p, shrink = 0) {
  _inv.copy(m.matrixWorld).invert(); _lp.copy(p).applyMatrix4(_inv);
  const b = localBox(m);
  if (shrink) { const s = new THREE.Vector3(); m.getWorldScale(s); const k = [shrink / Math.abs(s.x || 1), shrink / Math.abs(s.y || 1), shrink / Math.abs(s.z || 1)];
    return _lp.x > b.min.x + k[0] && _lp.x < b.max.x - k[0] && _lp.y > b.min.y + k[1] && _lp.y < b.max.y - k[1] && _lp.z > b.min.z + k[2] && _lp.z < b.max.z - k[2]; }
  return b.containsPoint(_lp);
}
function distToOBB(m, p) { // world distance from p to the box surface (0 if inside)
  _inv.copy(m.matrixWorld).invert(); _lp.copy(p).applyMatrix4(_inv);
  const b = localBox(m), c = _lp.clone().clamp(b.min, b.max);
  return c.applyMatrix4(m.matrixWorld).distanceTo(p);
}
function worldSize(m) { const s = new THREE.Vector3(); m.getWorldScale(s); return localBox(m).getSize(new THREE.Vector3()).multiply(new THREE.Vector3(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z))); }
const isBoxG = g => !!g && (g instanceof THREE.BoxGeometry || /Box/.test(g.type));
function solid(m) { const sz = worldSize(m); return Math.min(sz.x, sz.y, sz.z) >= 0.02 && Math.max(sz.x, sz.y, sz.z) <= 25; }
function soft(o) { for (let p = o; p; p = p.parent) if (p.userData && p.userData.soft) return true; return false; }
function charOf(o) { for (let p = o; p; p = p.parent) if (p.userData && p.userData.char) return p; return null; }
function inFrustum(cam, m) { const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return f.intersectsObject(m); }
function screenFrac(cam, m) { // fraction of the screen covered by the mesh's bounding box
  const bb = new THREE.Box3().setFromObject(m); const xs = [], ys = [];
  for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { const v = new THREE.Vector3(x, y, z).project(cam); if (v.z > 1) continue; xs.push(Math.max(-1, Math.min(1, v.x))); ys.push(Math.max(-1, Math.min(1, v.y))); }
  if (!xs.length) return 0; return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) / 4;
}

// z-fighting: two different boxes sharing the same surface (same plane, overlapping) flicker
export function faceList(m) {
  const b = localBox(m), out = [], e = m.matrixWorld.elements;
  const ax = [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(e[8], e[9], e[10])];
  const len = ax.map(a => a.length()); ax.forEach(a => a.normalize());
  const c = b.getCenter(new THREE.Vector3()).applyMatrix4(m.matrixWorld);
  const half = b.getSize(new THREE.Vector3()).multiplyScalar(0.5); const h = [half.x * len[0], half.y * len[1], half.z * len[2]];
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const n = ax[k].clone().multiplyScalar(s), p = c.clone().addScaledVector(n, h[k]);
    const i = (k + 1) % 3, j = (k + 2) % 3;
    out.push({ n, p, k, a: ax[i], b: ax[j], ha: h[i], hb: h[j], hk: h[k], area: 4 * h[i] * h[j] });
  }
  return out;
}
export function coplanarOverlap(F, G) {
  if (F.n.dot(G.n) < 0.999 && F.n.dot(G.n) > -0.999) return 0;
  const gap = Math.abs(G.p.clone().sub(F.p).dot(F.n)); if (gap > 0.0015) return 0;
  const d = G.p.clone().sub(F.p);
  // project G's extent onto F's in-plane axes (exact when edges are aligned, conservative otherwise)
  const ga = Math.abs(G.a.dot(F.a)) * G.ha + Math.abs(G.b.dot(F.a)) * G.hb, gb = Math.abs(G.a.dot(F.b)) * G.ha + Math.abs(G.b.dot(F.b)) * G.hb;
  const oa = Math.min(F.ha, d.dot(F.a) + ga) - Math.max(-F.ha, d.dot(F.a) - ga), ob = Math.min(F.hb, d.dot(F.b) + gb) - Math.max(-F.hb, d.dot(F.b) - gb);
  return oa > 0.01 && ob > 0.01 ? oa * ob : 0;
}

export function facePoint(sub) {
  sub.face.updateWorldMatrix(true, false);
  const p = sub.face.getWorldPosition(new THREE.Vector3());
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(sub.face.getWorldQuaternion(new THREE.Quaternion())).normalize();
  if (sub.faceOffset) p.addScaledVector(n, sub.faceOffset);
  return { p, n };
}

export function screenData(S) {
  const cam = S.cam; cam.updateMatrixWorld(true); S.scene.updateMatrixWorld(true);
  const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  const subs = [];
  for (const sub of (S.subjects || [])) {
    if (!visibleInTree(sub.root)) continue;
    const { p } = facePoint(sub); const v = p.clone().project(cam);
    const bb = new THREE.Box3().setFromObject(sub.root); const h = bb.getSize(new THREE.Vector3()).y;
    const xs = [], ys = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) { const q = new THREE.Vector3(x, y, z).project(cam); if (q.z > 1) continue; xs.push(Math.max(-1, Math.min(1, q.x))); ys.push(Math.max(-1, Math.min(1, q.y))); }
    const size = xs.length ? Math.max((Math.max(...xs) - Math.min(...xs)) * cam.aspect, Math.max(...ys) - Math.min(...ys)) / 2 : 0;  // fraction of screen height
    if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) continue;
    subs.push({ name: sub.name, x: v.x, y: v.y, size, h, req: !!sub.required });
  }
  return { pos: cam.position.toArray(), dir: dir.toArray(), fov: cam.fov, subs };
}

export function runQC(S, renderer) {
  const out = [];
  const cam = S.cam; cam.updateMatrixWorld(true);
  const scene = S.scene; scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && visibleInTree(o) && !isIgnorable(o)) meshes.push(o); });
  const camPos = cam.position.clone();

  const allowCam = (S.qc && S.qc.allowCam) || [];   // e.g. ['tilt', 'close', 'zfight', 'clip']
  // camera inside a solid object
  for (const m of meshes) {
    if (m.isInstancedMesh || !solid(m)) continue; // instanced: the bbox is one instance at the origin
    if (insideOBB(m, camPos)) { out.push({ level: 'ERREUR', what: `caméra à l'intérieur de « ${label(m)} »` }); break; }
  }
  // camera so close to an object that it gets sliced by the near plane
  if (!allowCam.includes('close')) for (const m of meshes) {
    if (m.isInstancedMesh || !solid(m) || insideOBB(m, camPos)) continue;
    const dd = distToOBB(m, camPos);
    if (dd < cam.near * 1.5 && inFrustum(cam, m)) { out.push({ level: 'ALERTE', what: `caméra collée à « ${label(m)} » (objet coupé à l'image)` }); break; }
  }
  // horizon: camera rolled sideways
  { const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); const roll = Math.asin(Math.max(-1, Math.min(1, right.y))) * 180 / Math.PI;
    if (Math.abs(roll) > 4 && !allowCam.includes('tilt')) out.push({ level: Math.abs(roll) > 10 ? 'ALERTE' : 'info', what: `caméra penchée de ${Math.round(Math.abs(roll))}° (horizon pas droit)` }); }
  // z-fighting between boxes on screen
  if (!allowCam.includes('zfight')) {
    const boxes = meshes.filter(m => isBoxG(m.geometry) && !m.isInstancedMesh && solid(m) && inFrustum(cam, m) && screenFrac(cam, m) > 0.004);
    const faces = boxes.map(faceList), boxesW = boxes.map(m => new THREE.Box3().setFromObject(m).expandByScalar(0.01));
    let n = 0;
    for (let i = 0; i < boxes.length && n < 3; i++) for (let j = i + 1; j < boxes.length && n < 3; j++) {
      if (!boxesW[i].intersectsBox(boxesW[j]) || boxes[i].material === boxes[j].material && !boxes[i].material.map) continue;
      let best = 0, at = null; for (const F of faces[i]) for (const G of faces[j]) { if (F.n.dot(G.n) < 0) continue; const o = coplanarOverlap(F, G); if (o > best) { best = o; at = F.p; } }
      if (!best) continue;
      const dist = Math.max(0.1, at.distanceTo(camPos)), hh = 2 * dist * Math.tan(cam.fov * Math.PI / 360);
      if (best / (hh * hh * cam.aspect) > 0.002) { n++; out.push({ level: 'ALERTE', what: `scintillement : « ${label(boxes[i])} » et « ${label(boxes[j])} » ont une face au même endroit` }); }
    }
  }
  // stretched textures on large planes (boxes are fixed automatically by look.js)
  for (const m of meshes) {
    const mt = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mt.map || mt.map.wrapS !== THREE.RepeatWrapping || m.geometry.type !== 'PlaneGeometry' || m.userData.keepUV || (mt.userData && mt.userData.tile)) continue;
    const img = mt.map.image; if (!img || !img.width) continue;
    const sz = worldSize(m), dims = [sz.x, sz.y, sz.z].sort((a, b) => b - a);
    const p = m.geometry.parameters, sc = new THREE.Vector3(); m.getWorldScale(sc);
    const tw = p.width * Math.abs(sc.x) / mt.map.repeat.x, th = p.height * Math.abs(sc.y) / mt.map.repeat.y;
    const r = (tw / th) / (img.width / img.height);
    if ((r > 2.2 || r < 0.45) && screenFrac(cam, m) > 0.05) out.push({ level: 'ALERTE', what: `texture étirée sur « ${label(m)} » (x${(r > 1 ? r : 1 / r).toFixed(1)})` });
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
    // face decal buried inside the character's own head or hair (e.g. head scaled without its face)
    {
      const probe = fp.clone().addScaledVector(fn, 0.003);
      const own = []; sub.root.traverse(o => { if (o.isMesh && o !== sub.face && !o.userData.qcIgnore && visibleInTree(o) && !isDescendant(o, sub.face) && !isIgnorable(o)) own.push(o); });
      const inside = own.find(m => insideOBB(m, probe));
      if (inside && sub.face.isMesh) { out.push({ level: 'ERREUR', what: `${name} : visage enfoui dans sa propre tête (« ${label(inside) === name ? 'tête ou cheveux' : label(inside)} »), on ne voit plus les yeux` }); continue; }
    }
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
      if (isDescendant(m, sub.root) || !solid(m)) continue;
      if (!sub.allowHidden && isBoxG(m.geometry) && insideOBB(m, probe)) { out.push({ level: lvl, what: `${name} : visage recouvert par « ${label(m)} »` }); break; }
    }
    // body parts going through furniture / other characters ("texture inside another")
    if (!allow.includes('clip')) {
      const parts = []; sub.root.traverse(o => { if (o.isMesh && !o.userData.qcIgnore && isBoxG(o.geometry) && visibleInTree(o)) parts.push(o); });
      let hit = null;
      for (const part of parts) {
        const c = new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3());
        for (const m of meshes) {
          if (isDescendant(m, sub.root) || soft(m) || !solid(m) || !isBoxG(m.geometry)) continue;
          if (charOf(m)) continue; // touching another character (hug, hand in hand) is fine
          if (heldBy(m)) continue; // an object held in a hand touches its holder by design
          if (insideOBB(m, c, 0.04)) { hit = [part, m]; break; }
        }
        if (hit) break;
      }
      if (hit) out.push({ level: sub.required ? 'ALERTE' : 'info', what: `${name} : une partie du corps traverse « ${label(hit[1])} »` });
    }
    // eyes
    if (sub.eyesClosed && sub.eyesClosed() && !sub.allowClosed) out.push({ level: 'info', what: `${name} : yeux fermés` });
  }
  return out;
}

// ---------------------------------------------------------------- v4 checks: contacts, held objects, pose signatures
const _rc = new THREE.Raycaster(), _down = new THREE.Vector3(0, -1, 0), _pp = new THREE.Vector3(), _hp = new THREE.Vector3();
const AIR = ['jump', 'fly', 'swim', 'sleep', 'lie', 'climb', 'fall', 'getUp', 'sit'];
export function contactQC(S) {
  const out = [], allow = (S.qc && S.qc.allow) || {};
  const ground = [];
  S.scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && visibleInTree(o) && !isIgnorable(o) && !o.userData.char && !inCharacter(o)) ground.push(o); });
  _rc.far = 60;
  S.scene.traverse(o => {
    const ch = o.userData && (o.userData.char || o.userData.creature); if (!ch || !visibleInTree(o)) return;
    const name = ch.name || o.name || o.userData.label || 'personnage';
    if ((allow[name] || []).includes('air') || AIR.includes(ch._act) || ch.D?.swim) return;
    o.getWorldPosition(_pp);
    // ray from knee height: a roof, an awning or a tree above the character must not count as ground
    _rc.set(_pp.clone().add(new THREE.Vector3(0, 0.7, 0)), _down);
    const hit = _rc.intersectObjects(ground, false)[0];
    if (!hit) return;
    const gap = _pp.y - hit.point.y;
    if (gap > 0.3) out.push({ level: 'ALERTE', what: `${name} flotte au-dessus du sol (${gap.toFixed(2)})` });
    else if (gap < -0.3) out.push({ level: 'ALERTE', what: `${name} est enfoncé dans « ${label(hit.object)} » (${(-gap).toFixed(2)})` });
  });
  // objects held by a hand must stay in the hand
  S.scene.traverse(o => {
    const by = o.userData && o.userData.heldBy; if (!by || !by.hand) return;
    o.getWorldPosition(_pp); by.hand(o.userData.heldSide || 'R').getWorldPosition(_hp);
    if (_pp.distanceTo(_hp) > 0.6) out.push({ level: 'ALERTE', what: `« ${o.userData.label || o.name || 'objet'} » n'est plus dans la main de ${by.name}` });
  });
  return out;
}
function heldBy(o) { for (let p = o; p; p = p.parent) if (p.userData && p.userData.heldBy) return p.userData.heldBy; return null; }
function inCharacter(o) { for (let p = o; p; p = p.parent) if (p.userData && (p.userData.char || p.userData.creature)) return true; return false; }
// compact signature of every character (position + joints), to find frozen characters and teleports between samples
export function poseSignature(S) {
  const sig = {};
  S.scene.traverse(o => {
    const ch = o.userData && (o.userData.char || o.userData.creature); if (!ch || ch.extra) return;
    const name = ch.name || o.userData.label || o.name;
    o.getWorldPosition(_pp);
    const j = [];
    o.traverse(c => { if (c.isGroup) j.push(+c.rotation.x.toFixed(3), +c.rotation.y.toFixed(3), +c.rotation.z.toFixed(3)); });
    sig[name] = { p: [+_pp.x.toFixed(3), +_pp.y.toFixed(3), +_pp.z.toFixed(3)], j: j.join(','), hero: !!ch.hero };
  });
  return sig;
}
