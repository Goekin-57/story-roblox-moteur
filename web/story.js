// v4: a whole video from one compact file, story.json (no code per video).
// The engine's default shots.js loads it; a story only writes code for truly new scenes (custom.js, see "code").
// Format (all optional except cast/sets/shots):
// {
//   "seed": 4,
//   "cast":  { "lina": { "look": { "hairStyle": "ponytail", "top": "hoodie", "shirt": "#2fc4b2" }, "hero": true },
//              "rex": { "creature": "dog", "color": "#c98a4a" } },
//   "props": { "cle": { "type": "key" }, "coffre": { "type": "chest" } },          // types: see PROPS below + furniture + vehicles
//   "sets":  { "rue": { "type": "town", "time": "day", "seed": 3, "crowd": 10, "life": { "leaves": 1 } } },
//   "shots": [ { "id": "s01", "set": "rue", "line": "Ce matin-là…",
//      "pos": { "lina": "door0", "rex": [1.5, 2], "cle": "desk" },              // anchor name, [x, z] or [x, y, z]
//      "face": { "lina": "rex" },                                               // initial facing (entity, anchor or angle)
//      "act": [ ["lina", "walk", { "to": [0, -6], "at": [0, 0.7] }],           // at = [start, end] as fractions of the shot
//               ["rex", "follow", { "who": "lina" }], ["lina", "gesture", { "g": "wave", "at": [0.7, 1] }],
//               ["lina", "mood", { "m": "scared", "at": 0.5 }], ["lina", "look", { "at": "rex" }],
//               ["lina", "grab", { "obj": "cle", "at": [0.2, 0.4] }], ["lina", "give", { "obj": "cle", "to": "tom", "at": [0.6, 0.8] }],
//               ["porte", "open", { "at": [0.1, 0.4] }], ["lina", "say"] ],
//      "cam": ["closeup", { "target": "lina", "yaw": 0.3, "tension": 0.4 }],    // camShot types (helpers.js) or { "keys": [...] } for camPath
//      "fx": "night", "qc": { ... }, "code": "nomDeFonction" } ]
// }
// Verbs: walk, run, follow, jump, climb, sit, sleep, fall, getUp, crouch, hide, kneel, push, pull, carry, hold, hug, gesture,
//        mood, look, say, grab, give, drop, place, open, close, drive, fly, swim, attack, roar, bark, eat, lie, action.
// Continuity: where an entity ends a shot (position, mood, held objects) is where it starts the next shot in the same set,
// unless "pos" says otherwise. Everything depends only on t, so any frame renders on its own.
import * as THREE from 'three';
import { makeChar, mat, rng, makeHouse, makeTree } from './base.js';
import { makeCreature } from './creatures.js';
import { randomLook, makeCrowd } from './crowd.js';
import { buildSet, makeFurniture, makeVehicle } from './world.js';
import { addLife, lightShaft } from './life.js';
import { camShot, camPath, walkAlong, carry, hinge, slide, driveAlong, heroLight } from './helpers.js';
import { aimSun } from './env.js';
import { FX_PRESETS } from './fx.js';
import { makeSock, makeYarn, makeNeedles, makeYarnBall } from './knit.js';

// every verb the engine understands (tools/validate.py and the catalogue read this list)
export const VERBS = ['walk', 'run', 'follow', 'chase', 'jump', 'climb', 'sit', 'sleep', 'lie', 'fall', 'getUp', 'crouch', 'hide', 'kneel', 'push', 'pull', 'carry', 'hold',
  'hug', 'help', 'gesture', 'mood', 'look', 'say', 'grab', 'give', 'drop', 'place', 'open', 'close', 'drive', 'fly', 'swim', 'attack', 'roar', 'bark', 'eat',
  'action', 'wear', 'grow', 'shrink', 'injure', 'heal', 'transform', 'mount', 'dismount', 'float', 'knit'];
export const EVENTS = ['quake', 'lightning', 'flood', 'collapse'];
const V3 = a => new THREE.Vector3(a[0], a.length > 2 ? a[1] : 0, a.length > 2 ? a[2] : a[1]);
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a))); return k * k * (3 - 2 * k); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const span = (at, def = [0, 1]) => at === undefined ? def : Array.isArray(at) ? at : [at, Math.min(1, at + 0.15)];

