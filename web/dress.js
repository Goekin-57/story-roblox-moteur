// v3 set dressing, automatic: grass tufts (with a few flowers) on green ground, small pebbles on dirt
// paths and terrain, in a 90 m square in front of the camera. Done once per shot, on the first frame.
// How: the ground is rendered once from above (colour + height + slope), then tufts are scattered where
// it is flat and green. Only big flat pieces and terrains count as ground (no tufts on hedges or roofs).
// Opt out: S.dress = false; tune: S.dress = { grass: 1, pebbles: 1, flowers: 1, size: 90 } (densities x).
// A mesh never receives tufts with mesh.userData.noDress = true (e.g. a road, a football pitch).
import * as THREE from 'three';
import { mergeGeometries } from './node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

let TUFT = null, PEBBLE = null, FLOWER = null;
function geos() {
  if (TUFT) return;
  // each blade = two crossed thin quads (8 vertices instead of 24 for a box)
  const R = rng(7), parts = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.12 + R() * 0.16;
    for (const ry of [0, Math.PI / 2]) {
      const b = new THREE.PlaneGeometry(0.035, h); b.translate(0, h / 2, 0); b.rotateY(ry + R() * 0.3);
      b.rotateZ((R() - 0.5) * 0.7); b.rotateX((R() - 0.5) * 0.7);
      parts.push(b);
    }
    const dx = (R() - 0.5) * 0.14, dz = (R() - 0.5) * 0.14;
    parts[parts.length - 1].translate(dx, 0, dz); parts[parts.length - 2].translate(dx, 0, dz);
  }
  TUFT = mergeGeometries(parts);
  PEBBLE = new THREE.BoxGeometry(0.11, 0.05, 0.08); PEBBLE.translate(0, 0.02, 0);
  FLOWER = new THREE.BoxGeometry(0.05, 0.05, 0.05); FLOWER.translate(0, 0.27, 0);
}

const HEIGHT_VS = 'varying float vY; varying float vN; void main(){ vec4 w = modelMatrix * vec4(position,1.); vY = w.y; vN = normalize(mat3(modelMatrix) * normal).y; gl_Position = projectionMatrix * viewMatrix * w; }';
const HEIGHT_FS = 'uniform float uKind; varying float vY; varying float vN; void main(){ gl_FragColor = vec4(vY, vN, uKind, 1.); }';

