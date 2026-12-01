/* Planet Generator — walk-on-planet mode (keyboard, mouse/touch drag, virtual joystick) */
import * as THREE from '../vendor/three.bundle.js';
import { clamp } from './util.js';

const EYE = 0.018;
const WALK = 0.2;
const RUN = 0.42;
const WATER_LIMIT = -0.0035;

export class Walker {
  constructor(world, stage, joystickEl) {
    this.world = world;
    this.stage = stage;
    this.joy = joystickEl;
    this.active = false;
    this.dir = new THREE.Vector3(0, 1, 0);
    this.fwd = new THREE.Vector3(0, 0, -1);
    this.pitch = 0;
    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.groundD = 0;
    this._look = null;
    this._saved = null;
    this._tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };

    this._onKeyDown = (e) => {
      if (!this.active) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'q', 'e'].includes(k)) {
        this.keys.add(k);
        if (k.startsWith('arrow')) e.preventDefault();
      }
      if (k === 'escape') this.onExit && this.onExit();
    };
    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    this._onBlur = () => { this.keys.clear(); this.joyVec.x = this.joyVec.y = 0; };

    const cv = world.canvas;
    cv.addEventListener('pointerdown', (e) => {
      if (!this.active || this._look) return;
      this._look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.active || !this._look || e.pointerId !== this._look.id) return;
      const dx = e.clientX - this._look.x, dy = e.clientY - this._look.y;
      this._look.x = e.clientX; this._look.y = e.clientY;
      this.yaw(-dx * 0.0042);
      this.pitch = clamp(this.pitch - dy * 0.0035, -1.35, 1.35);
    });
    const end = (e) => { if (this._look && e.pointerId === this._look.id) this._look = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    // virtual joystick
    if (joystickEl) {
      const knob = joystickEl.querySelector('.joy-knob');
      let jid = null;
      const setVec = (e) => {
        const r = joystickEl.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
        const l = Math.hypot(dx, dy);
        if (l > 1) { dx /= l; dy /= l; }
        this.joyVec.x = dx; this.joyVec.y = -dy;
        knob.style.transform = `translate(${dx * 32}px, ${dy * 32}px)`;
      };
      joystickEl.addEventListener('pointerdown', (e) => { jid = e.pointerId; joystickEl.setPointerCapture(jid); setVec(e); e.preventDefault(); });
      joystickEl.addEventListener('pointermove', (e) => { if (e.pointerId === jid) setVec(e); });
      const up = (e) => { if (e.pointerId !== jid) return; jid = null; this.joyVec.x = this.joyVec.y = 0; knob.style.transform = ''; };
      joystickEl.addEventListener('pointerup', up);
      joystickEl.addEventListener('pointercancel', up);
    }

    world.onFrame((dt) => this.update(dt));
  }

  yaw(a) { this.fwd.applyAxisAngle(this.dir, a).normalize(); }

  /** Returns true if the walk could start (land found). */
  enter() {
    const w = this.world;
    const start = w.camera.position.clone().normalize();
    const spawn = w.findSpawn(start);
    if (!spawn) return false;
    this._saved = { pos: w.camera.position.clone(), target: w.controls.target.clone(), near: w.camera.near };
    this.dir.copy(spawn);
    // heading: towards the point the orbit camera was above, else any tangent
    const t = this._tmp.a.set(0, 1, 0);
    if (Math.abs(this.dir.y) > 0.95) t.set(1, 0, 0);
    this.fwd.copy(t).addScaledVector(this.dir, -t.dot(this.dir)).normalize();
    this.pitch = 0.05;
    this.groundD = w.heightAt(this.dir.x, this.dir.y, this.dir.z);
    this.active = true;
    w.setWalking(true);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.update(0);
    return true;
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.keys.clear();
    this.joyVec.x = this.joyVec.y = 0;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    const w = this.world;
    w.setWalking(false);
    // lift the orbit camera back out above where the player stood
    const dist = w.homeDist || 3.4;
    w.camera.up.set(0, 1, 0);
    w.camera.position.copy(this.dir).multiplyScalar(dist);
    w.controls.target.set(0, 0, 0);
    w.controls.update();
  }

  update(dt) {
    if (!this.active) return;
    const w = this.world, k = this.keys;
    let fwdIn = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) + this.joyVec.y;
    let strIn = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0) + this.joyVec.x;
    const turn = (k.has('arrowleft') ? 1 : 0) - (k.has('arrowright') ? 1 : 0) + (k.has('q') ? 1 : 0) - (k.has('e') ? 1 : 0);
    if (turn) this.yaw(turn * 1.6 * dt);
    fwdIn = clamp(fwdIn, -1, 1); strIn = clamp(strIn, -1, 1);

    if (dt > 0 && (fwdIn || strIn)) {
      const speed = (k.has('shift') ? RUN : WALK) * dt;
      const right = this._tmp.a.crossVectors(this.fwd, this.dir).normalize();
      const move = this._tmp.b.copy(this.fwd).multiplyScalar(fwdIn).addScaledVector(right, strIn);
      if (move.lengthSq() > 1) move.normalize();
      const tryMove = (mv) => {
        const nd = this._tmp.c.copy(this.dir).addScaledVector(mv, speed).normalize();
        const d = w.heightAt(nd.x, nd.y, nd.z);
        if (d < WATER_LIMIT) return false;
        if (Math.abs(d - this.groundD) > 0.03 * (speed / 0.01 + 1)) return false; // too steep
        this.dir.copy(nd);
        this.groundD = d;
        return true;
      };
      const full = move.clone();
      if (!tryMove(full)) {
        // slide along each axis
        const f = this.fwd.clone().multiplyScalar(fwdIn);
        const r = right.clone().multiplyScalar(strIn);
        if (!tryMove(f)) tryMove(r);
      }
      // keep heading tangent to the sphere
      this.fwd.addScaledVector(this.dir, -this.fwd.dot(this.dir)).normalize();
    }

    // smooth ground following (also covers the first frame)
    const target = w.heightAt(this.dir.x, this.dir.y, this.dir.z);
    this.groundD += (target - this.groundD) * (dt ? Math.min(1, dt * 14) : 1);

    const cam = w.camera;
    const r = 1 + this.groundD + EYE;
    cam.position.copy(this.dir).multiplyScalar(r);
    cam.up.copy(this.dir);
    const look = this._tmp.b.copy(this.fwd).multiplyScalar(Math.cos(this.pitch)).addScaledVector(this.dir, Math.sin(this.pitch));
    cam.lookAt(this._tmp.c.copy(cam.position).add(look));

    // keep a sun behind the player so the ground is always lit
    const right2 = this._tmp.a.crossVectors(this.fwd, this.dir).normalize();
    w.sun.position.copy(this.dir).multiplyScalar(3).addScaledVector(this.fwd, -1.4).addScaledVector(right2, 1.1);
  }
}