// small props (sizes match the characters)
export const PROPS = {
  key: () => { const g = new THREE.Group(); const m = mat('#e0c060', { emissive: '#604010', emissiveIntensity: 0.3 }); const a = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 12), m); a.position.y = 0.18; g.add(a); const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), m); g.add(s); return g; },
  ball: () => new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mat('#ff5a3a')),
  box: () => new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), mat('#c8a070')),
  book: () => new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.6), mat('#3a6ac0')),
  letter: () => new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.35), mat('#f4efe4')),
  phone: () => new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.04), mat('#1a1a22', { emissive: '#3a7ad8', emissiveIntensity: 0.5 })),
  lantern: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.5 }))); const L = new THREE.PointLight('#ffc070', 6, 8, 1.6); g.add(L); return g; },
  flower: () => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), mat('#3a8a3a')); s.position.y = 0.25; g.add(s); const h = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), mat('#ff7ab0')); h.position.y = 0.55; g.add(h); return g; },
  gift: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), mat('#d84a5a'))); const r = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.12), mat('#f2c14e')); g.add(r); return g; },
  portal: (spec, S) => { // glowing ring + swirling disc; "color" sets the glow
    const g = new THREE.Group(), c = spec.color || '#8a5aff';
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.28, 10, 32), mat(c, { emissive: c, emissiveIntensity: 2.2 })); ring.position.y = 2.2; g.add(ring);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    for (let r = 64; r > 0; r -= 4) { x.strokeStyle = `hsla(${270 + r},90%,${40 + r / 2}%,0.9)`; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, r, r * 0.2, r * 0.2 + 4.5); x.stroke(); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); disc.position.y = 2.2; disc.userData.qcIgnore = true; g.add(disc);
    const L = new THREE.PointLight(c, 18, 14, 1.6); L.position.y = 2.2; g.add(L);
    if (S) (S.ticks = S.ticks || []).push(t => { disc.rotation.z = -t * 2.2; disc.material.opacity = 0.75 + 0.15 * Math.sin(t * 3); });
    g.userData.label = 'portail'; return g;
  },
  house: (spec) => { const h = makeHouse({ w: spec.w || 4, d: spec.d || 4, floors: spec.floors || 1 }, rng(spec.seed || 3)); return h; },
  tree: () => makeTree(rng(5)),
  rock: () => { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), mat('#8a8478')); r.position.y = 0.4; return r; },
  sock: (spec) => makeSock(spec),            // giant knitted sock: { height, color, dots, cuff }
  yarn: (spec) => makeYarn(spec),            // thread: { path: [[x,y,z]…], from: "entité[:point]", to: "entité[:point]" }
  needles: (spec) => makeNeedles(spec),      // knitting needles with a small swatch (verb knit)
  yarnball: (spec, S) => makeYarnBall(spec, S), // ball of wool { color, radius, spin }
  sword: () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.03), mat('#dfe6ee')); b.position.y = 0.6; g.add(b); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.08), mat('#c09030'))); return g; },
};
let _S = null;
function makeProp(spec, R) {
  const t = spec.type;
  let o;
  if (PROPS[t]) o = PROPS[t](spec, _S);
  else if (['car', 'bus', 'cart', 'boat', 'bike'].includes(t)) o = makeVehicle(t, spec.color);
  else { o = makeFurniture(t, spec, R); if (!o.children.length) throw new Error(`objet inconnu : ${t}`); }
  if (spec.color && o.isMesh) o.material = mat(spec.color);
  o.traverse(m => { if (m.isMesh) m.castShadow = true; });
  if (spec.scale) o.scale.setScalar(spec.scale);
  return o;
}

// shot events (story.json "events"): ["quake", {at, power}], ["lightning", {at}], ["flood", {to, at}], ["collapse", {obj, at}]
const _evState = new WeakMap();
function runEvent(S, W, ents, ev, u, t, d, post = false) {
  const [type, o = {}] = ev, [a0, a1] = span(o.at, [0, 1]), k = sm(a0, a1, u), inside = u >= a0 && u <= a1;
  let st = _evState.get(ev); if (!st) { st = {}; _evState.set(ev, st); }
  if (type === 'quake') { if (!post || !inside) return; const p = (o.power ?? 0.12) * Math.sin(Math.PI * (u - a0) / Math.max(1e-6, a1 - a0)); S.cam.position.x += Math.sin(t * 47) * p; S.cam.position.y += Math.sin(t * 61 + 1) * p * 0.7; return; }
  if (post) return;
  if (type === 'lightning') { if (!st.L) { st.L = new THREE.DirectionalLight('#dfe8ff', 0); st.L.position.set(10, 40, 10); S.scene.add(st.L); } const x = (u - a0) * d; st.L.intensity = x >= 0 && x < 0.35 ? 6 * (x < 0.08 || (x > 0.16 && x < 0.24) ? 1 : 0.2) : 0; }
  if (type === 'flood') { if (!st.w) { st.w = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: o.color || '#3a7aa8', transparent: true, opacity: 0.82 })); st.w.rotation.x = -Math.PI / 2; st.w.userData.qcIgnore = true; st.w.userData.noDress = true; S.scene.add(st.w); }
    st.w.position.y = (o.from ?? -0.2) + ((o.to ?? 2) - (o.from ?? -0.2)) * k + Math.sin(t * 1.2) * 0.03; }
  if (type === 'collapse') { const ob = (ents[o.obj] && (ents[o.obj].obj || ents[o.obj].ch?.root)) || W.objects[o.obj]; if (!ob) return;
    if (!st.parts) { st.parts = []; let i = 0; ob.traverse(m => { if (m.isMesh && !m.userData.outline) { i++; st.parts.push([m, m.position.clone(), m.rotation.clone(), Math.sin(i * 12.9898) % 1, Math.cos(i * 78.233) % 1]); } }); }
    for (const [m, p0, r0, rx, rz] of st.parts) { const x = Math.max(0, (u - a0 - (0.1 + 0.2 * Math.abs(rx)) * (a1 - a0)) / (a1 - a0)); const fall = 9.8 * x * x * d * d * 0.5; m.position.set(p0.x + rx * x * 2, Math.max(0.3, p0.y - fall), p0.z + rz * x * 2); m.rotation.set(r0.x + rx * x * 3, r0.y, r0.z + rz * x * 3); } }
}

// visible injury that stays on the character in the following shots
function addBandage(e, part) {
  const m = mat('#f4f0e8');
  if (part === 'head' && e.neck) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 1.06), m); b.position.y = 0.85; e.neck.add(b); }
  else if (part === 'arm' && e.arms) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.25, 0.5), m); b.position.y = -0.5; e.arms[1].add(b); }
  else if (part === 'leg' && e.legs) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.25, 0.52), m); b.position.y = -0.6; e.legs[0].add(b); }
}
// start and stop of a walk: accelerate then slow down (anticipation, inertia), distance stays exact for the feet
const easeWalk = x => x <= 0 ? 0 : x >= 1 ? 1 : (x < 0.15 ? 0.15 * Math.pow(x / 0.15, 2) / 2 : x > 0.85 ? 1 - 0.15 * Math.pow((1 - x) / 0.15, 2) / 2 : 0.075 + (x - 0.15) * (0.85 / 0.7)) ;

