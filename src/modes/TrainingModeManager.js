import { PracticeMode } from './PracticeMode.js';
import { FlickMode } from './FlickMode.js';
import { TrackingMode } from './TrackingMode.js';
import { SprayMode } from './SprayMode.js';
import { BurstMode } from './BurstMode.js';

const MODES = {
  practice: PracticeMode, flick: FlickMode, tracking: TrackingMode, spray: SprayMode, burst: BurstMode,
};

export class TrainingModeManager {
  constructor({ targetManager, onEvent = () => {} } = {}) {
    if (!targetManager) throw new TypeError('TrainingModeManager requires a TargetManager.');
    if (typeof onEvent !== 'function') throw new TypeError('onEvent must be a function.');
    this.targetManager = targetManager;
    this.onEvent = onEvent;
    this.session = null;
  }

  // Engine updates use seconds, and states and events report time in milliseconds.
  start(modeId, options) {
    if (!Object.hasOwn(MODES, modeId)) throw new RangeError(`Unknown training mode: ${modeId}`);
    const session = {
      modeId, status: 'running', elapsedMs: 0, targets: new Map(), events: [],
    };
    session.mode = new MODES[modeId]({
      spawn: (targetOptions) => this.spawn(session, targetOptions),
      emit: (type, details) => this.queue(session, type, details),
    }, options);
    session.durationMs = session.mode.durationMs ?? null;

    const previous = this.session;
    if (previous?.status === 'running') {
      this.complete(previous, 'replaced');
      this.publish(previous);
      if (this.session !== previous) return this.getState();
    }
    this.session = session;
    this.queue(session, 'mode-started', { durationMs: session.durationMs });
    session.mode.start();
    this.queueTimer(session);
    this.publish(session);
    return this.getState();
  }

  update(delta) {
    const session = this.session;
    if (session?.status !== 'running' || !Number.isFinite(delta) || delta <= 0) return;

    const elapsedMs = session.elapsedMs + delta * 1000;
    const expired = session.durationMs !== null && elapsedMs >= session.durationMs - 0.000001;
    const nextElapsedMs = expired ? session.durationMs : elapsedMs;
    this.targetManager.update((nextElapsedMs - session.elapsedMs) / 1000);
    session.elapsedMs = nextElapsedMs;

    if (expired) {
      this.queueTimer(session);
      this.complete(session, 'timer');
    } else {
      session.mode.update?.(session.elapsedMs);
      this.queueTimer(session);
    }
    this.publish(session);
  }

  // Pass each WeaponController onShot payload here. onTargetHit is an alternative
  // when a caller receives hits separately. Use only one entry point per shot.
  onShot(shotData) {
    const session = this.session;
    if (session?.status !== 'running' || !shotData) return null;

    const target = shotData.hit === true ? session.targets.get(shotData.targetId) : null;
    const firstHit = target && !target.wasHit;
    const shot = {
      ...shotData,
      hit: Boolean(target),
      reactionMs: firstHit ? session.elapsedMs - target.spawnedAtMs : null,
      targetDestroyed: false,
    };
    if (target) target.wasHit = true;

    const destroyedId = session.mode.onShot?.(shot, session.elapsedMs);
    if (destroyedId && this.targetManager.removeTarget(destroyedId)) {
      session.targets.delete(destroyedId);
      shot.targetDestroyed = true;
      shot.destroyedTargetId = destroyedId;
    }

    if (target) {
      if (destroyedId !== shot.targetId) this.targetManager.flashTarget?.(shot.targetId);
      this.queue(session, 'target-hit', { targetId: shot.targetId, shot: { ...shot } });
    }
    if (shot.targetDestroyed) {
      this.queue(session, 'target-destroyed', { targetId: destroyedId });
      session.mode.afterDestroy?.();
    }
    this.publish(session);
    return shot;
  }

  onTargetHit(targetId, details = {}) {
    if (!this.session?.targets.has(targetId)) return null;
    return this.onShot({ ...details, hit: true, targetId });
  }

  stop() {
    const session = this.session;
    if (session?.status === 'running') {
      this.complete(session, 'stopped');
      this.publish(session);
    }
    return this.getState();
  }

  getState() {
    const session = this.session;
    return {
      modeId: session?.modeId ?? null,
      status: session?.status ?? 'idle',
      active: session?.status === 'running',
      elapsedMs: session?.elapsedMs ?? 0,
      durationMs: session?.durationMs ?? null,
      remainingMs: session?.durationMs == null ? null : session.durationMs - session.elapsedMs,
      targetCount: session?.targets.size ?? 0,
      ...session?.mode.getState?.(session.elapsedMs),
    };
  }

  spawn(session, options) {
    const object = this.targetManager.spawnTarget(options);
    if (!object) return null;
    const { targetId } = object.userData;
    session.targets.set(targetId, { spawnedAtMs: session.elapsedMs, wasHit: false });
    this.queue(session, 'target-spawned', { targetId, object });
    return object;
  }

  queueTimer(session) {
    if (session.durationMs === null) return;
    const remainingMs = session.durationMs - session.elapsedMs;
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    if (remainingSeconds === session.remainingSeconds) return;
    session.remainingSeconds = remainingSeconds;
    this.queue(session, 'timer', { remainingMs, remainingSeconds, durationMs: session.durationMs });
  }

  complete(session, reason) {
    session.status = reason === 'timer' ? 'completed' : 'stopped';
    this.targetManager.clear();
    session.targets.clear();
    this.queue(session, 'mode-completed', { reason, durationMs: session.elapsedMs });
  }

  queue(session, type, details) {
    session.events.push({ type, modeId: session.modeId, elapsedMs: session.elapsedMs, ...details });
  }

  publish(session) {
    for (const event of session.events.splice(0)) {
      if (this.session !== session) break;
      // A listener may stop a mode from inside an event callback.
      if (session.status === 'stopped' && event.type !== 'mode-completed') break;
      this.onEvent(event);
    }
  }
}
