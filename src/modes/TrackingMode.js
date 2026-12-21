const SPEEDS = { slow: 0.75, normal: 1.35, fast: 2.35 };

export class TrackingMode {
  constructor({ spawn }, {
    speed = 'normal', size = 0.55, radius = size, distance = 8,
    position = { x: 0, y: 1.9, z: -distance }, xAmplitude = 2.8, yAmplitude = 0.65,
  } = {}) {
    this.spawn = spawn;
    this.options = {
      position,
      radius,
      color: 0x6ee7a4,
      movement: { speed: Object.hasOwn(SPEEDS, speed) ? SPEEDS[speed] : speed, xAmplitude, yAmplitude },
    };
  }

  start() {
    this.spawn(this.options);
  }
}
