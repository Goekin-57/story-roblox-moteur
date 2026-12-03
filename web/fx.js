// v3 image pipeline: the scene is rendered once (HDR + depth), then
// ambient occlusion (GTAO, half resolution, faded with distance so fog stays clean),
// depth of field (auto-focus on the nearest hero in frame), bloom on bright lights,
// filmic tone mapping, and a final grade (contrast, split toning, vignette, light sharpening).
//
// Per shot, set S.fx (all optional):
//   S.fx = false                       -> plain render, like v2
//   S.fx = { ao: 1, bloom: 0.35, dof: 'auto' | false | { focus: obj|number, aperture: 1 },
//            grade: { contrast: 1.08, sat: 1.06, warm: 0.5, vignette: 0.28, sharpen: 0.35, exposure: 1 } }
// Presets: FX_PRESETS.night / .day / .memory / .horror (spread into S.fx).
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

export const FX_PRESETS = {
  day: { bloom: 0.22, grade: { contrast: 1.08, sat: 1.08, warm: 0.6, vignette: 0.22 } },
  night: { bloom: 0.55, grade: { contrast: 1.1, sat: 1.0, warm: -0.4, vignette: 0.36 } },
  memory: { bloom: 0.45, grade: { contrast: 0.96, sat: 0.85, warm: 1.0, vignette: 0.4 } },
  horror: { bloom: 0.3, grade: { contrast: 1.16, sat: 0.82, warm: -0.7, vignette: 0.45 } },
};
// v2 drew the fog and the custom skies straight in display colours, after tone mapping.
// Here everything goes through the final tone mapping, so those colours are pre-inverted
// (exact inverse of three's ACES filmic curve): the fog and the sky keep exactly their v2 look.
const ACES_GLSL = (exposure) => `
const mat3 fxAIn = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
const mat3 fxAOut = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
float fxFitInv(float y) {
  y = clamp(y, 0.0, 0.999);
  float A = y * 0.983729 - 1.0, B = y * 0.4329510 - 0.0245786, C = y * 0.238081 + 0.000090537;
  return (-B - sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A);
}
vec3 fxSrgbToLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 fxLinToSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 fxACES(vec3 c) {
  c *= ${exposure.toFixed(4)} / 0.6; c = fxAIn * c;
  vec3 a = c * (c + 0.0245786) - 0.000090537, b = c * (0.983729 * c + 0.4329510) + 0.238081;
  return clamp(fxAOut * (a / b), 0.0, 1.0);
}
// display colour wanted on screen -> linear value to write before the final pass
vec3 fxFromDisplay(vec3 d) {
  vec3 t = inverse(fxAOut) * fxSrgbToLin(clamp(d, 0.0, 1.0));
  vec3 v = vec3(fxFitInv(t.r), fxFitInv(t.g), fxFitInv(t.b));
  return max(inverse(fxAIn) * v, 0.0) * 0.6 / ${exposure.toFixed(4)};
}
vec3 fxToDisplay(vec3 c) { return fxLinToSrgb(fxACES(c)); }
`;
const FOG_V2 = THREE.ShaderChunk.fog_fragment, FOGP_V2 = THREE.ShaderChunk.fog_pars_fragment;
const FOG_V3 = FOG_V2.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
  'gl_FragColor.rgb = fxFromDisplay( mix( fxToDisplay( gl_FragColor.rgb ), fogColor, fogFactor ) );');
const DEF = { ao: 1, bloom: 0.3, dof: 'auto', grade: {} };
const GDEF = { contrast: 1.08, sat: 1.06, warm: 0.4, vignette: 0.18, sharpen: 0.35, exposure: 1 };

const DOF_FRAG = /* glsl */`
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float near, far, focus, aperture, maxCoC; uniform vec2 px;
varying vec2 vUv;
float viewZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
float coc(float z) { return clamp(aperture * abs(z - focus) / max(z, 0.001), 0.0, maxCoC); }
void main() {
  float z0 = viewZ(vUv); float c0 = coc(z0);
  vec4 base = texture2D(tColor, vUv);
  if (c0 < 0.6) { gl_FragColor = base; return; }
  vec3 acc = base.rgb; float wsum = 1.0;
  const int N = 28; const float GA = 2.39996323;
  for (int i = 1; i < N; i++) {
    float r = sqrt(float(i) / float(N)) * c0; float a = float(i) * GA;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * px;
    float z = viewZ(uv); float c = coc(z);
    // a sharp sample in front of a blurred one must not leak into it
    float w = (z < z0 - 0.05) ? smoothstep(r - 1.0, r + 1.0, c) : 1.0;
    acc += texture2D(tColor, uv).rgb * w; wsum += w;
  }
  gl_FragColor = vec4(acc / wsum, base.a);
}`;

