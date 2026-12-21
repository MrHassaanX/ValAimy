export class BurstMode {
  constructor({ spawn, emit }, {
    burstSize = 3, recoveryMs = 550, maxShotGapMs = 325, size = 0.52, radius = size, position, distance,
  } = {}) {
    this.spawn = spawn;
    this.emit = emit;
    this.burstSize = Number.isInteger(burstSize) ? Math.max(2, Math.min(5, burstSize)) : 3;
    this.recoveryMs = Number.isFinite(recoveryMs) && recoveryMs > 0 ? recoveryMs : 550;
    this.maxShotGapMs = Number.isFinite(maxShotGapMs) && maxShotGapMs > 0 ? maxShotGapMs : 325;
    this.targetOptions = { position, distance, radius, color: 0xffba74 };
    this.recoverUntilMs = 0;
    this.lastShotMs = 0;
    this.shotsInBurst = 0;
    this.hitsInBurst = 0;
    this.completedBursts = 0;
  }

  start() {
    this.targetId = this.spawn(this.targetOptions)?.userData.targetId ?? null;
  }

  update(elapsedMs) {
    if (this.shotsInBurst && elapsedMs - this.lastShotMs > this.maxShotGapMs) {
      const recoverFrom = this.lastShotMs + this.maxShotGapMs;
      this.finishBurst(false, recoverFrom);
    }
    if (this.recoverUntilMs && elapsedMs >= this.recoverUntilMs) {
      this.recoverUntilMs = 0;
      if (!this.targetId) this.start();
      this.emit('burst-ready');
    }
  }

  onShot(shot, elapsedMs) {
    if (this.recoverUntilMs) {
      this.recoverUntilMs = elapsedMs + this.recoveryMs;
      this.emit('burst-early-shot', { recoveryMs: this.recoveryMs });
      return null;
    }

    this.lastShotMs = elapsedMs;
    this.shotsInBurst += 1;
    if (shot.hit) this.hitsInBurst += 1;
    if (this.shotsInBurst < this.burstSize) return null;

    const destroyedId = this.hitsInBurst > 0 ? this.targetId : null;
    if (destroyedId) this.targetId = null;
    this.completedBursts += 1;
    this.finishBurst(true, elapsedMs);
    return destroyedId;
  }

  finishBurst(completed, elapsedMs) {
    this.recoverUntilMs = elapsedMs + this.recoveryMs;
    this.emit('burst-ended', {
      completed, shots: this.shotsInBurst, hits: this.hitsInBurst, recoveryMs: this.recoveryMs,
    });
    this.shotsInBurst = 0;
    this.hitsInBurst = 0;
  }

  getState(elapsedMs) {
    return {
      burstSize: this.burstSize,
      shotsInBurst: this.shotsInBurst,
      hitsInBurst: this.hitsInBurst,
      completedBursts: this.completedBursts,
      recoveryRemainingMs: Math.max(0, this.recoverUntilMs - elapsedMs),
    };
  }
}
