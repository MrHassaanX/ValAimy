import { getWeaponProfile, listWeaponProfiles } from './weaponRegistry.js';
import { RecoilSimulator } from './RecoilSimulator.js';
import { BulletImpactSystem } from '../systems/BulletImpactSystem.js';
import { HitDetection } from '../systems/HitDetection.js';
import { ShootingSystem } from '../systems/ShootingSystem.js';

const MOVEMENT_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
const noop = () => {};

function findScene(object) {
  let current = object;
  while (current) {
    if (current.isScene) return current;
    current = current.parent;
  }
  return null;
}

export class WeaponController {
  constructor({
    camera,
    canvas = null,
    playerController = null,
    getTargets = () => [],
    isInputEnabled = () => true,
    onShot = noop,
    onAmmoChange = noop,
    scene = null,
    random = Math.random,
  } = {}) {
    if (!camera?.isCamera) throw new TypeError('WeaponController requires a Three.js camera.');
    if (typeof getTargets !== 'function') throw new TypeError('getTargets must be a function.');
    if (typeof onShot !== 'function' || typeof onAmmoChange !== 'function') {
      throw new TypeError('Weapon callbacks must be functions.');
    }

    this.camera = camera;
    this.canvas = canvas;
    this.playerController = playerController;
    this.getTargets = getTargets;
    this.isInputEnabled = isInputEnabled;
    this.onShot = onShot;
    this.onAmmoChange = onAmmoChange;
    this.baseFov = Number.isFinite(camera.fov) ? camera.fov : 72;
    this.isAiming = false;
    this.isReloading = false;
    this.reloadTimeRemaining = 0;
    this.disposed = false;
    this.currentSpread = 0;

    this.ammunition = new Map(listWeaponProfiles().map((profile) => [profile.id, {
      magazine: profile.magazineCapacity,
      reserve: profile.reserveAmmunition,
    }]));
    this.shotIndices = new Map(listWeaponProfiles().map((profile) => [profile.id, 0]));
    this.profile = getWeaponProfile('vandal');

    this.hitDetection = new HitDetection({ camera, getTargets, random });
    let impactScene = scene ?? findScene(camera);
    if (!impactScene) {
      for (const target of getTargets() ?? []) {
        impactScene = findScene(target);
        if (impactScene) break;
      }
    }
    this.impactSystem = new BulletImpactSystem({ scene: impactScene });
    this.recoilSimulator = new RecoilSimulator({ profile: this.profile, playerController, random });
    this.shootingSystem = new ShootingSystem({ onFire: () => this.fireShot() });
    this.shootingSystem.setWeapon(this.profile);
    this.currentSpread = this.profile.baseBulletSpread;

    this.document = canvas?.ownerDocument ?? globalThis.document ?? null;
    this.inputTarget = this.document?.defaultView ?? globalThis.window ?? null;
    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleContextMenu = this.handleContextMenu.bind(this);
    canvas?.addEventListener?.('mousedown', this.handleMouseDown);
    canvas?.addEventListener?.('contextmenu', this.handleContextMenu);
    this.document?.addEventListener('mouseup', this.handleMouseUp);
    this.inputTarget?.addEventListener('keydown', this.handleKeyDown);
    this.inputTarget?.addEventListener('blur', this.handleBlur);
    this.notifyAmmoChange();
  }

  selectWeapon(id) {
    if (this.disposed) return false;
    const nextProfile = getWeaponProfile(id);
    if (!nextProfile) return false;

    this.shootingSystem.reset();
    this.setAiming(false);
    this.isReloading = false;
    this.reloadTimeRemaining = 0;
    this.profile = nextProfile;
    this.shootingSystem.setWeapon(nextProfile);
    this.recoilSimulator.setProfile(nextProfile);
    this.currentSpread = nextProfile.baseBulletSpread;
    this.notifyAmmoChange();
    return true;
  }

  setTrigger(value) {
    if (this.disposed || this.isReloading) return false;
    this.shootingSystem.setTrigger(value);
    return this.shootingSystem.triggerDown;
  }

  update(delta) {
    if (this.disposed || !Number.isFinite(delta) || delta <= 0) return;

    if (this.isReloading) {
      this.shootingSystem.setTrigger(false);
      this.reloadTimeRemaining = Math.max(0, this.reloadTimeRemaining - delta);
      if (this.reloadTimeRemaining === 0) this.finishReload();
    } else {
      this.currentSpread = Math.max(
        this.profile.baseBulletSpread,
        this.currentSpread - this.profile.spreadRecoverySpeed * delta,
      );
      this.shootingSystem.update(delta, () => this.ammunition.get(this.profile.id).magazine > 0 && !this.isReloading);
    }

    this.recoilSimulator.update(delta);
    this.impactSystem.update(delta);
  }

  reload() {
    if (this.disposed || this.isReloading) return false;
    const ammo = this.ammunition.get(this.profile.id);
    if (!ammo || ammo.magazine >= this.profile.magazineCapacity || ammo.reserve <= 0) return false;

    this.shootingSystem.reset();
    this.isReloading = true;
    this.reloadTimeRemaining = this.profile.reloadDuration;
    this.notifyAmmoChange();
    if (this.reloadTimeRemaining === 0) this.finishReload();
    return true;
  }

