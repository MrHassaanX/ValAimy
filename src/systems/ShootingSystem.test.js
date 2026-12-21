import { describe, expect, it } from 'vitest';
import { ShootingSystem } from './ShootingSystem.js';
import { getWeaponProfile } from '../weapons/weaponRegistry.js';

describe('ShootingSystem', () => {
  it('repeats automatic fire at the configured fire rate while held', () => {
    let shots = 0;
    const system = new ShootingSystem({ onFire: () => { shots += 1; return true; } });
    system.setWeapon(getWeaponProfile('phantom'));
    system.setTrigger(true);

    system.update(0.01);
    expect(shots).toBe(1);
    system.update(0.04);
    expect(shots).toBe(1);
    system.update(0.05);
    expect(shots).toBe(2);
    system.setTrigger(false);
    system.update(1);
    expect(shots).toBe(2);
  });

  it('fires one semi-automatic shot per trigger press and respects cooldown', () => {
    let shots = 0;
    const system = new ShootingSystem({ onFire: () => { shots += 1; return true; } });
    system.setWeapon(getWeaponProfile('guardian'));
    system.setTrigger(true);
    system.update(0.01);
    system.update(1);
    expect(shots).toBe(1);

    system.setTrigger(false);
    system.setTrigger(true);
    system.update(0.01);
    expect(shots).toBe(2);
  });
});
