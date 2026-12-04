// src/world/foliage.js (v2 - Lush 1250-Tree Ghibli Impressionist Sakura Valley + 500 Flower Bushes + 4500 Swaying Grass Tufts)
import * as THREE from 'three';
import { createLeafClusterTexture, PAINTERLY_GLSL, SHARED_UNIFORMS } from '../shaders/painterly.js';
import { heightAt, runwayPathMask, villageStreetDist, WATER_Y } from './terrain.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Airy sunlit Ghibli watercolor palettes (soft lavender-rose shadows, NEVER dark muddy purple!)
const TREE_PALETTES = [
  // 0: Soft Cream-Pink Sakura
  { lit: new THREE.Color('#fff0f4'), mid: new THREE.Color('#fab8cb'), sh: new THREE.Color('#c78eb3') },
  // 1: Warm Peach-Blossom Sakura
  { lit: new THREE.Color('#ffe4da'), mid: new THREE.Color('#f79fb6'), sh: new THREE.Color('#bc7da8') },
  // 2: Sunlit Golden Autumn Maple
  { lit: new THREE.Color('#ffd35c'), mid: new THREE.Color('#f28529'), sh: new THREE.Color('#b8522d') },
  // 3: Bright Ghibli Summer Oak / Meadow Tree
  { lit: new THREE.Color('#b8dc4c'), mid: new THREE.Color('#5ea83b'), sh: new THREE.Color('#2c6b42') },
];

