import * as THREE from 'three';
import { makeChar, buildWorld, makeTree, mat } from './base.js';
import { makeCrowd, randomLook } from './crowd.js';
import { addLife, lightShaft, puddle } from './life.js';
import { camPath, walkAlong, faceToward } from './helpers.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const put = (S, ch, x, z, ry = 0) => { ch.root.position.set(x, 0, z); ch.root.rotation.y = ry; S.scene.add(ch.root); return ch; };
export const SHOTS = {
  // variety line-up with moods
  d1(S) {
    buildWorld(S.scene);
    for (let i = 0; i < 6; i++) { const t = makeTree(); t.position.set(-12 + i * 5, 0, -14); S.scene.add(t); }
    const moods = ['happy', 'scared', 'angry', 'sad', 'surprised', 'thinking'];
    const ch = moods.map((m, i) => put(S, makeChar(randomLook(i + 3, { name: m })), -5 + i * 2, Math.abs(i - 2.5) * 0.3));
    addLife(S, { petals: 1, center: V(0, 3, 2) });
    return (t, d) => {
      ch.forEach((c, i) => c.pose({ t: t + i, mood: moods[i] }));
      camPath(S.cam, [{ pos: [0, 3.0, 11], look: [0, 2.0, 0], fov: 52 }, { pos: [1.2, 3.0, 10.5], look: [0, 2.0, 0], fov: 52 }], t / d);
    };
  },
  // gestures + look-at, close
  d2(S) {
    buildWorld(S.scene);
    const a = put(S, makeChar(randomLook(21, { name: 'Lina', hero: true, hairStyle: 'ponytail', top: 'hoodie', pattern: null })), 0, 0, 0.3);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), mat('#ff5a3a')); S.scene.add(ball);
    const seq = ['scratch', 'startle', 'shrug', 'cover', 'cheer'];
    return (t, d) => {
      const u = t / d, k = Math.min(seq.length - 1, Math.floor(u * seq.length)), gu = u * seq.length - k;
      ball.position.set(Math.sin(t * 0.9) * 3, 2.5 + Math.sin(t * 1.3) * 1.2, 3);
      a.pose({ t, gesture: seq[k], gu, lookAt: ball.position });
      camPath(S.cam, [{ pos: [1.2, 3.2, 6.5], look: [0, 2.4, 0], fov: 40 }, { pos: [0.6, 3.1, 6], look: [0, 2.4, 0], fov: 40 }], u);
    };
  },
  // crowd + walking hero + leaves
  d3(S) {
    buildWorld(S.scene);
    const crowd = makeCrowd(S.scene, { area: [-9, -20, 9, 2], n: 16, seed: 4, avoid: [[0, -2, 1.5]] });
    const h = put(S, makeChar(randomLook(50, { name: 'Héros', hero: true, top: 'jacket', backpack: '#e05a3a', hat: 'beanie' })), 0, 0);
    const path = [V(0, 0, -6), V(0.5, 0, -2), V(0, 0, 2)];
    addLife(S, { leaves: 1.2, center: V(0, 4, -2) });
    return (t, d) => {
      crowd.update(t);
      const { dist } = walkAlong(h, path, t / d);
      h.pose({ t, dist, mood: 'determined' });
      camPath(S.cam, [{ pos: [2.5, 3.4, 8], look: [0, 2.2, -2], fov: 45 }, { pos: [2, 3.2, 9], look: [0, 2.2, 1], fov: 45 }], t / d);
    };
  },
  // night: fireflies, light shaft, puddle, rain off
  d4(S) {
    buildWorld(S.scene, { night: true });
    const a = put(S, makeChar(randomLook(8, { name: 'Tom', hero: true, hairStyle: 'curly', top: 'overalls' })), 0, 0, 0.4);
    lightShaft(S, V(-3, 9, -3), V(0, 0, 0.5), { radius: 0.6, spread: 2.4, color: '#bcd0ff', opacity: 0.5 });
    puddle(S, 1.5, 2.5, { w: 3, d: 1.6 });
    addLife(S, { fireflies: 1, dust: 1, center: V(0, 2.5, 1) });
    return (t, d) => {
      a.pose({ t, mood: 'amazed', lookAt: V(-2, 7, 3) });
      camPath(S.cam, [{ pos: [3, 2.2, 8], look: [0, 2, 0], fov: 45 }, { pos: [2, 2.6, 7.5], look: [0, 2.2, 0], fov: 45 }], t / d);
    };
  },
};
