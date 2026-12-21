import { describe, expect, it } from 'vitest';
import { getWeaponProfile, listWeaponProfiles, WEAPON_PROFILES } from './weaponRegistry.js';

describe('weapon profiles', () => {
  it('exposes five complete, immutable weapon configurations', () => {
    expect(listWeaponProfiles()).toHaveLength(5);
    expect(Object.isFrozen(WEAPON_PROFILES)).toBe(true);

    for (const profile of listWeaponProfiles()) {
      expect(profile).toMatchObject({
        id: expect.any(String),
        displayName: expect.any(String),
        category: expect.any(String),
        fireMode: expect.stringMatching(/^(automatic|semi-automatic)$/),
        fireRate: expect.any(Number),
        magazineCapacity: expect.any(Number),
        reserveAmmunition: expect.any(Number),
        reloadDuration: expect.any(Number),
        verticalRecoil: expect.any(Number),
        horizontalRecoil: expect.any(Number),
        recoilRecoverySpeed: expect.any(Number),
        baseBulletSpread: expect.any(Number),
        maximumSpread: expect.any(Number),
        movingAccuracyMultiplier: expect.any(Number),
        ads: expect.any(Object),
      });
      expect(Object.isFrozen(profile.recoilPattern)).toBe(true);
      expect(Object.isFrozen(profile.recoilPattern[0])).toBe(true);
      expect(Object.isFrozen(profile.ads)).toBe(true);
      expect(profile.maximumSpread).toBeGreaterThanOrEqual(profile.baseBulletSpread);
    }
  });

  it('looks profiles up by ID or display name without exposing mutable copies', () => {
    expect(getWeaponProfile('VANDAL')).toBe(WEAPON_PROFILES.vandal);
    expect(getWeaponProfile('Guardian')).toBe(WEAPON_PROFILES.guardian);
    expect(getWeaponProfile('unknown')).toBeUndefined();
    expect(listWeaponProfiles()[0]).toBe(WEAPON_PROFILES.vandal);
  });
});
