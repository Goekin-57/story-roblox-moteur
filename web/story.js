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
import { makeChar, mat, rng } from './base.js';
import { makeCreature } from './creatures.js';
import { randomLook, makeCrowd } from './crowd.js';
import { buildSet, makeFurniture, makeVehicle } from './world.js';
import { addLife, lightShaft } from './life.js';
import { camShot, camPath, walkAlong, carry, hinge, slide, driveAlong, heroLight } from './helpers.js';
import { aimSun } from './env.js';
import { FX_PRESETS } from './fx.js';

const V3 = a => new THREE.Vector3(a[0], a.length > 2 ? a[1] : 0, a.length > 2 ? a[2] : a[1]);
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a))); return k * k * (3 - 2 * k); };
const span = (at, def = [0, 1]) => at === undefined ? def : Array.isArray(at) ? at : [at, Math.min(1, at + 0.15)];

// small props (sizes match the characters)
const PROPS = {
  key: () => { const g = new THREE.Group(); const m = mat('#e0c060', { emissive: '#604010', emissiveIntensity: 0.3 }); const a = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 12), m); a.position.y = 0.18; g.add(a); const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), m); g.add(s); return g; },
  ball: () => new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mat('#ff5a3a')),
  box: () => new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), mat('#c8a070')),
  book: () => new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.6), mat('#3a6ac0')),
  letter: () => new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.35), mat('#f4efe4')),
  phone: () => new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.04), mat('#1a1a22', { emissive: '#3a7ad8', emissiveIntensity: 0.5 })),
  lantern: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), mat('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 1.5 }))); const L = new THREE.PointLight('#ffc070', 6, 8, 1.6); g.add(L); return g; },
  flower: () => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), mat('#3a8a3a')); s.position.y = 0.25; g.add(s); const h = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), mat('#ff7ab0')); h.position.y = 0.55; g.add(h); return g; },
  gift: () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), mat('#d84a5a'))); const r = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.12), mat('#f2c14e')); g.add(r); return g; },
  sword: () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.03), mat('#dfe6ee')); b.position.y = 0.6; g.add(b); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.08), mat('#c09030'))); return g; },
};
function makeProp(spec, R) {
  const t = spec.type;
  let o;
  if (PROPS[t]) o = PROPS[t]();
  else if (['car', 'bus', 'cart', 'boat', 'bike'].includes(t)) o = makeVehicle(t, spec.color);
  else o = makeFurniture(t, spec, R);
  if (spec.color && o.isMesh) o.material = mat(spec.color);
  o.traverse(m => { if (m.isMesh) m.castShadow = true; });
  if (spec.scale) o.scale.setScalar(spec.scale);
  return o;
}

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
  const state = {}; // name -> { set, pos:[x,z] | anchor, rot, mood, holder }
  const plans = [];
  for (const sh of story.shots) {
    const start = JSON.parse(JSON.stringify(state));
    for (const [n, p] of Object.entries(sh.pos || {})) start[n] = { ...(start[n] || {}), set: sh.set, pos: p, holder: start[n]?.holder && sh.pos[n] ? null : start[n]?.holder };
    plans.push(start);
    // end state
    Object.assign(state, JSON.parse(JSON.stringify(start)));
    for (const [who, verb, o = {}] of sh.act || []) {
      const s = state[who] = state[who] || { set: sh.set };
      if ((verb === 'walk' || verb === 'run') && o.to) s.pos = o.to;
      if ((verb === 'walk' || verb === 'run') && o.path) s.pos = o.path[o.path.length - 1];
      if (verb === 'mood') s.mood = o.m;
      if (verb === 'grab') state[o.obj] = { ...(state[o.obj] || {}), holder: who };
      if (verb === 'give') state[o.obj] = { ...(state[o.obj] || {}), holder: o.to };
      if (verb === 'drop' || verb === 'place') state[o.obj] = { ...(state[o.obj] || {}), holder: null, pos: o.to || s.pos };
      if (['sit', 'sleep', 'lie'].includes(verb)) s.rest = verb; else if (['walk', 'run', 'getUp'].includes(verb)) s.rest = null;
    }
  }
  return plans;
}

