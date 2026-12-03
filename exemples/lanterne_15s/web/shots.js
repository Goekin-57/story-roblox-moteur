// « La lanterne qui ne s'allumait pas » — test de 15 s, 8 plans.
import * as THREE from 'three';
import { village, makeNoe, makeFirefly, SPECIAL, V, sm } from './lanterne.js';
import { camPath, walkAlong, heroLight } from './helpers.js';
import { makeCrowd } from './crowd.js';
import { addLife } from './life.js';
import { FX_PRESETS } from './fx.js';

const P = (pos, look, fov) => ({ pos, look, fov });
const put = (S, ch, x, z, ry = 0) => { ch.root.position.set(x, 0, z); ch.root.rotation.y = ry; S.scene.add(ch.root); return ch; };
const night = (S, extra = {}) => { S.fx = { ...FX_PRESETS.night, bloom: 0.6, ...extra }; };
const NOE_AT = V(3.3, 0, -8);       // Noé devant la lanterne, tourné vers +x
const FLY_AT = V(4.6, 2.13, -8);    // luciole posée dans la coupelle
const crowd = S => makeCrowd(S.scene, { area: [-3.2, -40, 3.2, 4], n: 9, seed: 5, avoid: [[SPECIAL.x - 1.2, SPECIAL.z, 2.2], [0, 2, 1.8]] });

// Noé lève les bras vers le couvercle (k : 0 -> 1)
function lift(ch, k) { const a = ch.arms[1]; a.rotation.x = -2.05 * k; a.rotation.z = -0.15 * k; }

