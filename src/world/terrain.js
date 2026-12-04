// src/world/terrain.js (v2 - Refined Ghibli Watercolor Meadow & Sharp Faceted Snowy Alps)
import * as THREE from 'three';
import { PAINTERLY_GLSL, SHARED_UNIFORMS } from '../shaders/painterly.js';

export const WATER_Y = 0.0;
export const WORLD_RADIUS = 560;

function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}
export function fbm2(x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * (vnoise(x * f, z * f) * 2 - 1);
    f *= 2.04;
    a *= 0.5;
  }
  return s;
}
function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function gauss(x, z, cx, cz, rx, rz) {
  const dx = (x - cx) / rx, dz = (z - cz) / rz;
  return Math.exp(-(dx * dx + dz * dz));
}

export const LANDMARKS = {
  runwayStart: { x: 0, z: 265 },
  runwayLip: { x: 0, z: 162 },
  waterfallTop: { x: -34, z: 108 },
  stoneArch: { x: -12, z: 54 },
  lakeCenter: { x: 8, z: -85 },
  villageStart: { x: 96, z: -102 },
  villageEnd: { x: 158, z: 18 },
  castleHill: { x: 186, z: 112 },
};

export function runwayPathMask(x, z) {
  const curveX = Math.sin((z - 165) * 0.025) * 7.5;
  const dist = Math.abs(x - curveX);
  const zMask = smoothstep(148, 172, z) * (1 - smoothstep(285, 305, z));
  return (1 - smoothstep(3.2, 7.6, dist)) * zMask;
}

export function villageStreetDist(x, z) {
  const ax = 96, az = -102, bx = 158, bz = 18;
  const vx = bx - ax, vz = bz - az;
  const len2 = vx * vx + vz * vz;
  let t = ((x - ax) * vx + (z - az) * vz) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = ax + vx * t, pz = az + vz * t;
  return { dist: Math.hypot(x - px, z - pz), t };
}

export function heightAt(x, z) {
  let h = 11.5 + fbm2(x * 0.0045 + 1.3, z * 0.0045 - 0.8, 4) * 18.0;
  h += fbm2(x * 0.014, z * 0.014, 2) * 3.0;

  const r = Math.hypot(x, z);
  const rim = smoothstep(255, 520, r);
  h += rim * rim * 118.0 + smoothstep(330, 560, r) * Math.abs(fbm2(x * 0.009, z * 0.009, 3)) * 78.0;

  // 1. Wide, gentle Sakura Ridge Takeoff Meadow Plateau (flat inviting grassy hilltop with warm path, never a narrow ridge!)
  const ridgeM = gauss(x, z, 0, 240, 128, 92);
  const slopeDrop = smoothstep(152, 232, z);
  const targetRidge = 25.5 + slopeDrop * 10.5 + Math.sin(x * 0.025) * 0.8;
  h = h * (1 - ridgeM * 0.92) + targetRidge * (ridgeM * 0.92);
  const rMask = runwayPathMask(x, z);
  if (rMask > 0.001) {
    const runH = 25.5 + smoothstep(152, 232, z) * 10.5;
    h = h * (1 - rMask * 0.78) + runH * (rMask * 0.78);
  }

  // 2. Waterfall cliff & dramatic plunge canyon
  h += gauss(x, z, -56, 118, 44, 38) * 36.0;
  h += gauss(x, z, 58, 108, 46, 40) * 26.0;
  const gorgeW = gauss(x, z, -12, 54, 28, 52);
  h = h * (1 - gorgeW * 0.92) + (-3.2) * (gorgeW * 0.92);
  const plungePool = gauss(x, z, -24, 94, 24, 22);
  h = h * (1 - plungePool * 0.94) + (-4.5) * (plungePool * 0.94);

  // 3. Mirror Lake
  const lakeM1 = gauss(x, z, 6, -86, 84, 96);
  const lakeM2 = gauss(x, z, -36, -42, 52, 54);
  const lakeM = Math.min(1, lakeM1 + lakeM2 * 0.8);
  if (lakeM > 0.01) {
    const blend = smoothstep(0.18, 0.72, lakeM);
    h = h * (1 - blend) + (-6.5) * blend;
  }

  // 4. Riverside Japanese Village Terrace
  const vs = villageStreetDist(x, z);
  const vilM = (1 - smoothstep(22, 54, vs.dist)) * smoothstep(-0.08, 0.06, vs.t) * (1 - smoothstep(0.95, 1.08, vs.t));
  if (vilM > 0.001) {
    const vilTarget = 5.4 + vs.t * 2.2;
    h = h * (1 - vilM * 0.94) + vilTarget * (vilM * 0.94);
  }

  // 5. Castle Hilltop Promontory overlooking the village
  const castM = gauss(x, z, 186, 112, 54, 50);
  const castTop = gauss(x, z, 186, 112, 24, 24);
  h = h * (1 - castM * 0.75) + 43.0 * (castM * 0.75);
  h = h * (1 - castTop * 0.96) + 44.0 * (castTop * 0.96);

  return h;
}

