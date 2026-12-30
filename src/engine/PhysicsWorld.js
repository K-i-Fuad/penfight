// Rapier 3D physics simulation wrapper for realistic wooden-desk pen fighting.
import RAPIER from '@dimforge/rapier3d-compat';
import { ARENA } from './ClassroomBuilder.js';

export class PhysicsWorld {
  constructor() {
    this.RAPIER = null;
    this.world = null;
    this.eventQueue = null;
    this.deskCollider = null;
    this.floorCollider = null;
    this.pens = new Map(); // id -> { body, collider, length, radius }
    this.colliderToPen = new Map(); // colliderHandle -> id
    this.onCollision = null;
    this.ready = false;
  }

  async init() {
    if (this.ready) return;
    await RAPIER.init();
    this.RAPIER = RAPIER;
    this.world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });
    this.eventQueue = new RAPIER.EventQueue(true);

    // Classroom floor at y = 0 so fallen pens bounce on the tiles
    const floorDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.05, 0);
    const floorBody = this.world.createRigidBody(floorDesc);
    this.floorCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(8, 0.05, 8).setFriction(0.75).setRestitution(0.28),
      floorBody
    );

    this.createDeskCollider(0.55, 0.14);
    this.ready = true;
  }

  createDeskCollider(friction = 0.55, restitution = 0.14) {
    if (this.deskCollider) {
      const parent = this.deskCollider.parent();
      this.world.removeCollider(this.deskCollider, false);
      if (parent) this.world.removeRigidBody(parent);
      this.deskCollider = null;
    }
    const { width, depth, thickness, topY } = ARENA;
    const deskDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, topY - thickness / 2, 0);
    const deskBody = this.world.createRigidBody(deskDesc);
    // Keep wooden tabletop bounce controlled & solid across all scenarios
    const dampedRestitution = Math.min(0.16, restitution * 0.5);
    this.deskCollider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, thickness / 2, depth / 2)
        .setFriction(friction)
        .setRestitution(dampedRestitution)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      deskBody
    );
  }

  removePen(id) {
    const entry = this.pens.get(id);
    if (!entry) return;
    this.colliderToPen.delete(entry.collider.handle);
    this.world.removeRigidBody(entry.body);
    this.pens.delete(id);
  }

  spawnPen(id, { position, yaw = 0, length = 0.45, radius = 0.016, stats }) {
    this.removePen(id);
    const R = this.RAPIER;

    const weightFactor = 0.72 + ((stats?.weight ?? 50) / 100) * 1.1; // 0.72 .. 1.82
    const stabFactor = (stats?.stability ?? 50) / 100; // 0 .. 1

    const rbDesc = R.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setLinearDamping(1.45 + stabFactor * 0.45)
      .setAngularDamping(3.1 + stabFactor * 1.2)
      .setCcdEnabled(true);

    const body = this.world.createRigidBody(rbDesc);

    // Slightly flattened cuboid profile gives authentic resting stability on a flat desk
    // while still rolling, spinning, bouncing gently, and tumbling over the edges!
    const colDesc = R.ColliderDesc.cuboid(length * 0.48, radius, radius * 1.15)
      .setDensity(1.4 * weightFactor)
      .setFriction(0.40 + stabFactor * 0.12)
      .setRestitution(Math.max(0.08, 0.16 - stabFactor * 0.06))
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
      .setContactForceEventThreshold(0.01);

    const collider = this.world.createCollider(colDesc, body);
    const entry = { body, collider, length, radius, mass: body.mass() };
    this.pens.set(id, entry);
    this.colliderToPen.set(collider.handle, id);
    return entry;
  }

  /**
   * Computes the exact rigid-body effective mass along unit direction `dir`
   * when an impulse is applied at `worldPoint`:
   *   1 / m_eff = (1 / m) + (r × dir)ᵀ · I_world⁻¹ · (r × dir)
   *
   * Uses the body's real mass, center of mass, orientation quaternion, and
   * principal inertia tensor from Rapier.
   */
  getEffectiveMassAtPoint(entry, dir, worldPoint) {
    const m = entry.body.mass();
    if (m <= 0) return 0;

    const invM = 1 / m;
    const com = entry.body.worldCom();
    const rx = worldPoint.x - com.x;
    const ry = worldPoint.y - com.y;
    const rz = worldPoint.z - com.z;

    // Lever-arm torque per unit impulse: u = r × dir
    const ux = ry * dir.z - rz * dir.y;
    const uy = rz * dir.x - rx * dir.z;
    const uz = rx * dir.y - ry * dir.x;

    // Transform u into the body's local principal-inertia frame via q⁻¹
    const q = entry.body.rotation();
    const qx = -q.x;
    const qy = -q.y;
    const qz = -q.z;
    const qw = q.w;
    // Rotate vector u by conjugate quaternion q⁻¹: t = 2 * (q_vec × u)
    const tx = 2 * (qy * uz - qz * uy);
    const ty = 2 * (qz * ux - qx * uz);
    const tz = 2 * (qx * uy - qy * ux);
    const lx = ux + qw * tx + (qy * tz - qz * ty);
    const ly = uy + qw * ty + (qz * tx - qx * tz);
    const lz = uz + qw * tz + (qx * ty - qy * tx);

    const invI = entry.body.principalInertia();
    const invIx = invI.x > 1e-10 ? 1 / invI.x : 0;
    const invIy = invI.y > 1e-10 ? 1 / invI.y : 0;
    const invIz = invI.z > 1e-10 ? 1 / invI.z : 0;

    const rotTerm = lx * lx * invIx + ly * ly * invIy + lz * lz * invIz;
    return 1 / (invM + rotTerm);
  }

  /**
   * Apply a physically accurate rigid-body flick impulse at `worldPoint`.
   * For a given target contact-point velocity `targetSpeed` along unit `dirUnit`:
   *   J = m_eff * targetSpeed * dirUnit
   *   Δv = J / m
   *   Δω = I⁻¹ (r × J)
   *
   * This guarantees:
   * - Center hit (r = 0): pure linear translation, zero yaw spin.
   * - Off-center hit (r ≠ 0): lower CoM translation and naturally increasing
   *   rotational pivot around the center of mass (τ = r × F).
   * - Endpoint hit: struck endpoint moves fastest while opposite endpoint
   *   swings naturally backward around the CoM.
   */
  applyFlickAtPoint(id, dirUnit, targetSpeed, worldPoint = null) {
    const entry = this.pens.get(id);
    if (!entry) return null;
    entry.body.wakeUp();

    const len = Math.hypot(dirUnit.x, dirUnit.y, dirUnit.z) || 1;
    const dir = { x: dirUnit.x / len, y: dirUnit.y / len, z: dirUnit.z / len };
    const com = entry.body.worldCom();

    // Project contact point onto the CoM's horizontal plane (y = com.y)
    // so the flick applies pure horizontal impulse & clean yaw torque without
    // jamming the pen nose downward into the wooden desk.
    const contact = worldPoint
      ? { x: worldPoint.x, y: com.y, z: worldPoint.z }
      : { x: com.x, y: com.y, z: com.z };

    const effMass = this.getEffectiveMassAtPoint(entry, dir, contact);
    const jMag = effMass * targetSpeed;
    const impulseVec = {
      x: dir.x * jMag,
      y: dir.y * jMag,
      z: dir.z * jMag,
    };

    entry.body.applyImpulseAtPoint(impulseVec, contact, true);

    return {
      effectiveMass: effMass,
      impulseMag: jMag,
      contact,
      linvel: entry.body.linvel(),
      angvel: entry.body.angvel(),
    };
  }

  applyFlick(id, impulseVec, worldPoint = null) {
    const entry = this.pens.get(id);
    if (!entry) return;
    entry.body.wakeUp();
    if (worldPoint) {
      entry.body.applyImpulseAtPoint(impulseVec, worldPoint, true);
    } else {
      entry.body.applyImpulse(impulseVec, true);
    }
  }

  getPenTransform(id) {
    const entry = this.pens.get(id);
    if (!entry) return null;
    const t = entry.body.translation();
    const r = entry.body.rotation();
    const v = entry.body.linvel();
    const av = entry.body.angvel();
    const speed = Math.hypot(v.x, v.y, v.z);
    const angSpeed = Math.hypot(av.x, av.y, av.z);
    return {
      position: { x: t.x, y: t.y, z: t.z },
      quaternion: { x: r.x, y: r.y, z: r.z, w: r.w },
      linvel: { x: v.x, y: v.y, z: v.z },
      angvel: { x: av.x, y: av.y, z: av.z },
      speed,
      angSpeed,
    };
  }

  isPenOnDesk(id) {
    const entry = this.pens.get(id);
    if (!entry) return false;
    const t = entry.body.translation();
    const halfW = ARENA.width / 2 + 0.09;
    const halfD = ARENA.depth / 2 + 0.09;
    return t.y > ARENA.topY - 0.14 && Math.abs(t.x) <= halfW && Math.abs(t.z) <= halfD;
  }

  isPenFallen(id) {
    const entry = this.pens.get(id);
    if (!entry) return true;
    const t = entry.body.translation();
    return t.y < ARENA.topY - 0.18;
  }

  areAllPensSettled(speedThreshold = 0.045, angThreshold = 0.18) {
    for (const entry of this.pens.values()) {
      const t = entry.body.translation();
      // If it already fell to the floor and is nearly resting, consider it settled
      if (t.y < ARENA.topY - 0.25) {
        const v = entry.body.linvel();
        if (Math.hypot(v.x, v.y, v.z) > 0.25) return false;
        continue;
      }
      const v = entry.body.linvel();
      const av = entry.body.angvel();
      if (Math.hypot(v.x, v.y, v.z) > speedThreshold || Math.hypot(av.x, av.y, av.z) > angThreshold) {
        return false;
      }
    }
    return true;
  }

  step(dt) {
    if (!this.ready) return;
    const clampedDt = Math.min(dt, 1 / 30);
    // 2 physics substeps per frame gives cleaner contact points, accurate
    // rigid-body angular momentum transfer, and prevents fast-pen tunneling.
    const substeps = 2;
    this.world.timestep = clampedDt / substeps;

    for (let s = 0; s < substeps; s++) {
      this.world.step(this.eventQueue);

      if (this.onCollision) {
        this.eventQueue.drainCollisionEvents((h1, h2, started) => {
          if (!started) return;
          const p1 = this.colliderToPen.get(h1);
          const p2 = this.colliderToPen.get(h2);
          if (p1 && p2) {
            const e1 = this.pens.get(p1);
            const e2 = this.pens.get(p2);
            const v1 = e1.body.linvel();
            const v2 = e2.body.linvel();
            const relSpeed = Math.hypot(v1.x - v2.x, v1.y - v2.y, v1.z - v2.z);
            const t1 = e1.body.translation();
            const t2 = e2.body.translation();
            this.onCollision({
              type: 'pen_clash',
              strength: Math.min(1, relSpeed / 2.2),
              position: { x: (t1.x + t2.x) / 2, y: (t1.y + t2.y) / 2, z: (t1.z + t2.z) / 2 },
            });
          } else if (p1 || p2) {
            const pid = p1 || p2;
            const e = this.pens.get(pid);
            const v = e.body.linvel();
            const speed = Math.hypot(v.x, v.y, v.z);
            if (speed > 0.35) {
              const t = e.body.translation();
              this.onCollision({
                type: 'wood_hit',
                strength: Math.min(1, speed / 2.6),
                position: { x: t.x, y: t.y, z: t.z },
              });
            }
          }
        });
      } else {
        this.eventQueue.drainCollisionEvents(() => {});
      }
    }
  }
}
