// src/world/waterAndFall.js
// Reflective Ghibli alpine lake with low-altitude skim wake ripples & water spray,
// cascading cliff waterfall, translucent rainbow arch, and mossy stone arch bridge.
import * as THREE from 'three';
import { PAINTERLY_GLSL, SHARED_UNIFORMS } from '../shaders/painterly.js';
import { WATER_Y } from './terrain.js';

export function createWaterAndWaterfall(scene) {
  const group = new THREE.Group();

  // 1. Reflective Painterly Lake & Canyon River Water Plane
  const waterGeo = new THREE.PlaneGeometry(520, 560, 80, 80);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      ...SHARED_UNIFORMS,
      uSkimPos: { value: new THREE.Vector3(0, 100, 0) },
      uSkimStrength: { value: 0.0 },
    },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      uniform float uTime;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Subtle alpine lake surface breathing
        wp.y += sin(wp.x * 0.14 + uTime * 1.9) * 0.06 + cos(wp.z * 0.16 - uTime * 1.5) * 0.05;
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      uniform vec3 uSkimPos;
      uniform float uSkimStrength;
      varying vec3 vW;
      void main() {
        if (uGreybox > 0.5) {
          gl_FragColor = vec4(applyAir(vec3(0.54, 0.60, 0.68), vW), 0.92);
          return;
        }
        vec2 uv1 = vW.xz * 0.036 + vec2(uTime * 0.016, -uTime * 0.022);
        vec2 uv2 = vW.xz * 0.072 + vec2(-uTime * 0.018, uTime * 0.014);
        float n1 = texture2D(tNoise, uv1).r;
        float n2 = texture2D(tNoise, uv2).g;
        float b = sampleBrush(vW.xz * 0.055 + vec2(0.0, -uTime * 0.05));

        vec3 n = normalize(vec3((n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.09, 1.0, (n2 - 0.5) * 0.14 - (n1 - 0.5) * 0.09));
        vec3 viewDir = normalize(uCam - vW);
        vec3 reflDir = reflect(-viewDir, n);
        vec3 skyRefl = skyGrad(vec3(reflDir.x, max(reflDir.y, 0.06), reflDir.z));

        // Crystal Ghibli turquoise-azure mirror lake
        vec3 deepCol = vec3(0.14, 0.48, 0.72);
        vec3 shallowCol = vec3(0.28, 0.70, 0.79);
        vec3 waterBase = mix(deepCol, shallowCol, clamp(n1 * 0.55 + b * 0.35, 0.0, 1.0));

        float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5);
        vec3 col = mix(waterBase, skyRefl * 1.08, clamp(0.38 + fres * 0.56, 0.0, 0.92));

        // Sparkling golden sun shimmer ribbon on water
        vec3 hVec = normalize(uSun + viewDir);
        float spec = pow(max(dot(n, hVec), 0.0), 68.0);
        col += vec3(1.0, 0.90, 0.66) * spec * 1.45;

        // Soft painterly white foam ripples near waterfall plunge pool (-24, 94)
        float poolD = length(vW.xz - vec2(-24.0, 94.0));
        float poolFoam = smoothstep(22.0, 4.0, poolD) * smoothstep(0.32, 0.78, sin(poolD * 1.1 - uTime * 4.5) * 0.5 + 0.5 + n2 * 0.4);
        col = mix(col, vec3(0.95, 0.98, 1.0), clamp(poolFoam * 0.75, 0.0, 0.85));

        // Dynamic expanding white wake ripples right under the biplane wheels when skimming low!
        float skD = length(vW.xz - uSkimPos.xz);
        float wakeWave = sin(skD * 2.1 - uTime * 11.0) * 0.5 + 0.5;
        float wakeMask = smoothstep(14.0, 1.2, skD) * smoothstep(0.45, 0.92, wakeWave) * uSkimStrength;
        col = mix(col, vec3(0.98, 0.99, 1.0), clamp(wakeMask * 0.85, 0.0, 0.9));

        gl_FragColor = vec4(applyAir(col, vW), 0.93);
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(10, WATER_Y, -35);
  group.add(waterMesh);

  // 2. Twin Cascading Cliff Waterfall Ribbons at (-34, 42 -> 0, 108)
  const fallMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        float flow1 = texture2D(tNoise, vec2(vUv.x * 2.2, vUv.y * 1.8 + uTime * 1.15)).r;
        float flow2 = sampleBrush(vec2(vUv.x * 3.0, vUv.y * 2.5 + uTime * 1.75));
        float streak = smoothstep(0.24, 0.82, flow1 * 0.6 + flow2 * 0.55);
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float topBot = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
        vec3 col = mix(vec3(0.62, 0.86, 0.98), vec3(0.98, 0.99, 1.0), streak);
        col += vec3(0.18, 0.12, 0.05) * (1.0 - vUv.y);
        if (uGreybox > 0.5) col = vec3(0.84, 0.86, 0.90);
        gl_FragColor = vec4(applyAir(col, vW), clamp((0.55 + streak * 0.45) * edge * topBot, 0.0, 0.94));
      }
    `,
  });

  // Curved cascading sheet from cliff edge down into plunge pool
  const makeFallSheet = (w, h) => {
    const g = new THREE.PlaneGeometry(w, h, 8, 22);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = (h * 0.5 - y) / h; // 0 top -> 1 bottom
      const bulge = Math.sin(t * Math.PI * 0.55) * 8.5;
      p.setZ(i, bulge);
    }
    g.computeVertexNormals();
    return g;
  };
  const fallMain = new THREE.Mesh(makeFallSheet(13.5, 42), fallMat);
  fallMain.position.set(-34, 20, 102);
  fallMain.rotation.y = 0.52;
  group.add(fallMain);

  const fallSide = new THREE.Mesh(makeFallSheet(6.5, 36), fallMat);
  fallSide.position.set(-45, 17, 91);
  fallSide.rotation.y = 0.78;
  group.add(fallSide);

  // Soft billowing mist puffs at waterfall base
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.42, depthWrite: false });
  const mistGroup = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(3.2 + (i % 4) * 1.4, 10, 8), mistMat);
    sp.position.set(-28 + Math.cos(i * 1.3) * 8, 1.8 + (i % 3) * 1.4, 95 + Math.sin(i * 1.7) * 7);
    sp.scale.set(1.3, 0.68, 1.3);
    mistGroup.add(sp);
  }
  group.add(mistGroup);

  // 3. Translucent Sunlit Rainbow Arc spanning the waterfall mist! (Iconic 0:06 reference moment!)
  const rainbowGeo = new THREE.RingGeometry(24, 30.5, 48, 1, 0, Math.PI);
  const rainbowMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        if (uGreybox > 0.5) discard;
        // Radial band 0..1 across ring width
        float r = length(vUv - vec2(0.5)) * 2.0;
        float t = clamp((r - 0.785) / 0.215, 0.0, 1.0);
        float bandFade = sin(t * 3.14159);
        // Soft pastel spectral gradient
        vec3 col = 0.55 + 0.45 * cos(6.28318 * (t * 0.85 + vec3(0.0, 0.33, 0.67)));
        float endFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(0.0, 0.16, 1.0 - abs(vUv.x - 0.5) * 1.85);
        gl_FragColor = vec4(col * 0.85, bandFade * endFade * 0.36);
      }
    `,
  });
  const rainbow = new THREE.Mesh(rainbowGeo, rainbowMat);
  rainbow.position.set(-14, 2.5, 80);
  rainbow.rotation.y = 0.36;
  group.add(rainbow);

  // 4. Mossy Ancient Stone Arch Bridge across the gorge at (-12, 54) — plane dives right over/through it!
  const archGroup = createMossyStoneArch();
  archGroup.position.set(-12, 0.5, 54);
  archGroup.rotation.y = 0.14;
  group.add(archGroup);

  // 5. Dynamic Low-Altitude Water Skim Spray Particles (follow biplane when skimming < 5.5m above lake!)
  const sprayCount = 64;
  const sprayGeo = new THREE.SphereGeometry(0.32, 6, 5);
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xf6fbff, transparent: true, opacity: 0.78 });
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, sprayCount);
  const sprayData = Array.from({ length: sprayCount }, () => ({
    pos: new THREE.Vector3(0, -50, 0),
    vel: new THREE.Vector3(),
    life: 0,
    maxLife: 0.6,
  }));
  let sprayCursor = 0;
  const dummy = new THREE.Object3D();
  group.add(sprayInst);

  const update = (dt, time, planePos, planeFwd, planeSpeed) => {
    // Animate mist gently rising
    mistGroup.children.forEach((m, idx) => {
      m.position.y = 1.6 + Math.sin(time * 1.4 + idx) * 0.9;
      m.rotation.y = time * 0.2 + idx;
    });

    // Check if biplane is skimming close to lake water
    const overWater = planePos.z < 98 && planePos.z > -195 && planePos.x > -95 && planePos.x < 95;
    const alt = planePos.y - WATER_Y;
    const skimming = overWater && alt < 6.8 && alt > 0.2;
    const targetStr = skimming ? Math.max(0, 1 - alt / 6.8) : 0;
    waterMat.uniforms.uSkimStrength.value += (targetStr - waterMat.uniforms.uSkimStrength.value) * Math.min(1, dt * 6);
    if (skimming) {
      waterMat.uniforms.uSkimPos.value.set(planePos.x, WATER_Y, planePos.z);
      // Spawn twin wheel spray droplets
      for (let k = 0; k < 2; k++) {
        const p = sprayData[sprayCursor];
        sprayCursor = (sprayCursor + 1) % sprayCount;
        const side = k === 0 ? -1.1 : 1.1;
        p.pos.set(
          planePos.x - planeFwd.x * 1.2 + planeFwd.z * side,
          WATER_Y + 0.25,
          planePos.z - planeFwd.z * 1.2 - planeFwd.x * side
        );
        p.vel.set(
          -planeFwd.x * 4 + (Math.random() - 0.5) * 4 + planeFwd.z * side * 3.5,
          3.2 + Math.random() * 2.8,
          -planeFwd.z * 4 + (Math.random() - 0.5) * 4 - planeFwd.x * side * 3.5
        );
        p.life = 0.001;
        p.maxLife = 0.45 + Math.random() * 0.35;
      }
    }

    for (let i = 0; i < sprayCount; i++) {
      const p = sprayData[i];
      if (p.life > 0 && p.life < p.maxLife) {
        p.life += dt;
        p.vel.y -= 9.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const s = (1 - p.life / p.maxLife) * 1.35;
        dummy.position.copy(p.pos);
        dummy.scale.setScalar(Math.max(0.01, s));
      } else {
        p.life = 0;
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      sprayInst.setMatrixAt(i, dummy.matrix);
    }
    sprayInst.instanceMatrix.needsUpdate = true;
  };

  scene.add(group);
  return { group, update };
}

