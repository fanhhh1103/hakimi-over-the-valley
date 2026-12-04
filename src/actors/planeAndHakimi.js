// src/actors/planeAndHakimi.js
// Loads Tripo H3.5 red biplane GLB (with separated spinning wooden propeller),
// seats rigged Hakimi (Gemini star-cat) in the open cockpit with vintage brass pilot goggles,
// fluttering physics red scarf, anti-gravity floating golden banana mascot, and wingtip vortex ribbons!
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { stylizeTripoModel } from '../shaders/painterly.js';

export async function createPlaneAndHakimi(scene) {
  const loader = new GLTFLoader();
  const root = new THREE.Group();
  const visualGroup = new THREE.Group(); // Banking / pitch / bobbing visual sub-node
  root.add(visualGroup);

  // 1. Load Tripo H3.5 Red Biplane GLB (nose already oriented toward -Z forward, wingspan 5.6m!)
  const planeGltf = await loader.loadAsync('./assets/models/biplane_red.glb');
  const planeModel = planeGltf.scene;
  stylizeTripoModel(planeModel, { boostSat: 1.18, rimIntensity: 0.36, ambientLift: 0.38 });
  visualGroup.add(planeModel);

  // Soft dedicated warm hero fill light attached to the biplane so red fuselage & Hakimi's face NEVER go dark in backlit shots!
  const heroFill = new THREE.PointLight(0xfff1d6, 2.2, 14, 1.4);
  heroFill.position.set(-2.2, 4.2, -3.6);
  visualGroup.add(heroFill);

  // Locate separated wooden Propeller node (Blender +Y maps to Three.js -Z!)
  let propeller = null;
  planeModel.traverse((o) => {
    if (o.name === 'Propeller' || o.name.toLowerCase().includes('propeller')) {
      propeller = o;
    }
  });

  // Add translucent spinning motion-blur propeller disc right at nose hub!
  const blurDiscCanvas = document.createElement('canvas');
  blurDiscCanvas.width = 256;
  blurDiscCanvas.height = 256;
  const bctx = blurDiscCanvas.getContext('2d');
  const grad = bctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0.0, 'rgba(255,244,210,0.0)');
  grad.addColorStop(0.28, 'rgba(255,238,195,0.22)');
  grad.addColorStop(0.75, 'rgba(240,215,175,0.34)');
  grad.addColorStop(0.92, 'rgba(255,248,225,0.48)');
  grad.addColorStop(1.0, 'rgba(255,248,225,0.0)');
  bctx.fillStyle = grad;
  bctx.beginPath();
  bctx.arc(128, 128, 124, 0, Math.PI * 2);
  bctx.fill();
  const blurTex = new THREE.CanvasTexture(blurDiscCanvas);
  const propDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 2.15),
    new THREE.MeshBasicMaterial({ map: blurTex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  if (propeller) {
    propDisc.position.copy(propeller.position);
    propDisc.position.z -= 0.05;
    propeller.parent.add(propDisc);
  } else {
    propDisc.position.set(0, 1.65, -2.26);
    visualGroup.add(propDisc);
  }

  // 2. Load Rigged Hakimi (Gemini star-cat from B08) and seat her proudly in the open cockpit!
  const hakGltf = await loader.loadAsync('./assets/models/hakimi_rigged.glb');
  const hakModel = hakGltf.scene;
  stylizeTripoModel(hakModel, { boostSat: 1.12, rimIntensity: 0.36, ambientLift: 0.34 });

  const hakAnchor = new THREE.Group();
  // Elevated just right so Hakimi's waist sits snugly INSIDE the leather cockpit while her whole cute face, cat ears & goggles shine ABOVE the wing cutout!
  hakAnchor.position.set(0.0, 2.38, 0.14);
  hakModel.scale.setScalar(1.24);
  // In Three.js, hakimi_rigged faces +Z by default -> rotate PI around Y to face forward (-Z)!
  hakModel.rotation.y = Math.PI;
  hakAnchor.add(hakModel);
  visualGroup.add(hakAnchor);

  const mixer = new THREE.AnimationMixer(hakModel);
  const actions = {};
  for (const clip of hakGltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }
  const activeAct = actions.idle || actions.wave || Object.values(actions)[0];
  if (activeAct) {
    activeAct.play();
  }

  // 3. Sleek Vintage Brass Pilot Goggles perched cleanly on Hakimi's forehead
  const goggles = createPilotGoggles();
  goggles.scale.setScalar(0.74);
  goggles.position.set(0.0, 0.90, -0.34);
  goggles.rotation.x = -0.22;
  hakAnchor.add(goggles);

  // 4. Fluttering Ghibli Crimson Red Pilot Scarf trailing smoothly from Hakimi's neck!
  const scarf = createFlutteringScarf();
  scarf.mesh.position.set(0.0, 0.08, 0.18);
  hakAnchor.add(scarf.mesh);

  // 5. Anti-Gravity Floating Golden Banana charm (signature Gemini/Nano Banana easter egg!) bobbing playfully near tail!
  const banana = createAntiGravityBanana();
  banana.position.set(0.88, 2.28, 1.45);
  visualGroup.add(banana);

  // 6. Dual Wingtip White Vortex Trail Ribbons (intensify during banking & Space boost!)
  const leftTrail = createWingtipRibbon(scene, 36);
  const rightTrail = createWingtipRibbon(scene, 36);
  const leftTipLocal = new THREE.Vector3(-2.72, 2.68, -0.62);
  const rightTipLocal = new THREE.Vector3(2.72, 2.68, -0.62);
  const tmpL = new THREE.Vector3();
  const tmpR = new THREE.Vector3();

  scene.add(root);

  const update = (dt, time, { speed = 32, roll = 0, pitch = 0, boost = 0, parked = false } = {}) => {
    // Spin the separated Tripo wooden propeller around its forward Z axis!
    const rpm = parked ? 14 : (28 + speed * 0.55 + boost * 24);
    if (propeller) {
      propeller.rotation.z += dt * rpm;
    }
    propDisc.rotation.z -= dt * rpm * 0.4;
    propDisc.material.opacity = parked ? 0.35 : Math.min(0.82, 0.45 + boost * 0.35);

    // Subtle lively engine idle vibration & banking tilt on visualGroup
    const vib = Math.sin(time * 42) * (parked ? 0.012 : 0.006);
    visualGroup.position.y = vib;
    visualGroup.rotation.z = roll;
    visualGroup.rotation.x = pitch;

    // Update Hakimi skeletal animation + gentle head lean into turns!
    mixer.update(dt * (parked ? 0.85 : 1.15));
    hakAnchor.rotation.z = roll * 0.18;
    hakAnchor.rotation.y = -roll * 0.22;

    // Update crimson scarf billowing in the wind
    scarf.update(time, speed + boost * 30, roll);

    // Bobbing anti-gravity golden banana charm
    banana.position.y = 2.28 + Math.sin(time * 3.2) * 0.16;
    banana.rotation.y = time * 1.6;
    banana.rotation.z = 0.25 + Math.sin(time * 2.4) * 0.14;

    // Update wingtip vortex trails in world space
    visualGroup.updateWorldMatrix(true, false);
    tmpL.copy(leftTipLocal).applyMatrix4(visualGroup.matrixWorld);
    tmpR.copy(rightTipLocal).applyMatrix4(visualGroup.matrixWorld);
    const trailAlpha = parked ? 0.0 : Math.min(0.75, 0.18 + Math.abs(roll) * 0.55 + boost * 0.55);
    leftTrail.update(tmpL, trailAlpha, parked);
    rightTrail.update(tmpR, trailAlpha, parked);
  };

  const resetTrails = () => {
    leftTrail.reset();
    rightTrail.reset();
  };

  const setHakimiMood = (name) => {
    const next = actions[name];
    if (!next) return;
    Object.values(actions).forEach((a) => {
      if (a !== next) a.fadeOut(0.25);
    });
    next.reset().fadeIn(0.25).play();
  };

  return { root, visualGroup, hakAnchor, propeller, update, resetTrails, setHakimiMood };
}

function createPilotGoggles() {
  const g = new THREE.Group();
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x5c3620, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.35, metalness: 0.55 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x7fd4ff, emissive: 0x2a6a99, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.2 });

  // Headband leather strap curving snugly around front hairline
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 8, 22, Math.PI * 1.15), strapMat);
  band.rotation.x = Math.PI * 0.5;
  band.rotation.z = -Math.PI * 0.075;
  band.position.z = 0.28;
  g.add(band);

  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 10, 18), brassMat);
    rim.position.set(side * 0.175, 0, -0.08);
    rim.rotation.y = side * -0.18;
    g.add(rim);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.04, 16), lensMat);
    lens.rotation.x = Math.PI * 0.5;
    lens.rotation.z = side * 0.18;
    lens.position.set(side * 0.175, 0, -0.075);
    g.add(lens);
  }
  // Center brass bridge
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), brassMat);
  bridge.position.set(0, 0, -0.09);
  g.add(bridge);
  return g;
}

