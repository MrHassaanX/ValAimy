import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { TargetManager } from '../targets/TargetManager.js';
import { WeaponController } from '../weapons/WeaponController.js';
import { TrainingModeManager } from './TrainingModeManager.js';

const CENTER = { x: 0, y: 1.72, z: -6 };

function setup() {
  const scene = new Scene();
  const targetManager = new TargetManager({ scene });
  const events = [];
  const manager = new TrainingModeManager({ targetManager, onEvent: (event) => events.push(event) });
  return { scene, manager, targetManager, events };
}

describe('TrainingModeManager', () => {
  it('runs unlimited stationary practice and restores the selected target count after a hit', () => {
    const { manager, targetManager, events } = setup();
    expect(manager.start('practice', { spawnCount: 4, size: 0.6 })).toMatchObject({
      active: true, remainingMs: null, targetCount: 4,
    });
    const [target] = targetManager.getTargetObjects();
    const position = target.position.clone();
    manager.update(120);
    expect(target.position).toEqual(position);
    expect(target.children[0].geometry.parameters.radiusTop).toBe(0.6);
    expect(manager.onTargetHit(target.userData.targetId)).toMatchObject({
      hit: true, reactionMs: 120000, targetDestroyed: true,
    });
    expect(manager.onTargetHit(target.userData.targetId)).toBeNull();
    expect(target.parent).toBeNull();
    expect(manager.getState().targetCount).toBe(4);
    expect(events.map((event) => event.type)).toContain('target-hit');
    expect(manager.stop()).toMatchObject({ active: false, targetCount: 0 });
  });

  it.each([30, 60])('runs a %s-second flick challenge, respawns and completes once', (durationSeconds) => {
    const { manager, events, targetManager } = setup();
    manager.start('flick', { durationSeconds, spawnCount: 2 });
    const [first] = targetManager.getTargetObjects();
    manager.update(0.24);
    const shot = manager.onShot({ hit: true, targetId: first.userData.targetId });
    expect(shot.reactionMs).toBeCloseTo(240);
    expect(targetManager.getTargetObjects()).toHaveLength(2);
    expect(targetManager.getTargetObjects()).not.toContain(first);

    manager.update(durationSeconds - 0.74);
    expect(manager.getState().remainingMs).toBeCloseTo(500);
    manager.update(1);
    manager.update(10);
    manager.stop();
    expect(manager.getState()).toMatchObject({
      status: 'completed', remainingMs: 0, elapsedMs: durationSeconds * 1000, targetCount: 0,
    });
    expect(events.filter(({ type }) => type === 'mode-completed')).toEqual([
      expect.objectContaining({ reason: 'timer' }),
    ]);
    expect(events.filter(({ type }) => type === 'timer').map(({ remainingSeconds }) => remainingSeconds))
      .toEqual([durationSeconds, 1, 0]);
  });

  it('moves tracking targets smoothly at selectable speeds and keeps the same target alive', () => {
    const { manager, targetManager } = setup();
    manager.start('tracking', { speed: 'slow' });
    const [slow] = targetManager.getTargetObjects();
    manager.update(0.5);
    const slowX = slow.position.x;
    const shot = { hit: true, targetId: slow.userData.targetId };
    expect(manager.onShot(shot)).toMatchObject({ reactionMs: 500, targetDestroyed: false });
    expect(manager.onShot(shot).reactionMs).toBeNull();
    expect(targetManager.getTargetObjects()).toEqual([slow]);
    manager.start('tracking', { speed: 'fast' });
    const [fast] = targetManager.getTargetObjects();
    manager.update(0.5);
    expect(slow.parent).toBeNull();
    expect(fast.position.x).toBeGreaterThan(slowX);
    expect(fast.position.x).toBeLessThan(3);
  });

  it('accepts real WeaponController shots and collects spray marks on a persistent board', () => {
    const { scene, manager, targetManager, events } = setup();
    manager.start('spray', { position: CENTER });
    const [board] = targetManager.getTargetObjects();
    const markers = board.children.find((child) => child.isPoints);
    const dispose = vi.spyOn(markers.geometry, 'dispose');
    const camera = new PerspectiveCamera();
    camera.position.set(0, CENTER.y, 10.5);
    const weapon = new WeaponController({
      camera, scene, random: () => 0,
      getTargets: () => targetManager.getTargetObjects(),
      onShot: (shot) => manager.onShot(shot),
    });

    manager.update(0.2);
    expect(weapon.fireShot()).toBe(true);
    camera.position.x = 0.24;
    expect(weapon.fireShot()).toBe(true);
    camera.position.x = 8;
    expect(weapon.fireShot()).toBe(true);
    expect(targetManager.getTargetObjects()).toEqual([board]);
    const { sprayImpacts } = manager.getState();
    expect(sprayImpacts).toHaveLength(2);
    expect(sprayImpacts[1].surfaceX).toBeCloseTo(0.24);
    expect(events.filter(({ type }) => type === 'spray-impact')).toHaveLength(2);
    expect(markers.geometry.drawRange.count).toBe(2);
    manager.stop();
    expect(dispose).toHaveBeenCalledOnce();
    expect(manager.getState().sprayImpacts).toEqual(sprayImpacts);
    weapon.dispose();
  });

  it.each([2, 5])('recognizes %s-shot bursts and holds replacements until accuracy can reset', (burstSize) => {
    const { manager, targetManager, events } = setup();
    manager.start('burst', { burstSize, recoveryMs: 500, position: CENTER });
    const [target] = targetManager.getTargetObjects();
    manager.onShot({ hit: true, targetId: target.userData.targetId, point: new Vector3() });
    expect(targetManager.getTargetObjects()).toEqual([target]);

    let lastShot;
    for (let shot = 1; shot < burstSize; shot += 1) {
      manager.update(0.1);
      lastShot = manager.onShot({ hit: false });
    }
    expect(lastShot).toMatchObject({ hit: false, targetDestroyed: true });
    expect(manager.getState()).toMatchObject({ completedBursts: 1, targetCount: 0 });
    manager.update(0.25);
    manager.onShot({ hit: false });
    manager.update(0.25);
    expect(manager.getState().targetCount).toBe(0);
    manager.update(0.25);
    expect(manager.getState()).toMatchObject({ targetCount: 1, recoveryRemainingMs: 0 });
    expect(events).toContainEqual(expect.objectContaining({
      type: 'burst-ended', completed: true, shots: burstSize, hits: 1,
    }));
  });

  it('treats a pause mid-burst as an incomplete sequence', () => {
    const { manager, events } = setup();
    manager.start('burst', { burstSize: 3, maxShotGapMs: 200 });
    manager.onShot({ hit: false });
    manager.update(0.25);
    expect(manager.getState()).toMatchObject({ completedBursts: 0, shotsInBurst: 0, targetCount: 1 });
    expect(events).toContainEqual(expect.objectContaining({
      type: 'burst-ended', completed: false, shots: 1,
    }));
  });
});