export async function loadStory(url = 'story.json') {
  const story = await (await fetch(url)).json();
  let custom = {};
  if (story.shots.some(s => s.code || s.extend)) { try { custom = await import('./custom.js'); } catch (e) { console.error('custom.js introuvable : ' + e.message); } }
  const plan = simulate(story);
  const SHOTS = {};
  story.shots.forEach((sh, i) => { SHOTS[sh.id] = S => (sh.code && custom[sh.code]) ? custom[sh.code](S, { story, shot: sh, start: plan[i] }) : buildShot(S, story, sh, plan[i], custom); });
  SHOTS.__story = story;
  return SHOTS;
}

// continuity pass: start state of every entity in every shot, from the previous shots (no rendering needed)
function simulate(story) {
  // per entity: attributes that follow it everywhere (look, size, injuries, mood, held objects, transformation)
  // and one position per set (coming back to a place finds things where they were left)
  const state = {};
  const plans = [];
  for (const sh of story.shots) {
    const start = JSON.parse(JSON.stringify(state));
    for (const [n, st] of Object.entries(start)) if (st.posBySet && st.posBySet[sh.set] !== undefined && st.set !== sh.set) { st.pos = st.posBySet[sh.set]; st.face = (st.faceBySet || {})[sh.set] ?? null; }
    for (const [n, p] of Object.entries(sh.pos || {})) start[n] = { ...(start[n] || {}), set: sh.set, pos: p, face: null, holder: start[n]?.holder && sh.pos[n] ? null : start[n]?.holder };
    // a character carrying an object brings it to the new set
    for (const [n, st] of Object.entries(start)) if (st.holder && start[st.holder] && start[st.holder].set === sh.set) st.set = sh.set;
    plans.push(start);
    Object.assign(state, JSON.parse(JSON.stringify(start)));
    for (const [n, f] of Object.entries(sh.face || {})) (state[n] = state[n] || { set: sh.set }).face = f;
    for (const [who, verb, o = {}] of sh.act || []) {
      const s = state[who] = state[who] || { set: sh.set };
      s.set = sh.set;
      // facing persists too: after a walk the character still faces where it was going
      if ((verb === 'walk' || verb === 'run' || verb === 'chase') && o.to) { s.face = { from: s.pos ?? null, to: o.to }; s.pos = o.to; }
      if ((verb === 'walk' || verb === 'run') && o.path) { const P = o.path; s.face = { from: P.length > 1 ? P[P.length - 2] : (s.pos ?? null), to: P[P.length - 1] }; s.pos = P[P.length - 1]; }
      if (verb === 'open' || verb === 'close') (s.opened = s.opened || {})[o.part || '_'] = verb === 'open' ? { angle: o.angle ?? null, axis: o.axis ?? null, slide: !!o.slide, by: o.by ?? null } : false;
      if (verb === 'mood') s.mood = o.m;
      if (verb === 'wear') s.look = { ...(s.look || {}), ...(o.look || {}) };
      if (verb === 'grow' || verb === 'shrink') s.size = o.to;
      if (verb === 'injure') s.injuries = [...(s.injuries || []), o.part || 'head'];
      if (verb === 'heal') s.injuries = [];
      if (verb === 'transform') s.creature = o.into;
      if (verb === 'mount') s.mount = o.on; if (verb === 'dismount') s.mount = null;
      if (verb === 'grab') state[o.obj] = { ...(state[o.obj] || {}), holder: who, set: sh.set };
      if (verb === 'give') state[o.obj] = { ...(state[o.obj] || {}), holder: o.to, set: sh.set };
      if (verb === 'drop' || verb === 'place') state[o.obj] = { ...(state[o.obj] || {}), holder: null, pos: o.to || s.pos, set: sh.set };
      if (['sit', 'sleep', 'lie', 'fly', 'swim'].includes(verb)) s.rest = verb; else if (['walk', 'run', 'getUp', 'chase'].includes(verb)) s.rest = null;
    }
    for (const [n, st] of Object.entries(state)) if (st.set === sh.set && st.pos !== undefined) { (st.posBySet = st.posBySet || {})[sh.set] = st.pos; (st.faceBySet = st.faceBySet || {})[sh.set] = st.face ?? null; }
  }
  return plans;
}

