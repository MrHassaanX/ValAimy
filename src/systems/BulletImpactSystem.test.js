import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BulletImpactSystem } from './BulletImpactSystem.js';

describe('BulletImpactSystem', () => {
  it('adds an impact mark to the scene and removes it after its lifetime', () => {
    const scene = new THREE.Scene();
    const system = new BulletImpactSystem({ scene, lifetime: 0.5 });
    const marker = system.addImpact(new THREE.Vector3(1, 2, -3), { hit: true, targetId: 'dummy' });

    expect(scene.children).toContain(marker);
    expect(marker.userData.targetId).toBe('dummy');
    system.update(0.6);
    expect(scene.children).not.toContain(marker);
    expect(system.impacts.size).toBe(0);
    system.dispose();
  });
});