export function normalAt(x, z) {
  const e = 1.4;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  return new THREE.Vector3(-hx, 2 * e, -hz).normalize();
}

export function createTerrainAndMountains(scene) {
  const group = new THREE.Group();

  const size = 1060;
  const seg = 220;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const pathAttr = new Float32Array(pos.count);
  const rockAttr = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);

    const pRun = runwayPathMask(x, z);
    const vs = villageStreetDist(x, z);
    const pStreet = (1 - smoothstep(7.5, 13.5, vs.dist)) * smoothstep(-0.02, 0.05, vs.t) * (1 - smoothstep(0.95, 1.02, vs.t));
    pathAttr[i] = Math.min(1, pRun + pStreet * 1.15);

    const n = normalAt(x, z);
    const steep = 1 - smoothstep(0.56, 0.86, n.y);
    rockAttr[i] = Math.min(1, steep + smoothstep(52, 108, y) * 0.65);
  }
  geo.setAttribute('aPath', new THREE.BufferAttribute(pathAttr, 1));
  geo.setAttribute('aRock', new THREE.BufferAttribute(rockAttr, 1));
  geo.computeVertexNormals();

  const terrainMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    vertexShader: /* glsl */ `
      attribute float aPath;
      attribute float aRock;
      varying vec3 vW;
      varying vec3 vN;
      varying float vPath;
      varying float vRock;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vPath = aPath;
        vRock = aRock;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec3 vW;
      varying vec3 vN;
      varying float vPath;
      varying float vRock;
      void main() {
        vec3 n = normalize(vN);
        if (uGreybox > 0.5) {
          float g = 0.45 + 0.52 * max(dot(n, uSun), 0.0);
          gl_FragColor = vec4(applyAir(vec3(0.68, 0.70, 0.73) * g, vW), 1.0);
          return;
        }
        // Rich multi-scale hand-painted gouache meadow (warm olive-sage & sunlit ochre-green, zero neon plastic!)
        float bFine = sampleBrush(vW.xz * 0.14);
        float bMid = sampleBrush(vW.xz * 0.042 + 0.37);
        float macro = texture2D(tNoise, vW.xz * 0.0032).r;
        float patchN = texture2D(tNoise, vW.xz * 0.011 + vec2(0.4, 0.2)).g;

        vec3 meadowDeep = vec3(0.22, 0.46, 0.23);
        vec3 meadowMid = vec3(0.39, 0.62, 0.23);
        vec3 meadowSun = vec3(0.62, 0.72, 0.28);
        vec3 albedo = mix(meadowDeep, meadowMid, clamp(macro * 0.65 + bMid * 0.50, 0.0, 1.0));
        albedo = mix(albedo, meadowSun, smoothstep(0.45, 0.86, patchN * 0.6 + bFine * 0.5) * 0.46);
        // Fine impasto brushstroke tonal modulation
        albedo *= (0.86 + 0.28 * bFine);

        // Fallen sakura petal carpet & wildflower speckles across hills
        float sakArea = exp(-dot(vW.xz - vec2(0.0, 225.0), vW.xz - vec2(0.0, 225.0)) / 14000.0);
        albedo = mix(albedo, vec3(0.95, 0.76, 0.82), sakArea * smoothstep(0.54, 0.84, bFine) * 0.44);
        float wildflower = smoothstep(0.82, 0.96, sampleBrush(vW.xz * 0.28 + 0.19));
        albedo = mix(albedo, vec3(0.98, 0.88, 0.56), wildflower * 0.32 * (1.0 - vRock));

        // Warm sand/pebble shoreline near lake
        float shore = 1.0 - smoothstep(-0.2, 2.8, vW.y);
        vec3 sandCol = vec3(0.78, 0.71, 0.58) * (0.88 + 0.22 * bFine);
        albedo = mix(albedo, sandCol, shore * 0.88);

        // Warm sunlit sandy-tan garden path & stone cobblestone village avenue
        vec3 dirtCol = vec3(0.76, 0.65, 0.54) * (0.88 + 0.22 * bFine);
        float cobble = sin(vW.x * 2.2) * sin(vW.z * 2.2) * 0.08 + bFine * 0.24;
        vec3 stoneRoad = vec3(0.54, 0.52, 0.60) * (0.86 + cobble);
        vec3 pathCol = mix(dirtCol, stoneRoad, smoothstep(65.0, 110.0, vW.x));
        albedo = mix(albedo, pathCol, clamp(vPath, 0.0, 1.0));

        // Layered cliff rock (warm sandstone + cool slate crevices)
        vec3 rockCol = mix(vec3(0.42, 0.44, 0.52), vec3(0.60, 0.54, 0.48), bMid) * (0.88 + 0.24 * bFine);
        albedo = mix(albedo, rockCol, clamp(vRock, 0.0, 0.92));

        // High mountain alpine snow
        float snow = smoothstep(76.0, 112.0, vW.y + bMid * 16.0) * smoothstep(0.32, 0.72, n.y);
        albedo = mix(albedo, vec3(0.95, 0.97, 1.0), snow);

        // Drifting cloud shadow dapples across the hills
        float cloudN = texture2D(tNoise, (vW.xz + vec2(uTime * 3.0, -uTime * 2.0)) * 0.0016).r;
        float cloudVis = mix(0.76, 1.0, smoothstep(0.36, 0.62, cloudN));

        // Soft drop shadow beneath hero plane
        float pDist = length(vW.xz - uPlanePos.xz);
        float pAlt = max(0.0, uPlanePos.y - vW.y);
        float pSh = mix(0.56, 1.0, smoothstep(1.4, 6.8 + pAlt * 0.24, pDist));
        pSh = mix(pSh, 1.0, smoothstep(14.0, 42.0, pAlt));

        vec3 nP = normalize(n + vec3((bFine - 0.5) * 0.22, 0.0, (bMid - 0.5) * 0.22));
        vec3 lit = paintLight(albedo, nP, cloudVis * pSh, 0.96);
        gl_FragColor = vec4(applyAir(lit, vW), 1.0);
      }
    `,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Iconic sharp sculpted Ghibli snow-capped alpine spires (faceted per-face normals for crisp painterly snow/ice planes!)
  group.add(createAlpinePeaks());

  scene.add(group);
  return { group, terrainMesh };
}

