// src/world/skyAndPost.js
// Studio Ghibli painted sky dome, billowy gouache cumulus clouds,
// and custom single-pass post-processing (warm golden sun shafts, soft glow, boost radial motion blur, ACES filmic).
import * as THREE from 'three';
import { PAINTERLY_GLSL, SHARED_UNIFORMS, SUN_DIR } from '../shaders/painterly.js';

export function createSkyAndClouds(scene) {
  const group = new THREE.Group();

  // 1. Ghibli Painted Sky Dome with low warm golden sun halo
  const skyGeo = new THREE.SphereGeometry(1400, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { ...SHARED_UNIFORMS },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${PAINTERLY_GLSL}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        if (uGreybox > 0.5) {
          gl_FragColor = vec4(mix(vec3(0.76, 0.78, 0.81), vec3(0.62, 0.66, 0.72), clamp(d.y * 1.4, 0.0, 1.0)), 1.0);
          return;
        }
        vec3 c = skyGrad(d);
        // Glowing warm Ghibli sun disc + delicate painterly aureole
        float sDot = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.90, 0.66) * smoothstep(0.9965, 0.9994, sDot) * 1.6;
        c += vec3(1.0, 0.82, 0.50) * pow(sDot, 22.0) * 0.45;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Sculptural Hand-Painted Cumulus Cloud Banks ringing the horizon above the snow peaks!
  const cloudMat = new THREE.ShaderMaterial({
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
          gl_FragColor = vec4(vec3(0.86, 0.87, 0.89), 1.0);
          return;
        }
        float b = sampleBrush(vW.xy * 0.008 + vW.zy * 0.008);
        float lit = tone3(dot(n, uSun) + (b - 0.5) * 0.25);
        vec3 creamTop = vec3(1.0, 0.97, 0.91);
        vec3 peachSun = vec3(1.0, 0.89, 0.74);
        vec3 lavenderBot = vec3(0.68, 0.76, 0.91);
        vec3 col = mix(lavenderBot, creamTop, smoothstep(0.05, 0.75, lit * 0.75 + (n.y * 0.5 + 0.5) * 0.45));
        float sunFace = max(dot(n, uSun), 0.0);
        col = mix(col, peachSun, sunFace * 0.35);
        // Gentle horizon blend
        float d = length(vW - uCam);
        col = mix(col, skyGrad(normalize(vW - uCam)), smoothstep(650.0, 1300.0, d) * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const cloudGroup = new THREE.Group();
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const cloudCount = 24;
  for (let i = 0; i < cloudCount; i++) {
    const bank = new THREE.Group();
    const ang = (i / cloudCount) * Math.PI * 2 + (i % 2) * 0.1;
    const dist = 460 + (i % 3) * 140;
    const cy = 145 + (i % 4) * 32;
    const puffs = 5 + (i % 4);
    for (let k = 0; k < puffs; k++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const ox = (k - puffs * 0.5) * 26;
      const oy = Math.sin((k / puffs) * Math.PI) * 18 + (k % 2) * 5;
      const oz = ((k * 17) % 13 - 6) * 2.5;
      const r = 22 + Math.sin((k / puffs) * Math.PI) * 24;
      m.position.set(ox, oy, oz);
      m.scale.set(r * 1.25, r * 0.78, r * 0.95);
      bank.add(m);
    }
    bank.position.set(Math.cos(ang) * dist, cy, Math.sin(ang) * dist);
    bank.lookAt(0, cy, 0);
    cloudGroup.add(bank);
  }
  group.add(cloudGroup);

  scene.add(group);
  return {
    group,
    update(dt, camPos) {
      skyDome.position.copy(camPos);
      cloudGroup.rotation.y += dt * 0.0022;
    },
  };
}

// Lightweight NaN-safe Post-Processor:
// Renders scene into MSAA render target -> adds Golden Volumetric Sun Shafts + Soft Bloom + Boost Radial Motion Blur + Warm Filmic Grade!
export class GhibliPostPipeline {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.UnsignedByteType, // 100% immune to Apple Metal HalfFloat NaN black frames!
      samples: 4,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene = new THREE.Scene();
    const geo = new THREE.PlaneGeometry(2, 2);
    this.mat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: this.rt.texture },
        uSunScreen: { value: new THREE.Vector2(0.7, 0.75) },
        uSunVisible: { value: 0.5 },
        uBoostBlur: { value: 0.0 },
        uGreybox: SHARED_UNIFORMS.uGreybox,
        uTexel: { value: new THREE.Vector2(1 / width, 1 / height) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tScene;
        uniform vec2 uSunScreen;
        uniform float uSunVisible;
        uniform float uBoostBlur;
        uniform float uGreybox;
        uniform vec2 uTexel;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          vec3 col = texture2D(tScene, uv).rgb;

          // 1. Boost Radial Motion Blur (exciting anime speed feel when pressing Space / diving!)
          if (uBoostBlur > 0.005) {
            vec2 dir = uv - vec2(0.5, 0.48);
            float dist = length(dir);
            float edgeWeight = smoothstep(0.16, 0.65, dist) * uBoostBlur;
            vec3 acc = col;
            float wSum = 1.0;
            for (int i = 1; i <= 7; i++) {
              float fi = float(i) / 7.0;
              vec2 sUv = clamp(uv - dir * fi * 0.068 * edgeWeight, vec2(0.002), vec2(0.998));
              float w = 1.0 - fi * 0.55;
              acc += texture2D(tScene, sUv).rgb * w;
              wSum += w;
            }
            col = acc / wSum;
          }

          if (uGreybox < 0.5) {
            // 2. Soft Warm Kawase Bloom Glow on bright sunlit blossoms, lanterns & sun sky
            vec3 glow = vec3(0.0);
            vec2 off = uTexel * 4.5;
            glow += texture2D(tScene, clamp(uv + vec2( off.x,  off.y), 0.0, 1.0)).rgb;
            glow += texture2D(tScene, clamp(uv + vec2(-off.x,  off.y), 0.0, 1.0)).rgb;
            glow += texture2D(tScene, clamp(uv + vec2( off.x, -off.y), 0.0, 1.0)).rgb;
            glow += texture2D(tScene, clamp(uv + vec2(-off.x, -off.y), 0.0, 1.0)).rgb;
            glow *= 0.25;
            float luma = dot(glow, vec3(0.299, 0.587, 0.114));
            col += glow * smoothstep(0.72, 1.05, luma) * 0.22;

            // 3. Golden Ghibli Volumetric Sun Shafts (screen-space radial rays toward low sun)
            if (uSunVisible > 0.01) {
              vec2 delta = (uv - uSunScreen) * 0.055;
              vec2 sampleUv = uv;
              float rays = 0.0;
              float decay = 1.0;
              for (int i = 0; i < 8; i++) {
                sampleUv -= delta;
                vec3 sCol = texture2D(tScene, clamp(sampleUv, 0.001, 0.999)).rgb;
                float br = smoothstep(0.76, 1.0, dot(sCol, vec3(0.3, 0.55, 0.15)));
                rays += br * decay;
                decay *= 0.84;
              }
              col += vec3(1.0, 0.86, 0.58) * (rays / 8.0) * 0.24 * uSunVisible;
            }

            // 4. Subtle Ghibli Warm Vibrance & Filmic Soft Shoulder + Gentle Vignette
            float lum = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(vec3(lum), col, 1.09);
            col = col * vec3(1.02, 1.00, 0.97);
            float vig = 1.0 - smoothstep(0.55, 1.12, length((uv - 0.5) * vec2(1.1, 1.0))) * 0.16;
            col *= vig;
          }

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });
    const quad = new THREE.Mesh(geo, this.mat);
    this.quadScene.add(quad);
  }

  resize(width, height) {
    this.rt.setSize(width, height);
    this.mat.uniforms.uTexel.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
  }

  render(scene, camera, boostBlur = 0) {
    // Project low sun into screen UV for golden shafts
    const sunWorld = camera.position.clone().addScaledVector(SUN_DIR, 600);
    const ndc = sunWorld.project(camera);
    const inFront = ndc.z < 1.0 && ndc.z > -1.0;
    this.mat.uniforms.uSunScreen.value.set(ndc.x * 0.5 + 0.5, ndc.y * 0.5 + 0.5);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const sunDot = Math.max(0, camDir.dot(SUN_DIR));
    this.mat.uniforms.uSunVisible.value = inFront ? Math.pow(sunDot, 1.8) : 0.0;
    this.mat.uniforms.uBoostBlur.value = boostBlur;

    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.orthoCam);
  }
}
