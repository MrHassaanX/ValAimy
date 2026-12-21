export class ShootingSystem {
  constructor({ onFire = () => false } = {}) {
    if (typeof onFire !== 'function') throw new TypeError('ShootingSystem requires an onFire callback.');
    this.onFire = onFire;
    this.profile = null;
    this.triggerDown = false;
    this.shotPending = false;
    this.cooldown = 0;
  }

  setWeapon(profile) {
    this.profile = profile;
    this.triggerDown = false;
    this.shotPending = false;
    this.cooldown = 0;
  }

  setTrigger(value) {
    const pressed = Boolean(value);
    if (pressed && !this.triggerDown) {
      this.shotPending = true;
    }
    this.triggerDown = pressed;
  }

  update(delta, canFire = () => true) {
    if (!this.profile || !Number.isFinite(delta) || delta < 0) return 0;
    this.cooldown -= delta;
    const automatic = this.profile.fireMode === 'automatic';
    let shots = 0;

    while ((this.shotPending || (automatic && this.triggerDown)) && this.cooldown <= 0 && shots < 32) {
      if (!canFire() || !this.onFire()) break;
      this.shotPending = false;
      this.cooldown += 60 / this.profile.fireRate;
      shots += 1;
    }

    if (!this.triggerDown && this.cooldown < 0) this.cooldown = 0;
    return shots;
  }

  cancelTrigger() {
    this.triggerDown = false;
    this.shotPending = false;
  }

  reset() {
    this.cancelTrigger();
    this.cooldown = 0;
  }
}
