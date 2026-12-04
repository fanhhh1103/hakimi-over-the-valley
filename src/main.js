// src/main.js
// B11 · 《哈基米红翼飞越樱花谷》 Master Entrypoint
// Ties together Ghibli painterly valley, Tripo H3.5 red biplane, rigged Hakimi + 5 AI-girl cameos,
// 60 golden lanterns, custom sun-shaft & radial-blur post-pipeline, Qwen3-TTS voice acting,
// interactive free-flight & 36s P-Key Director Tour + deterministic `window.__B11` video capture hook!
import * as THREE from 'three';
import { initPainterlyTextures, SHARED_UNIFORMS, SUN_DIR } from './shaders/painterly.js';
import { createTerrainAndMountains, heightAt } from './world/terrain.js';
import { createFoliageAndPetals } from './world/foliage.js';
import { createWaterAndWaterfall } from './world/waterAndFall.js';
import { createLandmarksAndLanterns } from './world/landmarks.js';
import { createSkyAndClouds, GhibliPostPipeline } from './world/skyAndPost.js';
import { createPlaneAndHakimi } from './actors/planeAndHakimi.js';
import { createCastCameos } from './actors/castCameos.js';
import { BiplaneController } from './flight/flightPhysics.js';
import { DirectorTour } from './flight/directorTour.js';
import { SoundEngine } from './audio/soundEngine.js';

const loadFill = document.getElementById('load-bar-fill');
const loadMsg = document.getElementById('load-msg');
const loadMask = document.getElementById('loading-mask');
const titleOverlay = document.getElementById('title-overlay');
const lanternCountEl = document.getElementById('lantern-count');
const hudTimeEl = document.getElementById('hud-time');
const hudSpeedEl = document.getElementById('hud-speed');
const zonePill = document.getElementById('zone-pill');
const subBox = document.getElementById('subtitle-box');
const subRole = document.getElementById('sub-role');
const subTag = document.getElementById('sub-tag');
const subText = document.getElementById('sub-text');
const toastBox = document.getElementById('toast-box');

const btnStartTour = document.getElementById('btn-start-tour');
const btnStartFree = document.getElementById('btn-start-free');
const btnTour = document.getElementById('btn-tour');
const btnCam = document.getElementById('btn-cam');
const btnReset = document.getElementById('btn-reset');
const btnGrey = document.getElementById('btn-grey');
const btnVoice = document.getElementById('btn-voice');
const btnMute = document.getElementById('btn-mute');
const btnHud = document.getElementById('btn-hud');

const setProgress = (pct, msg) => {
  if (loadFill) loadFill.style.width = `${pct}%`;
  if (loadMsg && msg) loadMsg.textContent = msg;
};

const errors = [];
window.addEventListener('error', (e) => errors.push(e.message));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));