  setAiming(value) {
    if (this.disposed) return false;
    const aiming = Boolean(value) && this.profile.ads.enabled;
    if (aiming === this.isAiming) return this.isAiming;
    this.isAiming = aiming;
    this.camera.fov = aiming
      ? Math.min(this.profile.ads.fov, this.baseFov / this.profile.ads.zoom)
      : this.baseFov;
    this.camera.updateProjectionMatrix();
    return this.isAiming;
  }

  getState() {
    const ammo = this.ammunition.get(this.profile.id);
    return {
      weaponId: this.profile.id,
      displayName: this.profile.displayName,
      profile: this.profile,
      fireMode: this.profile.fireMode,
      magazine: ammo.magazine,
      reserveAmmunition: ammo.reserve,
      magazineCapacity: this.profile.magazineCapacity,
      isReloading: this.isReloading,
      reloadTimeRemaining: this.reloadTimeRemaining,
      isAiming: this.isAiming,
      isFiring: this.shootingSystem.triggerDown,
      spread: this.currentSpread,
      shotIndex: this.shotIndices.get(this.profile.id),
    };
  }

  fireShot() {
    if (this.disposed || this.isReloading) return false;
    const ammo = this.ammunition.get(this.profile.id);
    if (ammo.magazine <= 0) return false;

    ammo.magazine -= 1;
    const shotIndex = (this.shotIndices.get(this.profile.id) ?? 0) + 1;
    this.shotIndices.set(this.profile.id, shotIndex);
    const spread = this.calculateSpread();
    this.currentSpread = Math.min(this.profile.maximumSpread, this.currentSpread + this.profile.spreadPerShot);
    const result = this.hitDetection.shoot(spread);
    const recoil = this.recoilSimulator.applyShot({ shotIndex, aiming: this.isAiming });
    const shot = {
      weaponId: this.profile.id,
      hit: result.hit,
      targetId: result.targetId,
      point: result.point,
      timestamp: Date.now(),
      shotIndex,
      spread,
      distance: result.distance,
      normal: result.normal,
      recoil,
    };

    if (!this.impactSystem.scene) {
      const candidates = result.target ? [result.target] : (this.getTargets() ?? []);
      for (const candidate of candidates) {
        const inferredScene = findScene(candidate);
        if (inferredScene) {
          this.impactSystem.setScene(inferredScene);
          break;
        }
      }
    }
    this.impactSystem.addImpact(result.point, { normal: result.normal, hit: result.hit, targetId: result.targetId });
    this.onShot(shot);
    this.notifyAmmoChange();
    return true;
  }

  calculateSpread() {
    let spread = this.currentSpread;
    const moving = this.isMoving();
    if (moving) {
      const movementAccuracy = this.isAiming
        ? this.profile.ads.movementAccuracyMultiplier
        : this.profile.movingAccuracyMultiplier;
      spread /= Math.max(0.05, movementAccuracy);
    }
    if (this.isAiming) spread *= this.profile.ads.spreadMultiplier;
    return Math.min(this.profile.maximumSpread, spread);
  }

  isMoving() {
    const velocityX = Number(this.playerController?.velocityX) || 0;
    const velocityZ = Number(this.playerController?.velocityZ) || 0;
    if (Math.hypot(velocityX, velocityZ) > 0.12) return true;
    return MOVEMENT_KEYS.some((key) => this.playerController?.keys?.has?.(key));
  }

  finishReload() {
    const ammo = this.ammunition.get(this.profile.id);
    const needed = this.profile.magazineCapacity - ammo.magazine;
    const transfer = Math.min(needed, ammo.reserve);
    ammo.magazine += transfer;
    ammo.reserve -= transfer;
    this.isReloading = false;
    this.reloadTimeRemaining = 0;
    this.notifyAmmoChange();
  }

  notifyAmmoChange() {
    if (!this.profile || !this.ammunition) return;
    this.onAmmoChange(this.getState());
  }

  handleMouseDown(event) {
    if (!this.isInputEnabled()) return;
    if (event.button === 0) this.setTrigger(true);
    if (event.button === 2) {
      event.preventDefault?.();
      this.setAiming(true);
    }
  }

  handleMouseUp(event) {
    if (event.button === 0) this.setTrigger(false);
    if (event.button === 2) this.setAiming(false);
  }

  handleKeyDown(event) {
    if (!this.isInputEnabled()) return;
    if (!event.repeat && (event.code === 'KeyR' || event.key?.toLowerCase() === 'r')) {
      event.preventDefault?.();
      this.reload();
    }
  }

  handleBlur() {
    this.shootingSystem.cancelTrigger();
    this.setAiming(false);
  }

  handleContextMenu(event) {
    event.preventDefault?.();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.shootingSystem.reset();
    this.recoilSimulator.clear();
    this.isReloading = false;
    this.isAiming = false;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.canvas?.removeEventListener?.('mousedown', this.handleMouseDown);
    this.canvas?.removeEventListener?.('contextmenu', this.handleContextMenu);
    this.document?.removeEventListener('mouseup', this.handleMouseUp);
    this.inputTarget?.removeEventListener('keydown', this.handleKeyDown);
    this.inputTarget?.removeEventListener('blur', this.handleBlur);
    this.impactSystem.dispose();
  }
}