function buildShot(S, story, sh, start, custom) {
  const setSpec = { ...(story.sets[sh.set] || { type: 'town' }) };
  _S = S; S.storyShot = true;
  const W = buildSet(S, setSpec);
  for (const o of Object.values(W.objects)) o.userData.dynamic = true;
  const R = rng((story.seed ?? 1) * 1000 + story.shots.indexOf(sh));
  const anchor = p => typeof p === 'string' ? (W.anchors[p] ? W.anchors[p].clone() : null) : Array.isArray(p) ? V3(p) : p && p.isVector3 ? p.clone() : null;
  const ents = {}, ticks = [], perFrame = [];
  const night = ['night', 'mystery', 'storm', 'danger', 'interior'].includes(setSpec.time) || ['room', 'cave', 'lab'].includes(setSpec.type);
  // --- entities present in this shot: those positioned, acting, or carried over in the same set
  const names = new Set([...Object.keys(sh.pos || {}), ...(sh.act || []).map(a => a[0]), ...(sh.act || []).map(a => a[2] && a[2].obj).filter(Boolean)]);
  for (const [n, st] of Object.entries(start)) if (st.set === sh.set && (story.cast[n] || (story.props || {})[n])) names.add(n);
  for (const n of names) {
    if (W.objects[n]) { ents[n] = { obj: W.objects[n], kind: 'setobj' }; continue; }
    const c = story.cast[n], p = (story.props || {})[n];
    if (c) {
      const st0 = start[n] || {}, look = { ...(c.look || {}), ...(st0.look || {}) }, kind = st0.creature || c.creature;
      const e = kind ? makeCreature(kind, { ...c, name: n, seed: c.seed ?? n.length, size: st0.size ?? c.size })
        : makeChar(c.random ? randomLook(c.random, { name: n, ...look }) : { name: n, hero: !!c.hero, seed: n.length, ...look });
      if ((st0.size ?? c.size) && !kind) e.root.scale.setScalar(st0.size ?? c.size);
      for (const part of st0.injuries || []) addBandage(e, part);
      S.scene.add(e.root); ents[n] = { ch: e, kind: kind ? 'creature' : 'char', spec: c, size0: e.root.scale.x };
      if (night && c.hero && !c.creature) heroLight(S, e);
    } else if (p) { const o = makeProp(p, R); S.scene.add(o); ents[n] = { obj: o, kind: 'prop', spec: p }; }
    if (ents[n] && ents[n].ch) ents[n].ch.root.userData.dynamic = true; else if (ents[n] && ents[n].obj) ents[n].obj.userData.dynamic = true;
  }
  const posOf = n => {
    const st = start[n] || {};
    const p = anchor(st.pos) || (W.anchors.center ? W.anchors.center.clone() : new THREE.Vector3());
    if (!(Array.isArray(st.pos) && st.pos.length > 2)) p.y = W.ground(p.x, p.z);
    return p;
  };
  const target = x => {
    if (x === undefined || x === null) return null;
    if (typeof x === 'number') return x;
    if (typeof x === 'string' && ents[x]) return ents[x].ch || ents[x].obj;
    return anchor(x);
  };
  // initial placement and facing
  const cam0 = new THREE.Vector3(0, 0, 50);
  const onHost = [];
  for (const [n, e] of Object.entries(ents)) {
    if (e.kind === 'setobj') continue;
    if (e.kind === 'prop' && e.spec.on && ents[e.spec.on]) { onHost.push(e); continue; }
    const o = e.ch ? e.ch.root : e.obj, p = e.kind === 'prop' && e.spec.type === 'yarn' ? new THREE.Vector3() : posOf(n);
    const top = typeof (start[n] || {}).pos === 'string' && W.objects[start[n].pos] ? (W.objects[start[n].pos].userData.top || 0) : 0;
    o.position.set(p.x, p.y + top, p.z);
    let f = (sh.face || {})[n];
    if (f === undefined && start[n] && start[n].face != null && !(sh.pos || {})[n]) f = start[n].face;   // facing carried over from the previous shot
    if (f && typeof f === 'object' && !Array.isArray(f) && 'to' in f) {
      const a = f.from != null ? (target(f.from)?.isVector3 ? target(f.from) : null) : null, b = target(f.to);
      const bp = b && (b.root ? b.root.position : b.isVector3 ? b : b.position);
      const ap = a || p;
      f = bp && Math.hypot(bp.x - ap.x, bp.z - ap.z) > 0.05 ? Math.atan2(bp.x - ap.x, bp.z - ap.z) : undefined;
    }
    const tgt = typeof f === 'number' ? null : target(f);
    if (typeof f === 'number') o.rotation.y = f;
    else if (tgt) { const tp = tgt.root ? tgt.root.position : tgt.isVector3 ? tgt : tgt.position; o.rotation.y = Math.atan2(tp.x - p.x, tp.z - p.z); }
    else o.rotation.y = Math.atan2(cam0.x - p.x, cam0.z - p.z) * 0.3;
    e.base = o.position.clone(); e.rot0 = o.rotation.y;
  }
  // set objects left open in an earlier shot (doors, chests, drawers) are still open, even when the shot does not mention them
  for (const [n, st] of Object.entries(start)) {
    if (!W.objects[n] || !st || st.set !== sh.set || !st.opened) continue;
    const e = { obj: W.objects[n] };
      for (const [part, op] of Object.entries(st.opened || {})) {
        const obj = e.obj, piv = obj.getObjectByName ? (obj.getObjectByName(part !== '_' ? part : 'porte') || obj.getObjectByName('porte_d') || obj.getObjectByName('couvercle') || obj.getObjectByName('tiroir') || obj) : obj;
        if (!op) { if (op === false && piv.userData.openAtStart) { piv.rotation.y = 0; piv.userData.wasOpen = false; } continue; }   // shutters that start open stay closed once closed
        if (piv.name === 'tiroir' || op.slide) piv.position.add(V3(op.by || [0, 0, 0.7]));
        else if (piv.name === 'passage_secret') piv.position.add(V3(op.by || [0, -5.2, 0]));
        else piv.rotation[op.axis || (piv.name === 'couvercle' ? 'x' : 'y')] += op.angle ?? (piv.name === 'couvercle' ? -1.4 : -1.6);
        piv.userData.wasOpen = true;
      }
  }
  for (const e of onHost) { const host = ents[e.spec.on]; const hb = host.ch ? (host.ch.body || host.ch.root) : host.obj; hb.add(e.obj); e.obj.position.set(...(e.spec.at || [0, 1, 0])); e.obj.rotation.y = e.spec.rot || 0; e.base = e.obj.position.clone(); e.rot0 = e.obj.rotation.y; }
  // --- actions
  const acts = sh.act || [];
  const by = {}; for (const a of acts) (by[a[0]] = by[a[0]] || []).push(a);
  const qcTimes = new Set();
  for (const [, verb] of acts) if (!VERBS.includes(verb)) throw new Error(`plan ${sh.id} : verbe inconnu « ${verb} »`);
  for (const [n, list] of Object.entries(by)) {
    const e = ents[n]; if (!e) throw new Error(`plan ${sh.id} : « ${n} » n'existe pas (cast, props ou objet du décor)`);
    for (const [, verb, o = {}] of list) {
      const [a0, a1] = span(o.at);
      qcTimes.add((a0 + a1) / 2);
      if (verb === 'open' || verb === 'close') {
        const obj = e.obj; const piv = obj.getObjectByName ? (obj.getObjectByName(o.part || 'porte') || obj.getObjectByName('porte_d') || obj.getObjectByName('couvercle') || obj.getObjectByName('tiroir') || obj) : obj;
        const ang = o.angle ?? (piv.name === 'couvercle' ? -1.4 : -1.6);
        const back = verb === 'close' && piv.userData.wasOpen, neg = b => b.map(x => -x);
        if (piv.name === 'tiroir' || o.slide) perFrame.push(slide(piv, { by: back ? neg(o.by || [0, 0, 0.7]) : o.by || [0, 0, 0.7], t0: a0, t1: a1 }));
        else if (piv.name === 'passage_secret') perFrame.push(slide(piv, { by: back ? neg(o.by || [0, -5.2, 0]) : o.by || [0, -5.2, 0], t0: a0, t1: a1 }));
        else if (back) perFrame.push(hinge(piv, { axis: o.axis || (piv.name === 'couvercle' ? 'x' : 'y'), from: 0, to: -ang, t0: a0, t1: a1 }));
        else perFrame.push(verb === 'open' ? hinge(piv, { axis: o.axis || (piv.name === 'couvercle' ? 'x' : 'y'), from: 0, to: ang, t0: a0, t1: a1 }) : hinge(piv, { axis: o.axis || 'y', from: ang, to: 0, t0: a0, t1: a1 }));
      }
      if (verb === 'drive' && e.obj) { const pts = (o.path || [o.from || [e.base.x, e.base.z], o.to]).map(anchor); perFrame.push(u => driveAlong(e.obj, pts, sm(a0, a1, u))); }
      if ((verb === 'grab' || verb === 'give' || verb === 'drop' || verb === 'place') && ents[o.obj]) {
        // handled per object below
      }
    }
  }
  // objects held / exchanged: one carry() per object, timed in fractions (converted with d at frame time)
  const carriers = [];
  for (const [n, e] of Object.entries(ents)) {
    if (e.kind !== 'prop') continue;
    const holder = (start[n] || {}).holder;
    const ev = acts.filter(a => a[2] && a[2].obj === n);
    if (!holder && !ev.length) continue;
    const grabE = ev.find(a => a[1] === 'grab'), giveE = ev.find(a => a[1] === 'give'), dropE = ev.find(a => a[1] === 'drop' || a[1] === 'place');
    const who = grabE ? grabE[0] : holder || (giveE && giveE[0]) || (dropE && dropE[0]);
    if (!ents[who] || !ents[who].ch || !ents[who].ch.hand) continue;
    const g = grabE ? span(grabE[2].at, [0.2, 0.4]) : [-1, -0.5];
    const rel = giveE ? span(giveE[2].at, [0.6, 0.8]) : dropE ? span(dropE[2].at, [0.6, 0.8]) : null;
    const to = dropE ? (anchor(dropE[2].to) || ents[who].base.clone().add(new THREE.Vector3(0, 0, 0.8))) : null;
    const giveTo = giveE && ents[giveE[2].to] ? ents[giveE[2].to].ch : null;
    carriers.push({ who, side: (grabE && grabE[2].hand) || 'R', obj: e.obj, g, rel, to, giveTo, made: null });
  }
  // --- lighting, life, crowd
  if (setSpec.life && sh.life !== false) addLife(S, { ...setSpec.life, ...(sh.life || {}) });
  else if (sh.life) addLife(S, sh.life);
  if (sh.shaft) lightShaft(S, anchor(sh.shaft[0]), anchor(sh.shaft[1]), sh.shaft[2] || {}).userData.dynamic = true;
  let crowd = null;
  if (setSpec.crowd && sh.crowd !== false) {
    const avoid = Object.values(ents).filter(e => e.ch).map(e => [e.base.x, e.base.z, 3]);
    const c = W.anchors.center || new THREE.Vector3();
    const areas = setSpec.crowdArea ? [setSpec.crowdArea] : W.crowdAreas || [[c.x - 12, c.z - 30, c.x + 12, c.z + 6]];
    const parts = areas.map((area, i) => makeCrowd(S.scene, { area, n: Math.ceil(setSpec.crowd / areas.length), seed: (setSpec.seed ?? 1) + 7 + i * 31, avoid, ground: W.ground, walkers: setSpec.walkers ?? 0.6, looks: setSpec.crowdLook || {} }));
    parts.forEach(p => { p.group.userData.dynamic = true; }); crowd = { update: t => parts.forEach(p => p.update(t)) };
  }
  if (sh.fx !== undefined) S.fx = typeof sh.fx === 'string' ? (FX_PRESETS[sh.fx] || {}) : sh.fx;
  if (sh.dress !== undefined) S.dress = sh.dress;
  if (sh.wind !== undefined) S.wind = sh.wind;
  // sound events recorded while rendering (exact image time): steps, doors, pick-ups, landings, animal cries…
  // tools/mix.py turns them into foley; screen x gives the stereo position, camera distance the volume
  S.sfx = []; const stepCount = {}, emitted = new Set();
  const surface = { town: 'stone', village: 'dirt', forest: 'grass', room: 'wood', castle: 'stone', beach: 'sand', mountain: 'grass', cave: 'stone', lab: 'metal', fantasy: 'grass', miniature: 'wood', underwater: 'sand', void: 'metal', future: 'metal' }[setSpec.type] || 'stone';
  const emit = (key, t, type, obj, extra = {}) => {
    if (emitted.has(key)) return; emitted.add(key);
    const p = obj ? obj.getWorldPosition(new THREE.Vector3()) : S.cam.position.clone().add(new THREE.Vector3(0, 0, -5));
    const sp = p.clone().project(S.cam);
    S.sfx.push({ t: +t.toFixed(3), type, x: +Math.max(-1, Math.min(1, sp.x)).toFixed(2), dist: +p.distanceTo(S.cam.position).toFixed(1), ...extra });
  };
  S.qc = { ...(sh.qc || {}) };
  S.qcTimes = [...qcTimes].filter(x => x > 0.02 && x < 0.98);
  // --- per frame
  return (t, d) => {
    const u = t / d;
    for (const f of perFrame) f(u);
    for (const [who, verb, a = {}] of acts) { const [b0, b1] = span(a.at, [0.2, 0.8]); if (u < b0) continue; const ob = ents[who] && (ents[who].obj || ents[who].ch?.root);
      if (verb === 'open' || verb === 'close') emit(`${verb}${who}${b0}`, t, who === 'passage_secret' ? 'stone_slide' : 'door_' + verb, ob);
      if (verb === 'drive') emit(`drive${who}${b0}`, t, 'engine', ob, { dur: +((b1 - b0) * d).toFixed(2) });
      if ((verb === 'grab' || verb === 'give') && ents[a.obj] && u >= b1) emit(`pick${a.obj}${b1}`, t, 'pickup', ents[a.obj].obj);
      if ((verb === 'drop' || verb === 'place') && ents[a.obj] && u >= b1) emit(`drop${a.obj}${b1}`, t, 'drop', ents[a.obj].obj); }
    for (const ev of sh.events || []) { const [b0] = span(ev[1] && ev[1].at, [0, 1]); if (u >= b0) emit(`ev${ev[0]}${b0}`, t, { quake: 'rumble', lightning: 'thunder', flood: 'water', collapse: 'crash' }[ev[0]], null, { dur: +((span(ev[1] && ev[1].at, [0, 1])[1] - b0) * d).toFixed(2) }); }
    if (crowd) crowd.update(t);
    const knitting = [];
    // props that move by themselves (magic): fly along a 3D path, float up; soft props bend while moving
    for (const [who, verb, a = {}] of acts) {
      const e = ents[who]; if (!e || e.kind !== 'prop' || (verb !== 'fly' && verb !== 'float')) continue;
      const [a0, a1] = span(a.at, [0, 1]), x = clamp01((u - a0) / Math.max(1e-6, a1 - a0)), k = sm(0, 1, x), sp = 6 * x * (1 - x);
      const o = e.obj;
      if (verb === 'fly') {
        const pts = [e.base, ...(a.path || [a.to]).map(p => anchor(p))];
        const c = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : null;
        o.position.copy(c ? c.getPointAt(k) : pts[0].clone().lerp(pts[1], k));
        if (a.spin) o.rotation.y = e.rot0 + a.spin * k;
      } else { o.position.copy(e.base); o.position.y += (a.height ?? 2) * k + (u >= a0 ? Math.sin(t * 1.4) * (a.bob ?? 0.15) * k : 0); }
      if (a.tilt) o.rotation.z = Math.sin(t * 0.9) * a.tilt * (0.3 + 0.7 * sp);
      if (o.userData.flex) o.userData.flex(t, u >= a0 && u <= a1 ? sp : 0, u >= a0 ? 1 : 0);
    }
    const speaking = acts.filter(a => a[1] === 'say' && ents[a[0]] && (([b0, b1]) => u >= b0 && u <= b1)(span(a[2] && a[2].at, [0, 1]))).map(a => a[0]);
    const pairs = acts.filter(a => (a[1] === 'hug' || a[1] === 'help') && a[2] && a[2].with && ents[a[2].with]);
    // shot-level events: quake, lightning, flood, collapse (story "fx" stays for the image look)
    for (const ev of sh.events || []) runEvent(S, W, ents, ev, u, t, d);
    for (const [n, e] of Object.entries(ents)) {
      if (!e.ch) continue;
      const ch = e.ch, o = ch.root, list = [...(by[n] || []), ...pairs.filter(a => a[2].with === n).map(a => [n, a[1], { ...a[2], with: a[0], _partner: true }])];
      o.position.copy(e.base); o.rotation.y = e.rot0;
      const st = start[n] || {};
      let pose = { t, mood: st.mood }, poseB = null, kB = 0;
      // riding another entity (horse, dragon, giant turtle...)
      if (st.mount || list.some(a => a[1] === 'mount')) { const m = (list.find(a => a[1] === 'mount') || [0, 0, { on: st.mount }])[2]; const host = ents[m.on]; if (host) { const hr = host.ch ? host.ch.root : host.obj; hr.updateMatrixWorld(true); const seat = new THREE.Vector3(...(m.seat || [0, (host.ch && host.ch.D ? host.ch.D.leg + host.ch.D.body[1] : 2), 0])); o.position.copy(hr.localToWorld(seat)); o.rotation.y = hr.rotation.y; pose.action = 'sit'; pose.au = 1; } }
      // gaze: by default everyone looks at whoever is speaking
      if (!list.some(a => a[1] === 'look')) { const sp = speaking.find(x => x !== n); if (sp && ents[sp].ch) { pose.lookAt = ents[sp].ch.root.position.clone().add(new THREE.Vector3(0, (ents[sp].ch.eyeHeight ?? 2.8) * ents[sp].ch.root.scale.y, 0)); pose.lookAmount = 0.8; } }
      if (st.rest === 'sit') { pose.action = 'sit'; pose.au = 1; }
      if (st.rest === 'sleep' || st.rest === 'lie') { pose.action = e.kind === 'creature' ? st.rest : 'sleep'; pose.au = 1; }
      if (st.rest === 'fly' || st.rest === 'swim') { pose.action = st.rest; } // keeps hovering / swimming where the last shot left it
      for (const [, verb, a = {}] of list) {
        // look: the target is "to" (then "at" is the timing) or, as before, "at" itself (then the look lasts the whole shot)
        const lookOld = verb === 'look' && a.to === undefined;
        const [a0, a1] = lookOld ? [0, 1] : span(a.at, ['walk', 'run', 'follow', 'fly', 'swim', 'drive', 'climb', 'knit', 'look'].includes(verb) ? [0, 1] : [0.2, 0.8]);
        const k = sm(a0, a1, u), inside = u >= a0 && u <= a1, au = (u - a0) / Math.max(1e-6, a1 - a0);
        switch (verb) {
          case 'walk': case 'run': case 'follow': case 'chase': case 'fly': case 'swim': {
            let pts;
            if (verb === 'follow' || verb === 'chase') { const lead = ents[a.who]; if (!lead) break; const lp = lead.ch ? lead.ch.root.position : lead.obj.position; pts = [e.base, lp.clone().add(new THREE.Vector3(verb === 'chase' ? 0 : a.side ?? 1.4, 0, verb === 'chase' ? (a.behind ?? 1.6) : a.behind ?? 1.2))]; if (verb === 'chase') a.run = true; }
            else pts = [e.base, ...((a.path || [a.to || [e.base.x, e.base.z - 4]]).map(p => { const v = anchor(p); if (!(Array.isArray(p) && p.length > 2)) v.y = W.ground(v.x, v.z); return v; }))];
            if (pts.length < 2) break;
            const w = walkAlong(ch, pts, easeWalk(Math.min(1, Math.max(0, (u - a0) / Math.max(1e-6, a1 - a0)))), { ground: verb === 'fly' || verb === 'swim' ? null : W.ground });
            if (verb === 'fly') o.position.y += (a.height ?? 4) * Math.sin(Math.PI * Math.min(1, Math.max(0, au)));
            if (u <= a1 + 0.02 && u >= a0) { if (verb === 'run' || a.run) pose.run = 1; pose.dist = w.dist; if (verb === 'fly' || verb === 'swim') pose.action = verb; }
            if (u > a1) { const lastDir = pts[pts.length - 1].clone().sub(pts[pts.length - 2]); o.rotation.y = Math.atan2(lastDir.x, lastDir.z); }
            break;
          }
          case 'hug': case 'help': if (a.with && ents[a.with] && ents[a.with].ch) {
            // both walk toward each other, face each other, then hug (or one reaches out to help the other up)
            const other = ents[a.with], op = other.base, me = e.base, mid = me.clone().lerp(op, 0.5), dir = op.clone().sub(me).setY(0).normalize();
            const gap = verb === 'hug' ? 0.75 : 1.0, k2 = sm(a0, a0 + (a1 - a0) * 0.4, u);
            const tgt = mid.clone().addScaledVector(dir, -gap); o.position.lerpVectors(me, tgt, k2); o.position.y = W.ground(o.position.x, o.position.z);
            o.rotation.y = Math.atan2(dir.x, dir.z);
            if (k2 > 0 && k2 < 1) pose.dist = me.distanceTo(tgt) * k2;
            if (verb === 'hug' && u >= a0 + (a1 - a0) * 0.3) { pose.gesture = 'hug'; pose.gu = Math.min(0.5, (u - a0 - (a1 - a0) * 0.3) / ((a1 - a0) * 0.7)); if (!a.keepMood) pose.mood = a.mood || 'happy'; }
            if (verb === 'help' && u >= a0 + (a1 - a0) * 0.35) { const hand = other.ch.hand ? other.ch.hand('R').getWorldPosition(new THREE.Vector3()) : op; if (!a._partner) { pose.reachR = hand; pose.reachK = 1; } }
          } else if (verb === 'hug' && u >= a0) { pose.gesture = 'hug'; pose.gu = Math.min(0.5, au); } break;
          case 'say': { // lip sync on the narration words of the shot (S.words), or a steady flap without words
            const words = S.words || []; const ts = t;
            pose.talk = u >= a0 && u <= a1 && (!words.length || words.some(w => ts >= w.start && ts <= w.end));
            break; }
          case 'grow': case 'shrink': { const from = e.size0, to = a.to ?? (verb === 'grow' ? from * 2 : from / 2); o.scale.setScalar(from + (to - from) * k); break; }
          case 'float': { o.position.y += (a.height ?? 2.5) * k + Math.sin(t * 1.5) * 0.08 * k; o.rotation.z = Math.sin(t * 0.7) * 0.15 * k; if (a.flip) o.rotation.x = Math.PI * k; pose.action = 'jump'; pose.au = 0.5; pose.height = 0; break; }
          case 'mood': if (u >= a0) { if (u < a0 + 0.12 && pose.mood !== a.m) { poseB = { ...pose, mood: a.m }; kB = sm(a0, a0 + 0.12, u); } else pose.mood = a.m;
            // reaction: a sudden fear or surprise makes the body jump a little (unless a gesture is already set)
            if (['scared', 'terrified', 'surprised'].includes(a.m) && !pose.gesture && !a.noReact && e.kind === 'char') { const r = (u - a0) * d; if (r < 0.7) { pose.gesture = 'startle'; pose.gu = r / 0.7; if (poseB) { poseB.gesture = 'startle'; poseB.gu = r / 0.7; } } } } break;
          case 'gesture': if (inside) { pose.gesture = a.g; pose.gu = au; } break;
          case 'knit': if (inside) { pose.knit = t * (a.speed ?? 1); if (a.obj && ents[a.obj]) knitting.push([ch, ents[a.obj].obj, t * (a.speed ?? 1)]); } break;
          case 'look': { const tg = target(lookOld ? a.at : a.to); if (u >= a0 && tg) pose.lookAt = tg.root ? tg.root.position.clone().add(new THREE.Vector3(0, (tg.eyeHeight ?? 2.8) * tg.root.scale.y, 0)) : tg.isVector3 ? tg : tg.getWorldPosition(new THREE.Vector3()); pose.lookAmount = lookOld ? sm(0, 0.12, u) : k; break; }
          case 'say': pose.talk = u >= a0 && u <= a1; break;
          case 'hug': if (u >= a0) { pose.gesture = 'hug'; pose.gu = Math.min(0.5, au); } break;
          case 'sit': case 'sleep': case 'lie': case 'fall': case 'getUp': case 'jump': case 'crouch': case 'hide': case 'kneel': case 'push': case 'pull': case 'carry': case 'hold': case 'climb':
          case 'attack': case 'roar': case 'bark': case 'eat': case 'action':
            // block-people monsters, giants and humans roar with their whole face (furious mood, open mouth)
            if ((verb === 'roar' || verb === 'attack') && inside && (ch.kind === 'monster' || ch.kind === 'giant' || e.kind !== 'creature')) pose.mood = 'furious';
            if (u >= a0) { pose.action = verb === 'action' ? a.name : verb; pose.au = Math.min(1, au); if (verb === 'jump') pose.height = a.height; if (verb === 'sit' && a.on && (W.objects[a.on] || (ents[a.on] && ents[a.on].obj))) { const s2 = W.objects[a.on] || ents[a.on].obj; o.position.y = (s2.userData.seat || 1) - 1.2 + 0.2; } }
            break;
        }
      }
      // hands: objects being carried
      for (const c of carriers) {
        if (c.who !== n && !(c.giveTo === ch)) continue;
        if (!c.made) c.made = carry(c.obj, ents[c.who].ch, { side: c.side, grab: [c.g[0] * d, c.g[1] * d], release: c.rel ? [c.rel[0] * d, c.rel[1] * d] : null, to: c.to, giveTo: c.giveTo });
        if (c.who !== n) continue;
        const r = c.made(t);
        if (r.reach) { pose[c.side === 'L' ? 'reachL' : 'reachR'] = r.reach; pose.reachK = r.k; }
        else if (r.holding && !pose.action && !pose.gesture) pose.action = 'hold';
      }
      if (poseB && ch.poseBlend) ch.poseBlend(pose, poseB, kB); else ch.pose(pose);
      if (pose.dist !== undefined && !['fly', 'swim'].includes(pose.action)) { // a step every half cycle of the gait
        const cyc = e.kind === 'creature' && ch.D ? (ch.D.leg || 0.4) * (pose.run ? 4.2 : 2.6) / (ch.D.biped ? 2 : 4) : (pose.run ? 3.6 : 2.8) / 2;
        const nst = Math.floor(pose.dist / cyc + 0.25);
        if (stepCount[n] !== undefined && nst > stepCount[n]) emit(`step${n}${nst}`, t, 'step', o, { surface, run: !!pose.run, size: +(o.scale.x * (e.kind === 'creature' && ch.D ? (ch.D.body[0] || 0.5) : 1)).toFixed(2) });
        stepCount[n] = nst;
      }
      for (const [, verb, a = {}] of list) { const [b0, b1] = span(a.at, [0.2, 0.8]); if (u < b0) continue;
        if (['bark', 'roar', 'attack'].includes(verb)) emit(`${verb}${n}${b0}`, t, e.kind === 'creature' ? (ch.kind === 'dog' || ch.kind === 'wolf' || ch.kind === 'fox' ? 'bark' : ['cat'].includes(ch.kind) ? 'meow' : 'roar') : 'shout', o);
        if (verb === 'jump' && u >= b1) emit(`land${n}${b1}`, t, 'land', o);
        if (verb === 'fall' && u >= b0 + (b1 - b0) * 0.7) emit(`fall${n}${b0}`, t, 'thud', o);
        if (verb === 'grow' || verb === 'shrink' || verb === 'transform') emit(`magic${n}${b0}`, t, 'magic', o);
        if (verb === 'hug' && u >= b0 + (b1 - b0) * 0.35) emit(`hug${n}${b0}`, t, 'cloth', o);
      }
    }
    // held objects follow the hands once every body is posed (a hand read before its pose would lag a frame)
    for (const c of carriers) if (c.made) c.made(t);
    // knitting needles between the two hands, clicking
    for (const [ch, nd, kt] of knitting) {
      if (!ch.hand) continue;
      ch.root.updateMatrixWorld(true);
      const hl = ch.hand('L').getWorldPosition(new THREE.Vector3()), hr = ch.hand('R').getWorldPosition(new THREE.Vector3());
      nd.position.copy(hl.lerp(hr, 0.5)); nd.position.y += 0.05; nd.rotation.set(0.35, ch.root.rotation.y, 0);
      const g = nd.getObjectByName('aiguille_g'), dd = nd.getObjectByName('aiguille_d');
      if (g && dd) { g.rotation.z = Math.sin(kt * 9) * 0.12; dd.rotation.z = -Math.sin(kt * 9 + 1) * 0.12; }
    }
    // threads: their ends follow an entity point (sock toe, needles tip, a hand)
    for (const [n, e] of Object.entries(ents)) {
      if (e.kind !== 'prop' || e.spec.type !== 'yarn') continue;
      const end = ref => { if (!ref) return null; const [nm, pt] = ref.split(':'); const x = ents[nm]; if (!x) return null;
        if (x.ch) { x.ch.root.updateMatrixWorld(true); return x.ch.hand ? x.ch.hand(pt === 'L' ? 'L' : 'R').getWorldPosition(new THREE.Vector3()) : x.ch.root.position.clone(); }
        x.obj.updateMatrixWorld(true); const lp = (x.obj.userData.points || {})[pt || 'tip']; return lp ? x.obj.localToWorld(lp.clone()) : x.obj.getWorldPosition(new THREE.Vector3()); };
      e.obj.userData.setEnds(end(e.spec.from), end(e.spec.to));
    }
    // camera
    const cam = sh.cam || ['wide', {}];
    if (!Array.isArray(cam) && cam.keys) camPath(S.cam, cam.keys, u);
    else {
      const [type, co = {}] = cam;
      const opts = { ...co, target: target(co.target) ?? W.anchors.center, target2: target(co.target2) };
      if (co.group) opts.group = co.group.map(target);
      camShot(S.cam, type, opts, u, t);
    }
    for (const ev of sh.events || []) runEvent(S, W, ents, ev, u, t, d, true);
    if (W.L) aimSun(W.L, S.cam, 14);
  };
}
