import { Vector3 } from 'three';
import { Target } from './Target.js';

// Clear space between the entrance at z = 10.5 and the backboards near z = -19.5.
const SPAWN_AREA = { minX: -6, maxX: 6, minY: 0.55, maxY: 4.55, minDepth: 3, maxDepth: 18 };
const CLEARANCE = 0.18;
const randomBetween = (min, max, random) => min + (max - min) * random();
const nonNegative = (value, fallback) => Number.isFinite(value) && value >= 0 ? value : fallback;

export class TargetManager {
  constructor({ scene, random = Math.random } = {}) {
    if (!scene?.isScene) throw new TypeError('TargetManager requires a Three.js scene.');
    this.scene = scene;
    this.random = random;
    this.targets = new Map();
  }

  // size (or radius) is a world-unit radius. distance is depth along -Z.
  // An explicit world position overrides random placement.
  spawnTarget({ size = 0.45, radius = size, distance, position, movement, color } = {}) {
    if (!Number.isFinite(radius) || radius <= 0) return null;

    const location = position
      ? this.resolvePosition(position, radius)
      : this.findSpawnPosition(radius, distance);
    if (!location) return null;

    const path = movement ? this.resolveMovement(location, radius, movement) : null;
    const target = new Target({ position: location, radius, movement: path, color });
    this.targets.set(target.id, target);
    this.scene.add(target.object);
    return target.object;
  }

  removeTarget(id) {
    const target = this.targets.get(id);
    if (!target) return false;
    this.targets.delete(id);
    target.dispose();
    return true;
  }

  getTargetObjects() {
    return Array.from(this.targets.values(), (target) => target.object);
  }

  flashTarget(id) {
    this.targets.get(id)?.flashHit();
  }

  update(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    for (const target of this.targets.values()) target.update(delta);
  }

  clear() {
    for (const id of this.targets.keys()) this.removeTarget(id);
  }

  resolvePosition({ x, y, z }, radius) {
    if (![x, y, z].every(Number.isFinite) || !this.hasSpace(x, y, radius)) return null;
    return new Vector3(x, y, z);
  }

  findSpawnPosition(radius, distance) {
    const minX = SPAWN_AREA.minX + radius;
    const maxX = SPAWN_AREA.maxX - radius;
    const minY = SPAWN_AREA.minY + radius;
    const maxY = SPAWN_AREA.maxY - radius;
    if (minX > maxX || minY > maxY) return null;
    if (distance !== undefined
      && (!Number.isFinite(distance) || distance < SPAWN_AREA.minDepth || distance > SPAWN_AREA.maxDepth)) return null;

    const depth = distance ?? randomBetween(SPAWN_AREA.minDepth, SPAWN_AREA.maxDepth, this.random);
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const x = randomBetween(minX, maxX, this.random);
      const y = randomBetween(minY, maxY, this.random);
      if (this.hasSpace(x, y, radius)) return new Vector3(x, y, -depth);
    }

    // Check a grid before giving up when random candidates are crowded.
    const spacing = Math.max(0.25, radius);
    for (let y = minY; y <= maxY; y += spacing) {
      for (let x = minX; x <= maxX; x += spacing) {
        if (this.hasSpace(x, y, radius)) return new Vector3(x, y, -depth);
      }
    }
    return null;
  }

  hasSpace(x, y, radius) {
    for (const target of this.targets.values()) {
      const gap = radius + target.radius + CLEARANCE;
      if (Math.hypot(x - target.object.position.x, y - target.object.position.y) < gap) return false;
    }
    return true;
  }

  resolveMovement({ x, y }, radius, { speed, xAmplitude, yAmplitude }) {
    const xRoom = Math.max(0, Math.min(x - SPAWN_AREA.minX, SPAWN_AREA.maxX - x) - radius);
    const yRoom = Math.max(0, Math.min(y - SPAWN_AREA.minY, SPAWN_AREA.maxY - y) - radius);
    return {
      speed: nonNegative(speed, 1.25),
      xAmplitude: Math.min(xRoom, nonNegative(xAmplitude, 2.4)),
      yAmplitude: Math.min(yRoom, nonNegative(yAmplitude, 0.6)),
    };
  }
}
