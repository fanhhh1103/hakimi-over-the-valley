// src/shaders/painterly.js (v2 - Studio Ghibli Master Gouache Pipeline)
// Unified sunlit golden-hour palette, crisp multi-dab watercolor brushstroke textures,
// airy delicate blossom cluster alpha map (never blobby!), and PBR-to-Ghibli shader enhancer.
import * as THREE from 'three';

// Low golden-hour sun from front-right-west so hero nose closeup, waterfall, lake torii & village all glow warmly!
export const SUN_DIR = new THREE.Vector3(0.62, 0.38, 0.68).normalize();

export const SHARED_UNIFORMS = {
  uTime: { value: 0 },
  uSun: { value: SUN_DIR.clone() },
  uSunCol: { value: new THREE.Color(1.26, 1.06, 0.80) },
  uFill: { value: new THREE.Color(0.54, 0.70, 0.96) },
  uBounce: { value: new THREE.Color(0.44, 0.56, 0.36) },
  uCam: { value: new THREE.Vector3() },
  uPlanePos: { value: new THREE.Vector3() },
  uGreybox: { value: 0.0 },
  tBrush: { value: null },
  tNoise: { value: null },
};

export const PAINTERLY_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uFill;
uniform vec3 uBounce;
uniform vec3 uCam;
uniform vec3 uPlanePos;
uniform float uGreybox;
uniform sampler2D tBrush;
uniform sampler2D tNoise;

float tone3(float x) {
  return 0.56 * smoothstep(-0.18, 0.24, x) + 0.44 * smoothstep(0.28, 0.84, x);
}

vec3 fillAt(vec3 n) {
  return mix(uBounce, uFill, smoothstep(-0.6, 0.75, n.y));
}

vec3 paintLight(vec3 albedo, vec3 n, float shadowVis, float ao) {
  float ndl = dot(n, uSun);
  float lit = tone3(ndl) * shadowVis;
  // Bright airy Ghibli shadows (tinted cool lavender-blue, never muddy or black)
  vec3 shCol = mix(albedo, albedo * vec3(0.76, 0.80, 1.06), 0.38);
  return albedo * uSunCol * lit + shCol * fillAt(n) * ao * (1.0 - 0.14 * lit);
}

vec3 paintLightRim(vec3 albedo, vec3 n, vec3 worldPos, float shadowVis, float ao, float rimStrength) {
  vec3 col = paintLight(albedo, n, shadowVis, ao);
  vec3 viewDir = normalize(uCam - worldPos);
  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6) * smoothstep(-0.25, 0.7, dot(n, uSun) + 0.3);
  col += vec3(1.0, 0.90, 0.68) * rim * rimStrength * shadowVis;
  return col;
}

vec3 skyGrad(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec2 k = normalize(vec2(dir.x, dir.z) + 1e-5);
  vec2 g = normalize(uSun.xz);
  float az = dot(k, g) * 0.5 + 0.5;
  float m = max(dot(normalize(vec3(dir.x, max(dir.y, 0.0) * 0.82, dir.z)), uSun), 0.0);
  vec3 horiz = mix(vec3(0.74, 0.84, 0.97), vec3(1.0, 0.86, 0.66), az * az);
  vec3 c = mix(horiz, vec3(0.36, 0.65, 0.94), smoothstep(0.0, 0.28, h));
  c = mix(c, vec3(0.15, 0.42, 0.82), smoothstep(0.18, 0.88, h));
  c = mix(c, vec3(1.0, 0.85, 0.58), 0.48 * pow(m, 6.0));
  return c;
}

vec3 applyAir(vec3 col, vec3 worldPos) {
  if (uGreybox > 0.5) {
    float gd = length(worldPos - uCam);
    float gf = 1.0 - exp(-max(gd - 75.0, 0.0) * 0.0014);
    return mix(col, vec3(0.77, 0.79, 0.82), gf * 0.65);
  }
  vec3 v = worldPos - uCam;
  float d = length(v);
  vec3 k = v / max(d, 1e-3);
  float low = exp(-max(worldPos.y + 4.0, 0.0) * 0.014);
  float x = max(d - 42.0, 0.0);
  float f = 1.0 - exp(-x * (0.00046 + 0.00056 * low));
  float far = smoothstep(200.0, 950.0, d);
  float sunM = max(dot(normalize(vec3(k.x, 0.16, k.z)), normalize(vec3(uSun.x, 0.16, uSun.z))), 0.0);
  vec3 haze = mix(vec3(0.54, 0.70, 0.90), vec3(0.72, 0.82, 0.98), far);
  haze = mix(haze, vec3(1.0, 0.83, 0.58), 0.50 * pow(sunM, 3.0));
  return mix(col, haze, clamp(f * 0.82, 0.0, 0.84));
}