function buildShot(S, story, sh, start, custom) {
  const setSpec = { ...(story.sets[sh.set] || { type: 'town' }) };
  const W = buildSet(S, setSpec);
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
      const e = c.creature ? makeCreature(c.creature, { ...c, name: n, seed: c.seed ?? n.length })
        : makeChar(c.random ? randomLook(c.random, { name: n, ...(c.look || {}) }) : { name: n, hero: !!c.hero, seed: n.length, ...(c.look || {}) });
      if (c.size && !c.creature) e.root.scale.setScalar(c.size);
      S.scene.add(e.root); ents[n] = { ch: e, kind: c.creature ? 'creature' : 'char', spec: c };
      if (night && c.hero && !c.creature) heroLight(S, e);
    } else if (p) { const o = makeProp(p, R); S.scene.add(o); ents[n] = { obj: o, kind: 'prop', spec: p }; }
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
  for (const [n, e] of Object.entries(ents)) {
    if (e.kind === 'setobj') continue;
    const o = e.ch ? e.ch.root : e.obj, p = posOf(n);
    const top = typeof (start[n] || {}).pos === 'string' && W.objects[start[n].pos] ? (W.objects[start[n].pos].userData.top || 0) : 0;
    o.position.set(p.x, p.y + top, p.z);
    const f = (sh.face || {})[n];
    const tgt = typeof f === 'number' ? null : target(f);
    if (typeof f === 'number') o.rotation.y = f;
    else if (tgt) { const tp = tgt.root ? tgt.root.position : tgt.isVector3 ? tgt : tgt.position; o.rotation.y = Math.atan2(tp.x - p.x, tp.z - p.z); }
    else o.rotation.y = Math.atan2(cam0.x - p.x, cam0.z - p.z) * 0.3;
    e.base = o.position.clone(); e.rot0 = o.rotation.y;
  }
  // --- actions
  const acts = sh.act || [];
  const by = {}; for (const a of acts) (by[a[0]] = by[a[0]] || []).push(a);
  const qcTimes = new Set();
  for (const [n, list] of Object.entries(by)) {
    const e = ents[n]; if (!e) continue;
    for (const [, verb, o = {}] of list) {
      const [a0, a1] = span(o.at);
      qcTimes.add((a0 + a1) / 2);
      if (verb === 'open' || verb === 'close') {
        const obj = e.obj; const piv = obj.getObjectByName ? (obj.getObjectByName(o.part || 'porte') || obj.getObjectByName('porte_d') || obj.getObjectByName('couvercle') || obj.getObjectByName('tiroir') || obj) : obj;
        const ang = o.angle ?? (piv.name === 'couvercle' ? -1.4 : -1.6);
        if (piv.name === 'tiroir' || o.slide) perFrame.push(slide(piv, { by: o.by || [0, 0, 0.7], t0: a0, t1: a1 }));
        else if (piv.name === 'passage_secret') perFrame.push(slide(piv, { by: o.by || [0, -5.2, 0], t0: a0, t1: a1 }));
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
  if (sh.shaft) lightShaft(S, anchor(sh.shaft[0]), anchor(sh.shaft[1]), sh.shaft[2] || {});
  let crowd = null;
  if (setSpec.crowd && sh.crowd !== false) {
    const avoid = Object.values(ents).filter(e => e.ch).map(e => [e.base.x, e.base.z, 3]);
    const c = W.anchors.center || new THREE.Vector3();
    const areas = setSpec.crowdArea ? [setSpec.crowdArea] : W.crowdAreas || [[c.x - 12, c.z - 30, c.x + 12, c.z + 6]];
    const parts = areas.map((area, i) => makeCrowd(S.scene, { area, n: Math.ceil(setSpec.crowd / areas.length), seed: (setSpec.seed ?? 1) + 7 + i * 31, avoid, ground: W.ground }));
    crowd = { update: t => parts.forEach(p => p.update(t)) };
  }
  if (sh.fx !== undefined) S.fx = typeof sh.fx === 'string' ? (FX_PRESETS[sh.fx] || {}) : sh.fx;
  if (sh.dress !== undefined) S.dress = sh.dress;
  if (sh.wind !== undefined) S.wind = sh.wind;
  S.qc = { ...(sh.qc || {}) };
  S.qcTimes = [...qcTimes].filter(x => x > 0.02 && x < 0.98);
  // --- per frame
  return (t, d) => {
    const u = t / d;
    for (const f of perFrame) f(u);
    if (crowd) crowd.update(t);
    for (const [n, e] of Object.entries(ents)) {
      if (!e.ch) continue;
      const ch = e.ch, o = ch.root, list = by[n] || [];
      o.position.copy(e.base); o.rotation.y = e.rot0;
      const st = start[n] || {};
      let pose = { t, mood: st.mood }, poseB = null, kB = 0;
      if (st.rest === 'sit') { pose.action = 'sit'; pose.au = 1; }
      if (st.rest === 'sleep' || st.rest === 'lie') { pose.action = e.kind === 'creature' ? st.rest : 'sleep'; pose.au = 1; }
      for (const [, verb, a = {}] of list) {
        const [a0, a1] = span(a.at, ['walk', 'run', 'follow', 'fly', 'swim', 'drive', 'climb'].includes(verb) ? [0, 1] : [0.2, 0.8]);
        const k = sm(a0, a1, u), inside = u >= a0 && u <= a1, au = (u - a0) / Math.max(1e-6, a1 - a0);
        switch (verb) {
          case 'walk': case 'run': case 'follow': case 'fly': case 'swim': {
            let pts;
            if (verb === 'follow') { const lead = ents[a.who]; if (!lead) break; const lp = lead.ch ? lead.ch.root.position : lead.obj.position; pts = [e.base, lp.clone().add(new THREE.Vector3(a.side ?? 1.4, 0, a.behind ?? 1.2))]; }
            else pts = [e.base, ...((a.path || [a.to || [e.base.x, e.base.z - 4]]).map(p => { const v = anchor(p); if (!(Array.isArray(p) && p.length > 2)) v.y = W.ground(v.x, v.z); return v; }))];
            if (pts.length < 2) break;
            const w = walkAlong(ch, pts, Math.min(1, Math.max(0, (u - a0) / Math.max(1e-6, a1 - a0))), { ground: verb === 'fly' || verb === 'swim' ? null : W.ground });
            if (verb === 'fly') o.position.y += (a.height ?? 4) * Math.sin(Math.PI * Math.min(1, Math.max(0, au)));
            if (u <= a1 + 0.02 && u >= a0) { if (verb === 'run' || a.run) pose.run = 1; pose.dist = w.dist; if (verb === 'fly' || verb === 'swim') pose.action = verb; }
            if (u > a1) { const lastDir = pts[pts.length - 1].clone().sub(pts[pts.length - 2]); o.rotation.y = Math.atan2(lastDir.x, lastDir.z); }
            break;
          }
          case 'mood': if (u >= a0) { if (u < a0 + 0.12 && pose.mood !== a.m) { poseB = { ...pose, mood: a.m }; kB = sm(a0, a0 + 0.12, u); } else pose.mood = a.m; } break;
          case 'gesture': if (inside) { pose.gesture = a.g; pose.gu = au; } break;
          case 'look': { const tg = target(a.at); if (u >= a0 && tg) pose.lookAt = tg.root ? tg.root.position.clone().add(new THREE.Vector3(0, tg.eyeHeight ?? 2.8, 0)) : tg.isVector3 ? tg : tg.getWorldPosition(new THREE.Vector3()); pose.lookAmount = k; break; }
          case 'say': pose.talk = u >= a0 && u <= a1; break;
          case 'hug': if (u >= a0) { pose.gesture = 'hug'; pose.gu = Math.min(0.5, au); } break;
          case 'sit': case 'sleep': case 'lie': case 'fall': case 'getUp': case 'jump': case 'crouch': case 'hide': case 'kneel': case 'push': case 'pull': case 'carry': case 'hold': case 'climb':
          case 'attack': case 'roar': case 'bark': case 'eat': case 'action':
            if (u >= a0) { pose.action = verb === 'action' ? a.name : verb; pose.au = Math.min(1, au); if (verb === 'jump') pose.height = a.height; if (verb === 'sit' && a.on && W.objects[a.on]) { const s2 = W.objects[a.on]; o.position.y = (s2.userData.seat || 1) - 1.2 + 0.2; } }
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
    }
    // held objects follow the hands once every body is posed (a hand read before its pose would lag a frame)
    for (const c of carriers) if (c.made) c.made(t);
    // camera
    const cam = sh.cam || ['wide', {}];
    if (!Array.isArray(cam) && cam.keys) camPath(S.cam, cam.keys, u);
    else {
      const [type, co = {}] = cam;
      const opts = { ...co, target: target(co.target) ?? W.anchors.center, target2: target(co.target2) };
      if (co.group) opts.group = co.group.map(target);
      camShot(S.cam, type, opts, u, t);
    }
    if (W.L) aimSun(W.L, S.cam, 14);
  };
}
