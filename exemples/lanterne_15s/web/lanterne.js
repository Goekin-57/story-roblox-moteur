// « La lanterne qui ne s'allumait pas » : décor, lanternes, luciole, Noé.
import * as THREE from 'three';
import { makeChar, makeHouse, makeTree, makeSky, makeLanterns, mat, rng } from './base.js';
import { bx } from './train.js';
import { surface } from './textures.js';
import { glowSprite, makeStars } from './env.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// position de la lanterne éteinte (côté droit de la rue)
export const SPECIAL = V(4.6, 0, -8);

export function makeNoe() {
  return makeChar({ name: 'Noé', hero: true, skin: '#e2a97c', shirt: '#ff8a3d', pants: '#2d3a6a', shoes: '#f4f4f4', hair: '#5a3420', hairStyle: 'curly', top: 'hoodie', scarf: '#36c2ad' });
}

// lanterne sur pied, couvercle à charnière (côté local -z), avant = local +z
export function makeLantern() {
  const g = new THREE.Group();
  const dark = mat('#2b2440');
  const post = bx(0.16, 1.95, 0.16, dark, 0.03); post.position.y = 0.975; g.add(post);
  const foot = bx(0.42, 0.16, 0.42, dark, 0.03); foot.position.y = 0.08; g.add(foot);
  const base = bx(0.68, 0.1, 0.68, dark, 0.03); base.position.y = 2.0; g.add(base);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = bx(0.07, 0.64, 0.07, dark); c.position.set(sx * 0.3, 2.37, sz * 0.3); g.add(c); }
  for (const s of [-1, 1]) { // cadre du haut (ouvert au centre)
    const a = bx(0.68, 0.06, 0.07, dark); a.position.set(0, 2.7, s * 0.3); g.add(a);
    const b = bx(0.07, 0.06, 0.68, dark); b.position.set(s * 0.3, 2.7, 0); g.add(b);
  }
  const off = new THREE.Color('#57496e'), on = new THREE.Color('#ffd98f');
  const glassM = new THREE.MeshLambertMaterial({ color: off.clone(), emissive: '#ffad42', emissiveIntensity: 0, transparent: true, opacity: 0.35, depthWrite: false });
  for (let k = 0; k < 4; k++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.015), glassM); const a = k * Math.PI / 2;
    p.position.set(Math.sin(a) * 0.3, 2.36, Math.cos(a) * 0.3); p.rotation.y = a;
    p.userData.qcIgnore = true; p.userData.noDetail = true; p.userData.noDress = true; g.add(p);
  }
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.06, 12), mat('#c9a24a')); cup.position.y = 2.08; g.add(cup);
  const hinge = new THREE.Group(); hinge.position.set(0, 2.73, -0.34); g.add(hinge);
  const lidM = mat('#3d3160');
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.4, 4), lidM); roof.rotation.y = Math.PI / 4; roof.position.set(0, 0.2, 0.34); roof.castShadow = true; hinge.add(roof);
  const gold = mat('#ffcf4a');
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), gold); knob.position.set(0, 0.42, 0.34); hinge.add(knob);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14), gold); ring.position.set(0, 0.52, 0.34); hinge.add(ring);
  const glow = glowSprite('#ffb35a', 2.2, 0); glow.position.y = 2.36; glow.userData.qcIgnore = true; g.add(glow);
  g.userData.hinge = hinge;
  g.setLevel = v => {
    glassM.emissiveIntensity = (g.userData.special ? 0.1 : 1.7) * v; glassM.opacity = 0.35 + (g.userData.special ? 0.08 : 0.5) * v; glassM.color.lerpColors(off, on, g.userData.special ? 0.35 * v : v);
    glow.material.opacity = (g.userData.special ? 0.2 : 0.75) * v;
    if (g.userData.light) g.userData.light.intensity = (g.userData.special ? 1.0 : 7) * v;
  };
  g.setOpen = u => { hinge.rotation.x = -1.95 * u; };
  g.addLight = () => { const l = new THREE.PointLight('#ffb35a', 0, 8, 1.6); l.position.y = 2.4; g.add(l); g.userData.light = l; return l; };
  return g;
}

