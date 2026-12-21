// These are configurable training approximations, not Riot's internal weapon simulation.
// Spread and recoil angles are in radians; reloadDuration is in seconds.
const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
};

export const WEAPON_PROFILES = deepFreeze({
  vandal: {
    id: 'vandal',
    displayName: 'Vandal',
    category: 'rifle',
    fireMode: 'automatic',
    fireRate: 600,
    magazineCapacity: 25,
    reserveAmmunition: 75,
    reloadDuration: 2.5,
    recoilPattern: [
      { horizontal: 0, vertical: 1 },
      { horizontal: -0.18, vertical: 1.08 },
      { horizontal: 0.22, vertical: 1.14 },
      { horizontal: -0.42, vertical: 1.2 },
      { horizontal: 0.5, vertical: 1.26 },
      { horizontal: -0.65, vertical: 1.32 },
      { horizontal: 0.78, vertical: 1.38 },
    ],
    verticalRecoil: 0.012,
    horizontalRecoil: 0.0055,
    recoilRecoverySpeed: 7.2,
    recoilBuildup: 0.075,
    baseBulletSpread: 0.0012,
    maximumSpread: 0.034,
    spreadPerShot: 0.0042,
    spreadRecoverySpeed: 0.045,
    movingAccuracyMultiplier: 0.42,
    ads: {
      enabled: true,
      fov: 57.6,
      zoom: 1.25,
      spreadMultiplier: 0.72,
      movementAccuracyMultiplier: 0.58,
      recoilMultiplier: 0.88,
    },
  },
  phantom: {
    id: 'phantom',
    displayName: 'Phantom',
    category: 'rifle',
    fireMode: 'automatic',
    fireRate: 660,
    magazineCapacity: 30,
    reserveAmmunition: 90,
    reloadDuration: 2.5,
    recoilPattern: [
      { horizontal: 0, vertical: 1 },
      { horizontal: 0.12, vertical: 1.04 },
      { horizontal: -0.16, vertical: 1.1 },
      { horizontal: 0.28, vertical: 1.13 },
      { horizontal: -0.34, vertical: 1.18 },
      { horizontal: 0.42, vertical: 1.2 },
      { horizontal: -0.48, vertical: 1.24 },
    ],
    verticalRecoil: 0.0105,
    horizontalRecoil: 0.0042,
    recoilRecoverySpeed: 8.4,
    recoilBuildup: 0.06,
    baseBulletSpread: 0.001,
    maximumSpread: 0.03,
    spreadPerShot: 0.0036,
    spreadRecoverySpeed: 0.052,
    movingAccuracyMultiplier: 0.48,
    ads: {
      enabled: true,
      fov: 57.6,
      zoom: 1.25,
      spreadMultiplier: 0.7,
      movementAccuracyMultiplier: 0.62,
      recoilMultiplier: 0.86,
    },
  },
  sheriff: {
    id: 'sheriff',
    displayName: 'Sheriff',
    category: 'sidearm',
    fireMode: 'semi-automatic',
    fireRate: 240,
    magazineCapacity: 6,
    reserveAmmunition: 24,
    reloadDuration: 2.25,
    recoilPattern: [
      { horizontal: 0, vertical: 1 },
      { horizontal: -0.3, vertical: 1.05 },
      { horizontal: 0.36, vertical: 1.1 },
      { horizontal: -0.42, vertical: 1.15 },
    ],
    verticalRecoil: 0.022,
    horizontalRecoil: 0.007,
    recoilRecoverySpeed: 6.8,
    recoilBuildup: 0.045,
    baseBulletSpread: 0.001,
    maximumSpread: 0.026,
    spreadPerShot: 0.005,
    spreadRecoverySpeed: 0.068,
    movingAccuracyMultiplier: 0.36,
    ads: {
      enabled: false,
      fov: 72,
      zoom: 1,
      spreadMultiplier: 1,
      movementAccuracyMultiplier: 1,
      recoilMultiplier: 1,
    },
  },
  guardian: {
    id: 'guardian',
    displayName: 'Guardian',
    category: 'rifle',
    fireMode: 'semi-automatic',
    fireRate: 400,
    magazineCapacity: 12,
    reserveAmmunition: 36,
    reloadDuration: 2.25,
    recoilPattern: [
      { horizontal: 0, vertical: 1 },
      { horizontal: -0.14, vertical: 1.07 },
      { horizontal: 0.2, vertical: 1.12 },
      { horizontal: -0.26, vertical: 1.16 },
    ],
    verticalRecoil: 0.014,
    horizontalRecoil: 0.0035,
    recoilRecoverySpeed: 9.2,
    recoilBuildup: 0.04,
    baseBulletSpread: 0.00075,
    maximumSpread: 0.022,
    spreadPerShot: 0.004,
    spreadRecoverySpeed: 0.072,
    movingAccuracyMultiplier: 0.32,
    ads: {
      enabled: true,
      fov: 48,
      zoom: 1.5,
      spreadMultiplier: 0.55,
      movementAccuracyMultiplier: 0.5,
      recoilMultiplier: 0.8,
    },
  },
  operator: {
    id: 'operator',
    displayName: 'Operator',
    category: 'sniper-rifle',
    fireMode: 'semi-automatic',
    fireRate: 30,
    magazineCapacity: 5,
    reserveAmmunition: 10,
    reloadDuration: 3.7,
    recoilPattern: [
      { horizontal: 0, vertical: 1 },
      { horizontal: 0.16, vertical: 0.92 },
      { horizontal: -0.2, vertical: 0.96 },
    ],
    verticalRecoil: 0.035,
    horizontalRecoil: 0.009,
    recoilRecoverySpeed: 4.6,
    recoilBuildup: 0.025,
    baseBulletSpread: 0.0002,
    maximumSpread: 0.014,
    spreadPerShot: 0.008,
    spreadRecoverySpeed: 0.035,
    movingAccuracyMultiplier: 0.12,
    ads: {
      enabled: true,
      fov: 28.8,
      zoom: 2.5,
      spreadMultiplier: 0.12,
      movementAccuracyMultiplier: 0.22,
      recoilMultiplier: 0.7,
    },
  },
});

export function getWeaponProfile(id) {
  if (typeof id !== 'string') return undefined;
  const normalizedId = id.trim().toLowerCase();
  return WEAPON_PROFILES[normalizedId]
    ?? Object.values(WEAPON_PROFILES).find(({ displayName }) => displayName.toLowerCase() === normalizedId);
}

export function listWeaponProfiles() {
  return Object.values(WEAPON_PROFILES);
}
