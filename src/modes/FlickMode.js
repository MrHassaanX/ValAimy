import { PracticeMode } from './PracticeMode.js';

export class FlickMode extends PracticeMode {
  constructor(context, { durationSeconds = 30, ...options } = {}) {
    if (durationSeconds !== 30 && durationSeconds !== 60) {
      throw new RangeError('Flick challenges must last 30 or 60 seconds.');
    }
    super(context, { spawnCount: 1, size: 0.37, ...options });
    this.durationMs = durationSeconds * 1000;
  }
}