function createAlpinePeaks() {
  const g = new THREE.Group();
  const peakMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      varying float vH;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vH = position.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec3 vW;
      varying vec3 vN;
      varying float vH;
      void main() {
        vec3 n = normalize(vN);
        if (uGreybox > 0.5) {
          gl_FragColor = vec4(applyAir(vec3(0.74, 0.76, 0.80) * (0.5 + 0.45 * max(dot(n, uSun), 0.0)), vW), 1.0);
          return;
        }
        float b = sampleBrush(vW.xz * 0.014 + vW.y * 0.010);
        // Sculpted Alpine blue-lavender shadow rock + luminous glacier snow facets (never flat overexposed white cones!)
        vec3 iceBlue = mix(vec3(0.42, 0.56, 0.80), vec3(0.56, 0.68, 0.88), b);
        vec3 snowLit = vec3(0.92, 0.94, 0.99);
        vec3 snowSh = vec3(0.64, 0.76, 0.94);
        float litFace = smoothstep(-0.12, 0.45, dot(n, uSun));
        float snowLine = smoothstep(45.0, 128.0, vH + (b - 0.5) * 48.0);
        vec3 snowCol = mix(snowSh, snowLit, litFace);
        vec3 col = mix(iceBlue, snowCol, clamp(snowLine * 0.92, 0.0, 1.0));
        col += vec3(0.08, 0.05, 0.01) * litFace * snowLine;
        gl_FragColor = vec4(applyAir(col, vW), 1.0);
      }
    `,
  });

  // 26 majestic broad-shouldered Ghibli alpine ridges ringing the distant horizon
  const count = 26;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + ((i % 3) - 1) * 0.04;
    const dist = 580 + (i % 4) * 52;
    const h = 165 + ((i * 79) % 125);
    const rad = 128 + ((i * 37) % 68);

    const raw = new THREE.ConeGeometry(rad, h, 8, 6);
    const p = raw.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const vx = p.getX(j), vy = p.getY(j), vz = p.getZ(j);
      const t = (vy + h * 0.5) / h;
      const a = Math.atan2(vz, vx);
      // Broad sculpted mountain shoulders (softens needle tips into authentic painted mountain peaks!)
      const shoulder = 1.0 + 0.25 * Math.sin(t * Math.PI) + 0.24 * Math.cos(a * 3.0 + i * 1.4) * (1 - t * 0.4);
      const kink = Math.sin(t * 4.2 + i) * 18 * (1 - t * 0.6);
      const squashTip = t > 0.85 ? (0.85 + (t - 0.85) * 0.55) : t;
      p.setXYZ(j, vx * shoulder + kink, squashTip * h, vz * shoulder - kink * 0.5);
    }
    // Convert to non-indexed flat facets so alpine snow ridges look like crisp hand-painted brushstrokes!
    const faceted = raw.toNonIndexed();
    faceted.computeVertexNormals();
    raw.dispose();
    const m = new THREE.Mesh(faceted, peakMat);
    m.position.set(Math.cos(ang) * dist, -18, Math.sin(ang) * dist);
    m.rotation.y = i * 0.9;
    g.add(m);
  }
  return g;
}
