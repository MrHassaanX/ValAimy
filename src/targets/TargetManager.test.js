import { Scene, PerspectiveCamera } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { HitDetection } from '../systems/HitDetection.js';
import { buildArena } from '../core/buildArena.js';
import { TargetManager } from './TargetManager.js';

describe('TargetManager', () => {
  it('exposes real, uniquely identified raycast targets and disposes their resources', () => {
    const scene = new Scene();
    const targetManager = new TargetManager({ scene });
    const center = targetManager.spawnTarget({ position: { x: 0, y: 1.72, z: -5 }, radius: 0.6 });
    const side = targetManager.spawnTarget({ position: { x: 2, y: 1.72, z: -8 } });
    const geometryDispose = vi.spyOn(center.children[0].geometry, 'dispose');
    const materialDispose = vi.spyOn(center.children[0].material, 'dispose');

    const camera = new PerspectiveCamera();
    camera.position.set(0, 1.72, 10.5);
    const hitDetection = new HitDetection({ camera, getTargets: () => targetManager.getTargetObjects() });
    expect(center.userData.isAimTarget).toBe(true);
    expect(side.userData.targetId).not.toBe(center.userData.targetId);
    expect(hitDetection.shoot().target).toBe(center);

    expect(targetManager.removeTarget(center.userData.targetId)).toBe(true);
    expect(targetManager.removeTarget(center.userData.targetId)).toBe(false);
    expect(hitDetection.shoot().hit).toBe(false);
    expect(geometryDispose).toHaveBeenCalledOnce();
    expect(materialDispose).toHaveBeenCalledOnce();
    targetManager.clear();
    expect(scene.children).toEqual([]);
  });

  it('spawns within the arena at different depths, with clearance and a bounded animation', () => {
    const scene = new Scene();
    const arena = buildArena(scene);
    const manager = new TargetManager({ scene, random: () => 0.5 });
    const first = manager.spawnTarget({ radius: 0.6, distance: 4 });
    const second = manager.spawnTarget({ size: 0.4, distance: 16 });
    expect(first.position.z).toBe(-4);
    expect(second.position.z).toBe(-16);
    expect(first.position.clone().setZ(0).distanceTo(second.position.clone().setZ(0))).toBeGreaterThan(1);
    expect(second.position.x).toBeGreaterThanOrEqual(-6);
    expect(second.position.y).toBeGreaterThan(0.4);
    expect(manager.spawnTarget({ radius: 3 })).toBeNull();
    expect(manager.spawnTarget({ distance: 22 })).toBeNull();
    const initialScale = first.scale.x;
    manager.update(0.2);
    expect(initialScale).toBeLessThan(1);
    expect(first.scale.x).toBe(1);
    manager.clear();
    expect(scene.children).toEqual([arena]);
  });
});
