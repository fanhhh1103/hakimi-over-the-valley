// src/flight/flightPhysics.js
// Joyful Ghibli arcade biplane physics (smooth bank-into-turn, exhilarating dives, gentle ground/water cushion)
// + 3 distinct camera angles (C key: 0 Chase / 1 Hero Nose Closeup / 2 Cinematic Side Follow).
import * as THREE from 'three';
import { heightAt, WATER_Y } from '../world/terrain.js';

export class BiplaneController {
  constructor() {
    this.pos = new THREE.Vector3(0, 38.5, 256);
    this.yaw = 0; // 0 = facing -Z (down the sakura runway toward waterfall & lake!)
    this.pitch = 0;
    this.roll = 0;
    this.speed = 34;
    this.boost = 0;
    this.camMode = 0; // 0: Chase, 1: Hero Nose Closeup, 2: Side Scenic Follow
    this.camPos = new THREE.Vector3(-4.2, 41.2, 249.5);
    this.camLook = new THREE.Vector3(0, 40.5, 256);
    this.forward = new THREE.Vector3(0, 0, -1);
    this.keys = new Set();
    this.parked = true;
    this.bindKeys();
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  reset(parked = false) {
    const gy = heightAt(0, 256);
    this.pos.set(0, gy + (parked ? 0.12 : 4.2), 256);
    this.yaw = 0;
    this.pitch = parked ? 0.04 : -0.02;
    this.roll = 0;
    this.speed = parked ? 0 : 34;
    this.boost = 0;
    this.parked = parked;
    this.forward.set(0, 0, -1);
  }

  cycleCamera() {
    this.camMode = (this.camMode + 1) % 3;
    return this.camMode;
  }

  updateFreeFlight(dt, time) {
    if (this.parked) {
      const gy = heightAt(this.pos.x, this.pos.z);
      this.pos.y = gy + 0.1;
      this.pitch = 0.05;
      this.roll = Math.sin(time * 1.4) * 0.015;
      this.forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
      return;
    }

    const turnIn =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    // Intuitive: W / Up climbs, S / Down dives
    const pitchIn =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const boostHeld = this.keys.has('Space') ? 1 : 0;

    this.boost += (boostHeld - this.boost) * Math.min(1, dt * 5.0);

    // Responsive arcade banking & turning
    const targetRoll = turnIn * 0.72;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 5.5);
    this.yaw += this.roll * 1.55 * dt;

    const targetPitch = pitchIn * 0.52;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 4.5);

    // Diving accelerates gracefully; climbing slows slightly; Space boosts!
    const targetSpd = 35 + this.boost * 24 - Math.sin(this.pitch) * 14;
    this.speed += (targetSpd - this.speed) * Math.min(1, dt * 2.8);
    this.speed = Math.max(22, Math.min(68, this.speed));

    const cosP = Math.cos(this.pitch);
    this.forward.set(-Math.sin(this.yaw) * cosP, Math.sin(this.pitch), -Math.cos(this.yaw) * cosP).normalize();
    this.pos.addScaledVector(this.forward, this.speed * dt);

    // Gentle valley boundary soft turn-back so player never leaves the scenic mountain ring
    const distFromCenter = Math.hypot(this.pos.x, this.pos.z);
    if (distFromCenter > 390) {
      const toCenterYaw = Math.atan2(-this.pos.x, -this.pos.z);
      let diff = toCenterYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * dt * 1.2;
    }

    // Soft aerodynamic ground & water cushion (lets you skim right above lake wheels-deep without crashing!)
    const floor = Math.max(WATER_Y + 0.9, heightAt(this.pos.x, this.pos.z) + 1.4);
    if (this.pos.y < floor) {
      this.pos.y = floor;
      if (this.pitch < 0.05) this.pitch = 0.08;
    }
    if (this.pos.y > 145) {
      this.pos.y = 145;
      if (this.pitch > 0) this.pitch *= 0.9;
    }
  }

  updateCamera(camera, dt, time, override = null) {
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (override) {
      desiredPos.copy(override.pos);
      desiredLook.copy(override.look);
    } else if (this.parked) {
      // Iconic Opening Shot: Slightly elevated front-left 3/4 portrait so Hakimi's full smiling face & eyes shine cleanly ABOVE the red upper wing!
      desiredPos.set(
        this.pos.x - 4.3 + Math.sin(time * 0.42) * 0.35,
        this.pos.y + 4.25 + Math.cos(time * 0.5) * 0.10,
        this.pos.z - 6.1
      );
      desiredLook.set(this.pos.x, this.pos.y + 2.30, this.pos.z + 0.08);
    } else {
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const fwdFlat = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));

      if (this.camMode === 0) {
        // Mode 0: Expressive Ghibli Chase Cam (slightly banked & pulled back during boost)
        const dist = 10.6 + this.boost * 2.2;
        desiredPos
          .copy(this.pos)
          .addScaledVector(fwdFlat, -dist)
          .addScaledVector(right, -this.roll * 2.4);
        desiredPos.y += 4.35 - this.pitch * 2.2;
        desiredLook.copy(this.pos).addScaledVector(this.forward, 14.0);
        desiredLook.y += 1.6;
      } else if (this.camMode === 1) {
        // Mode 1: Hero Nose 3/4 Closeup (looking back at Hakimi smiling in cockpit, just like reference 0:31!)
        desiredPos
          .copy(this.pos)
          .addScaledVector(fwdFlat, 6.2)
          .addScaledVector(right, -3.6);
        desiredPos.y += 3.15;
        desiredLook.copy(this.pos).add(new THREE.Vector3(0, 2.35, 0));
      } else {
        // Mode 2: Dramatic Low Side Cinema Tracking Cam
        desiredPos
          .copy(this.pos)
          .addScaledVector(right, 8.6)
          .addScaledVector(fwdFlat, -3.2);
        desiredPos.y += 2.6;
        desiredLook.copy(this.pos).addScaledVector(this.forward, 4.5);
        desiredLook.y += 1.8;
      }
    }

    // Keep camera smoothly above terrain & lake surface
    const camFloor = Math.max(WATER_Y + 1.15, heightAt(desiredPos.x, desiredPos.z) + 1.5);
    if (desiredPos.y < camFloor) desiredPos.y = camFloor;

    const lerpRate = override ? (override.snap ? 1.0 : Math.min(1, dt * (override.smooth || 8.5))) : Math.min(1, dt * 8.5);
    this.camPos.lerp(desiredPos, lerpRate);
    this.camLook.lerp(desiredLook, lerpRate);

    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);

    // Dynamic FOV kick on Space boost!
    const targetFov = this.parked ? 44 : (54 + this.boost * 10);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5.0);
      camera.updateProjectionMatrix();
    }
  }
}
