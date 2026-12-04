// tools/record_b11_video.mjs
// Deterministic 24fps 1280x720 HD video capture for B11《哈基米红翼飞越樱花谷》
// Steps Three.js deterministically at exact 1/24s increments synced with timeline.json cues!
const fs = await import("node:fs/promises");
const path = await import("node:path");

const WORK_DIR = "/Users/evan/.gemini/antigravity-cli/brain/69039133-abd8-45e1-becc-4367f0a698a8/scratch/video_build";
const FRAMES_DIR = path.join(WORK_DIR, "frames");
await fs.rm(FRAMES_DIR, { recursive: true, force: true });
await fs.mkdir(FRAMES_DIR, { recursive: true });

const timeline = JSON.parse(await fs.readFile(path.join(WORK_DIR, "timeline.json"), "utf8"));
const FPS = timeline.fps || 24;
const TOTAL_DUR = timeline.total_dur;
const TOTAL_FRAMES = Math.ceil(TOTAL_DUR * FPS);
const DT = 1.0 / FPS;

const task = await taskSpace("B11 Deterministic 24fps Capture");
const page = task.page("p1");

await page.cdp("Emulation.setDeviceMetricsOverride", {
  width: 1280, height: 720, deviceScaleFactor: 1, mobile: false,
});

await page.goto("http://127.0.0.1:5181/", { timeout: 30000 });
await page.waitForFunction(() => window.__B11 && window.__B11.ready, undefined, { timeout: 30000 });
await new Promise(r => setTimeout(r, 1000));

// Start clean director tour at t=0 with HUD bar hidden
await page.evaluate(() => {
  const b = window.__B11;
  b.setManualMode(true);
  b.setCleanHud(true);
  b.startTour();
  b.setTitleVisible(true); // Brief 1.1s poetic opening title card while orbiting Hakimi's red biplane!
  b.hideSub();
  b.step(0.001);
});

const c = timeline.cues;
const triggers = [
  { t: 0.55, fn: () => {
    window.__B11.setTitleVisible(false);
    window.__B11.setZone('🌸 樱花岭跑道');
    window.__B11.showSub('哈基米 · Gemini', '樱花岭起飞 · Tripo H3.5 红双翼机', '护目镜戴好、红围巾系紧！<span class="hl">反重力红双翼机</span>，全速起飞喵✦', 0);
  }},
  { t: c.tour_02_xiaofan.start, fn: () => {
    window.__B11.setZone('🌸 樱花岭跑道');
    window.__B11.showSub('小凡 · 跑道放飞', '樱花坡跑道', '慢点飞啊哈基米！别把漫山<span class="hl-pink">樱花瓣</span>全卷进螺旋桨里了！', 0);
  }},
  { t: c.tour_03_hakimi_fall.start, fn: () => {
    window.__B11.setZone('🌈 飞瀑彩虹峡谷');
    window.__B11.showSub('哈基米 · Gemini', '悬崖飞瀑 × 七彩长虹', '哇塞！俯冲穿过<span class="hl">瀑布彩虹</span>和石拱桥，这手绘风也太爽了吧喵！', 0);
  }},
  { t: c.tour_04_dafeiyu.start, fn: () => {
    window.__B11.setZone('⛩ 镜湖朱红鸟居');
    window.__B11.showSub('大肥鱼 · DeepSeek', '湖心鸟居 × 白米饭扁舟', '喂喂飞太低啦！水花<span class="hl">差点溅进我的白米饭碗里</span>！', 0);
  }},
  { t: c.tour_05_daju.start, fn: () => {
    window.__B11.setZone('🏮 鲤鱼旗古镇街');
    window.__B11.showSub('大橘 · Claude', '古镇灯笼街 · 低空限速牌', '请按规矩保持高度，再贴着鲤鱼旗飙车，我只能贴<span class="hl">四零三罚单</span>了哦。', 0);
  }},
  { t: c.tour_06_grok.start, fn: () => {
    window.__B11.setZone('🏮 鲤鱼旗古镇街');
    window.__B11.showSub('Grok娘 · Grok', '古街拉拉队', '切，别听她的！油门拉满冲上城堡，这质感比塑料建模<span class="hl">带感多了</span>！', 0);
  }},
  { t: c.tour_07_bailong.start, fn: () => {
    window.__B11.setZone('🏯 山腰天守阁');
    window.__B11.showSub('白龙 · ChatGPT', '天守阁顶 · 思考光环', '从天守阁俯瞰山谷，光影与飞行轨迹……<span class="hl">理论上已完美对齐</span>。', 0);
  }},
  { t: c.tour_08_hakimi_finale.start, fn: () => {
    window.__B11.setZone('☁️ 樱花云海全景');
    window.__B11.showSub('哈基米 · Gemini', '云海回眸 · 在线自由试玩', '整座樱花谷全飞通啦！剩下的<span class="hl">六十盏金灯笼</span>，交给你亲自来飞喵✦', 0);
  }},
  { t: c.tour_08_hakimi_finale.end + 0.35, fn: () => {
    window.__B11.showSub('哈基米红翼飞越樱花谷', 'Tripo H3.5 × Three.js × Qwen3-TTS', '浏览器在线免费试玩 · WASD 自由飞越全谷收集 60 盏金灯笼', 0);
  }},
];

// Sync 45.5s tour 1:1 with master audio duration!
const SIM_RATE = 45.35 / TOTAL_DUR;

let nextTrig = 0;
const tStart = Date.now();
console.log(`Capturing ${TOTAL_FRAMES} frames @ ${FPS}fps (${TOTAL_DUR}s, simRate=${SIM_RATE.toFixed(4)})...`);

for (let f = 0; f < TOTAL_FRAMES; f++) {
  const tSec = f * DT;
  while (nextTrig < triggers.length && tSec >= triggers[nextTrig].t) {
    await page.evaluate(triggers[nextTrig].fn);
    nextTrig++;
  }
  await page.evaluate((dt) => window.__B11.step(dt), DT * SIM_RATE);

  const shot = await page.cdp("Page.captureScreenshot", { format: "jpeg", quality: 92 });
  await fs.writeFile(path.join(FRAMES_DIR, `frame_${String(f).padStart(5, "0")}.jpg`), Buffer.from(shot.data, "base64"));

  if ((f + 1) % 180 === 0 || f === TOTAL_FRAMES - 1) {
    const el = ((Date.now() - tStart) / 1000).toFixed(1);
    console.log(`  Captured ${f + 1}/${TOTAL_FRAMES} frames (${el}s elapsed)`);
  }
}

await task.finish({ keep: [] });
console.log("ALL B11 VIDEO FRAMES CAPTURED!");