const AO_FRAG = /* glsl */`
#include <packing>
uniform sampler2D tColor; uniform sampler2D tAO; uniform sampler2D tDepth;
uniform float near, far, strength, fadeNear, fadeFar;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(tColor, vUv);
  float d = texture2D(tDepth, vUv).x;
  float z = -perspectiveDepthToViewZ(d, near, far);
  float ao = texture2D(tAO, vUv).r;
  float k = strength * (1.0 - smoothstep(fadeNear, fadeFar, z)) * step(d, 0.99999);
  gl_FragColor = vec4(c.rgb * mix(1.0, ao, k), c.a);
}`;

const GRADE_FRAG = /* glsl */`
uniform sampler2D tColor; uniform sampler2D tLum; uniform vec2 px;
uniform float contrast, sat, warm, vignette, sharpen;
varying vec2 vUv;
vec3 tm(vec2 uv) { return fxToDisplay(texture2D(tColor, uv).rgb); }
void main() {
  // tone mapping + display encoding are done here (the frame stays HDR until this last pass)
  vec3 c = tm(vUv);
  // mean brightness of the whole frame (small target, smallest mip): dark frames get a little lift
  // and a lighter vignette, so night scenes stay readable after the AO and the contrast
  float avgL = dot(textureLod(tLum, vec2(0.5), 8.0).rgb, vec3(0.2126, 0.7152, 0.0722));
  float dark = 1.0 - smoothstep(0.08, 0.20, avgL);
  c *= 1.0 + 0.45 * dark;
  // light unsharp mask: crisper block edges and textures
  vec3 b = (tm(vUv + vec2(px.x, 0.)) + tm(vUv - vec2(px.x, 0.)) + tm(vUv + vec2(0., px.y)) + tm(vUv - vec2(0., px.y))) * 0.25;
  c = clamp(c + (c - b) * sharpen, 0.0, 1.0);
  // gentle S-curve around mid grey
  // pivot low (0.32) so night and dark interiors keep their shadow detail
  c = clamp((c - 0.32) * contrast + 0.32, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), (contrast - 1.0) * 0.8 * smoothstep(0.1, 0.4, dot(c, vec3(0.333))));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  // split toning: warm highlights / cool shadows (warm < 0 = the opposite, colder overall)
  vec3 hi = warm >= 0.0 ? vec3(1.04, 1.0, 0.94) : vec3(0.95, 1.0, 1.06);
  vec3 lo = warm >= 0.0 ? vec3(0.95, 0.99, 1.06) : vec3(0.97, 1.0, 1.08);
  float aw = abs(warm);
  c *= mix(vec3(1.0), mix(lo, hi, smoothstep(0.15, 0.75, l)), aw);
  // vignette (oval, follows the 9:16 frame)
  vec2 q = (vUv - 0.5) * vec2(1.0, 1.15);
  c *= 1.0 - vignette * (1.0 - 0.6 * dark) * smoothstep(0.25, 0.85, length(q) * 1.25);
  // tiny dither against banding in skies and fog
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(c + (n - 0.5) / 255.0, 1.0);
}`;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

function quad(frag, uniforms) {
  return new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }));
}