function createMossyStoneArch() {
  const g = new THREE.Group();
  const stoneMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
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
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vec3 n = normalize(vN);
        if (uGreybox > 0.5) {
          gl_FragColor = vec4(applyAir(vec3(0.7, 0.72, 0.75) * (0.45 + 0.5 * max(dot(n, uSun), 0.0)), vW), 1.0);
          return;
        }
        float b = sampleBrush(vW.xy * 0.20 + vW.zy * 0.20);
        // Weathered warm grey-slate hand-cut bridge stones with rich moss top
        vec3 stone = mix(vec3(0.36, 0.37, 0.42), vec3(0.54, 0.51, 0.48), b);
        float moss = smoothstep(0.38, 0.82, n.y + (b - 0.5) * 0.42);
        stone = mix(stone, vec3(0.24, 0.48, 0.24), moss * 0.78);
        gl_FragColor = vec4(applyAir(paintLight(stone, n, 1.0, 0.92), vW), 1.0);
      }
    `,
  });

  // Grand arched ring of chunky hand-hewn stone blocks (span 34m wide, 16m high)
  const archR = 17.5;
  const blocks = 17;
  for (let i = 0; i < blocks; i++) {
    const a = (i / (blocks - 1)) * Math.PI;
    const x = Math.cos(a) * archR;
    const y = Math.sin(a) * archR * 0.92;
    const blk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 5.2), stoneMat);
    blk.position.set(x, y, 0);
    blk.rotation.z = a - Math.PI * 0.5;
    g.add(blk);
  }
  // Delicate clinging moss & blossom accents along the weathered stone arch
  const mossMat = new THREE.MeshBasicMaterial({ color: 0x458038 });
  const sakMat = new THREE.MeshBasicMaterial({ color: 0xf7b2c6 });
  for (let i = 0; i < 10; i++) {
    const a = 0.26 + (i / 9) * (Math.PI - 0.52);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.68 + (i % 3) * 0.22, 8, 6), i % 2 === 0 ? mossMat : sakMat);
    puff.scale.set(1.5, 0.55, 1.1);
    puff.position.set(Math.cos(a) * (archR + 1.6), Math.sin(a) * archR * 0.92 + 1.0, (i % 2 === 0 ? 2.1 : -2.1));
    g.add(puff);
  }
  return g;
}
