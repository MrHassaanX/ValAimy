import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { WeaponController } from './WeaponController.js';

function makeTarget(id = 'center') {
  const target = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());
  target.position.z = -5;
  target.userData.isAimTarget = true;
  target.userData.targetId = id;
  return target;
}

describe('WeaponController', () => {
  it('selects all weapon profiles and keeps each weapon ammunition state', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    scene.add(camera, makeTarget());
    const controller = new WeaponController({ camera, scene, getTargets: () => scene.children.filter((object) => object.userData.isAimTarget) });

    for (const id of ['vandal', 'phantom', 'sheriff', 'guardian', 'operator']) {
      expect(controller.selectWeapon(id)).toBe(true);
      expect(controller.getState().weaponId).toBe(id);
    }
    expect(controller.selectWeapon('missing')).toBe(false);
    controller.selectWeapon('vandal');
    controller.setTrigger(true);
    controller.update(0.01);
    controller.setTrigger(false);
    expect(controller.getState().magazine).toBe(24);
    controller.selectWeapon('guardian');
    controller.selectWeapon('vandal');
    expect(controller.getState().magazine).toBe(24);
    controller.dispose();
  });

  it('handles semi-automatic firing, callbacks, and hit coordinates', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    scene.add(camera, makeTarget('practice-1'));
    const shots = [];
    const ammoChanges = [];
    const controller = new WeaponController({
      camera,
      scene,
      getTargets: () => scene.children.filter((object) => object.userData.isAimTarget),
      onShot: (shot) => shots.push(shot),
      onAmmoChange: (state) => ammoChanges.push(state),
      random: () => 0.5,
    });
    controller.selectWeapon('sheriff');
    controller.setTrigger(true);
    controller.update(0.01);
    controller.update(0.3);

    expect(shots).toHaveLength(1);
    expect(shots[0]).toMatchObject({ weaponId: 'sheriff', hit: true, targetId: 'practice-1', shotIndex: 1 });
    expect(shots[0].point.z).toBeCloseTo(-4);
    expect(controller.getState().magazine).toBe(5);
    expect(ammoChanges.at(-1).magazine).toBe(5);
    controller.dispose();
  });

  it('enforces automatic fire rate, reloads ammunition, and blocks shots during reload', () => {
    const camera = new THREE.PerspectiveCamera();
    const shots = [];
    const controller = new WeaponController({ camera, onShot: (shot) => shots.push(shot), random: () => 0.5 });
    controller.selectWeapon('phantom');
    controller.setTrigger(true);
    controller.update(0.01);
    controller.update(0.04);
    expect(shots).toHaveLength(1);
    controller.update(0.05);
    expect(shots).toHaveLength(2);
    controller.setTrigger(false);

    const beforeReload = controller.getState().magazine;
    controller.handleKeyDown({ repeat: false, code: 'KeyR', preventDefault() {} });
    expect(controller.getState().isReloading).toBe(true);
    expect(controller.setTrigger(true)).toBe(false);
    controller.update(2.49);
    expect(controller.getState().isReloading).toBe(true);
    controller.update(0.02);
    expect(controller.getState().isReloading).toBe(false);
    expect(controller.getState().magazine).toBe(30);
    expect(controller.getState().reserveAmmunition).toBe(90 - (30 - beforeReload));
    controller.dispose();
  });

  it('applies weapon ADS FOV and movement spread penalties, then restores the base FOV', () => {
    const camera = new THREE.PerspectiveCamera(80, 1, 0.1, 100);
    const playerController = { velocityX: 1, velocityZ: 0, keys: new Set() };
    const controller = new WeaponController({ camera, playerController });
    controller.selectWeapon('guardian');
    const movingSpread = controller.calculateSpread();
    expect(movingSpread).toBeGreaterThan(controller.getState().spread);
    controller.handleMouseDown({ button: 2, preventDefault() {} });
    expect(controller.getState().isAiming).toBe(true);
    expect(camera.fov).toBe(48);
    expect(controller.calculateSpread()).toBeLessThan(movingSpread);
    controller.handleMouseUp({ button: 2 });
    expect(camera.fov).toBe(80);
    controller.selectWeapon('sheriff');
    expect(controller.setAiming(true)).toBe(false);
    expect(camera.fov).toBe(80);
    controller.dispose();
  });
});
