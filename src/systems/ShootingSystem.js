export class ShootingSystem {
  constructor({ onFire = () => false } = {}) {
    if (typeof onFire !== 'function') throw new TypeError('ShootingSystem requires an onFire callback.');
    this.onFire = onFire;
    this.profile = null;
    this.triggerDown = false;
    this.semiShotPending = false;
    this.cooldown = 0;
  }

  setWeapon(profile) {
    this.profile = profile;
    this.triggerDown = false;
    this.semiShotPending = false;
    this.cooldown = 0;
  }

  setTrigger(value) {
    const pressed = Boolean(value);
    if (pressed && !this.triggerDown && this.profile?.fireMode === 'semi-automatic') {
      this.semiShotPending = true;
    }
    this.triggerDown = pressed;
  }

  update(delta, canFire = () => true) {
    if (!this.profile || !Number.isFinite(delta) || delta < 0) return 0;
    this.cooldown -= delta;
    const automatic = this.profile.fireMode === 'automatic';
    let shots = 0;

    while ((automatic ? this.triggerDown : this.semiShotPending) && this.cooldown <= 0 && shots < 32) {
      if (!canFire() || !this.onFire()) break;
      if (!automatic) this.semiShotPending = false;
      this.cooldown += 60 / this.profile.fireRate;
      shots += 1;
    }

    if (!this.triggerDown && this.cooldown < 0) this.cooldown = 0;
    return shots;
  }

  reset() {
    this.triggerDown = false;
    this.semiShotPending = false;
    this.cooldown = 0;
  }
}
