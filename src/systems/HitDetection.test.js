import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HitDetection } from './HitDetection.js';

describe('HitDetection', () => {
  it('raycasts from the camera through supplied aim targets and returns the nearest hit', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 100);
    scene.add(camera);
    const target = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 16), new THREE.MeshBasicMaterial());
    target.position.z = -5;
    target.userData.isAimTarget = true;
    target.userData.targetId = 'target-a';
    scene.add(target);
    const detection = new HitDetection({ camera, getTargets: () => [target], random: () => 0 });

    const result = detection.shoot(0);

    expect(result.hit).toBe(true);
    expect(result.targetId).toBe('target-a');
    expect(result.point.z).toBeCloseTo(-4);
  });

  it('returns a finite miss endpoint and ignores objects that are not marked targets', () => {
    const camera = new THREE.PerspectiveCamera();
    const distractor = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());
    distractor.position.z = -5;
    const detection = new HitDetection({ camera, getTargets: () => [distractor], maxDistance: 40, random: () => 0 });

    const result = detection.shoot(0);

    expect(result.hit).toBe(false);
    expect(result.targetId).toBeNull();
    expect(result.point.z).toBeCloseTo(-40);
  });
});
