import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PlayerController } from './PlayerController.js';

describe('PlayerController', () => {
  it('stores pointer sensitivity and updates it on demand', () => {
    const controller = new PlayerController({ camera: new THREE.PerspectiveCamera() });

    expect(controller.sensitivity).toBe(0.002);
    expect(controller.setSensitivity(0.006)).toBe(0.006);
    expect(() => controller.setSensitivity(0)).toThrow(RangeError);

    controller.dispose();
  });

  it('applies recoil to its internal pitch and yaw angles', () => {
    const camera = new THREE.PerspectiveCamera();
    const controller = new PlayerController({ camera });

    controller.applyRecoil({ pitch: 0.08, yaw: -0.03 });

    expect(camera.rotation.x).toBeCloseTo(0.08);
    expect(camera.rotation.y).toBeCloseTo(-0.03);

    controller.dispose();
  });

  it('uses captured pointer movement for drag aim and clears drag input on pause', () => {
    const camera = new THREE.PerspectiveCamera();
    const controller = new PlayerController({ camera });
    controller.setDragAim(true);
    controller.handlePointerDown({ button: 1, clientX: 100, clientY: 80, preventDefault() {} });
    controller.handlePointerMove({ buttons: 4, clientX: 124, clientY: 66 });
    expect(camera.rotation.y).toBeCloseTo(-0.048);
    expect(camera.rotation.x).toBeCloseTo(0.028);

    controller.setDragAim(false);
    controller.handlePointerMove({ buttons: 4, clientX: 130, clientY: 65 });
    expect(camera.rotation.y).toBeCloseTo(-0.048);
    controller.dispose();
  });

  it('ignores invalid recoil values without changing the camera', () => {
    const camera = new THREE.PerspectiveCamera();
    const controller = new PlayerController({ camera });

    controller.applyRecoil({ pitch: Number.NaN, yaw: 1 });

    expect(camera.rotation.x).toBe(0);
    expect(camera.rotation.y).toBe(0);

    controller.dispose();
  });
});
