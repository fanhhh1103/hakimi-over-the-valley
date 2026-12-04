// src/actors/castCameos.js
// Lighthearted Ghibli-friendly cameos of the other 5 rigged B08 AI-universe characters
// positioned naturally at the 4 iconic valley landmarks (0 extra Tripo credits!).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { stylizeTripoModel } from '../shaders/painterly.js';
import { heightAt, WATER_Y } from '../world/terrain.js';

export async function createCastCameos(scene) {
  const loader = new GLTFLoader();
  const group = new THREE.Group();
  const mixers = [];
  const cameos = [];

  const loadRole = async (file, scale, pos, rotY, animName = 'wave') => {
    const gltf = await loader.loadAsync(`./assets/models/${file}`);
    const model = gltf.scene;
    stylizeTripoModel(model, { boostSat: 1.08, rimIntensity: 0.28 });
    model.scale.setScalar(scale);
    // B08 models have center at y=0, feet at y=-1.0 -> offset +1.0*scale so feet rest on ground!
    model.position.set(pos.x, pos.y + scale * 1.0, pos.z);
    model.rotation.y = rotY;
    group.add(model);

    const mixer = new THREE.AnimationMixer(model);
    const clip = gltf.animations.find((a) => a.name === animName) || gltf.animations[0];
    if (clip) mixer.clipAction(clip).play();
    mixers.push(mixer);
    return model;
  };

  // 1. Sakura Ridge Takeoff Runway: Xiaofan waving a cozy checkered start flag!
  const xfX = 8.6, xfZ = 236;
  const xfY = heightAt(xfX, xfZ);
  const xiaofan = await loadRole('xiaofan_rigged.glb', 2.0, new THREE.Vector3(xfX, xfY, xfZ), -0.9, 'wave');
  const flag = createCheckeredFlag();
  flag.position.set(xfX - 1.3, xfY + 1.8, xfZ + 0.5);
  group.add(flag);
  cameos.push({
    id: 'xiaofan',
    name: '小凡 · 樱花岭跑道',
    pos: new THREE.Vector3(xfX, xfY + 3, xfZ),
    radius: 36,
    cooldown: 0,
    voiceId: 'cameo_xiaofan',
    line: '跑道清空，风向正好！哈基米注意别把樱花瓣全卷进螺旋桨啦！',
  });

  // 2. Mirror Lake beside Torii Gates: Dafeiyu bobbing in a warm wooden rowboat with her signature white-rice bowl!
  const dfX = 16, dfZ = -58;
    // Make Dafeiyu's lakeside wooden rowboat bright, cozy & clearly visible from the Torii flight path!
    const boatGroup = createCozyRowboat();
    boatGroup.scale.setScalar(1.32);
    boatGroup.position.set(dfX, WATER_Y + 0.22, dfZ);
    boatGroup.rotation.y = -0.65;
    group.add(boatGroup);
    const dafeiyu = await loadRole('dafeiyu_rigged.glb', 1.85, new THREE.Vector3(0, 0.55, 0.25), 0.1, 'wave');
  group.remove(dafeiyu);
  boatGroup.add(dafeiyu);
  cameos.push({
    id: 'dafeiyu',
    name: '大肥鱼 · 鸟居湖心舟',
    pos: new THREE.Vector3(dfX, WATER_Y + 3, dfZ),
    radius: 42,
    cooldown: 0,
    voiceId: 'cameo_dafeiyu',
    line: '哇啊飞太低啦！水花差点溅进我的白米饭碗里！',
  });

  // 3. Village Lantern Street Bridge: Daju holding a tasteful wooden "低空限速 · 超速403" sign + Grok cheering nearby!
  const djX = 116, djZ = -62;
  const djY = heightAt(djX, djZ);
  const daju = await loadRole('daju_rigged.glb', 2.05, new THREE.Vector3(djX, djY, djZ), -1.1, 'talk');
  const speedSign = createWoodenSign('低空限速', '超速 403');
  speedSign.position.set(djX - 2.3, djY, djZ - 1.2);
  speedSign.rotation.y = -0.95;
  group.add(speedSign);
  cameos.push({
    id: 'daju',
    name: '大橘 · 古镇拱桥头',
    pos: new THREE.Vector3(djX, djY + 4, djZ),
    radius: 42,
    cooldown: 0,
    voiceId: 'cameo_daju',
    line: '古镇上空请按规矩慢飞……再这么低空贴街飙车，我只能发四零三限速单了哦！',
  });

  const gkX = 136, gkZ = -24;
  const gkY = heightAt(gkX, gkZ);
  await loadRole('grok_rigged.glb', 2.05, new THREE.Vector3(gkX, gkY, gkZ), -1.25, 'wave');
  cameos.push({
    id: 'grok',
    name: 'Grok娘 · 鲤鱼旗古街',
    pos: new THREE.Vector3(gkX, gkY + 4, gkZ),
    radius: 40,
    cooldown: 0,
    voiceId: 'cameo_grok',
    line: '哈哈别听她的！油门踩满直接冲，这画风比隔壁塑料建模帅多了！',
  });

  // 4. Hillside Castle Keep Terrace: Bailong overlooking the whole Sakura Valley with a serene golden halo!
  const blX = 171, blZ = 104;
  const blY = heightAt(186, 112) + 14.0;
  await loadRole('bailong_rigged.glb', 2.25, new THREE.Vector3(blX, blY, blZ), -2.1, 'idle');
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.75 })
  );
  halo.rotation.x = Math.PI * 0.5;
  halo.position.set(blX, blY + 5.1, blZ);
  group.add(halo);
  cameos.push({
    id: 'bailong',
    name: '白龙 · 天守阁展望台',
    pos: new THREE.Vector3(blX, blY + 4, blZ),
    radius: 52,
    cooldown: 0,
    voiceId: 'cameo_bailong',
    line: '从天守阁俯瞰整片山谷，空气动力学与美学构图……理论上已经完美对齐了。',
  });

  scene.add(group);

  const update = (dt, time, planePos, onTriggerCameo) => {
    for (const m of mixers) m.update(dt);
    // Gentle lake bobbing on Dafeiyu's rowboat
    boatGroup.position.y = WATER_Y + 0.14 + Math.sin(time * 2.1) * 0.14;
    boatGroup.rotation.z = Math.sin(time * 1.6) * 0.045;
    // Flag flutter & Bailong halo gentle spin
    flag.rotation.z = Math.sin(time * 6.5) * 0.22;
    halo.rotation.z = time * 0.9;
    halo.position.y = blY + 5.1 + Math.sin(time * 2.0) * 0.15;

    for (const c of cameos) {
      if (c.cooldown > 0) c.cooldown -= dt;
      if (onTriggerCameo && c.cooldown <= 0 && planePos.distanceTo(c.pos) < c.radius) {
        c.cooldown = 28;
        onTriggerCameo(c);
      }
    }
  };

  return { group, cameos, update };
}

