import RAPIER from '@dimforge/rapier3d-compat';

export class LabPhysics {
  constructor() {
    this.RAPIER = RAPIER;
    this.world = null;
    this.dynamicBodies = []; // { mesh, body, radius, homePos, magnetic, isMagnet, tableZone, isDroplet }
    this.obstacleBoxes = []; // { x, z, hx, hz, stationId, body } for solid player collision
    this.tableGravityZones = new Map(); // zoneId -> { center: {x,z}, radius, gravity: number|null }
    this.globalGravity = -9.81;
    this.antiGravityOn = false;
    this.timeScale = 1.0; // 0 = paused, 0.35 = slow, 1.0 = normal, 2.0 = fast
    this.grabbedItem = null;
    this.accum = 0;
  }

  async init() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: this.globalGravity, z: 0 });
    this.buildRoomColliders();
  }

  buildRoomColliders() {
    // Floor (y = 0)
    this.addStaticBox(0, -0.25, 0, 12.5, 0.25, 9.5);
    // Ceiling (y = 5.5)
    this.addStaticBox(0, 5.75, 0, 12.5, 0.25, 9.5);
    // North, South, West, East walls
    this.addStaticBox(0, 2.75, -9.25, 12.5, 2.75, 0.25);
    this.addStaticBox(0, 2.75, 9.25, 12.5, 2.75, 0.25);
    this.addStaticBox(-12.25, 2.75, 0, 0.25, 2.75, 9.5);
    this.addStaticBox(12.25, 2.75, 0, 0.25, 2.75, 9.5);
  }

  addStaticBox(x, y, z, hx, hy, hz, stationId = null) {
    if (!this.world) return null;
    const rbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z);
    const body = this.world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setRestitution(0.35).setFriction(0.7);
    this.world.createCollider(colDesc, body);
    // Register obstacle for solid first-person player collision (exclude floor & ceiling)
    if (y >= 0 && y < 4.5 && hy > 0.2) {
      this.obstacleBoxes.push({ x, z, hx, hz, stationId, body, y });
    }
    return body;
  }

  updateStationObstacle(stationId, x, z) {
    for (const box of this.obstacleBoxes) {
      if (box.stationId === stationId) {
        box.x = x;
        box.z = z;
        box.body?.setTranslation({ x, y: box.y, z }, true);
      }
    }
  }

  resolvePlayerCollision(pos, radius = 0.44) {
    // Keep inside outer walls
    pos.x = Math.max(-11.4, Math.min(11.4, pos.x));
    pos.z = Math.max(-8.4, Math.min(8.4, pos.z));
    // Resolve AABB circle push-out against every solid lab table, wall, chamber & cabinet
    for (let iter = 0; iter < 2; iter++) {
      for (const b of this.obstacleBoxes) {
        const minX = b.x - b.hx - radius;
        const maxX = b.x + b.hx + radius;
        const minZ = b.z - b.hz - radius;
        const maxZ = b.z + b.hz + radius;
        if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
          const penLeft = pos.x - minX;
          const penRight = maxX - pos.x;
          const penTop = pos.z - minZ;
          const penBottom = maxZ - pos.z;
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) pos.x = minX;
          else if (minPen === penRight) pos.x = maxX;
          else if (minPen === penTop) pos.z = minZ;
          else pos.z = maxZ;
        }
      }
    }
  }

  addDynamicObject(mesh, opts = {}) {
    if (!this.world) return null;
    const {
      shape = 'box',
      halfExtents = { x: 0.12, y: 0.12, z: 0.12 },
      radius = 0.12,
      mass = 0.3,
      restitution = 0.45,
      magnetic = false,
      isMagnet = false,
      isDroplet = false,
      tableZone = null,
    } = opts;

    const p = mesh.position;
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y, p.z)
      .setLinearDamping(0.25)
      .setAngularDamping(0.35);
    const body = this.world.createRigidBody(rbDesc);

    let colDesc;
    if (shape === 'sphere') {
      colDesc = RAPIER.ColliderDesc.ball(radius);
    } else if (shape === 'cylinder') {
      colDesc = RAPIER.ColliderDesc.cylinder(halfExtents.y, radius);
    } else {
      colDesc = RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z);
    }
    colDesc.setMass(mass).setRestitution(restitution).setFriction(0.6);
    this.world.createCollider(colDesc, body);

    const record = {
      mesh,
      body,
      radius,
      homePos: { x: p.x, y: p.y, z: p.z },
      magnetic,
      isMagnet,
      isDroplet,
      tableZone,
    };
    mesh.userData.physicsRecord = record;
    this.dynamicBodies.push(record);
    return record;
  }

  removeDynamicObject(record) {
    if (!record || !this.world) return;
    this.world.removeRigidBody(record.body);
    this.dynamicBodies = this.dynamicBodies.filter(r => r !== record);
  }

  setGlobalGravity(yAccel, antiG = false) {
    this.globalGravity = yAccel;
    this.antiGravityOn = antiG;
    if (this.world) {
      this.world.gravity = { x: 0, y: antiG ? 0 : yAccel, z: 0 };
    }
    // Give objects a gentle upward drift impulse when anti-gravity activates
    if (antiG) {
      for (const item of this.dynamicBodies) {
        if (item === this.grabbedItem) continue;
        item.body.wakeUp();
        item.body.applyImpulse({
          x: (Math.random() - 0.5) * 0.08,
          y: 0.14 + Math.random() * 0.12,
          z: (Math.random() - 0.5) * 0.08,
        }, true);
        item.body.applyTorqueImpulse({
          x: (Math.random() - 0.5) * 0.015,
          y: (Math.random() - 0.5) * 0.015,
          z: (Math.random() - 0.5) * 0.015,
        }, true);
      }
    } else {
      for (const item of this.dynamicBodies) {
        item.body.wakeUp();
      }
    }
  }

  setTableGravity(zoneId, center, radius, gravityVal) {
    this.tableGravityZones.set(zoneId, { center, radius, gravity: gravityVal });
    for (const item of this.dynamicBodies) item.body.wakeUp();
  }

  clearTableGravity(zoneId) {
    this.tableGravityZones.delete(zoneId);
  }

  effectiveGravityAt(x, z) {
    for (const zone of this.tableGravityZones.values()) {
      const dx = x - zone.center.x;
      const dz = z - zone.center.z;
      if (dx * dx + dz * dz <= zone.radius * zone.radius && zone.gravity !== null) {
        return zone.gravity;
      }
    }
    return this.antiGravityOn ? 0 : this.globalGravity;
  }

  setTimeScale(scale) {
    this.timeScale = scale;
  }

  applyRadialBlast(origin, radius = 4.2, strength = 2.2) {
    for (const item of this.dynamicBodies) {
      if (item === this.grabbedItem) continue;
      const p = item.body.translation();
      const dx = p.x - origin.x;
      const dy = (p.y - origin.y) + 0.35;
      const dz = p.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.05 && dist < radius) {
        const falloff = (1 - dist / radius) * strength * item.body.mass();
        item.body.wakeUp();
        item.body.applyImpulse({
          x: (dx / dist) * falloff,
          y: Math.max(0.2, (dy / dist) * falloff * 0.7),
          z: (dz / dist) * falloff,
        }, true);
        item.body.applyTorqueImpulse({
          x: (Math.random() - 0.5) * 0.12,
          y: (Math.random() - 0.5) * 0.12,
          z: (Math.random() - 0.5) * 0.12,
        }, true);
      }
    }
  }

  grab(record) {
    if (!record) return;
    this.grabbedItem = record;
    record.body.wakeUp();
  }

  release(throwDir = null, speed = 4.5) {
    if (!this.grabbedItem) return;
    const item = this.grabbedItem;
    this.grabbedItem = null;
    if (throwDir) {
      item.body.setLinvel({
        x: throwDir.x * speed,
        y: throwDir.y * speed,
        z: throwDir.z * speed,
      }, true);
    }
  }

  resetAllObjects() {
    this.grabbedItem = null;
    for (const item of this.dynamicBodies) {
      const h = item.homePos;
      item.body.setTranslation({ x: h.x, y: h.y, z: h.z }, true);
      item.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      item.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      item.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }

  step(dt, holdTargetPos = null) {
    if (!this.world || this.timeScale === 0) return;

    const scaledDt = Math.min(dt, 0.05) * this.timeScale;

    // Move grabbed item smoothly toward holdTargetPos
    if (this.grabbedItem && holdTargetPos) {
      const pos = this.grabbedItem.body.translation();
      this.grabbedItem.body.setLinvel({
        x: (holdTargetPos.x - pos.x) * 14,
        y: (holdTargetPos.y - pos.y) * 14,
        z: (holdTargetPos.z - pos.z) * 14,
      }, true);
      this.grabbedItem.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Apply per-table local gravity offsets & magnetic attraction
    const magnets = this.dynamicBodies.filter(d => d.isMagnet);
    const activeGlobalY = this.antiGravityOn ? 0 : this.globalGravity;

    for (const item of this.dynamicBodies) {
      if (item === this.grabbedItem) continue;
      const p = item.body.translation();

      // Local table gravity override relative to world gravity
      const localG = this.effectiveGravityAt(p.x, p.z);
      if (Math.abs(localG - activeGlobalY) > 0.01) {
        const mass = item.body.mass();
        const deltaF = (localG - activeGlobalY) * mass;
        item.body.applyImpulse({ x: 0, y: deltaF * scaledDt, z: 0 }, true);
      }

      // Gentle float stabilization in zero-g so objects don't get stuck on ceiling
      if (Math.abs(localG) < 0.05 && p.y > 4.6) {
        item.body.applyImpulse({ x: 0, y: -0.05 * scaledDt, z: 0 }, true);
      }

      // Magnetic attraction (magnets attract magnetic metals within 2.4m)
      if (item.magnetic && !item.isMagnet) {
        for (const mag of magnets) {
          if (mag === item) continue;
          const mp = mag.body.translation();
          const dx = mp.x - p.x;
          const dy = mp.y - p.y;
          const dz = mp.z - p.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq > 0.04 && distSq < 5.76) {
            const dist = Math.sqrt(distSq);
            const strength = (1.6 / distSq) * item.body.mass() * scaledDt;
            item.body.applyImpulse({
              x: (dx / dist) * strength,
              y: (dy / dist) * strength,
              z: (dz / dist) * strength,
            }, true);
          }
        }
      }
    }

    this.world.timestep = scaledDt;
    this.world.step();

    // Sync Three.js meshes
    for (const item of this.dynamicBodies) {
      const t = item.body.translation();
      const r = item.body.rotation();
      item.mesh.position.set(t.x, t.y, t.z);
      item.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }
}