async function boot() {
  setProgress(12, '初始化油画着色器与渲染管线…');
  initPainterlyTextures();

  const wrap = document.getElementById('canvas-wrap');
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true, // Guaranteed crisp deterministic screenshots
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  wrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.35, 2200);

  // Warm Ghibli sunlit directional light + bright sky/meadow hemisphere light for Tripo GLB models!
  const sunLight = new THREE.DirectionalLight(0xffe7c2, 2.35);
  sunLight.position.copy(SUN_DIR).multiplyScalar(180);
  scene.add(sunLight);
  const hemi = new THREE.HemisphereLight(0x98c6ff, 0x6ea052, 1.35);
  scene.add(hemi);
  const fillLight = new THREE.DirectionalLight(0xaad0ff, 0.65);
  fillLight.position.set(-100, 60, 120);
  scene.add(fillLight);

  const post = new GhibliPostPipeline(
    renderer,
    Math.floor(window.innerWidth * renderer.getPixelRatio()),
    Math.floor(window.innerHeight * renderer.getPixelRatio())
  );

  setProgress(28, '雕刻樱花山谷地形与冰蓝雪峰…');
  createTerrainAndMountains(scene);
  const sky = createSkyAndClouds(scene);

  setProgress(46, '手绘满山樱花林、红枫与飘落花瓣…');
  const foliage = createFoliageAndPetals(scene);

  setProgress(60, '建造飞瀑彩虹、石拱桥与镜面湖水…');
  const water = createWaterAndWaterfall(scene);

  setProgress(72, '建造湖中朱红鸟居、鲤鱼旗古镇、天守阁与 60 盏金灯笼…');
  const landmarks = createLandmarksAndLanterns(scene);

  setProgress(82, '装配 Tripo H3.5 复古红双翼机与哈基米飞行员…');
  const hero = await createPlaneAndHakimi(scene);

  setProgress(92, '安排小凡、大肥鱼、大橘、Grok娘、白龙进驻山谷地标…');
  const cast = await createCastCameos(scene);

  const controller = new BiplaneController();
  const tour = new DirectorTour();
  const sound = new SoundEngine();

  controller.reset(true); // Start parked on Sakura Ridge for the iconic opening closeup!

  // UI helpers
  let collected = 0;
  let flightElapsed = 0;
  let simTime = 0;
  let manualStepping = false;
  let subHideTimer = null;
  let toastTimer = null;

  const showSub = (role, tag, html, durMs = 4600) => {
    subRole.textContent = role;
    subTag.textContent = tag;
    subText.innerHTML = html;
    subBox.classList.add('show');
    if (subHideTimer) clearTimeout(subHideTimer);
    if (durMs > 0) {
      subHideTimer = setTimeout(() => subBox.classList.remove('show'), durMs);
    }
  };
  const hideSub = () => subBox.classList.remove('show');

  const showToast = (msg, durMs = 1900) => {
    toastBox.textContent = msg;
    toastBox.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastBox.classList.remove('show'), durMs);
  };

  const setZone = (label) => {
    if (!label) {
      zonePill.classList.remove('show');
    } else {
      zonePill.textContent = label;
      zonePill.classList.add('show');
    }
  };

  const updateHudNumbers = () => {
    lanternCountEl.textContent = `${collected} / 60`;
    const mins = Math.floor(flightElapsed / 60);
    const secs = Math.floor(flightElapsed % 60);
    hudTimeEl.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    const kmh = Math.round(controller.parked ? 0 : controller.speed * 3.4);
    hudSpeedEl.textContent = `${kmh} km/h`;
  };

  const startTourMode = async () => {
    await sound.init();
    titleOverlay.classList.add('hidden');
    document.body.classList.remove('clean-hud');
    landmarks.resetLanterns();
    collected = 0;
    flightElapsed = 0;
    hero.resetTrails();
    tour.start();
    btnTour.classList.add('active');
    setZone('🌸 樱花岭跑道');
  };

  const startFreeFlight = async () => {
    await sound.init();
    titleOverlay.classList.add('hidden');
    document.body.classList.remove('clean-hud');
    tour.stop();
    btnTour.classList.remove('active');
    if (controller.parked) {
      controller.reset(false);
      hero.resetTrails();
    }
    setZone('✈ 自由飞行 · WASD + Space');
    showSub('哈基米 · Gemini', '自由驾驶', '油门交给你啦！穿过<span class="hl">瀑布彩虹、水上鸟居和古镇街</span>收集 60 盏金灯笼喵✦', 4200);
    sound.playVoice('tour_01_hakimi_start');
  };

  const resetFlight = () => {
    tour.stop();
    btnTour.classList.remove('active');
    landmarks.resetLanterns();
    collected = 0;
    flightElapsed = 0;
    controller.reset(false);
    hero.resetTrails();
    showToast('🔄 已回到樱花岭跑道重新起飞！');
  };

  const toggleGreybox = (forceVal = null) => {
    const next = forceVal !== null ? (forceVal ? 1 : 0) : (SHARED_UNIFORMS.uGreybox.value > 0.5 ? 0 : 1);
    SHARED_UNIFORMS.uGreybox.value = next;
    btnGrey.classList.toggle('active', next > 0.5);
    if (forceVal === null) showToast(next > 0.5 ? '🧱 已切换至纯几何灰盒底坯视角' : '🎨 已恢复吉卜力手绘油画渲染');
  };

  // Wire buttons & keyboard shortcuts
  btnStartTour.addEventListener('click', (e) => { e.stopPropagation(); startTourMode(); });
  btnStartFree.addEventListener('click', (e) => { e.stopPropagation(); startFreeFlight(); });
  titleOverlay.addEventListener('click', () => startFreeFlight());
  btnTour.addEventListener('click', () => {
    if (tour.active) {
      tour.stop();
      btnTour.classList.remove('active');
      showToast('✈ 已接管自由驾驶');
    } else {
      startTourMode();
    }
  });
  btnCam.addEventListener('click', () => {
    const modeNames = ['追尾视角', '机头特写', '电影侧拍'];
    const m = controller.cycleCamera();
    showToast(`🎥 切换机位：${modeNames[m]}`);
  });
  btnReset.addEventListener('click', resetFlight);
  btnGrey.addEventListener('click', () => toggleGreybox());
  btnVoice.addEventListener('click', () => {
    const nv = !sound.voiceEnabled;
    sound.setVoiceEnabled(nv);
    btnVoice.classList.toggle('active', nv);
    showToast(nv ? '🔊 中文角色配音已开启' : '🔇 中文角色配音已静音');
  });
  btnMute.addEventListener('click', () => {
    const nm = !sound.muted;
    sound.setMuted(nm);
    btnMute.classList.toggle('active', !nm);
    showToast(nm ? '🔇 全局静音' : '🎵 吉卜力原声与音效已开启');
  });
  btnHud.addEventListener('click', () => {
    document.body.classList.toggle('clean-hud');
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyP') {
      if (tour.active) { tour.stop(); btnTour.classList.remove('active'); }
      else startTourMode();
    } else if (e.code === 'KeyC') {
      const m = controller.cycleCamera();
      const modeNames = ['追尾视角', '机头特写', '电影侧拍'];
      showToast(`🎥 切换机位：${modeNames[m]}`);
    } else if (e.code === 'KeyR') {
      resetFlight();
    } else if (e.code === 'KeyB') {
      toggleGreybox();
    } else if (e.code === 'KeyV') {
      btnVoice.click();
    } else if (e.code === 'KeyM') {
      btnMute.click();
    } else if (e.code === 'KeyH') {
      document.body.classList.toggle('clean-hud');
    } else if (
      controller.parked &&
      !tour.active &&
      ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      startFreeFlight();
    }
  });

  // Core simulation step (used by both RAF loop and deterministic offline 24fps capture!)
  let fpsAvg = 60;
  const stepSim = (dt) => {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));
    simTime += clampedDt;
    if (!controller.parked) flightElapsed += clampedDt;

    SHARED_UNIFORMS.uTime.value = simTime;

    let camOverride = null;
    if (tour.active) {
      camOverride = tour.step(clampedDt, controller, {
        onCue: (cue) => {
          setZone(cue.zone);
          showSub(cue.role, cue.tag, cue.text, 4400);
          sound.playVoice(cue.voiceId);
        },
        onEnd: () => {
          btnTour.classList.remove('active');
          setZone('✈ 巡航结束 · 自由驾驶');
          showToast('✨ 36 秒电影巡航完毕，随时 WASD 自由飞！', 3200);
        },
      });
    } else {
      controller.updateFreeFlight(clampedDt, simTime);
    }

    // Apply transform to hero red biplane + Hakimi
    hero.root.position.copy(controller.pos);
    hero.root.rotation.set(0, controller.yaw, 0);
    hero.update(clampedDt, simTime, {
      speed: controller.speed,
      roll: controller.roll,
      pitch: controller.pitch,
      boost: controller.boost,
      parked: controller.parked,
    });

    // Update camera & shared shader uniforms
    controller.updateCamera(camera, clampedDt, simTime, camOverride);
    SHARED_UNIFORMS.uCam.value.copy(camera.position);
    SHARED_UNIFORMS.uPlanePos.value.copy(controller.pos);

    // Update world systems
    sky.update(clampedDt, camera.position);
    foliage.updatePetals(simTime, controller.pos);
    water.update(clampedDt, simTime, controller.pos, controller.forward, controller.speed);
    landmarks.update(clampedDt, simTime, controller.pos, () => {
      collected++;
      sound.playLanternChime(collected);
      if (!tour.active && collected % 10 === 0) {
        showToast(`🏮 已收集 ${collected} / 60 盏金灯笼！`);
      }
    });
    cast.update(clampedDt, simTime, controller.pos, (tour.active || controller.parked) ? null : (cameo) => {
      showSub(cameo.name, '地标彩蛋', cameo.line, 4200);
      sound.playVoice(cameo.voiceId);
    });

    sound.updateFlightAudio(controller.speed, controller.boost, controller.parked);
    updateHudNumbers();

    // Render frame through Ghibli Sun-Shaft + Boost Radial-Blur Post Pipeline
    const blurAmt = controller.parked ? 0 : Math.max(0, controller.boost * 0.95 + Math.max(0, -controller.pitch - 0.25) * 0.6);
    post.render(scene, camera, blurAmt);
  };

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    const dpr = renderer.getPixelRatio();
    post.resize(Math.floor(w * dpr), Math.floor(h * dpr));
  });

  // Expose deterministic QA & 24fps Video Capture API
  window.__B11 = {
    ready: true,
    errors,
    getStats: () => ({
      fps: Math.round(fpsAvg),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      collected,
      tourActive: tour.active,
      tourT: Number(tour.t.toFixed(2)),
      pos: controller.pos.toArray().map((n) => Number(n.toFixed(1))),
      errors: [...errors],
    }),
    setManualMode: (v) => { manualStepping = !!v; },
    step: (dt) => stepSim(dt),
    setTitleVisible: (v) => titleOverlay.classList.toggle('hidden', !v),
    setCleanHud: (v) => document.body.classList.toggle('clean-hud', !!v),
    setGreybox: (v) => toggleGreybox(!!v),
    startTour: () => {
      titleOverlay.classList.add('hidden');
      landmarks.resetLanterns();
      collected = 0;
      flightElapsed = 0;
      hero.resetTrails();
      tour.start();
    },
    seekTour: (sec) => {
      titleOverlay.classList.add('hidden');
      tour.active = true;
      tour.t = Math.max(0, sec - 0.016);
      tour.lastCueIdx = -1;
      tour.forceSnap = true;
      hero.resetTrails();
      stepSim(0.016);
      tour.forceSnap = false;
      hero.resetTrails();
      for (let i = 0; i < 6; i++) stepSim(0.016);
    },
    showOpeningCloseup: () => {
      tour.stop();
      hideSub();
      setZone('');
      controller.reset(true);
      hero.resetTrails();
      controller.updateCamera(camera, 1.0, simTime, {
        pos: new THREE.Vector3(controller.pos.x - 4.3, controller.pos.y + 4.25, controller.pos.z - 6.1),
        look: new THREE.Vector3(controller.pos.x, controller.pos.y + 2.30, controller.pos.z + 0.08),
        snap: true,
      });
      stepSim(0.016);
    },
    showSub,
    hideSub,
    setZone,
  };

  // Hide bottom bar while title overlay is open for a pristine Ghibli opening shot
  document.body.classList.add('clean-hud');
  // Run one initial frame & fade out loading screen cleanly
  stepSim(0.016);
  setProgress(100, '准备起飞喵！');
  setTimeout(() => loadMask.classList.add('done'), 260);

  let prev = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (manualStepping) {
      prev = now;
      return;
    }
    const dt = (now - prev) / 1000;
    prev = now;
    if (dt > 0.001 && dt < 0.2) {
      fpsAvg = fpsAvg * 0.92 + (1 / dt) * 0.08;
    }
    stepSim(dt);
  };
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  errors.push(String(err));
  if (loadMsg) loadMsg.textContent = '加载失败：' + err.message;
});
