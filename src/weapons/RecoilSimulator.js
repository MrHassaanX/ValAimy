const clamp01 = (value) => Math.max(0, Math.min(1, value));

export class RecoilSimulator {
  constructor({ profile, playerController = null, random = Math.random } = {}) {
    this.playerController = playerController;
    this.random = random;
    this.profile = profile ?? null;
    this.appliedPitch = 0;
    this.appliedYaw = 0;
    this.recoilLoad = 0;
    this.shotsFired = 0;
  }

  setProfile(profile) {
    this.clear();
    this.profile = profile;
    this.shotsFired = 0;
  }

  applyShot({ shotIndex, aiming = false } = {}) {
    if (!this.profile) return { pitch: 0, yaw: 0, shotIndex: 0 };

    const index = Number.isInteger(shotIndex) && shotIndex > 0 ? shotIndex : this.shotsFired + 1;
    const pattern = this.profile.recoilPattern[(index - 1) % this.profile.recoilPattern.length];
    const randomValue = clamp01(Number(this.random?.()) || 0);
    const horizontalJitter = (randomValue * 2 - 1) * 0.32;
    const buildup = 1 + this.recoilLoad;
    const adsScale = aiming ? this.profile.ads.recoilMultiplier : 1;
    const pitch = this.profile.verticalRecoil * pattern.vertical * buildup * adsScale;
    const yaw = this.profile.horizontalRecoil * (pattern.horizontal + horizontalJitter) * buildup * adsScale;

    this.shotsFired = Math.max(this.shotsFired, index);
    this.recoilLoad = Math.min(1.5, this.recoilLoad + this.profile.recoilBuildup);
    this.appliedPitch += pitch;
    this.appliedYaw += yaw;
    this.playerController?.applyRecoil?.({ pitch, yaw });
    return { pitch, yaw, shotIndex: index };
  }

  update(delta) {
    if (!Number.isFinite(delta) || delta <= 0 || !this.profile) return;
    const decay = Math.exp(-this.profile.recoilRecoverySpeed * delta);
    const recoveredPitch = this.appliedPitch * (1 - decay);
    const recoveredYaw = this.appliedYaw * (1 - decay);
    this.appliedPitch *= decay;
    this.appliedYaw *= decay;
    this.recoilLoad *= decay;
    if (recoveredPitch !== 0 || recoveredYaw !== 0) {
      this.playerController?.applyRecoil?.({ pitch: -recoveredPitch, yaw: -recoveredYaw });
    }
  }

  clear() {
    if (this.appliedPitch !== 0 || this.appliedYaw !== 0) {
      this.playerController?.applyRecoil?.({ pitch: -this.appliedPitch, yaw: -this.appliedYaw });
    }
    this.appliedPitch = 0;
    this.appliedYaw = 0;
    this.recoilLoad = 0;
  }
}
