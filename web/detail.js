// v3 surface detail, applied automatically by polish() to every Lambert material:
// - plain colours get a fine grain + soft blotches (no more flat "plastic"), and a micro relief
//   that catches the light (object-space noise, so it never slides on moving characters)
// - textured surfaces (surface()) get relief from their own texture + large-scale variation
//   that hides the repeating tile
// Signs, screens, faces and other picture textures are left untouched.
// Opt out: S.detail = false (whole shot), material.userData.noDetail = true, or object.userData.noDetail = true.
import * as THREE from 'three';

// one small tileable 3D noise texture replaces procedural noise: 2 texture reads instead of ~30 hashes per pixel
let NOISE_TEX = null;
function noiseTex() {
  if (NOISE_TEX) return NOISE_TEX;
  const N = 32, data = new Uint8Array(N * N * N); let s = 12345;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const base = new Float32Array(N * N * N).map(r);
  // two octaves baked in (smooth + finer), wrapped so the texture tiles
  const at = (x, y, z) => base[((z + N) % N) * N * N + ((y + N) % N) * N + ((x + N) % N)];
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0; for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += at(x + dx, y + dy, z + dz);
    data[z * N * N + y * N + x] = Math.round((v / 27 * 0.7 + at(x, y, z) * 0.3) * 255);
  }
  // stretch contrast (averaging flattens it)
  let lo = 255, hi = 0; for (const v of data) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < data.length; i++) data[i] = Math.round((data[i] - lo) / (hi - lo) * 255);
  NOISE_TEX = new THREE.Data3DTexture(data, N, N, N);
  NOISE_TEX.format = THREE.RedFormat; NOISE_TEX.minFilter = NOISE_TEX.magFilter = THREE.LinearFilter;
  NOISE_TEX.wrapS = NOISE_TEX.wrapT = NOISE_TEX.wrapR = THREE.RepeatWrapping; NOISE_TEX.needsUpdate = true;
  return NOISE_TEX;
}
const NOISE = /* glsl */`
varying vec3 vDetailPos;
uniform float uDetAmp, uDetBump, uDetBig;
uniform sampler3D uDetNoise;
float dNoise(vec3 x) { return texture(uDetNoise, x / 32.0).r; }`;

function inject(m, o) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uDetNoise = { value: noiseTex() }; sh.uniforms.uDetAmp = { value: o.amp }; sh.uniforms.uDetBump = { value: o.bump }; sh.uniforms.uDetBig = { value: o.big };
    sh.vertexShader = 'varying vec3 vDetailPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDetailPos = position;');
    sh.fragmentShader = NOISE + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float big = dNoise(vDetailPos * 0.5);
    float fine = dNoise(vDetailPos * 20.0 + 7.3);
    diffuseColor.rgb *= 1.0 + uDetBig * (big - 0.5) * 2.0 + uDetAmp * (fine - 0.5) * 2.0;
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float fade = smoothstep(28.0, 6.0, length(vViewPosition));
    if (uDetBump > 0.0 && fade > 0.0) {
      float h = dNoise(vDetailPos * 14.0 + 3.1) * uDetBump * fade * 0.02;
      vec3 sp = -vViewPosition; vec3 sx = dFdx(sp), sy = dFdy(sp);
      vec3 R1 = cross(sy, normal), R2 = cross(normal, sx);
      float det = dot(sx, R1) * faceDirection;
      vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2);
      normal = normalize(abs(det) * normal - g);
    }
  }`);
  };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.customProgramCacheKey = () => key() + '|det';
  m.needsUpdate = true;
}

// relief only where it shows (it costs ~15 % of the render): masonry, cobbles and planks
const BUMP = { planks: 1.6, brick: 2.4, stone: 2.6, cobble: 2.8 };

export function detail(S) {
  const DM = new URLSearchParams(location.search).get('dm') || '';
  const seen = new Set(); let n = 0;
  // materials worn by characters: fine grain only (no blotches, so skin tones stay identical on every body part)
  const charMats = new Set();
  S.scene.traverse(o => { if (o.userData && o.userData.char) o.traverse(c => { if (c.isMesh) for (const m of [].concat(c.material)) charMats.add(m); }); });
  S.scene.traverse(o => {
    if (!o.isMesh || o.userData.qcIgnore || o.userData.noDetail) return;
    let p = o.parent; while (p) { if (p.userData && p.userData.noDetail) return; p = p.parent; }
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(m) || !m.isMeshLambertMaterial || (m.userData && m.userData.noDetail)) continue;
      seen.add(m);
      if (m.transparent && m.opacity < 0.95) continue;
      if (m.emissive && m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) > 0.35) continue;
      const map = m.map;
      if (map) {
        const kind = map.userData && map.userData.kind;
        if (!kind) continue; // picture texture (sign, screen, face, photo): leave it clean
        if (!m.bumpMap && BUMP[kind] && !DM.includes('nobump')) { m.bumpMap = map; m.bumpScale = BUMP[kind]; }
        if (!DM.includes('noinj')) inject(m, { amp: 0.0, bump: 0, big: 0.07 });
      } else if (DM.includes('noinj')) { continue;
      } else if (charMats.has(m)) {
        inject(m, { amp: 0.02, bump: 0, big: 0 });
      } else if (m.vertexColors) {
        inject(m, { amp: 0.035, bump: 0.25, big: 0.06 });
      } else {
        inject(m, { amp: 0.03, bump: 0, big: 0.05 });
      }
      n++;
    }
  });
  return n;
}
