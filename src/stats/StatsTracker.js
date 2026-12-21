import { calculatePerformance } from './ResultsCalculator.js';

export class StatsTracker {
  constructor({ now = Date.now } = {}) {
    this.now = now;
    this.reset();
  }

  startSession({ modeId = null, weaponId = null } = {}) {
    this.session = {
      modeId, weaponId, startedAt: this.now(), finishedAt: null, durationMs: null,
      totalShots: 0, hits: 0, targetsDestroyed: 0, totalReactionMs: 0, reactionSamples: 0,
    };
    return this.getSnapshot();
  }

  // Accepts the enriched TrainingModeManager.onShot result directly.
  // A burst can destroy a target on a miss after hitting earlier in the sequence.
  recordShot({ hit, reactionMs, weaponId, targetDestroyed } = {}) {
    const session = this.session;
    if (!session || session.finishedAt !== null || typeof hit !== 'boolean') return this.getSnapshot();

    session.totalShots += 1;
    if (typeof weaponId === 'string' && weaponId.trim()) session.weaponId = weaponId;
    if (targetDestroyed === true) session.targetsDestroyed += 1;
    if (hit) {
      session.hits += 1;
      if (Number.isFinite(reactionMs) && reactionMs >= 0) {
        session.totalReactionMs += reactionMs;
        session.reactionSamples += 1;
      }
    }
    return this.getSnapshot();
  }

  finishSession({ durationMs } = {}) {
    const session = this.session;
    if (session && session.finishedAt === null) {
      session.finishedAt = this.now();
      session.durationMs = Number.isFinite(durationMs) && durationMs >= 0
        ? durationMs
        : Math.max(0, session.finishedAt - session.startedAt);
    }
    return this.getSnapshot();
  }

  getSnapshot() {
    const session = this.session;
    const durationMs = session ? session.durationMs ?? Math.max(0, this.now() - session.startedAt) : 0;
    return {
      active: Boolean(session && session.finishedAt === null),
      modeId: session?.modeId ?? null,
      weaponId: session?.weaponId ?? null,
      finishedAt: session?.finishedAt ?? null,
      ...calculatePerformance({ ...session, durationMs }),
    };
  }

  reset() {
    this.session = null;
    return this.getSnapshot();
  }
}