function createFlutteringScarf() {
  // Multi-segment ribbon cloth trailing from Hakimi's neck out toward +Z (behind aircraft!)
  const segs = 14;
  const len = 2.65;
  const geo = new THREE.PlaneGeometry(0.32, len, 2, segs);
  // Orient along +Z trailing backward
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0, len * 0.5);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xe32b24,
    emissive: 0x4a0b09,
    emissiveIntensity: 0.25,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);

  // Slim cozy scarf collar tucked neatly around Hakimi's neck (no bulky floating ring!)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.048, 8, 18), mat);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, -0.02, -0.14);
  mesh.add(collar);

  const basePos = new Float32Array(geo.attributes.position.array);

  const update = (time, windSpeed, roll) => {
    const pos = geo.attributes.position;
    const freq = 9.0 + windSpeed * 0.18;
    for (let i = 0; i < pos.count; i++) {
      const bx = basePos[i * 3];
      const by = basePos[i * 3 + 1];
      const bz = basePos[i * 3 + 2];
      const t = Math.max(0, bz / len); // 0 at neck -> 1 at tip
      const waveY = Math.sin(time * freq - t * 6.5) * 0.24 * t;
      const waveX = Math.cos(time * freq * 0.72 - t * 5.2) * 0.34 * t + roll * 0.55 * t;
      const liftY = (0.14 - Math.min(0.18, windSpeed * 0.002)) * t;
      pos.setXYZ(i, bx + waveX, by + waveY + liftY, bz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };

  return { mesh, update };
}

function createAntiGravityBanana() {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, -0.32, 0),
    new THREE.Vector3(0.06, -0.12, 0),
    new THREE.Vector3(0.12, 0.14, 0),
    new THREE.Vector3(-0.08, 0.36, 0),
  ]);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd84a,
    emissive: 0xffb300,
    emissiveIntensity: 0.42,
    roughness: 0.38,
  });
  const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.095, 8, false), mat);
  g.add(body);
  // Tiny subtle star halo ring around the floating banana
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.018, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = Math.PI * 0.45;
  g.add(ring);
  return g;
}