float sampleBrush(vec2 p) {
  return texture2D(tBrush, p).r;
}
`;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function initPainterlyTextures() {
  if (SHARED_UNIFORMS.tBrush.value) return;

  // 1. Crisp directional gouache brushstroke texture (512x512 tileable)
  const bSize = 512;
  const bCan = document.createElement('canvas');
  bCan.width = bSize;
  bCan.height = bSize;
  const bCtx = bCan.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, bSize, bSize);
  const rand = mulberry32(1337);
  for (let i = 0; i < 3200; i++) {
    const x = rand() * bSize;
    const y = rand() * bSize;
    const w = 8 + rand() * 24;
    const h = 3 + rand() * 7;
    const ang = (rand() - 0.5) * 0.75 + 0.4;
    const v = Math.floor(68 + rand() * 130);
    const col = `rgba(${v},${v},${v},${0.25 + rand() * 0.4})`;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        bCtx.save();
        bCtx.translate(x + ox * bSize, y + oy * bSize);
        bCtx.rotate(ang);
        bCtx.fillStyle = col;
        bCtx.beginPath();
        bCtx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();
      }
    }
  }
  const brushTex = new THREE.CanvasTexture(bCan);
  brushTex.wrapS = brushTex.wrapT = THREE.RepeatWrapping;
  brushTex.minFilter = THREE.LinearMipmapLinearFilter;
  brushTex.magFilter = THREE.LinearFilter;
  brushTex.needsUpdate = true;

  // 2. Smooth multi-octave noise texture (256x256 tileable)
  const nSize = 256;
  const data = new Uint8Array(nSize * nSize * 4);
  const grid = 16;
  const gVal = new Float32Array(grid * grid);
  const randN = mulberry32(4242);
  for (let i = 0; i < gVal.length; i++) gVal[i] = randN();
  const sampleGrid = (u, v, freq) => {
    const fx = ((u * freq) % freq + freq) % freq;
    const fy = ((v * freq) % freq + freq) % freq;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = (x0 + 1) % freq, y1 = (y0 + 1) % freq;
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = gVal[(y0 % grid) * grid + (x0 % grid)];
    const b = gVal[(y0 % grid) * grid + (x1 % grid)];
    const c = gVal[(y1 % grid) * grid + (x0 % grid)];
    const d = gVal[(y1 % grid) * grid + (x1 % grid)];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
  for (let y = 0; y < nSize; y++) {
    for (let x = 0; x < nSize; x++) {
      const u = x / nSize, v = y / nSize;
      const r = sampleGrid(u, v, 4) * 0.52 + sampleGrid(u + 0.31, v + 0.17, 8) * 0.30 + sampleGrid(u + 0.13, v + 0.47, 16) * 0.18;
      const g = sampleGrid(u + 0.5, v + 0.2, 8) * 0.60 + sampleGrid(u, v + 0.7, 16) * 0.40;
      const b = randN();
      const idx = (y * nSize + x) * 4;
      data[idx] = Math.floor(r * 255);
      data[idx + 1] = Math.floor(g * 255);
      data[idx + 2] = Math.floor(b * 255);
      data[idx + 3] = 255;
    }
  }
  const noiseTex = new THREE.DataTexture(data, nSize, nSize, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.needsUpdate = true;

  SHARED_UNIFORMS.tBrush.value = brushTex;
  SHARED_UNIFORMS.tNoise.value = noiseTex;
}

// Delicate Ghibli Impressionist Blossom & Foliage Spray Texture (180+ airy individual brush dabs!)
// Creates lacy, sunlit floral edges instead of clunky solid blobs!
export function createLeafClusterTexture() {
  const size = 256;
  const can = document.createElement('canvas');
  can.width = size;
  can.height = size;
  const ctx = can.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const rand = mulberry32(9907);

  // Inner soft airy core dabs
  for (let i = 0; i < 165; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.72) * 96;
    const cx = size * 0.5 + Math.cos(ang) * rad;
    const cy = size * 0.5 + Math.sin(ang) * rad;
    const outerFade = 1.0 - rad / 108;
    const rx = (7 + rand() * 14) * (0.65 + outerFade * 0.55);
    const ry = (5 + rand() * 10) * (0.65 + outerFade * 0.55);
    // R channel encodes micro-lighting top-to-bottom brushstroke contrast!
    const microLit = Math.floor(Math.max(40, Math.min(255, 195 - (cy / size) * 115 + (rand() - 0.5) * 90)));
    const petalVar = Math.floor(110 + rand() * 145);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + (rand() - 0.5) * 1.4);
    ctx.fillStyle = `rgba(${microLit}, ${petalVar}, 220, ${0.88 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Scattered outer detached blossom dabs for dreamy hand-painted silhouette
  for (let i = 0; i < 42; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 84 + rand() * 34;
    const cx = size * 0.5 + Math.cos(ang) * rad;
    const cy = size * 0.5 + Math.sin(ang) * rad;
    if (cx < 8 || cx > size - 8 || cy < 8 || cy > size - 8) continue;
    const rx = 4 + rand() * 7;
    const ry = 3 + rand() * 5;
    const lit = Math.floor(175 + rand() * 80);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgba(${lit}, 240, 230, 0.95)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(can);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Brighten & stylize imported Tripo GLB models (red biplane & AI girls) so they never look dark in backlit shots!
export function stylizeTripoModel(root, { boostSat = 1.12, rimIntensity = 0.34, ambientLift = 0.24 } = {}) {
  const tracked = [];
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const newMats = mats.map((m) => {
      if (!m) return m;
      const mat = m.clone();
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = 4;
        mat.map.generateMipmaps = false;
        mat.map.minFilter = THREE.LinearFilter;
        mat.map.needsUpdate = true;
      }
      if (mat.roughness !== undefined) mat.roughness = Math.max(0.62, Math.min(0.84, mat.roughness));
      if (mat.metalness !== undefined) mat.metalness = Math.min(0.16, mat.metalness);
      if (mat.envMapIntensity !== undefined) mat.envMapIntensity = 0.72;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSunDir = SHARED_UNIFORMS.uSun;
        shader.uniforms.uGreybox = SHARED_UNIFORMS.uGreybox;
        shader.uniforms.uRimInt = { value: rimIntensity };
        shader.uniforms.uBoostSat = { value: boostSat };
        shader.uniforms.uAmbLift = { value: ambientLift };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vWorldPosP;\nvarying vec3 vWorldNormP;`)
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>\nvec4 wpP = modelMatrix * vec4(transformed, 1.0);\nvWorldPosP = wpP.xyz;\nvWorldNormP = normalize(mat3(modelMatrix) * objectNormal);`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\nuniform vec3 uSunDir;\nuniform float uGreybox;\nuniform float uRimInt;\nuniform float uBoostSat;\nuniform float uAmbLift;\nvarying vec3 vWorldPosP;\nvarying vec3 vWorldNormP;`
          )
          .replace(
            '#include <dithering_fragment>',
            `
            vec3 nW = normalize(vWorldNormP);
            vec3 vW = normalize(cameraPosition - vWorldPosP);
            // Soft sunny bounce lift so red biplane & chibi face stay bright, vibrant & readable from ALL angles!
            gl_FragColor.rgb = gl_FragColor.rgb * (1.0 + uAmbLift * 0.55) + gl_FragColor.rgb * vec3(0.12, 0.10, 0.08) * uAmbLift;
            float rimG = pow(1.0 - max(dot(nW, vW), 0.0), 2.3);
            gl_FragColor.rgb += vec3(1.0, 0.92, 0.78) * rimG * uRimInt;
            float lumaG = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
            gl_FragColor.rgb = mix(vec3(lumaG), gl_FragColor.rgb, uBoostSat);
            if (uGreybox > 0.5) {
              float glit = 0.45 + 0.52 * max(dot(nW, uSunDir), 0.0);
              gl_FragColor.rgb = vec3(0.76, 0.78, 0.80) * glit;
            }
            #include <dithering_fragment>
            `
          );
      };
      mat.needsUpdate = true;
      tracked.push(mat);
      return mat;
    });
    obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
  });
  return tracked;
}
