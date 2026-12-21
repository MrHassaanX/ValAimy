export class PracticeMode {
  constructor({ spawn }, { spawnCount = 3, size = 0.45, radius = size, distance, position } = {}) {
    this.spawn = spawn;
    this.spawnCount = Number.isFinite(spawnCount) ? Math.max(1, Math.min(12, Math.trunc(spawnCount))) : 3;
    this.targetOptions = { radius, distance, position };
  }

  start() {
    for (let i = 0; i < this.spawnCount; i += 1) this.spawn(this.targetOptions);
  }

  onShot({ hit, targetId }) {
    return hit ? targetId : null;
  }

  afterDestroy() {
    this.spawn(this.targetOptions);
  }
}
