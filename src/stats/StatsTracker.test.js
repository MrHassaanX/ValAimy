import { Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { TargetManager } from '../targets/TargetManager.js';
import { TrainingModeManager } from '../modes/TrainingModeManager.js';
import { comparePersonalBest } from './ResultsCalculator.js';
import { StatsTracker } from './StatsTracker.js';

describe('StatsTracker', () => {
  it('handles empty sessions, ignores shots outside a session, and supports reset', () => {
    const tracker = new StatsTracker({ now: () => 100 });
    expect(tracker.recordShot({ hit: true })).toMatchObject({ active: false, totalShots: 0 });
    tracker.startSession({ modeId: 'flick', weaponId: 'sheriff' });
    expect(tracker.finishSession({ durationMs: 0 })).toMatchObject({
      active: false, totalShots: 0, misses: 0, accuracy: 0, averageReactionMs: null, score: 0,
      durationMs: 0, shotsPerMinute: 0, hitsPerMinute: 0,
    });
    expect(tracker.recordShot({ hit: true })).toMatchObject({ totalShots: 0 });
    expect(tracker.reset()).toMatchObject({ modeId: null, weaponId: null, finishedAt: null });
  });

  it('calculates counts, accuracy, rates, and average measured reactions', () => {
    let now = 2000;
    const tracker = new StatsTracker({ now: () => now });
    tracker.startSession({ modeId: 'practice', weaponId: 'vandal' });
    tracker.recordShot({ hit: true, reactionMs: 200, targetDestroyed: true, weaponId: 'vandal' });
    tracker.recordShot({ hit: true, reactionMs: 400, weaponId: 'phantom' });
    tracker.recordShot({ hit: true, reactionMs: null, weaponId: 'phantom' });
    tracker.recordShot({ hit: false, reactionMs: 999, weaponId: 'phantom' });

    now = 12000;
    const result = tracker.finishSession({});
    expect(result).toMatchObject({
      modeId: 'practice', weaponId: 'phantom', totalShots: 4, hits: 3, misses: 1,
      accuracy: 75, averageReactionMs: 300, reactionSamples: 2, targetsDestroyed: 1,
      score: 350, durationMs: 10000, finishedAt: 12000, shotsPerMinute: 24, hitsPerMinute: 18,
    });
    expect(tracker.finishSession({ durationMs: 30000 })).toEqual(result);
  });

  it('uses the shooting handoff to count persistent hits and burst destruction separately', () => {
    const targetManager = new TargetManager({ scene: new Scene() });
    const manager = new TrainingModeManager({ targetManager });
    const tracker = new StatsTracker();

    for (const modeId of ['tracking', 'burst']) {
      manager.start(modeId, { burstSize: 2 });
      tracker.startSession({ modeId, weaponId: 'vandal' });
      const [target] = targetManager.getTargetObjects();
      const targetId = target.userData.targetId;

      manager.update(0.25);
      tracker.recordShot(manager.onShot({ hit: true, targetId, weaponId: 'vandal' }));
      manager.update(0.1);
      tracker.recordShot(manager.onShot({ hit: false, weaponId: 'vandal' }));
      const { elapsedMs } = manager.stop();
      expect(tracker.finishSession({ durationMs: elapsedMs })).toMatchObject({
        totalShots: 2, hits: 1, misses: 1, accuracy: 50,
        averageReactionMs: 250, targetsDestroyed: modeId === 'burst' ? 1 : 0, durationMs: 350,
      });
    }
  });

  it('compares personal bests by score, accuracy and measured reaction time', () => {
    const best = { score: 450, accuracy: 70, averageReactionMs: 250 };
    expect(comparePersonalBest({ ...best, score: 500, accuracy: 60 }, best)).toBe(1);
    expect(comparePersonalBest({ ...best, accuracy: 80 }, best)).toBe(1);
    expect(comparePersonalBest({ ...best, averageReactionMs: 180 }, best)).toBe(1);
    expect(comparePersonalBest({ ...best, averageReactionMs: null }, best)).toBe(-1);
    expect(comparePersonalBest({ ...best }, best)).toBe(0);
  });
});