function createWingtipRibbon(scene, maxPts = 36) {
  const pts = Array.from({ length: maxPts }, () => new THREE.Vector3());
  let initialized = false;

  const positions = new Float32Array(maxPts * 2 * 3);
  const alphas = new Float32Array(maxPts * 2);
  const indices = [];
  for (let i = 0; i < maxPts - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uOpacity: { value: 0.5 } },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      varying float vA;
      void main() {
        vA = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vA;
      void main() {
        gl_FragColor = vec4(1.0, 0.98, 0.96, vA * uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const reset = () => {
    initialized = false;
    mat.uniforms.uOpacity.value = 0;
  };

  const update = (tipWorldPos, opacity, parked) => {
    if (parked || !initialized) {
      for (let i = 0; i < maxPts; i++) pts[i].copy(tipWorldPos);
      initialized = true;
    } else {
      for (let i = maxPts - 1; i > 0; i--) pts[i].copy(pts[i - 1]);
      pts[0].copy(tipWorldPos);
    }
    mat.uniforms.uOpacity.value = opacity;
    const posAttr = geo.attributes.position;
    const aAttr = geo.attributes.aAlpha;
    for (let i = 0; i < maxPts; i++) {
      const t = i / (maxPts - 1);
      const halfW = 0.08 + t * 0.22;
      const p = pts[i];
      posAttr.setXYZ(i * 2, p.x, p.y + halfW * 0.5, p.z);
      posAttr.setXYZ(i * 2 + 1, p.x, p.y - halfW * 0.5, p.z);
      const fade = Math.sin(t * Math.PI) * (1 - t);
      aAttr.setX(i * 2, fade);
      aAttr.setX(i * 2 + 1, fade);
    }
    posAttr.needsUpdate = true;
    aAttr.needsUpdate = true;
  };

  return { mesh, update, reset };
}
