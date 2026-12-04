// src/flight/directorTour.js
// P-Key 36-second Cinematic Auto-Flight Director Tour:
// Reproduces & elevates every viral beat of @Nyxera0x's 33s demo with AI-girl cameos & Chinese voice cues:
// 0-3.2s Opening Hero Nose Closeup on Sakura Ridge -> Liftoff past Xiaofan waving flag
// 3.2-9.5s Exhilarating dive past Twin Waterfall, Rainbow Arc & Mossy Stone Arch Bridge
// 9.5-16.5s Wheel-skimming Lake flight weaving through 7 Vermilion Torii Gates + Dafeiyu rowboat cameo
// 16.5-23.5s Low-altitude sprint through Lantern & Koinobori Japanese Village (Daju 403 speed sign + Grok cheering)
// 23.5-29.5s Climbing banking turn past Hillside Castle Keep (Bailong overlooking valley)
// 29.5-36.0s High sakura valley soar rotating around to Iconic Front Hero Closeup of Hakimi smiling!
import * as THREE from 'three';

export const TOUR_DURATION = 45.5;

export class DirectorTour {
  constructor() {
    this.active = false;
    this.t = 0;
    this.lastCueIdx = -1;

    // Re-balanced arc-length tour spline so each landmark gets generous prime screen time:
    // 0-5s Sakura Ridge & Xiaofan -> 5-10.5s Waterfall Rainbow & Arch -> 10.5-17s Mirror Lake Torii & Dafeiyu
    // -> 17-24.5s Lantern & Koinobori Japanese Village Street (Daju + Grok!) -> 24.5-30.5s Castle Keep (Bailong!) -> 30.5-36s Hero Closeup Finale!
    const waypoints = [
      new THREE.Vector3(0, 38.0, 258),     // Start on Sakura Ridge meadow
      new THREE.Vector3(0, 38.2, 224),     // Liftoff right past Xiaofan waving flag
      new THREE.Vector3(-4, 32.0, 168),    // Cresting sakura hill lip
      new THREE.Vector3(-16, 19.5, 100),   // Dramatic dive past waterfall & rainbow!
      new THREE.Vector3(-12, 9.6, 52),     // Glide through mossy stone arch!
      new THREE.Vector3(-11, 3.3, -8),     // Skim mirror lake into Torii gates!
      new THREE.Vector3(-1, 2.8, -62),     // Weave Torii gates right beside Dafeiyu's rice-bowl boat!
      new THREE.Vector3(38, 4.4, -124),    // Sweeping bank through final lake Torii
      new THREE.Vector3(96, 10.4, -102),   // Enter Japanese Lantern & Koinobori village avenue!
      new THREE.Vector3(114, 10.6, -68),   // Race right past Daju's wooden "403限速" bridge!
      new THREE.Vector3(134, 11.4, -28),   // Sprint under colorful Koinobori carp & Grok cheering!
      new THREE.Vector3(154, 15.0, 14),    // Pull up out of village street
      new THREE.Vector3(156, 42.0, 74),    // Climb dramatically up castle hillside
      new THREE.Vector3(154, 58.0, 114),   // Majestic banking turn beside Tenshukaku Castle & Bailong!
      new THREE.Vector3(118, 60.0, 168),   // Soar across sunlit sakura valley
      new THREE.Vector3(64, 52.0, 212),    // Golden finale hero portrait!
    ];
    this.curve = new THREE.CatmullRomCurve3(waypoints, false, 'catmullrom', 0.45);

    // Pre-choreographed voice & subtitle cues aligned 1:1 to real Qwen3-TTS audio durations (zero overlap!)
    this.cues = [
      {
        t: 0.55,
        voiceId: 'tour_01_hakimi_start',
        role: '哈基米 · Gemini',
        tag: '樱花岭起飞 · Tripo H3.5 红双翼机',
        text: '护目镜戴好、红围巾系紧！<span class="hl">反重力红双翼机</span>，全速起飞喵✦',
        zone: '🌸 樱花岭跑道',
      },
      {
        t: 5.32,
        voiceId: 'tour_02_xiaofan',
        role: '小凡 · 跑道放飞',
        tag: '樱花坡跑道',
        text: '慢点飞啊哈基米！别把漫山<span class="hl-pink">樱花瓣</span>全卷进螺旋桨里了！',
        zone: '🌸 樱花岭跑道',
      },
      {
        t: 10.02,
        voiceId: 'tour_03_hakimi_fall',
        role: '哈基米 · Gemini',
        tag: '悬崖飞瀑 × 七彩长虹',
        text: '哇塞！俯冲穿过<span class="hl">瀑布彩虹</span>和石拱桥，这手绘风也太爽了吧喵！',
        zone: '🌈 飞瀑彩虹峡谷',
      },
      {
        t: 15.35,
        voiceId: 'tour_04_dafeiyu',
        role: '大肥鱼 · DeepSeek',
        tag: '湖心鸟居 × 白米饭扁舟',
        text: '喂喂飞太低啦！水花<span class="hl">差点溅进我的白米饭碗里</span>！',
        zone: '⛩ 镜湖朱红鸟居',
      },
      {
        t: 18.89,
        voiceId: 'tour_05_daju',
        role: '大橘 · Claude',
        tag: '古镇灯笼街 · 低空限速牌',
        text: '请按规矩保持高度，再贴着鲤鱼旗飙车，我只能贴<span class="hl">四零三罚单</span>了哦。',
        zone: '🏮 鲤鱼旗古镇街',
      },
      {
        t: 23.86,
        voiceId: 'tour_06_grok',
        role: 'Grok娘 · Grok',
        tag: '古街拉拉队',
        text: '切，别听她的！油门拉满冲上城堡，这质感比塑料建模<span class="hl">带感多了</span>！',
        zone: '🏮 鲤鱼旗古镇街',
      },
      {
        t: 31.51,
        voiceId: 'tour_07_bailong',
        role: '白龙 · ChatGPT',
        tag: '天守阁顶 · 思考光环',
        text: '从天守阁俯瞰山谷，光影与飞行轨迹……<span class="hl">理论上已经完美对齐了</span>。',
        zone: '🏯 山腰天守阁',
      },
      {
        t: 37.62,
        voiceId: 'tour_08_hakimi_finale',
        role: '哈基米 · Gemini',
        tag: '云海回眸 · 在线自由试玩',
        text: '整座樱花谷全飞通啦！剩下的<span class="hl">六十盏金灯笼</span>，交给你亲自来飞喵✦',
        zone: '☁️ 樱花云海全景',
      },
    ];
  }