export function makeFX(renderer, W, H) {
  const hdr = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
  // no MSAA on the HDR target (it doubled the render time in the software GPU): FXAA at the end instead
  const MSAA = +(new URLSearchParams(location.search).get('msaa') ?? 0);
  const sceneRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: MSAA });
  sceneRT.depthTexture = new THREE.DepthTexture(W, H); sceneRT.depthTexture.type = THREE.UnsignedIntType;
  const A = hdr(), B = hdr();
  const ldr = new THREE.WebGLRenderTarget(W, H);
  const fxaa = new FullScreenQuad(new THREE.ShaderMaterial({ ...FXAAShader, uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms), depthTest: false, depthWrite: false }));
  fxaa.material.uniforms.resolution.value.set(1 / W, 1 / H);
  const lum = new THREE.WebGLRenderTarget(64, 114, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const copyQ = quad('uniform sampler2D tColor; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tColor, vUv); }', { tColor: { value: null } });
  const aoRT = new THREE.WebGLRenderTarget(W / 2, H / 2);
  const px = new THREE.Vector2(1 / W, 1 / H);

  let gtao = null;
  const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.3, 0.45, 1.0);
  const aoQ = quad(AO_FRAG, { tColor: { value: null }, tAO: { value: aoRT.texture }, tDepth: { value: sceneRT.depthTexture }, near: { value: 0.1 }, far: { value: 1000 }, strength: { value: 1 }, fadeNear: { value: 25 }, fadeFar: { value: 70 } });
  const dofQ = quad(DOF_FRAG, { tColor: { value: null }, tDepth: { value: sceneRT.depthTexture }, near: { value: 0.1 }, far: { value: 1000 }, focus: { value: 5 }, aperture: { value: 10 }, maxCoC: { value: 14 }, px: { value: px } });
  let gradeQ = null, lumQ = null; const gradeU = { tColor: { value: null }, tLum: { value: lum.texture }, px: { value: px }, contrast: { value: 1 }, sat: { value: 1 }, warm: { value: 0 }, vignette: { value: 0 }, sharpen: { value: 0 } };

  const tmpV = new THREE.Vector3(), tmpP = new THREE.Vector3();

  // nearest declared hero whose head is inside the frame
  function autoFocus(S) {
    let best = null;
    S.scene.traverse(o => {
      const ch = o.userData && o.userData.char; if (!ch || !o.visible) return;
      const head = ch.head || o;
      head.getWorldPosition(tmpP);
      tmpV.copy(tmpP).project(S.cam);
      if (tmpV.z > 1 || Math.abs(tmpV.x) > 0.8 || Math.abs(tmpV.y) > 0.9) return;
      const d = tmpP.distanceTo(S.cam.position);
      // prefer characters near the centre of the frame
      const score = d * (1 + Math.hypot(tmpV.x, tmpV.y));
      if (!best || score < best.s) best = { s: score, d };
    });
    return best ? best.d : null;
  }

  const fx = {
    setup(S) {
      THREE.ShaderChunk.fog_fragment = S.fx === false ? FOG_V2 : FOG_V3;
      THREE.ShaderChunk.fog_pars_fragment = S.fx === false ? FOGP_V2 : FOGP_V2 + ACES_GLSL(renderer.toneMappingExposure);
      if (S.fx === false) return;
      const o = { ...DEF, ...(S.fx || {}) }; o.grade = { ...GDEF, ...(o.grade || {}) };
      S._fx = o;
      // custom shaders (sky, glows...) that wrote display colours straight to the screen in v2:
      // turn their output back into linear light, so the final pass gives exactly the same colour
      // veils (clouds, smoke, mist) now blend in linear light, which makes them look thicker:
      // thin them so they cover the scene like in v2
      S.scene.traverse(ob => {
        for (const m of [].concat(ob.material || [])) {
          if (!m || !m.transparent || m.userData.fxAlpha || m.blending !== THREE.NormalBlending || ob.userData.dressing) continue;
          m.userData.fxAlpha = true; m.opacity = Math.pow(m.opacity, 1.5) * (m.map || m.alphaMap ? 0.8 : 1);
        }
      });
      S.scene.traverse(ob => {
        for (const m of [].concat(ob.material || [])) {
          if (!m || !m.isShaderMaterial || m.userData.fxLinear || /colorspace_fragment|linearToOutputTexel/.test(m.fragmentShader)) continue;
          const i = m.fragmentShader.lastIndexOf('}');
          m.fragmentShader = ACES_GLSL(renderer.toneMappingExposure) + m.fragmentShader.slice(0, i) + '\n  gl_FragColor.rgb = fxFromDisplay(gl_FragColor.rgb);\n' + m.fragmentShader.slice(i);
          m.toneMapped = false; m.userData.fxLinear = true; m.needsUpdate = true;
        }
      });
      if (!gtao) {
        gtao = new GTAOPass(S.scene, S.cam, W / 2, H / 2, { depthTexture: sceneRT.depthTexture });
        gtao.output = GTAOPass.OUTPUT.Denoise;
      }
      gtao.scene = S.scene; gtao.camera = S.cam;
      gtao.updateGtaoMaterial({ radius: o.aoRadius || 0.9, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 8 });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
    },
    render(S) {
      const o = S._fx;
      if (!o) { renderer.setRenderTarget(null); renderer.render(S.scene, S.cam); return; }
      const cam = S.cam;
      renderer.setRenderTarget(sceneRT); renderer.clear(); renderer.render(S.scene, cam);
      // sceneRT (multisampled) -> A, with AO applied
      let src = sceneRT;
      for (const q of [aoQ, dofQ]) { q.material.uniforms.near.value = cam.near; q.material.uniforms.far.value = cam.far; }
      if (o.ao) {
        gtao.render(renderer, aoRT, sceneRT);
        aoQ.material.uniforms.tColor.value = sceneRT.texture; aoQ.material.uniforms.strength.value = o.ao;
        const fog = S.scene.fog; // AO fades out before the fog takes over
        aoQ.material.uniforms.fadeNear.value = fog && fog.near ? Math.min(25, fog.near * 0.6) : 25;
        aoQ.material.uniforms.fadeFar.value = fog && fog.far ? Math.min(70, fog.far * 0.6) : 70;
        renderer.setRenderTarget(A); aoQ.render(renderer); src = A;
      }
      // depth of field
      let dof = o.dof;
      if (dof) {
        let focus = null, ap = 1;
        if (dof === 'auto') focus = autoFocus(S);
        else { ap = dof.aperture ?? 1; focus = typeof dof.focus === 'number' ? dof.focus : dof.focus ? dof.focus.getWorldPosition(tmpP).distanceTo(cam.position) : autoFocus(S); }
        // only close shots get a soft background, like a real lens
        const k = focus == null ? 0 : ap * THREE.MathUtils.clamp((14 - focus) / 9, 0, 1);
        if (k > 0.02) {
          const u = dofQ.material.uniforms;
          u.tColor.value = src.texture; u.focus.value = focus; u.aperture.value = 9 * k * H / 1920; u.maxCoC.value = 13 * H / 1920;
          const dst = src === A ? B : A; renderer.setRenderTarget(dst); dofQ.render(renderer); src = dst;
        }
      }
      if (src === sceneRT) { // keep the bloom from writing into the multisampled target
        aoQ.material.uniforms.tColor.value = sceneRT.texture; aoQ.material.uniforms.strength.value = 0;
        renderer.setRenderTarget(A); aoQ.render(renderer); src = A;
      }
      if (o.bloom > 0) { bloom.strength = o.bloom; bloom.threshold = o.bloomThreshold ?? 1.0; bloom.render(renderer, null, src, 0, false); }
      if (!gradeQ || gradeQ._exp !== renderer.toneMappingExposure) { // exposure is baked in the tone curve
        gradeQ = quad(ACES_GLSL(renderer.toneMappingExposure) + GRADE_FRAG, gradeU); gradeQ._exp = renderer.toneMappingExposure;
        lumQ = quad(ACES_GLSL(renderer.toneMappingExposure) + 'uniform sampler2D tColor; varying vec2 vUv; void main(){ gl_FragColor = vec4(fxToDisplay(texture2D(tColor, vUv).rgb), 1.0); }', { tColor: { value: null } });
      }
      lumQ.material.uniforms.tColor.value = src.texture; renderer.setRenderTarget(lum); lumQ.render(renderer);
      gradeU.tColor.value = src.texture;
      const g = o.grade, u = gradeU;
      u.contrast.value = g.contrast; u.sat.value = g.sat; u.warm.value = g.warm; u.vignette.value = g.vignette; u.sharpen.value = g.sharpen;
      if (MSAA) { renderer.setRenderTarget(null); gradeQ.render(renderer); }
      else { renderer.setRenderTarget(ldr); gradeQ.render(renderer); fxaa.material.uniforms.tDiffuse.value = ldr.texture; renderer.setRenderTarget(null); fxaa.render(renderer); }
    },
  };
  return fx;
}