export function createFoliageAndPetals(scene) {
  const group = new THREE.Group();
  const leafTex = createLeafClusterTexture();
  const rand = mulberry32(20261205);

  const placements = [];
  const tryAddTree = (x, z, forceSpecies = -1, scaleMul = 1.0, minSpaceSq = 46) => {
    const y = heightAt(x, z);
    if (y < WATER_Y + 1.8 || y > 82) return false;
    // Keep opening hero camera + runway takeoff corridor crystal clear!
    if (Math.hypot(x - 0, z - 252) < 16.5) return false;
    if (runwayPathMask(x, z) > 0.08) return false;
    // Keep village street & castle top open
    const vs = villageStreetDist(x, z);
    if (vs.dist < 22 && vs.t > -0.05 && vs.t < 1.05) return false;
    if (Math.hypot(x - 186, z - 112) < 25) return false;
    // Keep waterfall plunge & stone arch flight corridor open
    if (Math.abs(x + 12) < 17 && z > 18 && z < 116) return false;
    // Spatial hash check for natural dense woodland groves
    for (let i = Math.max(0, placements.length - 180); i < placements.length; i++) {
      const dx = placements[i].x - x, dz = placements[i].z - z;
      if (dx * dx + dz * dz < minSpaceSq) return false;
    }

    let sp = forceSpecies;
    if (sp < 0) {
      if (z > 135 && Math.abs(x) < 170) {
        const r = rand();
        sp = r < 0.52 ? 0 : r < 0.78 ? 1 : r < 0.90 ? 2 : 3;
      } else {
        const r = rand();
        sp = r < 0.34 ? 0 : r < 0.54 ? 1 : r < 0.74 ? 2 : 3;
      }
    }
    const sc = (0.78 + rand() * 0.82) * scaleMul;
    placements.push({ x, y, z, sp, sc, rot: rand() * Math.PI * 2 });
    return true;
  };

  // 1. Hero framing sakura & golden maples along both sides of Sakura Ridge (behind & beside opening shot!)
  // Right behind the plane (+Z side, z=262..295) + left/right flanks so opening closeup has a breathtaking cherry-blossom & autumn-maple frame!
  const heroTrees = [
    [-16, 268, 0, 1.22], [-24, 256, 1, 1.15], [17, 266, 0, 1.28], [24, 252, 2, 1.18],
    [12, 276, 2, 1.32], [-9, 278, 0, 1.25], [2, 284, 1, 1.30], [28, 272, 0, 1.22],
    [-28, 276, 3, 1.15], [-18, 240, 0, 1.12], [20, 236, 0, 1.15], [-15, 224, 2, 1.05],
    [16, 218, 1, 1.18], [-22, 204, 0, 1.15], [22, 196, 3, 1.10], [-16, 184, 0, 1.20],
  ];
  for (const [x, z, sp, sc] of heroTrees) tryAddTree(x, z, sp, sc, 36);

  // 2. Dense colorful tapestry of 1,220 trees blanketing every valley slope & hillside!
  let attempts = 0;
  while (placements.length < 1220 && attempts < 11000) {
    attempts++;
    const ang = rand() * Math.PI * 2;
    const rad = 22 + Math.pow(rand(), 0.68) * 380;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    tryAddTree(x, z, -1, 1.0, 44);
  }

  // Slender elegant curved trunks
  const trunkGeo = buildTrunkGeometry();
  const trunkMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec3 n = normalize(vN);
        if (uGreybox > 0.5) {
          gl_FragColor = vec4(applyAir(vec3(0.56, 0.57, 0.59) * (0.45 + 0.5 * max(dot(n, uSun), 0.0)), vW), 1.0);
          return;
        }
        float b = sampleBrush(vW.xy * 0.4 + vW.zy * 0.4);
        vec3 bark = mix(vec3(0.32, 0.20, 0.16), vec3(0.46, 0.30, 0.24), b);
        gl_FragColor = vec4(applyAir(paintLight(bark, n, 1.0, 0.90), vW), 1.0);
      }
    `,
  });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, placements.length);
  const dummy = new THREE.Object3D();
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y - 0.5, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst);

  // Delicate impressionist multi-cluster blossom canopies (28 lacy angled blossom cards per tree!)
  const canopyGeo = buildPainterlyCanopyGeometry();
  for (let sp = 0; sp < TREE_PALETTES.length; sp++) {
    const list = placements.filter((p) => p.sp === sp);
    if (!list.length) continue;
    const pal = TREE_PALETTES[sp];
    const leafMat = new THREE.ShaderMaterial({
      uniforms: {
        ...SHARED_UNIFORMS,
        tLeaf: { value: leafTex },
        uColLit: { value: pal.lit },
        uColMid: { value: pal.mid },
        uColSh: { value: pal.sh },
      },
      side: THREE.DoubleSide,
      transparent: false,
      alphaTest: 0.46,
      vertexShader: /* glsl */ `
        attribute vec3 aCanopyNormal;
        attribute float aTint;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        varying float vTint;
        uniform float uTime;
        void main() {
          vUv = uv;
          vTint = aTint;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          float sway = sin(uTime * 1.9 + wp.x * 0.12 + wp.z * 0.10 + position.y) * 0.22 * clamp(position.y / 6.0, 0.0, 1.0);
          wp.x += sway;
          wp.z += sway * 0.5;
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * aCanopyNormal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        ${PAINTERLY_GLSL}
        uniform sampler2D tLeaf;
        uniform vec3 uColLit;
        uniform vec3 uColMid;
        uniform vec3 uColSh;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        varying float vTint;
        void main() {
          vec4 tex = texture2D(tLeaf, vUv);
          if (tex.a < 0.48) discard;
          vec3 n = normalize(vN);
          if (uGreybox > 0.5) {
            gl_FragColor = vec4(applyAir(vec3(0.76, 0.78, 0.81) * (0.48 + 0.48 * max(dot(n, uSun), 0.0)), vW), 1.0);
            return;
          }
          // Soft luminous blossom shading using spherical crown normal + per-dab micro-contrast in tex.r!
          float ndl = dot(n, uSun);
          float lit = tone3(ndl + (tex.r - 0.52) * 0.55 + vTint * 0.18);
          vec3 col = mix(uColSh, uColMid, smoothstep(0.04, 0.52, lit));
          col = mix(col, uColLit, smoothstep(0.46, 0.92, lit));
          // Delicate golden rim & translucent petal backlight
          vec3 viewDir = normalize(uCam - vW);
          float sss = pow(max(dot(-viewDir, uSun), 0.0), 2.8) * 0.26;
          col += mix(uColLit, vec3(1.0, 0.94, 0.82), 0.5) * sss;
          gl_FragColor = vec4(applyAir(col, vW), 1.0);
        }
      `,
    });

    const inst = new THREE.InstancedMesh(canopyGeo, leafMat, list.length);
    list.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.5, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.sc);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // 3. Low Flowering Azalea & Meadow Bushes (500 colorful ground-hugging shrubs for lush foreground scale!)
  const bushGeo = buildBushGeometry();
  const bushColors = [TREE_PALETTES[0], TREE_PALETTES[3]];
  for (let bsp = 0; bsp < 2; bsp++) {
    const bList = [];
    for (let i = 0; i < 260; i++) {
      const nearRidge = i < 150;
      const x = nearRidge ? (rand() - 0.5) * 140 : (rand() - 0.5) * 420;
      const z = nearRidge ? 150 + rand() * 145 : (rand() - 0.5) * 420;
      if (Math.hypot(x, z - 252) < 9.5) continue;
      if (runwayPathMask(x, z) > 0.22) continue;
      const y = heightAt(x, z);
      if (y < WATER_Y + 1.4 || y > 56) continue;
      bList.push({ x, y, z, sc: 0.7 + rand() * 0.9, rot: rand() * Math.PI * 2 });
    }
    const pal = bushColors[bsp];
    const bMat = new THREE.ShaderMaterial({
      uniforms: {
        ...SHARED_UNIFORMS,
        tLeaf: { value: leafTex },
        uColLit: { value: pal.lit },
        uColMid: { value: pal.mid },
        uColSh: { value: pal.sh },
      },
      side: THREE.DoubleSide,
      alphaTest: 0.48,
      vertexShader: /* glsl */ `
        attribute vec3 aCanopyNormal;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * aCanopyNormal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        ${PAINTERLY_GLSL}
        uniform sampler2D tLeaf;
        uniform vec3 uColLit, uColMid, uColSh;
        varying vec2 vUv;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 tex = texture2D(tLeaf, vUv);
          if (tex.a < 0.48) discard;
          if (uGreybox > 0.5) { gl_FragColor = vec4(applyAir(vec3(0.7, 0.72, 0.74), vW), 1.0); return; }
          float lit = tone3(dot(normalize(vN), uSun) + (tex.r - 0.5) * 0.5);
          vec3 col = mix(uColSh, uColMid, smoothstep(0.05, 0.52, lit));
          col = mix(col, uColLit, smoothstep(0.5, 0.92, lit));
          gl_FragColor = vec4(applyAir(col, vW), 1.0);
        }
      `,
    });
    const bInst = new THREE.InstancedMesh(bushGeo, bMat, bList.length);
    bList.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.1, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.sc);
      dummy.updateMatrix();
      bInst.setMatrixAt(idx, dummy.matrix);
    });
    bInst.instanceMatrix.needsUpdate = true;
    group.add(bInst);
  }

  // 4. Dense Stylized Swaying Meadow Grass (4,500 natural warm-green tufts around Sakura Ridge & shores!)
  group.add(createMeadowGrass(rand));

  // 5. Drifting Delicate Sakura Petals
  const petals = createDriftingPetals(rand);
  group.add(petals.mesh);

  scene.add(group);
  return { group, updatePetals: petals.update, treeCount: placements.length };
}

function buildTrunkGeometry() {
  const parts = [];
  const addCyl = (rBot, rTop, h, px, py, pz, rx, rz) => {
    const c = new THREE.CylinderGeometry(rTop, rBot, h, 7, 1);
    c.translate(0, h * 0.5, 0);
    c.rotateX(rx);
    c.rotateZ(rz);
    c.translate(px, py, pz);
    parts.push(c);
  };
  addCyl(0.58, 0.34, 5.4, 0, 0, 0, 0.06, 0.04);
  addCyl(0.28, 0.12, 3.2, 0.08, 4.2, 0, 0.48, 0.58);
  addCyl(0.26, 0.11, 3.0, -0.06, 4.4, 0.06, -0.44, -0.56);
  addCyl(0.24, 0.10, 2.7, 0.02, 4.5, -0.08, -0.54, 0.24);
  return mergeGeos(parts);
}

function buildPainterlyCanopyGeometry() {
  // 14 airy overlapping lacy blossom puffs (28 crossed quads) sculpted into a graceful sakura dome!
  const rand = mulberry32(7719);
  const clusters = [
    [0.0, 7.8, 0.0, 4.6],
    [2.4, 7.1, 1.2, 4.0],
    [-2.3, 7.2, 1.3, 3.9],
    [1.3, 7.0, -2.2, 3.8],
    [-2.0, 6.8, -1.9, 3.8],
    [0.3, 8.9, -0.2, 3.7],
    [3.6, 6.1, -0.5, 3.3],
    [-3.5, 6.2, -0.3, 3.2],
    [0.2, 6.4, 3.0, 3.3],
    [-0.4, 6.2, -3.1, 3.2],
    [2.2, 8.1, -1.2, 3.1],
    [-2.1, 8.0, 0.8, 3.1],
    [1.5, 5.7, 2.2, 2.9],
    [-1.6, 5.8, -2.3, 2.8],
  ];
  return buildClusterCards(clusters, new THREE.Vector3(0, 6.5, 0), rand);
}

function buildBushGeometry() {
  const rand = mulberry32(8831);
  const clusters = [
    [0, 0.9, 0, 2.2],
    [0.9, 0.7, 0.4, 1.7],
    [-0.8, 0.75, 0.5, 1.6],
    [0.2, 0.7, -0.8, 1.7],
  ];
  return buildClusterCards(clusters, new THREE.Vector3(0, 0.4, 0), rand);
}

function buildClusterCards(clusters, center, rand) {
  const positions = [];
  const uvs = [];
  const canopyNormals = [];
  const tints = [];
  const indices = [];
  let vOff = 0;
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const v = new THREE.Vector3();

  for (const [cx, cy, cz, sz] of clusters) {
    for (let k = 0; k < 2; k++) {
      euler.set(
        (rand() - 0.5) * 1.1 + (k === 1 ? 0.65 : -0.35),
        rand() * Math.PI * 2 + k * 1.57,
        (rand() - 0.5) * 0.85
      );
      quat.setFromEuler(euler);
      const hs = sz * 0.56;
      const corners = [
        [-hs, -hs, 0, 0, 0],
        [hs, -hs, 0, 1, 0],
        [hs, hs, 0, 1, 1],
        [-hs, hs, 0, 0, 1],
      ];
      const tint = (rand() - 0.5) * 1.1;
      for (const [lx, ly, lz, u, vv] of corners) {
        v.set(lx, ly, lz).applyQuaternion(quat);
        const wx = cx + v.x, wy = cy + v.y, wz = cz + v.z;
        positions.push(wx, wy, wz);
        uvs.push(u, vv);
        const cn = new THREE.Vector3(wx - center.x, (wy - center.y) * 1.45 + 1.4, wz - center.z).normalize();
        canopyNormals.push(cn.x, cn.y, cn.z);
        tints.push(tint);
      }
      indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aCanopyNormal', new THREE.Float32BufferAttribute(canopyNormals, 3));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(tints, 1));
  g.setIndex(indices);
  return g;
}

function createMeadowGrass(rand) {
  const count = 4500;
  const pos = [];
  const uv = [];
  const idx = [];
  let vo = 0;
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI + 0.25;
    const c = Math.cos(ang), s = Math.sin(ang);
    const w = 0.20, h = 0.82 + (b % 2) * 0.26;
    pos.push(-w * c, 0, -w * s, w * c, 0, w * s, 0.14 * c, h, 0.14 * s);
    uv.push(0, 0, 1, 0, 0.5, 1);
    idx.push(vo, vo + 1, vo + 2);
    vo += 3;
  }
  const tuftGeo = new THREE.BufferGeometry();
  tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tuftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tuftGeo.setIndex(idx);

  const grassMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float wind = sin(uTime * 2.5 + wp.x * 0.24 + wp.z * 0.20) * 0.30 * uv.y * uv.y;
        wp.x += wind;
        wp.z += wind * 0.45;
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        if (uGreybox > 0.5) {
          gl_FragColor = vec4(applyAir(vec3(0.65, 0.67, 0.70), vW), 1.0);
          return;
        }
        vec3 base = vec3(0.18, 0.44, 0.21);
        vec3 tip = vec3(0.64, 0.78, 0.26);
        vec3 col = mix(base, tip, smoothstep(0.05, 0.95, vUv.y));
        col = paintLight(col, normalize(vec3(0.15, 0.96, 0.15)), 1.0, 0.94);
        gl_FragColor = vec4(applyAir(col, vW), 1.0);
      }
    `,
  });

  const inst = new THREE.InstancedMesh(tuftGeo, grassMat, count);
  const dummy = new THREE.Object3D();
  let placed = 0, guard = 0;
  while (placed < count && guard < count * 5) {
    guard++;
    let x, z;
    if (placed < count * 0.75) {
      x = (rand() - 0.5) * 145;
      z = 152 + rand() * 148;
    } else {
      x = (rand() - 0.5) * 360;
      z = (rand() - 0.5) * 360;
    }
    if (runwayPathMask(x, z) > 0.22) continue;
    const y = heightAt(x, z);
    if (y < WATER_Y + 1.6 || y > 48) continue;
    dummy.position.set(x, y - 0.08, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const sc = 0.65 + rand() * 0.95;
    dummy.scale.set(sc, sc * (0.8 + rand() * 0.45), sc);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

function createDriftingPetals(rand) {
  const count = 420;
  const geo = new THREE.PlaneGeometry(0.32, 0.20);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe6ef, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const data = [];
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    data.push({
      ox: (rand() - 0.5) * 160,
      oy: (rand() - 0.5) * 46,
      oz: (rand() - 0.5) * 160,
      phase: rand() * Math.PI * 2,
      spd: 0.8 + rand() * 1.4,
      sc: 0.6 + rand() * 0.8,
    });
    c.set(i % 4 === 0 ? '#fff7e0' : i % 3 === 0 ? '#ffc4d6' : '#ffe9f0');
    inst.setColorAt(i, c);
  }
  inst.instanceColor.needsUpdate = true;

  const update = (time, centerPos) => {
    const wrap = (v, r) => ((((v % r) + r) % r) - r * 0.5);
    for (let i = 0; i < count; i++) {
      const p = data[i];
      const wx = centerPos.x + wrap(p.ox + time * 4.0 * p.spd - centerPos.x, 140);
      const wy = Math.max(WATER_Y + 1.2, centerPos.y + wrap(p.oy - time * 1.8 * p.spd - centerPos.y, 44));
      const wz = centerPos.z + wrap(p.oz + Math.sin(time + p.phase) * 4.5 - centerPos.z, 140);
      dummy.position.set(wx, wy, wz);
      dummy.rotation.set(time * 1.9 + p.phase, time * 1.3 + p.phase, time * 2.2);
      dummy.scale.setScalar(p.sc);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  };
  return { mesh: inst, update };
}

function mergeGeos(list) {
  let totalV = 0, totalI = 0;
  for (const g of list) {
    totalV += g.attributes.position.count;
    totalI += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(totalV * 3);
  const norm = new Float32Array(totalV * 3);
  const idx = new Uint32Array(totalI);
  let vOff = 0, iOff = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vOff * 3);
    norm.set(g.attributes.normal.array, vOff * 3);
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx[iOff + i] = g.index.array[i] + vOff;
      iOff += g.index.count;
    } else {
      for (let i = 0; i < g.attributes.position.count; i++) idx[iOff + i] = vOff + i;
      iOff += g.attributes.position.count;
    }
    vOff += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}
