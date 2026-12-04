// src/world/landmarks.js
// Iconic Ghibli valley landmarks:
// 1. 7 vermilion red lake Torii gates (plane weaves right through!)
// 2. Riverside Japanese village street with blue-tiled timber roofs, swaying Koinobori carp streamers, and glowing orange lanterns
// 3. Multi-tiered Hillside Castle Keep (Tenshukaku) overlooking the village
// 4. 60 floating golden collectible lanterns along the scenic flight loop
import * as THREE from 'three';
import { PAINTERLY_GLSL, SHARED_UNIFORMS } from '../shaders/painterly.js';
import { heightAt, WATER_Y } from './terrain.js';

function makePainterlyMat(hex, { roughnessBias = 0.0, emissive = null, emissiveStr = 0.0 } = {}) {
  const col = new THREE.Color(hex);
  const em = emissive ? new THREE.Color(emissive) : new THREE.Color(0x000000);
  return new THREE.ShaderMaterial({
    uniforms: {
      ...SHARED_UNIFORMS,
      uColor: { value: col },
      uEmissive: { value: em },
      uEmissiveStr: { value: emissiveStr },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      uniform vec3 uColor;
      uniform vec3 uEmissive;
      uniform float uEmissiveStr;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec3 n = normalize(vN);
        if (uGreybox > 0.5) {
          float g = 0.44 + 0.52 * max(dot(n, uSun), 0.0);
          gl_FragColor = vec4(applyAir(vec3(0.73, 0.75, 0.78) * g, vW), 1.0);
          return;
        }
        float b = sampleBrush(vW.xy * 0.18 + vW.zy * 0.18 + vW.xz * 0.12);
        vec3 albedo = uColor * (0.88 + 0.24 * b);
        vec3 lit = paintLightRim(albedo, n, vW, 1.0, 0.90, 0.22);
        lit += uEmissive * uEmissiveStr;
        gl_FragColor = vec4(applyAir(lit, vW), 1.0);
      }
    `,
  });
}

// Master 7 Torii gate world positions & yaws (sweeping graceful curve across the mirror lake!)
export const TORII_GATES = [
  { x: -12, z: 2, yaw: 0.08 },
  { x: -10, z: -26, yaw: 0.15 },
  { x: -4, z: -55, yaw: 0.28 },
  { x: 6, z: -84, yaw: 0.44 },
  { x: 22, z: -110, yaw: 0.65 },
  { x: 44, z: -128, yaw: 0.98 },
  { x: 70, z: -126, yaw: 1.48 },
];

export function createLandmarksAndLanterns(scene) {
  const group = new THREE.Group();

  const redLacquerMat = makePainterlyMat('#c82a20');
  const darkCapMat = makePainterlyMat('#262834');
  const stoneMat = makePainterlyMat('#8b8d96');
  const wallCreamMat = makePainterlyMat('#fbf4e4');
  const darkWoodMat = makePainterlyMat('#5e3f2d');
  const roofBlueMat = makePainterlyMat('#385687');
  const roofSlateMat = makePainterlyMat('#354d75');
  const goldTrimMat = makePainterlyMat('#f2ba40', { emissive: '#ffcf5c', emissiveStr: 0.24 });
  const warmWindowMat = makePainterlyMat('#ffd584', { emissive: '#ffae3b', emissiveStr: 0.72 });
  const lanternRedMat = makePainterlyMat('#f2522e', { emissive: '#ff6f3c', emissiveStr: 0.55 });

  // =========================================================================
  // 1. SEVEN VERMILION LAKE TORII GATES
  // =========================================================================
  const toriiGroup = new THREE.Group();
  for (const g of TORII_GATES) {
    const t = new THREE.Group();
    const h = 15.5;
    const span = 14.2;
    // Left & right pillars + stone bases submerged in water
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.84, h + 3.0, 10), redLacquerMat);
      col.position.set(side * (span * 0.5), h * 0.5 - 1.5, 0);
      col.rotation.z = side * 0.035;
      t.add(col);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 2.2, 8), darkCapMat);
      base.position.set(side * (span * 0.52), 0.3, 0);
      t.add(base);
    }
    // Lower tie beam (Nuki)
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(span + 5.2, 1.15, 1.1), redLacquerMat);
    nuki.position.set(0, h - 3.0, 0);
    t.add(nuki);
    // Upper lintel (Kasagi) with upward-sweeping Ghibli eaves
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(span + 7.4, 1.4, 1.7), redLacquerMat);
    kasagi.position.set(0, h, 0);
    t.add(kasagi);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(span + 8.0, 0.55, 1.95), darkCapMat);
    cap.position.set(0, h + 0.85, 0);
    t.add(cap);
    // Curved wing tips
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.75), darkCapMat);
      tip.position.set(side * (span * 0.5 + 4.3), h + 0.95, 0);
      tip.rotation.z = side * 0.28;
      t.add(tip);
    }
    // Central gold-rimmed shrine tablet
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.45), darkCapMat);
    tablet.position.set(0, h - 1.5, 0);
    t.add(tablet);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.52), goldTrimMat);
    plaque.position.set(0, h - 1.5, 0);
    t.add(plaque);

    // Subtle vermilion water reflection shimmer beneath each Torii pillar!
    const reflMat = new THREE.MeshBasicMaterial({ color: 0xc83226, transparent: true, opacity: 0.28, depthWrite: false });
    for (const side of [-1, 1]) {
      const refCol = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 12.0), reflMat);
      refCol.rotation.x = -Math.PI * 0.5;
      refCol.position.set(side * (span * 0.5), 0.08, 6.0);
      t.add(refCol);
    }

    t.position.set(g.x, WATER_Y, g.z);
    t.rotation.y = g.yaw;
    toriiGroup.add(t);
  }
  group.add(toriiGroup);

  // =========================================================================
  // 2. RIVERSIDE JAPANESE VILLAGE STREET WITH KOINOBORI & LANTERN STRINGS
  // =========================================================================
  const villageGroup = new THREE.Group();
  const vStart = new THREE.Vector3(96, 0, -102);
  const vEnd = new THREE.Vector3(158, 0, 18);
  const vDir = new THREE.Vector3().subVectors(vEnd, vStart);
  const vLen = vDir.length();
  vDir.normalize();
  const vRight = new THREE.Vector3(-vDir.z, 0, vDir.x);
  const vYaw = Math.atan2(vDir.x, vDir.z);

  const buildMachiyaHouse = (seed) => {
    const hGroup = new THREE.Group();
    const w = 7.4 + (seed % 3) * 1.4;
    const d = 8.2 + ((seed * 5) % 3) * 1.3;
    const stories = seed % 3 === 0 ? 2 : 1;
    const h1 = 4.6;
    const h2 = stories === 2 ? 3.8 : 0;

    // Stone foundation
    const fnd = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.1, d + 0.4), stoneMat);
    fnd.position.y = 0.55;
    hGroup.add(fnd);

    // Lower dark timber floor
    const body1 = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), darkWoodMat);
    body1.position.y = 1.1 + h1 * 0.5;
    hGroup.add(body1);

    // Glowing shoji windows facing street
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 2.2, d + 0.14), warmWindowMat);
    win.position.y = 2.9;
    hGroup.add(win);

    // Lower awning eave
    const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, 0.45, d + 2.2), roofBlueMat);
    eave.position.y = 1.1 + h1;
    hGroup.add(eave);

    if (stories === 2) {
      const body2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h2, d * 0.88), wallCreamMat);
      body2.position.y = 1.1 + h1 + h2 * 0.5;
      hGroup.add(body2);
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 1.6, d * 0.89 + 0.1), warmWindowMat);
      win2.position.y = 1.1 + h1 + h2 * 0.55;
      hGroup.add(win2);
    }

    // Sloped blue-tiled pitched roof (4-sided pyramid stretched into hipped gable)
    const roofY = 1.1 + h1 + h2;
    const roofH = 3.2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.84, roofH, 4), roofBlueMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(w / Math.max(w, d) * 1.12, 1.0, d / Math.max(w, d) * 1.12);
    roof.position.y = roofY + roofH * 0.5;
    hGroup.add(roof);

    // Warm orange paper lantern hanging outside door
    const lant = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), lanternRedMat);
    lant.scale.set(1, 1.25, 1);
    lant.position.set(w * 0.35, 3.8, d * 0.5 + 0.7);
    hGroup.add(lant);

    return hGroup;
  };

  // Place 11 houses along each side of the lantern village avenue (wide enough for exhilarating low flight!)
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.4) / 11;
    const center = vStart.clone().addScaledVector(vDir, t * vLen);
    for (const side of [-1, 1]) {
      const pos = center.clone().addScaledVector(vRight, side * 15.8);
      const gy = heightAt(pos.x, pos.z);
      const house = buildMachiyaHouse(i * 3 + (side > 0 ? 1 : 0));
      house.position.set(pos.x, gy - 0.6, pos.z);
      house.rotation.y = vYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      villageGroup.add(house);
    }
  }

  // Festive overhead lantern strings + swaying Koinobori (colorful carp streamers) spanning the street!
  const koinoboriFlags = [];
  const koinColors = ['#e84235', '#2c8be6', '#f2b729', '#f26d9b', '#34b572'];
  const koinMats = koinColors.map((hex) => makePainterlyMat(hex, { emissive: hex, emissiveStr: 0.14 }));

  for (let s = 0; s < 6; s++) {
    const t = (s + 0.6) / 6.5;
    const c = vStart.clone().addScaledVector(vDir, t * vLen);
    const gy = heightAt(c.x, c.z);
    const strH = gy + 11.2 + (s % 2) * 1.8;

    // 7 glowing paper lanterns strung across the street
    for (let l = -3; l <= 3; l++) {
      const u = l / 3;
      const p = c.clone().addScaledVector(vRight, u * 11.5);
      const sag = (1 - u * u) * 1.6;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), lanternRedMat);
      orb.scale.set(1.0, 1.32, 1.0);
      orb.position.set(p.x, strH - sag, p.z);
      villageGroup.add(orb);
    }

    // 3 colorful swimming Koinobori carp windsocks above the lanterns!
    for (let k = -1; k <= 1; k++) {
      const p = c.clone().addScaledVector(vRight, k * 6.5);
      const carp = new THREE.Mesh(new THREE.ConeGeometry(0.95, 5.2, 8), koinMats[(s + k + 5) % koinMats.length]);
      carp.rotation.z = Math.PI * 0.5;
      carp.position.set(p.x, strH + 3.4 + (k === 0 ? 1.2 : 0), p.z);
      carp.userData.baseRotY = vYaw + Math.PI * 0.5;
      carp.userData.phase = s * 1.3 + k * 0.9;
      villageGroup.add(carp);
      koinoboriFlags.push(carp);
    }
  }

  // Red wooden pedestrian bridge near village south-west entrance (where Daju & Grok stand!)
  const bridgeCenter = vStart.clone().addScaledVector(vDir, 0.22 * vLen);
  const bridgeY = heightAt(bridgeCenter.x, bridgeCenter.z);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.8, 7.5), darkWoodMat);
  deck.position.set(bridgeCenter.x, bridgeY + 0.35, bridgeCenter.z);
  deck.rotation.y = vYaw;
  villageGroup.add(deck);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(22, 1.35, 0.4), redLacquerMat);
    const rp = bridgeCenter.clone().addScaledVector(vDir, side * 3.5);
    rail.position.set(rp.x, bridgeY + 1.3, rp.z);
    rail.rotation.y = vYaw;
    villageGroup.add(rail);
  }
  group.add(villageGroup);

  // =========================================================================
  // 3. HILLSIDE JAPANESE CASTLE KEEP (TENSHUKAKU) AT (186, 44, 112)
  // =========================================================================
  const castleGroup = new THREE.Group();
  const castleBaseY = heightAt(186, 112) - 1.5;

  // Massive battered stone rampart fortress base
  const rampart = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 22.5, 13, 4), stoneMat);
  rampart.rotation.y = Math.PI * 0.25;
  rampart.position.y = 6.5;
  castleGroup.add(rampart);

  // Outer perimeter courtyard wall + corner turrets
  const wallRing = new THREE.Mesh(new THREE.BoxGeometry(26, 2.8, 26), wallCreamMat);
  wallRing.position.y = 14.0;
  castleGroup.add(wallRing);

  // 3 stacked pagoda tiers of the white-plaster & blue-slate Keep
  const tiers = [
    { y: 15.2, w: 17.5, h: 6.4, rw: 23.0, rh: 3.4 },
    { y: 21.8, w: 13.0, h: 5.8, rw: 18.0, rh: 3.1 },
    { y: 27.8, w: 8.8, h: 5.2, rw: 13.6, rh: 3.8 },
  ];
  for (const tr of tiers) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(tr.w, tr.h, tr.w), wallCreamMat);
    wall.position.y = tr.y + tr.h * 0.5;
    castleGroup.add(wall);

    // Dark timber horizontal trim & windows
    const trim = new THREE.Mesh(new THREE.BoxGeometry(tr.w + 0.3, 1.1, tr.w + 0.3), darkWoodMat);
    trim.position.y = tr.y + tr.h * 0.52;
    castleGroup.add(trim);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(tr.rw * 0.72, tr.rh, 4), roofSlateMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = tr.y + tr.h + tr.rh * 0.46;
    castleGroup.add(roof);
  }
  // Golden Shachihoko roof ridge ornaments at summit
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 1.1), goldTrimMat);
  ridge.position.y = 36.8;
  castleGroup.add(ridge);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 6), goldTrimMat);
    fin.position.set(s * 2.8, 38.0, 0);
    castleGroup.add(fin);
  }

  castleGroup.position.set(186, castleBaseY, 112);
  castleGroup.rotation.y = -0.45;
  group.add(castleGroup);

  // =========================================================================
  // 4. 60 FLOATING GOLDEN COLLECTIBLE LANTERNS ALONG THE SCENIC VALLEY LOOP
  // =========================================================================
  const lanternLoopPts = [
    new THREE.Vector3(0, 39, 245),
    new THREE.Vector3(0, 35, 195),
    new THREE.Vector3(-4, 29, 148),
    new THREE.Vector3(-18, 20, 102),   // Dive beside waterfall & rainbow!
    new THREE.Vector3(-12, 11, 54),    // Glide through mossy stone arch!
    new THREE.Vector3(-12, 5.2, 2),    // Enter Torii Gate #1 skimming the lake!
    new THREE.Vector3(-10, 4.4, -26),
    new THREE.Vector3(-4, 4.6, -55),
    new THREE.Vector3(6, 4.8, -84),
    new THREE.Vector3(22, 5.2, -110),
    new THREE.Vector3(44, 6.2, -128),
    new THREE.Vector3(70, 8.2, -126),  // Exit Torii Gate #7 toward village
    new THREE.Vector3(96, 11.5, -102), // Enter Japanese lantern village street!
    new THREE.Vector3(126, 12.2, -42), // Race down village alley under koinobori
    new THREE.Vector3(156, 14.5, 18),  // Pull up out of village
    new THREE.Vector3(168, 32, 68),    // Climb past castle cliff
    new THREE.Vector3(156, 56, 118),   // Orbit beside castle keep roof!
    new THREE.Vector3(172, 68, 152),   // Circle behind castle hill
    new THREE.Vector3(115, 62, 188),   // High valley overlook
    new THREE.Vector3(52, 50, 232),    // Return toward sakura ridge
  ];
  const lanternCurve = new THREE.CatmullRomCurve3(lanternLoopPts, true, 'catmullrom', 0.45);

  const lanternList = [];
  // Delicate poetic floating golden paper lanterns (sleek size so they sparkle without crowding the frame!)
  const lanternBodyGeo = new THREE.SphereGeometry(0.56, 12, 10);
  lanternBodyGeo.scale(1, 1.32, 1);
  const lanternRingGeo = new THREE.TorusGeometry(1.05, 0.055, 6, 20);
  const lanternGoldMat = new THREE.MeshBasicMaterial({ color: 0xffdf7a });
  const lanternGlowRingMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc, transparent: true, opacity: 0.58 });
  const lanternCapMat = new THREE.MeshBasicMaterial({ color: 0x8f3418 });

  const lanternGroup = new THREE.Group();
  for (let i = 0; i < 60; i++) {
    const u = i / 60;
    const pt = lanternCurve.getPointAt(u);
    const holder = new THREE.Group();
    const body = new THREE.Mesh(lanternBodyGeo, lanternGoldMat);
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.40, 0.18, 8), lanternCapMat);
    capT.position.y = 0.72;
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.18, 8), lanternCapMat);
    capB.position.y = -0.72;
    const ring = new THREE.Mesh(lanternRingGeo, lanternGlowRingMat);
    holder.add(body, capT, capB, ring);
    holder.position.copy(pt);
    lanternGroup.add(holder);
    lanternList.push({ mesh: holder, ring, basePos: pt.clone(), collected: false, popAnim: 0 });
  }
  group.add(lanternGroup);

  // Golden celebration burst particles when collecting a lantern
  const burstCount = 48;
  const burstGeo = new THREE.OctahedronGeometry(0.38, 0);
  const burstMat = new THREE.MeshBasicMaterial({ color: 0xffe074 });
  const burstInst = new THREE.InstancedMesh(burstGeo, burstMat, burstCount);
  const bursts = Array.from({ length: burstCount }, () => ({
    pos: new THREE.Vector3(0, -200, 0),
    vel: new THREE.Vector3(),
    life: 0,
  }));
  let bIdx = 0;
  const dummy = new THREE.Object3D();
  group.add(burstInst);

  const spawnBurst = (pos) => {
    for (let k = 0; k < 12; k++) {
      const b = bursts[bIdx];
      bIdx = (bIdx + 1) % burstCount;
      b.pos.copy(pos);
      const a = (k / 12) * Math.PI * 2;
      b.vel.set(Math.cos(a) * (6 + Math.random() * 6), (Math.random() - 0.2) * 10, Math.sin(a) * (6 + Math.random() * 6));
      b.life = 0.001;
    }
  };

  const resetLanterns = () => {
    for (const l of lanternList) {
      l.collected = false;
      l.popAnim = 0;
      l.mesh.visible = true;
      l.mesh.scale.setScalar(1);
    }
  };

  const update = (dt, time, planePos, onCollect) => {
    // Animate Koinobori carp flags waving in the breeze
    for (const f of koinoboriFlags) {
      f.rotation.y = f.userData.baseRotY + Math.sin(time * 3.4 + f.userData.phase) * 0.28;
      f.rotation.x = Math.cos(time * 2.7 + f.userData.phase) * 0.12;
    }

    // Animate & check collision on 60 golden lanterns (hide any lantern < 5.5m from camera so it NEVER photobombs closeup shots!)
    const camPos = SHARED_UNIFORMS.uCam.value;
    for (let i = 0; i < lanternList.length; i++) {
      const l = lanternList[i];
      if (!l.collected) {
        l.mesh.position.y = l.basePos.y + Math.sin(time * 2.3 + i * 0.6) * 0.65;
        l.ring.rotation.y = time * 1.8 + i;
        l.ring.rotation.x = Math.sin(time * 1.2 + i) * 0.35;
        l.mesh.visible = l.mesh.position.distanceToSquared(camPos) > 11.5 * 11.5;
        if (planePos.distanceToSquared(l.mesh.position) < 8.4 * 8.4) {
          l.collected = true;
          l.popAnim = 0.001;
          spawnBurst(l.mesh.position);
          if (onCollect) onCollect(i);
        }
      } else if (l.popAnim > 0 && l.popAnim < 0.25) {
        l.popAnim += dt;
        const t = Math.min(1, l.popAnim / 0.25);
        l.mesh.scale.setScalar(Math.max(0.01, 1 - t));
        if (t >= 1) l.mesh.visible = false;
      }
    }

    // Update golden burst sparkles
    for (let i = 0; i < burstCount; i++) {
      const b = bursts[i];
      if (b.life > 0 && b.life < 0.75) {
        b.life += dt;
        b.pos.addScaledVector(b.vel, dt);
        b.vel.multiplyScalar(0.95);
        const sc = Math.max(0.01, 1 - b.life / 0.75);
        dummy.position.copy(b.pos);
        dummy.rotation.set(time * 5 + i, time * 4, 0);
        dummy.scale.setScalar(sc);
      } else {
        b.life = 0;
        dummy.position.set(0, -200, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      burstInst.setMatrixAt(i, dummy.matrix);
    }
    burstInst.instanceMatrix.needsUpdate = true;
  };

  scene.add(group);
  return { group, lanternCurve, lanternList, resetLanterns, update };
}