export const SHOTS = {
  // Dans ce village, — vue d'ensemble au crépuscule, lanternes éteintes
  q1(S) {
    night(S); const W = village(S, { level: 0 }); const C = crowd(S);
    S.qc = { focus: [] };
    const K = [P([-3.5, 15, 24], [1, 2.5, -22], 46), P([-2.2, 11.5, 19], [1, 2.5, -22], 46)];
    return (t, d) => { C.update(t); camPath(S.cam, K, t / d); };
  },
  // chaque soir, — Noé lève les yeux, il attend
  q2(S) {
    night(S); village(S, { level: 0 }); const C = crowd(S);
    const n = put(S, makeNoe(), 0, 2, 0.15); const hl = heroLight(S, n.face, '#ffe2c8', 3.5, 4);
    const K = [P([1.9, 2.5, 9.6], [0, 2.45, 1.5], 38), P([1.5, 2.55, 8.6], [0, 2.5, 1.5], 38)];
    return (t, d) => { C.update(t); n.pose({ t, mood: 'smile', lookAt: V(-1.2, 7.5, 9) }); camPath(S.cam, K, t / d); hl(); };
  },
  // toutes les lanternes s'allumaient en même temps. — l'allumage
  q3(S) {
    night(S); const W = village(S, { level: 0 });
    S.qc = { focus: [] };
    const T0 = 0.55;
    const K = [P([2.2, 1.5, 9.5], [4.3, 2.9, -14], 44), P([2.4, 1.9, 8.0], [4.3, 2.9, -14], 44)];
    return (t, d) => {
      W.set(o => sm(T0 + (o.userData.jit || 0), T0 + (o.userData.jit || 0) + 0.18, t), 0);
      camPath(S.cam, K, t / d);
    };
  },
  // Toutes... sauf une. — on s'approche de la seule lanterne éteinte
  q4(S) {
    night(S); const W = village(S, { level: 1 }); const C = crowd(S);
    S.qc = { focus: [] };
    const K = [P([-1.2, 3.3, 6], [4.6, 2.4, -8], 42), P([2.5, 2.7, -3.6], [4.6, 2.45, -8], 34)];
    return (t, d) => { C.update(t); W.set(1, 0); camPath(S.cam, K, t / d); };
  },
  // Alors Noé s'approcha, — il marche vers la lanterne
  q5(S) {
    night(S); const W = village(S, { level: 1 });
    const n = makeNoe(); S.scene.add(n.root); const hl = heroLight(S, n.face, '#ffe2c8', 3.5, 4);
    const path = [V(0.6, 0, -2.6), V(2.0, 0, -5.2), V(NOE_AT.x - 0.1, 0, NOE_AT.z + 0.6)];
    const K = [P([-0.6, 3.0, -14.2], [1.3, 2.4, -3.8], 34), P([0.3, 3.0, -14.8], [2.8, 2.4, -7.0], 34)];
    return (t, d) => {
      const { dist } = walkAlong(n, path, Math.min(1, t / (d * 0.92)));
      n.pose({ t, dist, face: { eye: 'open', brow: 'up', mouth: 'flat' }, lookAt: V(SPECIAL.x, 2.5, SPECIAL.z) });
      camPath(S.cam, K, t / d); hl();
    };
  },
  // et souleva doucement le petit couvercle. — gros plan sur les mains et le couvercle
  q6(S) {
    night(S); const W = village(S, { level: 1 });
    const n = put(S, makeNoe(), NOE_AT.x, NOE_AT.z, Math.PI / 2); const hl = heroLight(S, n.face, '#ffe2c8', 3, 4);
    const fly = makeFirefly(); fly.position.copy(FLY_AT); fly.rotation.y = -Math.PI / 2; S.scene.add(fly);
    const K = [P([6.6, 3.5, -2.7], [4.0, 2.65, -8], 42), P([6.2, 3.4, -3.3], [4.05, 2.65, -8], 40)];
    return (t, d) => {
      const u = sm(0.35, 1.55, t);
      n.pose({ t, face: { eye: 'open', brow: 'up', mouth: 'o' }, lookAt: V(SPECIAL.x, 2.6, SPECIAL.z) }); lift(n, u);
      W.special.setOpen(u); fly.set(t, { awake: 0, lvl: 0.25 });
      camPath(S.cam, K, t / d); hl();
    };
  },
  // À l'intérieur dormait une luciole minuscule, — vue plongeante dans la lanterne
  q7(S) {
    night(S); const W = village(S, { level: 1 });
    W.special.setOpen(1);
    const fly = makeFirefly(); fly.position.copy(FLY_AT); fly.rotation.set(-0.55, -Math.PI / 2, 0, 'YXZ'); S.scene.add(fly); S.fx.dof = { focus: fly, aperture: 1.2 }; const fill = heroLight(S, fly, '#cfd8ff', 1.2, 2.5);
    S.qc = { focus: [] };
    const K = [P([3.75, 3.2, -7.75], [4.62, 1.9, -8], 34), P([3.9, 3.05, -7.8], [4.62, 1.95, -8], 30)];
    addLife(S, { dust: 0.6, center: V(4.6, 2.6, -8) });
    return (t, d) => { fly.set(t, { awake: 0, lvl: 0.22 + 0.06 * Math.sin(t * 2.4) }); camPath(S.cam, K, t / d); fill(); };
  },
  // qui avait oublié de se réveiller. — elle se réveille, la lanterne s'allume, Noé émerveillé
  q8(S) {
    night(S); const W = village(S, { level: 1 });
    W.special.setOpen(1);
    const n = put(S, makeNoe(), NOE_AT.x, NOE_AT.z, Math.PI / 2); const hl = heroLight(S, n.face, '#ffe2c8', 0.8, 4);
    const fly = makeFirefly(); fly.position.copy(FLY_AT); fly.rotation.y = -Math.PI / 2; S.scene.add(fly);
    addLife(S, { fireflies: 0.6, center: V(4.2, 2.8, -7.5) });
    const WAKE = 1.35;
    const K = [P([5.45, 3.05, -5.0], [4.25, 2.55, -8], 46), P([5.25, 3.0, -5.6], [4.3, 2.5, -8], 44)];
    return (t, d) => {
      const awake = t > WAKE ? 1 : 0, lvl = 0.25 + 0.75 * sm(WAKE, WAKE + 0.5, t);
      fly.position.y = FLY_AT.y + 0.32 * sm(WAKE + 0.2, WAKE + 1.2, t) + (awake ? 0.015 * Math.sin(t * 9) : 0);
      fly.set(t, { awake, lvl });
      fly.rotation.y = -Math.PI / 2 + (0.27 + Math.PI / 2) * sm(WAKE + 0.1, WAKE + 0.7, t);
      W.set(1, sm(WAKE + 0.15, WAKE + 0.65, t));
      n.pose({ t, mood: t > WAKE + 0.2 ? 'amazed' : 'surprised', lookAt: fly.position }); 
      camPath(S.cam, K, t / d); hl();
    };
  },
};