export function dress(S, renderer) {
  const opt = { grass: 1, pebbles: 1, flowers: 1, size: 90, ...(typeof S.dress === 'object' ? S.dress : {}) };
  geos();
  const scene = S.scene, cam = S.cam;
  scene.updateMatrixWorld(true);
  // ground candidates
  const ground = new Map(); const hidden = [];
  const box = new THREE.Box3(), sz = new THREE.Vector3();
  const charRoots = []; scene.traverse(o => { if (o.userData && o.userData.char) charRoots.push(o); });
  const inChar = o => { for (let p = o; p; p = p.parent) if (charRoots.includes(p)) return true; return false; };
  scene.traverse(o => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.visible) return;
    let ok = false, kind = 0;
    if (o.isMesh && !o.isInstancedMesh && !o.userData.qcIgnore && !inChar(o)) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && !m.transparent && (m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)) {
        box.setFromObject(o).getSize(sz);
        const tk = m.map && m.map.userData ? m.map.userData.kind : null;
        const flat = sz.x >= 4 && sz.z >= 4 && sz.y < 2;
        if (o.userData.noDress) { ok = true; kind = 0; }                       // roads, pitches: block the dressing below
        else if (m.vertexColors && sz.x > 20) { ok = true; kind = 3; }               // terrain: grass + pebbles
        else if (flat && (!m.map || tk === 'grass')) { ok = true; kind = 1; }  // flat ground, grass if green
        else if (flat && (tk === 'dirt' || tk === 'sand')) { ok = true; kind = 2; } // paths: pebbles
        else if (flat) { ok = true; kind = 0; }                                // other ground: blocks, no dressing
        if (ok) ground.set(o, { m, kind });
      }
    }
    if (!ok) { hidden.push(o); }
  });
  if (!ground.size) return 0;
  const vis = hidden.map(o => o.visible); hidden.forEach(o => { o.visible = false; });
  // area: a square ahead of the camera
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0;
  if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
  const C = cam.position.clone().addScaledVector(fwd, opt.size * 0.3);
  const half = opt.size / 2, RES = 256;
  const top = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 4000);
  box.setFromObject(scene); top.position.set(C.x, Math.min(box.max.y, 600) + 20, C.z); top.up.set(0, 0, -1); top.lookAt(C.x, -1e4, C.z); top.updateMatrixWorld(true);
  const fog = scene.fog, bg = scene.background; scene.fog = null; scene.background = null;
  const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
  // pass 1: albedo (unlit)
  const colRT = new THREE.WebGLRenderTarget(RES, RES);
  for (const [o, g] of ground) { g.basic = new THREE.MeshBasicMaterial({ color: g.m.color, map: g.m.map || null, vertexColors: !!g.m.vertexColors, side: g.m.side }); o.material = g.basic; }
  renderer.setRenderTarget(colRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, top);
  const col = new Uint8Array(RES * RES * 4); renderer.readRenderTargetPixels(colRT, 0, 0, RES, RES, col);
  // pass 2: height, slope, kind
  const hRT = new THREE.WebGLRenderTarget(RES, RES, { type: THREE.FloatType });
  for (const [o, g] of ground) { o.material = new THREE.ShaderMaterial({ vertexShader: HEIGHT_VS, fragmentShader: HEIGHT_FS, uniforms: { uKind: { value: g.kind } }, side: THREE.DoubleSide }); }
  renderer.setRenderTarget(hRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, top);
  const hd = new Float32Array(RES * RES * 4); renderer.readRenderTargetPixels(hRT, 0, 0, RES, RES, hd);
  // restore
  for (const [o, g] of ground) { o.material.dispose(); g.basic.dispose(); o.material = g.m; }
  hidden.forEach((o, i) => { o.visible = vis[i]; });
  scene.fog = fog; scene.background = bg;
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevA);
  colRT.dispose(); hRT.dispose();
  // scatter
  const R = rng(1234 + Math.round(C.x * 7 + C.z * 13));
  const tufts = [], pebbles = [], flowers = [];
  const cell = opt.size / RES, c3 = new THREE.Color();
  const FLW = ['#ffffff', '#ffe066', '#ff8fb1', '#b9a2ff'];
  for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
    const k = (j * RES + i) * 4;
    if (hd[k + 3] < 0.5 || hd[k + 1] < 0.85) continue; // nothing there, or too steep
    const kind = Math.round(hd[k + 2]);
    if (!kind) continue;
    const r = col[k] / 255, g = col[k + 1] / 255, b = col[k + 2] / 255;
    const green = g > r * 1.08 && g > b * 1.15;
    // world position of the texel (render target rows go bottom -> top; top camera has -z up on screen)
    const x = C.x - half + (i + R()) * cell, z = C.z + half - (j + R()) * cell, y = hd[k];
    const d = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z);
    // fewer tufts right under the lens, none far away (they would only add noise from the air)
    const near = d < 3 ? 0.15 : d < 7 ? 0.5 : d < 30 ? 1 : d < 45 ? (45 - d) / 15 : 0;
    if (!near) continue; // fewer tufts right under the lens
    if (green && (kind & 1)) {
      if (R() < 0.16 * opt.grass * near) {
        c3.setRGB(r, g, b).multiplyScalar(0.9 + R() * 0.35); // albedo read back is already linear
        tufts.push([x, y, z, R() * 6.28, 0.7 + R() * 0.7, c3.clone()]);
        if (R() < 0.06 * opt.flowers) flowers.push([x, y, z, 0, 1, new THREE.Color(FLW[(R() * FLW.length) | 0])]);
      }
    } else if (kind & 2) {
      if (R() < 0.022 * opt.pebbles * near) {
        c3.setRGB(r, g, b).lerp(new THREE.Color('#8a8580'), 0.5).multiplyScalar(0.75 + R() * 0.4);
        pebbles.push([x, y, z, R() * 6.28, 0.6 + R() * 1.2, c3.clone()]);
      }
    }
  }
  const make = (geo, list, name) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff', side: geo === TUFT ? THREE.DoubleSide : THREE.FrontSide }), list.length);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    list.forEach(([x, y, z, rot, s, c], n) => { e.set(0, rot, 0); q.setFromEuler(e); M.compose(P.set(x, y, z), q, Sc.setScalar(s)); m.setMatrixAt(n, M); m.setColorAt(n, c); });
    m.receiveShadow = true; m.castShadow = false; m.frustumCulled = false;
    m.name = name; m.userData.qcIgnore = true; m.userData.noDetail = true; m.userData.dressing = true;
    scene.add(m);
  };
  make(TUFT, tufts, 'touffes'); make(PEBBLE, pebbles, 'cailloux'); make(FLOWER, flowers, 'fleurs');
  S.dressStats = { tufts: tufts.length, pebbles: pebbles.length, flowers: flowers.length };
  return tufts.length + pebbles.length;
}
