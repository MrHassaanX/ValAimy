import { describe, expect, it } from 'vitest';
import { RecoilSimulator } from './RecoilSimulator.js';
import { getWeaponProfile } from './weaponRegistry.js';

describe('RecoilSimulator', () => {
  it('applies weapon-specific per-shot patterns and grows recoil during a burst', () => {
    const applied = [];
    const simulator = new RecoilSimulator({
      profile: getWeaponProfile('vandal'),
      playerController: { applyRecoil: (value) => applied.push(value) },
      random: () => 0.5,
    });

    const first = simulator.applyShot({ shotIndex: 1 });
    const second = simulator.applyShot({ shotIndex: 2 });
    const third = simulator.applyShot({ shotIndex: 3 });

    expect(first.pitch).toBeGreaterThan(0);
    expect(second.pitch).toBeGreaterThan(first.pitch);
    expect(first.yaw).not.toBe(second.yaw);
    expect(third.shotIndex).toBe(3);
    expect(applied).toHaveLength(3);
  });

  it('recovers applied camera kick over time and clears it when switching weapons', () => {
    const applied = [];
    const simulator = new RecoilSimulator({
      profile: getWeaponProfile('operator'),
      playerController: { applyRecoil: (value) => applied.push(value) },
      random: () => 0.5,
    });
    const shot = simulator.applyShot({ shotIndex: 1 });

    simulator.update(0.25);
    expect(applied.at(-1).pitch).toBeLessThan(0);
    expect(Math.abs(simulator.appliedPitch)).toBeLessThan(shot.pitch);
    simulator.setProfile(getWeaponProfile('phantom'));
    expect(simulator.appliedPitch).toBe(0);
    expect(simulator.shotsFired).toBe(0);
  });
});