// luciole minuscule, avant = local +z
export function makeFirefly() {
  const g = new THREE.Group();
  const bodyM = mat('#7b86ff'), black = new THREE.MeshBasicMaterial({ color: '#141022' });
  const glowM = new THREE.MeshLambertMaterial({ color: '#dcff7a', emissive: '#c6ff3a', emissiveIntensity: 0.4 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), bodyM); head.position.set(0, 0.03, 0.09); g.add(head);
  const collar = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 8), mat('#ff6a3d')); collar.position.set(0, 0.025, 0.02); g.add(collar);
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), glowM); tail.scale.set(1, 0.9, 1.35); tail.position.set(0, 0.015, -0.08); g.add(tail);
  const open = new THREE.Group(), closed = new THREE.Group(); g.add(open, closed);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), mat('#ffffff')); e.position.set(s * 0.036, 0.05, 0.148); open.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), black); p.position.set(s * 0.036, 0.052, 0.176); open.add(p);
    const c = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14, Math.PI), black); c.rotation.z = Math.PI; c.position.set(s * 0.036, 0.06, 0.155); closed.add(c);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.1, 5), black); ant.position.set(s * 0.032, 0.13, 0.12); ant.rotation.set(0.45, 0, -s * 0.45); g.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), glowM); tip.position.set(s * 0.055, 0.175, 0.14); g.add(tip);
  }
  const cheeks = mat('#ff8fb0');
  for (const s of [-1, 1]) { const ck = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), cheeks); ck.position.set(s * 0.058, 0.01, 0.145); g.add(ck); }
  const wingM = new THREE.MeshLambertMaterial({ color: '#e4f6ff', emissive: '#a6dcff', emissiveIntensity: 0.1, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
  const wings = [];
  for (const s of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(s * 0.025, 0.075, 0.01); g.add(pv);
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), wingM); w.scale.set(0.6, 1.5, 1); w.rotation.x = -Math.PI / 2; w.position.set(s * 0.03, 0, -0.07);
    w.userData.qcIgnore = true; pv.add(w); wings.push(pv);
  }
  const glow = glowSprite('#d8ff6a', 0.5, 0.3); glow.position.copy(tail.position); glow.userData.qcIgnore = true; g.add(glow);
  const light = new THREE.PointLight('#d8ff6a', 0, 3, 1.5); light.position.copy(tail.position); g.add(light);
  g.traverse(o => { o.userData.noDetail = true; o.userData.noDress = true; });
  g.set = (t, { awake = 0, lvl = 0.25 } = {}) => {
    open.visible = awake > 0.5; closed.visible = !open.visible;
    glowM.emissiveIntensity = 0.15 + lvl * 1.8;
    glow.material.opacity = Math.min(0.8, 0.05 + lvl * 0.6); glow.scale.setScalar(0.3 + lvl * 0.7);
    light.intensity = 0.3 + lvl * 1.2;
    const breathe = 1 + (1 - awake) * 0.04 * Math.sin(t * 2.4);
    tail.scale.set(breathe, 0.9 * breathe, 1.35 * breathe);
    wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (awake > 0.5 ? 0.35 + 0.4 * Math.sin(t * 38) : 0.1); });
  };
  return g;
}

// rue du village au crépuscule
export function village(S, { level = 0, crowd = false } = {}) {
  const scene = S.scene, r = rng(11);
  scene.fog = new THREE.Fog('#4b3478', 28, 105);
  scene.add(makeSky('#171046', '#5a3a94', '#ff9a74'));
  const stars = makeStars(500, 3); stars.userData.qcIgnore = true; scene.add(stars);
  scene.add(new THREE.HemisphereLight('#a091ff', '#3a2350', 1.15));
  const sun = new THREE.DirectionalLight('#ffc39a', 0.9); sun.position.set(-14, 16, -40); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target); sun.target.position.set(0, 0, -8);
  scene.add(new THREE.AmbientLight('#ffb37a', 0.25));

  const street = new THREE.Mesh(new THREE.PlaneGeometry(10, 130), surface('cobble', { color: '#a497c4', tile: 2.2 }));
  street.rotation.x = -Math.PI / 2; street.position.set(0, 0, -25); street.receiveShadow = true; scene.add(street);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat('#355e4c')); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.04; grass.receiveShadow = true; scene.add(grass);
  for (const s of [-1, 1]) { const w = bx(2.2, 0.14, 130, mat('#c2b6d8'), 0.03); w.position.set(s * 6.1, 0.07, -25); scene.add(w); }

  for (const side of [-1, 1]) {
    let z = 16;
    while (z > -75) {
      const w = 4.4 + r() * 1.6;
      const h = makeHouse({ w, d: 5, night: true }, r);
      h.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; h.position.set(side * 9.7, 0, z - w / 2); scene.add(h);
      z -= w + 0.2;
    }
  }
  for (let i = 0; i < 36; i++) { const s = r() < 0.5 ? -1 : 1; const t = makeTree(r, 1.3 + r()); t.position.set(s * (16 + r() * 22), 0, 18 - r() * 110); scene.add(t); }

  // lanternes sur pied, en quinconce ; la lanterne SPECIAL reste éteinte
  const lanterns = [];
  for (let z = 12; z >= -52; z -= 6) for (const side of [-1, 1]) {
    const lz = z + (side > 0 ? 4 : 0);
    const isSpecial = side > 0 && Math.abs(lz - SPECIAL.z) < 0.01;
    const L = makeLantern(); L.position.set(side * 4.6, 0, isSpecial ? SPECIAL.z : lz);
    L.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(L);
    L.userData.special = isSpecial; L.userData.jit = r() * 0.07;
    if (Math.abs(lz - SPECIAL.z) < 13) L.addLight();
    lanterns.push(L);
  }
  const special = lanterns.find(L => L.userData.special);
  // guirlandes au-dessus de la rue
  const strings = [];
  for (let z = 6; z > -55; z -= 9) {
    const G = makeLanterns(V(-8.2, 6.6, z), V(8.2, 6.6, z - 1), 9, 1.2, true, r); scene.add(G);
    G.children.forEach(m => { if (m.material && m.material.emissive) { m.userData.base = m.material.color.clone(); m.material = m.material.clone(); m.userData.base2 = m.material.emissive.clone(); strings.push(m); } });
  }
  const dim = new THREE.Color('#3b3350');
  const W = {
    lanterns, special, strings,
    // v : niveau des lanternes (0 éteintes, 1 allumées), la lanterne spéciale a son propre niveau
    set(v, sp = 0, t = null) {
      for (const L of lanterns) {
        if (L.userData.special) { L.setLevel(sp); continue; }
        L.setLevel(typeof v === 'function' ? v(L) : v);
      }
      for (const m of strings) {
        const k = typeof v === 'function' ? v(m) : v;
        m.material.emissiveIntensity = 1.0 * k; m.material.color.lerpColors(dim, m.userData.base, 0.35 + 0.65 * k);
      }
    },
  };
  W.set(level, 0);
  return W;
}
