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

// ---------------------------------------------------------------- v4 interactions (all depend only on t: any frame renders alone)
const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a))); return k * k * (3 - 2 * k); };
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
// Where a "place" is: Vector3 / [x,y,z] / Object3D / { hand: perso, side }
function placePos(pl, out) {
  if (!pl) return null;
  if (pl.isVector3) return out.copy(pl);
  if (Array.isArray(pl)) return out.set(pl[0], pl[1], pl[2]);
  if (pl.hand) return pl.hand.hand(pl.side || 'R').getWorldPosition(out);
  if (pl.isObject3D) return pl.getWorldPosition(out);
  return null;
}
// An object picked up by `who` at grab=[reachStart, contact], released at release=[start, contact] onto `to`.
// Returns tick(t) -> { reach: Vector3|null, k } to pass to pose({ reachR: reach, reachK: k }).
// The object never teleports: it rests at `from` until the hand touches it, follows the hand, then rests at `to`.
export function carry(obj, who, { side = 'R', from = null, grab = [0, 0.4], release = null, to = null, giveTo = null } = {}) {
  const rest = from ? placePos(from, new THREE.Vector3()) : obj.getWorldPosition(new THREE.Vector3());
  const restQ = obj.getWorldQuaternion(new THREE.Quaternion());
  const scene = () => { let p = obj; while (p.parent) p = p.parent; return p; };
  return t => {
    const S0 = scene(); if (obj.parent !== S0) S0.attach(obj);
    const [g0, g1] = grab, [r0, r1] = release || [Infinity, Infinity];
    let reach = null, k = 0;
    const hand = (giveTo && t >= r1) ? giveTo.hand(side === 'R' ? 'L' : 'R') : who.hand(side);
    if (t < g1) { obj.position.copy(rest); obj.quaternion.copy(restQ); reach = rest; k = sstep(g0, g1, t); }
    else if (t < r1 || giveTo) {
      hand.updateWorldMatrix(true, false); hand.matrixWorld.decompose(_p, _q, _s);
      obj.position.copy(_p); obj.quaternion.copy(restQ);
      if (t >= r0 && t < r1) { reach = placePos(to || (giveTo && { hand: giveTo, side: side === 'R' ? 'L' : 'R' }), new THREE.Vector3()); k = 1; }
      else if (t < g1 + 0.35) { k = 1 - sstep(g1, g1 + 0.35, t); reach = rest; }
    } else { const d = placePos(to, new THREE.Vector3()) || rest; obj.position.copy(d); obj.quaternion.copy(restQ); k = 1 - sstep(r1, r1 + 0.35, t); reach = d; }
    const holding = t >= g1 && (t < r1 || !!giveTo);
    obj.userData.heldBy = holding ? ((giveTo && t >= r1) ? giveTo : who) : null; obj.userData.heldSide = (giveTo && t >= r1) ? (side === 'R' ? 'L' : 'R') : side;
    return { reach, k, holding };
  };
}
// hinge (door, lid, drawer front, gate): rotates `obj` around its local axis from a0 to a1 between t0 and t1
export function hinge(obj, { axis = 'y', from = 0, to = -1.6, t0 = 0, t1 = 1 } = {}) {
  const base = obj.rotation[axis];
  return t => { obj.rotation[axis] = base + from + (to - from) * sstep(t0, t1, t); };
}
// slide (drawer, sliding door, lift, secret wall): moves `obj` by `by` [x,y,z] between t0 and t1
export function slide(obj, { by = [0, 0, 0.5], t0 = 0, t1 = 1 } = {}) {
  const b = obj.position.clone();
  return t => { const k = sstep(t0, t1, t); obj.position.set(b.x + by[0] * k, b.y + by[1] * k, b.z + by[2] * k); };
}
// vehicle along a path (u = 0 -> 1); wheels = meshes whose name starts with "roue" spin with the distance
export function driveAlong(vehicle, points, u, { radius = 0.45 } = {}) {
  let curve = _walkCache.get(points);
  if (!curve) { curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'); _walkCache.set(points, curve); }
  const k = Math.min(1, Math.max(0, u)), p = curve.getPointAt(k), tg = curve.getTangentAt(Math.min(0.999, Math.max(0.001, k)));
  vehicle.position.copy(p); vehicle.rotation.y = Math.atan2(tg.x, tg.z);
  const dist = k * curve.getLength();
  vehicle.traverse(o => { if (o.name && o.name.startsWith('roue')) o.rotation.x = dist / radius; });
  return { dist };
}

// ---------------------------------------------------------------- v4 camera shots (9:16), all smooth, horizon level
// camShot(cam, type, { target, target2, from, dist, height, fov, tension }, u, t)
//   aerial  : high above, looking down at target, slow drift          pan    : fixed spot, turns from yaw a to b
//   macro   : very close, narrow lens, tiny push (object, face, clue) track  : side travelling along the target
//   low     : low angle looking up (power, threat, giant)              pov    : from a character's eyes toward target2
//   reveal  : starts on the ground / an obstacle, cranes up to reveal target   follow : behind and above a moving target
//   ots     : over the shoulder of target toward target2               wide   : frames target and target2 (or a group)
//   closeup : face close-up of target, slow push                       orbit  : half-turn around target
// tension 0..1 adds a slow push-in and a light handheld float (fear, suspense); 0 = calm, still camera.
const _c = new THREE.Vector3(), _l = new THREE.Vector3(), _d = new THREE.Vector3();
function tpos(x, out, up = 2.4) {
  if (!x) return out.set(0, up, 0);
  if (x.isVector3) return out.copy(x);
  if (Array.isArray(x)) return out.set(x[0], x[1] ?? up, x[2]);
  if (x.root) { x.root.getWorldPosition(out); out.y += (x.eyeHeight ?? 2.9) * (x.root.scale.y || 1); return out; }
  if (x.isObject3D) return x.getWorldPosition(out);
  return out.set(0, up, 0);
}
export function camShot(cam, type, o = {}, u = 0, t = 0) {
  const e = sstep(0, 1, u), ten = o.tension ?? 0;
  const T = tpos(o.target, new THREE.Vector3()), T2 = o.target2 ? tpos(o.target2, new THREE.Vector3()) : null;
  const yaw = o.yaw ?? 0, dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); // where the camera stands, seen from target
  let fov = o.fov ?? 45;
  switch (type) {
    case 'aerial': { const h = o.height ?? 30, d = o.dist ?? 22; _c.copy(T).addScaledVector(dir, d * (1 - 0.15 * e)); _c.y = T.y + h; _c.x += (e - 0.5) * (o.drift ?? 4); _l.copy(T); fov = o.fov ?? 50; break; }
    case 'pan': { const a = (o.from ?? -0.5) + ((o.to ?? 0.5) - (o.from ?? -0.5)) * e; _c.copy(o.at ? tpos(o.at, new THREE.Vector3()) : T.clone().addScaledVector(dir, o.dist ?? 8)); _l.set(_c.x - Math.sin(yaw + a) * 10, _c.y - 0.3, _c.z - Math.cos(yaw + a) * 10); break; }
    case 'macro': { const d = (o.dist ?? 1.2) * (1 - 0.15 * e); _c.copy(T).addScaledVector(dir, d); _c.y = T.y + (o.height ?? 0.3); _l.copy(T); fov = o.fov ?? 30; break; }
    case 'track': { const side = new THREE.Vector3(dir.z, 0, -dir.x), d = o.dist ?? 6; _c.copy(T).addScaledVector(dir, d).addScaledVector(side, (e - 0.5) * (o.span ?? 4)); _c.y = T.y + (o.height ?? 0); _l.copy(T); break; }
    case 'low': { const d = o.dist ?? 5; _c.copy(T).addScaledVector(dir, d * (1 - 0.1 * e)); _c.y = o.height ?? 0.6; _l.copy(T); _l.y += 0.6; fov = o.fov ?? 50; break; }
    case 'pov': { const eye = tpos(o.target, new THREE.Vector3(), 2.9); _c.copy(eye); _l.copy(T2 || eye.clone().addScaledVector(dir, -5)); fov = o.fov ?? 60; break; }
    case 'reveal': { const d = o.dist ?? 9; _c.copy(T).addScaledVector(dir, d * (1 + 0.25 * (1 - e))); _c.y = 0.8 + ((o.height ?? 4) - 0.8) * e; _l.copy(T); _l.y = 0.3 + (T.y - 0.3) * e; fov = o.fov ?? 50; break; }
    case 'follow': { const back = new THREE.Vector3(); if (o.target && o.target.root) { back.set(-Math.sin(o.target.root.rotation.y), 0, -Math.cos(o.target.root.rotation.y)); } else back.copy(dir); _c.copy(T).addScaledVector(back, o.dist ?? 6); _c.y = T.y + (o.height ?? 1.6); _l.copy(T).addScaledVector(back, -3); break; }
    case 'ots': { _d.copy(T2 || T).sub(T).setY(0).normalize(); const side = new THREE.Vector3(_d.z, 0, -_d.x); _c.copy(T).addScaledVector(_d, -(o.dist ?? 6)).addScaledVector(side, o.side ?? 1.4); _c.y = T.y + (o.up ?? 0.3); _l.copy(T).lerp(T2 || T, 0.75); _l.y -= 0.35 + (o.up ?? 0.3) * 0.5; fov = o.fov ?? 38; break; }
    case 'wide': { const pts = [T]; if (T2) pts.push(T2); (o.group || []).forEach(g => pts.push(tpos(g, new THREE.Vector3()))); const c = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length); let r = 1.5; pts.forEach(p => { r = Math.max(r, p.distanceTo(c)); }); const d = (o.dist ?? (r * 3.4 + 4)) * (1 - 0.08 * e); _c.copy(c).addScaledVector(dir, d); _c.y = c.y + (o.height ?? 1.5); _l.copy(c); fov = o.fov ?? 50; break; }
    case 'closeup': { const d = (o.dist ?? 3.2) * (1 - 0.12 * e); _c.copy(T).addScaledVector(dir, d); _c.y = T.y + (o.height ?? 0.1); _l.copy(T); fov = o.fov ?? 38; break; }
    case 'orbit': { const a = yaw + ((o.from ?? -0.6) + ((o.to ?? 0.6) - (o.from ?? -0.6)) * e); _c.set(T.x + Math.sin(a) * (o.dist ?? 7), T.y + (o.height ?? 1.2), T.z + Math.cos(a) * (o.dist ?? 7)); _l.copy(T); break; }
    default: { _c.copy(T).addScaledVector(dir, o.dist ?? 7); _c.y = T.y + 0.8; _l.copy(T); }
  }
  if (ten > 0) { // suspense: slow push-in + gentle float
    _d.copy(_l).sub(_c); _c.addScaledVector(_d, 0.12 * ten * e);
    _c.x += Math.sin(t * 0.9) * 0.05 * ten; _c.y += Math.sin(t * 1.3 + 1) * 0.04 * ten;
  }
  cam.position.copy(_c); cam.fov = fov; cam.up.set(0, 1, 0); cam.lookAt(_l); cam.updateProjectionMatrix();
}
