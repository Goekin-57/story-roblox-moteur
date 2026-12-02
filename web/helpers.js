// Placement / framing helpers that remove the guesswork behind most visual bugs.
import * as THREE from 'three';

// Declare a subject for the automatic QC.
//   blocky characters (makeChar): face = ch.face, eyes read from ch.expr
//   plush-like characters: anything with .head (face direction = head +z)
// opts: required (default true), allowBack, allowClosed, allowFaceOut, minFrac, minFacing
export function hero(S, name, ch, opts = {}) {
  S.subjects = S.subjects || [];
  const sub = { name, root: ch.root, required: opts.required ?? true, ...opts };
  if (ch.face) { sub.face = ch.face; sub.eyesClosed = () => (ch.expr || {}).eye === 'closed'; }
  else { sub.face = ch.head; sub.faceOffset = 0.27 * ch.root.scale.x; sub.eyesClosed = () => (ch.lastEyes ?? 1) < 0.3; }
  ch.root.userData.label = ch.root.userData.label || name;
  S.subjects.push(sub);
  return ch;
}

// Turn an object (whose front is local +z) toward a world point, around Y only.
export function faceToward(obj, target, offset = 0) {
  const p = obj.getWorldPosition(new THREE.Vector3());
  obj.rotation.y = Math.atan2(target.x - p.x, target.z - p.z) + offset;
  return obj;
}

// Drop an object onto whatever surface is under (x, z): floor, mattress, table...
const down = new THREE.Raycaster();
export function placeOn(scene, obj, x, z, { from = 20, ignore = [] } = {}) {
  scene.updateMatrixWorld(true);
  down.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
  const skip = new Set(); [obj, ...ignore].forEach(o => o.traverse(c => skip.add(c)));
  const hits = down.intersectObjects(scene.children, true).filter(h => !skip.has(h.object) && h.object.isMesh && !h.object.userData.qcIgnore && h.face && h.face.normal.y > -0.1);
  const y = hits.length ? hits[0].point.y : 0;
  obj.position.set(x, y, z);
  return y;
}

// A small light that follows a hero so its colours stay true in any ambience.
export function heroLight(S, target, color = '#fff2e4', intensity = 3, dist = 4) {
  const l = new THREE.PointLight(color, intensity, dist, 1.5); S.scene.add(l);
  return () => { const p = target.getWorldPosition(new THREE.Vector3()); l.position.copy(p).lerp(S.cam.position, 0.35).add(new THREE.Vector3(0, 0.4, 0)); };
}

// Place the camera so that all the given points fit in a 9:16 frame.
// dir: direction from the subjects toward the camera; returns the look-at point.
export function frameAll(cam, points, dir, { margin = 1.25, fov } = {}) {
  if (fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  const c = new THREE.Vector3(); points.forEach(p => c.add(p)); c.multiplyScalar(1 / points.length);
  let r = 0.3; points.forEach(p => r = Math.max(r, p.distanceTo(c)));
  const vf = THREE.MathUtils.degToRad(cam.fov) / 2;
  const hf = Math.atan(Math.tan(vf) * cam.aspect);
  const d = (r * margin) / Math.sin(Math.min(vf, hf));
  cam.position.copy(c).addScaledVector(dir.clone().normalize(), d);
  cam.lookAt(c);
  return c;
}
