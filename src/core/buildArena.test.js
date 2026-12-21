import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildArena } from './buildArena.js';

describe('buildArena', () => {
  it('adds a finite procedural indoor range to the scene', () => {
    const scene = new THREE.Scene();
    const arena = buildArena(scene);
    const meshes = [];

    arena.traverse((object) => {
      if (object.isMesh) meshes.push(object);
    });

    expect(scene.children).toContain(arena);
    expect(arena.name).toContain('training bay');
    expect(meshes.length).toBeGreaterThan(40);
    expect(meshes.every((mesh) => mesh.position.toArray().every(Number.isFinite))).toBe(true);
    expect(arena.getObjectByName('firing line')).toBeTruthy();
    expect(arena.getObjectByName('sloped backstop')).toBeTruthy();
    expect(arena.getObjectByName('range ambient fill')).toBeTruthy();
  });
});
