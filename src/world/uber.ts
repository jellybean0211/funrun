/** The one lit material of the track. Per-vertex: colour (a = baked AO), aMat = glow, roughness, metalness, sway; aLay.x = texture layer. */
import * as THREE from 'three';
import type { Quality, ThemeId } from '../core/types';
import { toy } from '../render/kit';
import type { TexSet } from './textures';

export const clock = { value: 0 };

export function uberMaterial(tex: TexSet, theme: ThemeId, q: Quality): THREE.MeshStandardMaterial {
  const m = toy({ vertexColors: true, roughness: 1, metalness: 1 }), prev = m.onBeforeCompile, low = q === 'low', neon = theme === 'neon';
  m.name = 'track';
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    s.uniforms.uAlb = { value: tex.albedo }; s.uniforms.uDet = { value: tex.detail }; s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMat; attribute vec4 aLay; varying vec4 vMt; varying vec3 vTx; varying vec3 vWp; uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMt = aMat; vTx = vec3(uv, aLay.x);
        if (aMat.w > 0.004) {
          vec4 w0 = modelMatrix * vec4(transformed, 1.0);
          if (aMat.w < 0.499) { float a = aMat.w * (0.75 + 0.25 * sin(uT * 0.7 + w0.x * 0.13)); transformed.x += a * 0.42 * sin(uT * 2.1 + w0.x * 0.55 + w0.z); transformed.z += a * 0.2 * sin(uT * 1.6 + w0.x * 0.9); }
          else { float a = (aMat.w - 0.5) * 2.0; transformed.z += a * 0.3 * sin(uT * 6.5 - w0.x * 2.6 + w0.y * 1.1); transformed.y += a * 0.07 * sin(uT * 5.0 - w0.x * 2.0); }
        }
        #ifdef USE_INSTANCING
          vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vMt; varying vec3 vTx; varying vec3 vWp; uniform sampler2DArray uAlb, uDet; uniform float uT;
        mat3 tf(vec3 p, vec3 N, vec2 u) { vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(u), s1 = dFdy(u); vec3 a = cross(q1, N), b = cross(N, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d); return mat3(T * k, B * k, N); }`)
      .replace('#include <color_fragment>', `
        vec3 tuv = vec3(vTx.xy, floor(vTx.z + 0.5));
        vec4 tDet = ${low ? 'vec4(0.5, 0.5, texture(uDet, tuv).ba)' : 'texture(uDet, tuv)'};
        float bakedAO = vColor.a;
        diffuseColor.rgb *= vColor.rgb * texture(uAlb, tuv).rgb * 1.5;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMt.y * tDet.b * 2.0, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMt.z;')
      .replace('#include <normal_fragment_maps>', low ? '' : 'normal = normalize(tf(-vViewPosition, normal, vTx.xy) * vec3(tDet.rg * 2.0 - 1.0, 1.0));')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += diffuseColor.rgb * (vMt.x * 6.0 * tDet.a);
        ${neon ? `if (tuv.z == 6.0) { // wet roof: streaks of the signs above, fake but cheap
          float sx = vWp.x * 0.42 + sin(vWp.x * 1.7) * 0.25; vec3 pal = 0.5 + 0.5 * cos(vec3(0.0, 2.4, 4.4) + floor(sx) * 1.9); float st = smoothstep(0.08, 0.45, fract(sx)) * smoothstep(0.95, 0.5, fract(sx));
          totalEmissiveRadiance += tDet.a * bakedAO * st * pal * vec3(1.0, 0.75, 1.15) * (0.3 + 0.06 * sin(vWp.z * 9.0 + uT * 2.0));
        }` : ''}`)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= bakedAO; reflectedLight.indirectSpecular *= bakedAO * bakedAO; reflectedLight.directDiffuse *= mix(1.0, bakedAO, 0.55); reflectedLight.directSpecular *= bakedAO;`);
  };
  const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => key() + '|uber' + theme + low;
  return m;
}

/** Boost-pad surface: chevrons that race forward. uv.x = along the pad in units, uv.y = 0..1 across. */
export function padMaterial(theme: ThemeId): THREE.MeshStandardMaterial {
  const m = toy({ roughness: .85, color: '#ffffff', rim: 0 }), prev = m.onBeforeCompile;
  const [a, b, c] = theme === 'neon' ? ['#1a0f4a', '#19e3ff', '#d6fbff'] : theme === 'harbor' ? ['#0f7f8e', '#ffc021', '#fff3b0'] : ['#1596c4', '#ffcf1f', '#fff6b8'];
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r); s.uniforms.uT = clock; s.uniforms.uA = { value: new THREE.Color(a) }; s.uniforms.uB = { value: new THREE.Color(b) }; s.uniforms.uC = { value: new THREE.Color(c) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT; uniform vec3 uA, uB, uC;')
      .replace('#include <color_fragment>', `
        float cy = abs(vP.y - 0.5) * 2.0, q = (vP.x + cy * 0.62) * 1.15 - uT * 3.2, f = fract(q), w = fwidth(q) + 0.001;
        float ch = smoothstep(0.0, w, f) * (1.0 - smoothstep(0.55, 0.55 + w, f)) * smoothstep(0.97, 0.9, cy), core = ch * smoothstep(0.1, 0.5, f);
        diffuseColor.rgb = mix(uA, uB, ch);`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += ch * mix(uB, uC, core) * (${theme === 'neon' ? '1.25' : '0.55'} + 0.5 * core) + uB * 0.05;`);
  };
  const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => key() + '|pad' + theme; return m;
}

/** Item-box shell: clear glassy middle, pearly rainbow toward the edges. aFade per instance. */
export function shellMaterial(q: Quality): THREE.MeshStandardMaterial {
  const m = toy({ roughness: .12, color: '#ffffff', transparent: true, rim: 0 }), prev = m.onBeforeCompile; m.depthWrite = false;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r); s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; varying float vFade; varying vec3 vO; varying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade; vO = position; vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying vec3 vO; varying vec3 vWp; uniform float uT;')
      .replace('#include <emissivemap_fragment>', `
        float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        vec3 ao3 = abs(vO); float mx = max(ao3.x, max(ao3.y, ao3.z)), mn = min(ao3.x, min(ao3.y, ao3.z)), md = ao3.x + ao3.y + ao3.z - mx - mn;
        float edge = smoothstep(0.37, 0.47, md);
        float ph = vWp.x * 0.9 + vWp.y * 1.7 + fr * 2.2 + uT * 0.5; vec3 hue = 0.5 + 0.5 * cos(6.2832 * (ph * 0.22 + vec3(0.0, 0.33, 0.62)));
        hue = mix(vec3(0.3, 0.22, 1.0), hue, 0.6) * mix(0.8, 1.0, edge);
        float band = smoothstep(0.42, 0.5, fract(vO.x * 0.45 + vO.y * 0.45 - uT * 0.35)) * smoothstep(0.62, 0.54, fract(vO.x * 0.45 + vO.y * 0.45 - uT * 0.35));
        diffuseColor.rgb = hue; totalEmissiveRadiance += hue * (0.12 + 0.6 * edge + 0.5 * pow(fr, 2.0)) + band * 0.35;
        diffuseColor.a = clamp(0.52 + 0.42 * edge + 0.75 * pow(fr, 1.6) + band * 0.18, 0.0, 0.96) * vFade;`);
  };
  const key = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => key() + '|shell'; void q; return m;
}