  start() {
    this.active = true;
    this.t = 0;
    this.lastCueIdx = -1;
  }

  stop() {
    this.active = false;
  }

  // Smooth non-linear time-to-curve progress (lingers slightly on opening closeup & finale!)
  progressAt(t) {
    const raw = Math.max(0, Math.min(1, t / TOUR_DURATION));
    // Gentle ease-in during first 2.5s takeoff, steady scenic flight through middle
    if (raw < 0.08) {
      const k = raw / 0.08;
      return 0.03 * k * k;
    }
    return 0.03 + ((raw - 0.08) / 0.92) * 0.97;
  }

  step(dt, controller, callbacks = {}) {
    if (!this.active) return null;
    this.t += dt;
    if (this.t >= TOUR_DURATION) {
      this.active = false;
      if (callbacks.onEnd) callbacks.onEnd();
      return null;
    }

    // Fire ordered voice & subtitle cues
    for (let i = this.lastCueIdx + 1; i < this.cues.length; i++) {
      if (this.t >= this.cues[i].t) {
        this.lastCueIdx = i;
        if (callbacks.onCue) callbacks.onCue(this.cues[i]);
      }
    }

    const u = this.progressAt(this.t);
    const uNext = Math.min(1, u + 0.008);
    const uPrev = Math.max(0, u - 0.008);
    const pos = this.curve.getPointAt(u);
    const pNext = this.curve.getPointAt(uNext);
    const pPrev = this.curve.getPointAt(uPrev);

    const tan = new THREE.Vector3().subVectors(pNext, pos).normalize();
    const tanPrev = new THREE.Vector3().subVectors(pos, pPrev).normalize();

    controller.parked = false;
    controller.pos.copy(pos);
    controller.forward.copy(tan);
    controller.yaw = Math.atan2(-tan.x, -tan.z);
    controller.pitch = Math.asin(Math.max(-0.7, Math.min(0.7, tan.y)));

    // Compute expressive Ghibli banking roll from horizontal curvature!
    const crossY = tanPrev.x * tan.z - tanPrev.z * tan.x;
    const targetRoll = Math.max(-0.75, Math.min(0.75, crossY * 18.0));
    controller.roll += (targetRoll - controller.roll) * Math.min(1, dt * 4.5);

    // Boost burst during waterfall dive & village sprint for radial motion blur thrills!
    const inBoost = (this.t > 9.5 && this.t < 14.5) || (this.t > 21.5 && this.t < 29.0);
    controller.boost += ((inBoost ? 0.85 : 0.12) - controller.boost) * Math.min(1, dt * 3.5);
    controller.speed = 38 + controller.boost * 20;

    // Choreograph dynamic movie camera angles aligned 1:1 to the 45.5s voiced journey!
    const fwdFlat = new THREE.Vector3(-Math.sin(controller.yaw), 0, -Math.cos(controller.yaw));
    const right = new THREE.Vector3(Math.cos(controller.yaw), 0, -Math.sin(controller.yaw));
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    // Elevate camera look & position cleanly so the red biplane + Hakimi always dominate the hero frame!
    let smooth = 7.8;

    if (this.t < 4.2) {
      // Opening 0-4.2s: Elevated front-left 3/4 portrait orbiting around Hakimi & spinning propeller!
      const p = this.t / 4.2;
      const ang = -0.58 + p * 0.34;
      camPos.copy(pos)
        .addScaledVector(fwdFlat, Math.cos(ang) * 6.8)
        .addScaledVector(right, Math.sin(ang) * 6.8);
      camPos.y += 4.15 + p * 0.25;
      camLook.copy(pos).add(new THREE.Vector3(0, 2.30, 0));
      smooth = this.t < 0.15 ? 24.0 : 8.0;
    } else if (this.t < 14.2) {
      // 4.2-14.2s: Sweeping heroic high chase camera showing sakura liftoff -> waterfall rainbow & stone arch plunge!
      camPos.copy(pos)
        .addScaledVector(fwdFlat, -10.8)
        .addScaledVector(right, 2.4 - controller.roll * 2.2);
      camPos.y += 5.1;
      camLook.copy(pos).addScaledVector(tan, 12.0);
      camLook.y += 1.2;
      smooth = 7.2;
    } else if (this.t < 21.8) {
      // 14.2-21.8s: Low dramatic water-skimming rear 3/4 view weaving through vermilion Torii gates & Dafeiyu's boat!
      camPos.copy(pos)
        .addScaledVector(fwdFlat, -9.6)
        .addScaledVector(right, -2.5);
      camPos.y += 3.45;
      camLook.copy(pos).addScaledVector(tan, 12.0);
      camLook.y += 1.8;
      smooth = 7.5;
    } else if (this.t < 31.2) {
      // 21.8-31.2s: Clean zero-occlusion thrilling low chase racing right down the Lantern & Koinobori Japanese Village street!
      camPos.copy(pos)
        .addScaledVector(fwdFlat, -10.4)
        .addScaledVector(right, 2.1 - controller.roll * 1.6);
      camPos.y += 4.35;
      camLook.copy(pos).addScaledVector(tan, 16.0);
      camLook.y += 1.5;
      smooth = 7.5;
    } else if (this.t < 38.2) {
      // 31.2-38.2s: Grand scenic side-chase banking right beside Tenshukaku Castle Keep & Bailong!
      camPos.copy(pos)
        .addScaledVector(fwdFlat, -9.6)
        .addScaledVector(right, -4.4);
      camPos.y += 3.8;
      camLook.copy(pos).addScaledVector(right, 4.5).addScaledVector(tan, 6.0);
      camLook.y += 2.4;
      smooth = 7.2;
    } else {
      // 38.2-45.5s: Iconic Finale Front-Right 3/4 Hero Closeup of Hakimi with red scarf & castle/sakura valley behind!
      const p = (this.t - 38.2) / 7.3;
      camPos.copy(pos)
        .addScaledVector(fwdFlat, 6.3 + p * 0.5)
        .addScaledVector(right, -3.5 + p * 0.5);
      camPos.y += 3.85;
      camLook.copy(pos).add(new THREE.Vector3(0, 2.32, 0));
      smooth = 7.5;
    }

    return { pos: camPos, look: camLook, smooth, snap: Boolean(this.forceSnap || this.t < 0.08) };
  }
}
