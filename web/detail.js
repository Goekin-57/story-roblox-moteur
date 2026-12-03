// v3 surface detail, applied automatically by polish() to every Lambert material:
// - plain colours get a fine grain + soft blotches (no more flat "plastic"), and a micro relief
//   that catches the light (object-space noise, so it never slides on moving characters)
// - textured surfaces (surface()) get relief from their own texture + large-scale variation
//   that hides the repeating tile
// Signs, screens, faces and other picture textures are left untouched.
// Opt out: S.detail = false (whole shot), material.userData.noDetail = true, or object.userData.noDetail = true.
import * as THREE from 'three';

const NOISE = /* glsl */`
varying vec3 vDetailPos;
uniform float uDetAmp, uDetBump, uDetBig;
float dHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dHash(i), dHash(i + vec3(1,0,0)), f.x), mix(dHash(i + vec3(0,1,0)), dHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dHash(i + vec3(0,0,1)), dHash(i + vec3(1,0,1)), f.x), mix(dHash(i + vec3(0,1,1)), dHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

function inject(m, o) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uDetAmp = { value: o.amp }; sh.uniforms.uDetBump = { value: o.bump }; sh.uniforms.uDetBig = { value: o.big };
    sh.vertexShader = 'varying vec3 vDetailPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDetailPos = position;');
    sh.fragmentShader = NOISE + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float big = dNoise(vDetailPos * 0.35) * 0.65 + dNoise(vDetailPos * 1.1) * 0.35;
    float fine = dNoise(vDetailPos * 14.0) * 0.6 + dNoise(vDetailPos * 37.0) * 0.4;
    diffuseColor.rgb *= 1.0 + uDetBig * (big - 0.5) * 2.0 + uDetAmp * (fine - 0.5) * 2.0;
  }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float fade = smoothstep(28.0, 6.0, length(vViewPosition));
    if (uDetBump > 0.0 && fade > 0.0) {
      float h = (dNoise(vDetailPos * 11.0) * 0.6 + dNoise(vDetailPos * 29.0) * 0.4) * uDetBump * fade * 0.02;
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

const BUMP = { wood: 1.2, planks: 1.6, fabric: 0.8, knit: 1.4, brick: 2.4, stone: 2.6, cobble: 2.8, grass: 1.2, dirt: 1.6, sand: 0.8, tiles: 1.2, plaster: 0.9, carpet: 0.8, metal: 0.4, paper: 0.3, leaves: 1.4, water: 0.2 };

export function detail(S) {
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
        if (!m.bumpMap) { m.bumpMap = map; m.bumpScale = BUMP[kind] ?? 1; }
        inject(m, { amp: 0.0, bump: 0, big: 0.07 });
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
