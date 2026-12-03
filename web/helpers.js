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

// ---------------------------------------------------------------- smooth camera moves
const V = a => (a.isVector3 ? a.clone() : new THREE.Vector3(...a));
const smooth = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10); // ease in/out, no jerk

// Camera path through key poses, always smooth (spline + ease in/out), horizon kept level.
// keys: [{ pos:[x,y,z], look:[x,y,z], fov? }, ...] spread over the shot; u = t / d (0..1).
// Usage in a shot: return (t, d) => { camPath(S.cam, KEYS, t / d); ... }
export function camPath(cam, keys, u, { ease = true } = {}) {
  const k = ease ? smooth(u) : Math.min(1, Math.max(0, u));
  if (!cam.userData.paths) cam.userData.paths = new WeakMap();
  let c = cam.userData.paths.get(keys);
  if (!c) {
    const P = keys.map(q => V(q.pos)), L = keys.map(q => V(q.look));
    c = { pos: P.length > 1 ? new THREE.CatmullRomCurve3(P, false, 'centripetal') : null, look: L.length > 1 ? new THREE.CatmullRomCurve3(L, false, 'centripetal') : null, P, L };
    cam.userData.paths.set(keys, c);
  }
  cam.position.copy(c.pos ? c.pos.getPoint(k) : c.P[0]);
  cam.up.set(0, 1, 0); cam.lookAt(c.look ? c.look.getPoint(k) : c.L[0]);
  const fovs = keys.map(q => q.fov).filter(Boolean);
  if (fovs.length === keys.length && keys.length > 1) {
    const x = k * (keys.length - 1), i = Math.min(keys.length - 2, Math.floor(x));
    cam.fov = THREE.MathUtils.lerp(keys[i].fov, keys[i + 1].fov, x - i); cam.updateProjectionMatrix();
  } else if (fovs.length === 1 && keys[0].fov && cam.fov !== keys[0].fov) { cam.fov = keys[0].fov; cam.updateProjectionMatrix(); }
}

// Slow orbit around a point (classic "emotional" move). from/to in degrees, 0 = camera on +z side.
export function orbit(cam, center, { radius = 4, height = 1.5, from = -15, to = 15, lookY = 0 } = {}, u) {
  const a = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(from, to, smooth(u)));
  const c = V(center);
  cam.position.set(c.x + Math.sin(a) * radius, c.y + height, c.z + Math.cos(a) * radius);
  cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y + lookY, c.z);
}

// Gentle push-in / pull-out on a subject: dist goes from d0 to d1 along the current viewing axis.
export function push(cam, target, dir, d0, d1, u, lookOffset = [0, 0, 0]) {
  const t = V(target).add(V(lookOffset)), n = V(dir).normalize();
  cam.position.copy(t).addScaledVector(n, THREE.MathUtils.lerp(d0, d1, smooth(u)));
  cam.up.set(0, 1, 0); cam.lookAt(t);
}

// Handheld feeling without jitter: tiny, slow, smooth sway (amplitude in world units).
export function sway(cam, t, amp = 0.02) {
  cam.position.x += Math.sin(t * 0.7) * amp; cam.position.y += Math.sin(t * 0.53 + 1) * amp * 0.6;
}

// Which side of the line A->B the camera is on (+1 / -1). Keep the same sign for every shot of a
// dialogue/scene to respect the 180-degree rule (characters keep their left/right sides).
export function lineSide(cam, a, b) {
  const A = V(a), B = V(b), d = B.sub(A), c = cam.position.clone().sub(A);
  return Math.sign(d.x * c.z - d.z * c.x) || 1;
}

// v3: walk a character along a path (list of points, curved through them).
// u = 0 -> 1 over the walk. Returns the distance walked: pass it to pose({ dist }) so the feet never slide.
//   const { dist } = walkAlong(noah, [V(0,0,0), V(3,0,-2), V(6,0,-2)], u); noah.pose({ t, dist, mood: 'worried' });
const _walkCache = new WeakMap();
export function walkAlong(ch, points, u, { ground = null } = {}) {
  let curve = _walkCache.get(points);
  if (!curve) { curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'); _walkCache.set(points, curve); }
  const k = Math.min(1, Math.max(0, u));
  const p = curve.getPointAt(k), tg = curve.getTangentAt(Math.min(0.999, Math.max(0.001, k)));
  ch.root.position.set(p.x, ground ? ground(p.x, p.z) : p.y, p.z);
  ch.root.rotation.y = Math.atan2(tg.x, tg.z);
  return { dist: k * curve.getLength(), pos: p };
}
