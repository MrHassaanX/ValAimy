import { WEAPON_PROFILES } from './weaponProfiles.js';

export { WEAPON_PROFILES };

export function getWeaponProfile(id) {
  if (typeof id !== 'string') return undefined;
  const normalizedId = id.trim().toLowerCase();
  return WEAPON_PROFILES[normalizedId]
    ?? Object.values(WEAPON_PROFILES).find(({ displayName }) => displayName.toLowerCase() === normalizedId);
}

export function listWeaponProfiles() {
  return Object.values(WEAPON_PROFILES);
}
