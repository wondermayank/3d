import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { labAudio } from './audio.js';

export class LabControls {
  constructor(camera, domElement, sceneMgr, physics, callbacks) {
    this.camera = camera;
    this.domElement = domElement;
    this.sceneMgr = sceneMgr;
    this.physics = physics;
    this.callbacks = callbacks;

    this.mode = 'walk'; // 'walk' | 'orbit'
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = -0.05;
    this.playerPos = new THREE.Vector3(0, 1.68, 5.2);
    this.fov = 64;
    this.isPointerLocked = false;
    this.isDraggingLook = false;
    this.lastPointer = { x: 0, y: 0 };

    // Mobile virtual joystick state
    this.joyVec = { x: 0, y: 0 };
    this.touchLookId = null;
    this.pinchDist = null;

    this.raycaster = new THREE.Raycaster();
    this.currentTarget = null;

    this.orbit = new OrbitControls(this.camera, this.domElement);
    this.orbit.enableDamping = true;
    this.orbit.target.set(0, 1.0, 0.5);
    this.orbit.enabled = false;

    this.bindEvents();
  }

  bindEvents() {
    const canvas = this.domElement;

    canvas.addEventListener('click', (e) => {
      if (this.callbacks.isUIOpen()) return;
      if (this.mode === 'walk' && !this.isTouchDevice()) {
        if (!this.isPointerLocked) {
          canvas.requestPointerLock?.();
        } else {
          // Click while locked checks direct interaction
          this.triggerInteract(true);
        }
      } else if (this.mode === 'orbit') {
        this.raycastFromPointer(e.clientX, e.clientY);
        if (this.currentTarget) this.triggerInteract(true);
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === canvas;
    });

    document.addEventListener('mousemove', (e) => {
      if (this.callbacks.isUIOpen()) return;
      if (this.mode === 'walk') {
        if (this.isPointerLocked) {
          this.yaw -= e.movementX * 0.0022;
          this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - e.movementY * 0.0022));
          this.callbacks.onFirstAction?.();
        } else if (this.isDraggingLook) {
          const dx = e.clientX - this.lastPointer.x;
          const dy = e.clientY - this.lastPointer.y;
          this.lastPointer = { x: e.clientX, y: e.clientY };
          this.yaw -= dx * 0.004;
          this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * 0.004));
        }
      }
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2 || (e.button === 0 && !this.isPointerLocked && this.mode === 'walk')) {
        this.isDraggingLook = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('mouseup', () => { this.isDraggingLook = false; });

    canvas.addEventListener('wheel', (e) => {
      if (this.callbacks.isUIOpen() || this.mode !== 'walk') return;
      this.fov = Math.max(30, Math.min(85, this.fov + e.deltaY * 0.03));
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') this.callbacks.onEscape();
        return;
      }

      const code = e.code;
      this.keys.add(code);

      if (code === 'Escape') {
        if (document.pointerLockElement) document.exitPointerLock();
        this.callbacks.onEscape();
      } else if (code === 'KeyE') {
        this.triggerInteract(false);
        this.callbacks.onFirstAction?.();
      } else if (code === 'KeyF') {
        this.triggerGrab();
        this.callbacks.onFirstAction?.();
      } else if (code === 'KeyG') {
        this.callbacks.onToggleGravity();
        this.callbacks.onFirstAction?.();
      } else if (code === 'KeyB') {
        this.callbacks.onOpenZone('book');
      } else if (code === 'KeyI') {
        this.callbacks.onOpenZone('almari');
      } else if (code === 'KeyP') {
        this.callbacks.onOpenZone('periodic');
      } else if (code === 'KeyN') {
        this.callbacks.onOpenZone('notebook');
      } else if (code === 'KeyM') {
        this.callbacks.onToggleMinimap?.();
      } else if (code === 'KeyT') {
        this.callbacks.onToggleTablet?.();
      } else if (code === 'KeyC') {
        this.toggleCameraMode();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Touch look & pinch zoom
    canvas.addEventListener('touchstart', (e) => {
      if (this.callbacks.isUIOpen()) return;
      if (e.touches.length === 2) {
        this.pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      } else if (e.touches.length === 1) {
        this.touchLookId = e.touches[0].identifier;
        this.lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (this.callbacks.isUIOpen() || this.mode !== 'walk') return;
      if (e.touches.length === 2 && this.pinchDist) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        this.fov = Math.max(32, Math.min(82, this.fov - (d - this.pinchDist) * 0.12));
        this.camera.fov = this.fov;
        this.camera.updateProjectionMatrix();
        this.pinchDist = d;
      } else if (e.touches.length === 1) {
        const t = Array.from(e.touches).find(x => x.identifier === this.touchLookId) || e.touches[0];
        const dx = t.clientX - this.lastPointer.x;
        const dy = t.clientY - this.lastPointer.y;
        this.lastPointer = { x: t.clientX, y: t.clientY };
        this.yaw -= dx * 0.005;
        this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * 0.005));
      }
    }, { passive: true });

    canvas.addEventListener('touchend', () => {
      this.pinchDist = null;
    }, { passive: true });

    this.setupMobileControls();

    // Drag-and-drop reagent onto 3D viewport to pour directly into the active beaker
    canvas.addEventListener('dragover', (e) => e.preventDefault());
    canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const chemId = e.dataTransfer?.getData('text/plain');
      if (chemId) this.callbacks.onPourBottle?.(chemId, null);
    });
  }

  setupMobileControls() {
    const mobileWrap = document.getElementById('mobile-controls');
    const joyZone = document.getElementById('joystick-zone');
    const joyKnob = document.getElementById('joystick-knob');
    if (this.isTouchDevice()) {
      mobileWrap.classList.remove('hidden');
    }

    let joyId = null;
    const updateJoy = (clientX, clientY) => {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.left = `${27 + dx}px`;
      joyKnob.style.top = `${27 + dy}px`;
      this.joyVec.x = dx / maxR;
      this.joyVec.y = dy / maxR;
    };

    joyZone.addEventListener('touchstart', (e) => {
      e.stopPropagation();
      joyId = e.touches[0].identifier;
      updateJoy(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    joyZone.addEventListener('touchmove', (e) => {
      e.stopPropagation();
      const t = Array.from(e.touches).find(x => x.identifier === joyId) || e.touches[0];
      updateJoy(t.clientX, t.clientY);
    }, { passive: true });

    joyZone.addEventListener('touchend', () => {
      joyId = null;
      this.joyVec = { x: 0, y: 0 };
      joyKnob.style.left = '27px';
      joyKnob.style.top = '27px';
    });

    document.getElementById('btn-mobile-interact').onclick = () => this.triggerInteract(false);
    document.getElementById('btn-mobile-grab').onclick = () => this.triggerGrab();
  }

  isTouchDevice() {
    return ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  }

  toggleCameraMode() {
    this.mode = this.mode === 'walk' ? 'orbit' : 'walk';
    if (this.mode === 'orbit') {
      if (document.pointerLockElement) document.exitPointerLock();
      this.orbit.enabled = true;
      this.orbit.target.set(this.playerPos.x, 1.0, this.playerPos.z - 2.0);
      this.camera.position.set(this.playerPos.x + 2.5, 3.2, this.playerPos.z + 2.5);
    } else {
      this.orbit.enabled = false;
    }
    this.callbacks.onModeChange?.(this.mode);
  }

  teleportTo(pos, lookAt) {
    this.playerPos.set(pos.x, 1.68, pos.z);
    if (lookAt) {
      const dx = lookAt.x - pos.x;
      const dz = lookAt.z - pos.z;
      const dy = (lookAt.y ?? 1.2) - 1.68;
      this.yaw = Math.atan2(-dx, -dz);
      const horiz = Math.hypot(dx, dz) || 1;
      this.pitch = Math.max(-0.8, Math.min(0.8, Math.atan2(dy, horiz)));
    }
    if (this.mode === 'orbit') {
      this.orbit.target.set(lookAt?.x ?? pos.x, lookAt?.y ?? 1.1, lookAt?.z ?? pos.z - 2);
      this.camera.position.set(pos.x, 2.6, pos.z);
    }
  }

  raycastCenter() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.raycaster.far = 14.0;
    const hits = this.raycaster.intersectObjects(this.sceneMgr.interactables, true);
    this.currentTarget = this.findTaggedObject(hits);
    return this.currentTarget;
  }

  raycastFromPointer(clientX, clientY) {
    const rect = this.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    this.raycaster.far = 25;
    const hits = this.raycaster.intersectObjects(this.sceneMgr.interactables, true);
    this.currentTarget = this.findTaggedObject(hits);
    return this.currentTarget;
  }

  findTaggedObject(hits) {
    for (const hit of hits) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData && (obj.userData.toolAction || obj.userData.zoneId || obj.userData.grabbable || obj.userData.elementNumber)) {
          return { obj, distance: hit.distance };
        }
        obj = obj.parent;
      }
    }
    return null;
  }

  triggerInteract(fromClick) {
    // Direct 3D Pouring: if holding a labeled reagent bottle near the Chemistry Table, pour it!
    const held = this.physics.grabbedItem?.mesh?.userData;
    if (held?.chemId) {
      const distToChem = Math.hypot(this.playerPos.x - 0, this.playerPos.z - 0.5);
      if (distToChem < 3.4) {
        this.callbacks.onPourBottle?.(held.chemId, this.physics.grabbedItem.mesh);
        return;
      }
    }

    if (this.mode === 'walk') this.raycastCenter();
    const target = this.currentTarget?.obj;
    if (target?.userData?.toolAction) {
      this.callbacks.onToolAction?.(target.userData.toolAction);
      return;
    }
    if (target?.userData?.elementNumber) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.callbacks.onSelectElement(target.userData.elementNumber);
      return;
    }
    if (target?.userData?.zoneId) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.callbacks.onOpenZone(target.userData.zoneId);
      return;
    }
    if (!fromClick) {
      // Fallback: nearest zone within 3.2m
      const nearest = this.sceneMgr.getNearestZone(this.playerPos, 3.2);
      if (nearest) {
        if (document.pointerLockElement) document.exitPointerLock();
        this.callbacks.onOpenZone(nearest);
      }
    }
  }

  triggerGrab() {
    if (this.physics.grabbedItem) {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.physics.release(dir, 5.2);
      labAudio.release();
      return;
    }
    this.raycastCenter();
    const obj = this.currentTarget?.obj;
    if (obj?.userData?.grabbable && obj.userData.physicsRecord) {
      this.physics.grab(obj.userData.physicsRecord);
      labAudio.grab();
    }
  }

  getHoldPosition() {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    return this.camera.position.clone().addScaledVector(dir, 1.5);
  }

  update(dt) {
    if (this.mode === 'orbit') {
      this.orbit.update();
      return;
    }

    if (!this.callbacks.isUIOpen()) {
      const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? 7.0 : 4.2;
      let forward = 0;
      let strafe = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

      forward -= this.joyVec.y;
      strafe += this.joyVec.x;

      if (forward !== 0 || strafe !== 0) {
        const fwdVec = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const move = new THREE.Vector3()
          .addScaledVector(fwdVec, forward)
          .addScaledVector(rightVec, strafe);
        if (move.lengthSq() > 1) move.normalize();
        this.playerPos.addScaledVector(move, speed * dt);

        // Keep player inside the lab walls and blocked by all solid lab furniture/chambers
        this.physics.resolvePlayerCollision(this.playerPos, 0.44);
      }
    }

    this.camera.position.copy(this.playerPos);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // Update target prompt
    const promptEl = document.getElementById('target-prompt');
    if (this.callbacks.isUIOpen()) {
      promptEl.classList.add('hidden');
      return;
    }
    const hit = this.raycastCenter();
    if (this.physics.grabbedItem) {
      const heldChem = this.physics.grabbedItem.mesh?.userData?.chemId;
      const nearChem = Math.hypot(this.playerPos.x - 0, this.playerPos.z - 0.5) < 3.4;
      promptEl.textContent = (heldChem && nearChem)
        ? `Holding ${heldChem} · Press E to Pour into Beaker · F release`
        : 'Holding object · Press F to throw/release';
      promptEl.classList.remove('hidden');
    } else if (hit?.obj?.userData?.label) {
      const d = hit.distance;
      promptEl.textContent = d > 3.5
        ? `${hit.obj.userData.label} · ${d.toFixed(1)} m`
        : hit.obj.userData.label;
      promptEl.classList.remove('hidden');
    } else {
      const near = this.sceneMgr.getNearestZoneLabel(this.playerPos, 3.0);
      if (near) {
        promptEl.textContent = `Press E · Open ${near}`;
        promptEl.classList.remove('hidden');
      } else {
        promptEl.classList.add('hidden');
      }
    }
  }
}