function createCheckeredFlag() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 3.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.8 })
  );
  pole.position.y = 1.6;
  g.add(pole);

  const can = document.createElement('canvas');
  can.width = 128; can.height = 80;
  const ctx = can.getContext('2d');
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 6; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#fffaf0' : '#d9362b';
      ctx.fillRect(x * 22, y * 20, 22, 20);
    }
  }
  const tex = new THREE.CanvasTexture(can);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.95),
    new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.7 })
  );
  cloth.position.set(0.78, 2.75, 0);
  g.add(cloth);
  return g;
}

function createCozyRowboat() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshBasicMaterial({ color: 0xc98854 });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0x874e2b });
  // Graceful open wooden sampan boat hull floating cleanly above lake surface
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 5.2), woodMat);
  hull.position.y = 0.42;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.0, 4), woodMat);
  bow.rotation.x = -Math.PI * 0.5;
  bow.rotation.z = Math.PI * 0.25;
  bow.scale.set(1.0, 0.48, 1.0);
  bow.position.set(0, 0.52, -3.3);
  g.add(bow);
  const gunwale = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.22, 5.4), trimMat);
  gunwale.position.y = 0.82;
  g.add(gunwale);

  // Cute oversized porcelain white-rice bowl sitting proudly at the bow (Dafeiyu's trademark!)
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe })
  );
  bowl.position.set(0, 1.25, -1.55);
  g.add(bowl);
  const rice = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  rice.position.set(0, 1.28, -1.55);
  g.add(rice);
  return g;
}

function createWoodenSign(line1, line2) {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5d3d28, roughness: 0.85 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), postMat);
  post.position.y = 1.9;
  g.add(post);

  const can = document.createElement('canvas');
  can.width = 320; can.height = 190;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#f2dec0';
  ctx.fillRect(0, 0, 320, 190);
  ctx.strokeStyle = '#6c4226';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 306, 176);
  ctx.fillStyle = '#3b2416';
  ctx.font = 'bold 46px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 160, 78);
  ctx.fillStyle = '#c82b22';
  ctx.font = 'bold 54px "PingFang SC", sans-serif';
  ctx.fillText(line2, 160, 146);

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.9, 0.22),
    [postMat, postMat, postMat, postMat, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), postMat]
  );
  board.position.set(0, 3.6, 0);
  g.add(board);
  return g;
}
