import { GameEngine } from './core/GameEngine.js';
import { TrainingModeManager } from './modes/TrainingModeManager.js';
import { TargetManager } from './targets/TargetManager.js';
import { WeaponController } from './weapons/WeaponController.js';
import { WeaponView } from './weapons/WeaponView.js';
import { listWeaponProfiles } from './weapons/weaponRegistry.js';
import { StatsTracker } from './stats/StatsTracker.js';
import { loadSettings, saveSettings, saveResult, getPersonalBest } from './storage/LocalStorage.js';
import { createUI } from './ui/UIController.js';
import { MODES, modeName } from './ui/MenuView.js';
import { normalizePreferences } from './ui/SettingsView.js';
import './styles/tailwind.css';

const ROUND_MS = 30_000;
const TARGET_RADII = { practice: 0.45, flick: 0.37, tracking: 0.55, spray: 1.42, burst: 0.52 };

function initialize(root) {
  const stored = loadSettings();
  const settings = {
    ...normalizePreferences(stored),
    modeId: MODES.some(({ id }) => id === stored.modeId) ? stored.modeId : 'practice',
    weaponId: listWeaponProfiles().some(({ id }) => id === stored.weaponId) ? stored.weaponId : 'vandal',
  };
  let session;
  let audio;
  let preferDragAim = false;

  const ui = createUI(root, {
    onStart: start,
    onPause: () => pause(session),
    onResume: () => session?.dragAim ? activate(session) : lock(session),
    onDragAim: () => {
      if (session?.phase !== 'paused') return;
      preferDragAim = true;
      session.dragAim = true;
      enableAudio();
      activate(session);
    },
    onRestart: start,
    onExit: () => { disposeSession(); showMenu(); },
    onWeaponChange: (weaponId) => updateSettings({ weaponId }),
    onModeChange: (modeId) => updateSettings({ modeId }),
    onSettingsChange: updateSettings,
  });

  function updateSettings(change) {
    Object.assign(settings, change);
    saveSettings(settings);
  }

  function showMenu(error = '') {
    ui.showMenu({ modeId: settings.modeId, weaponId: settings.weaponId, settings, error });
  }

  function disposeSession() {
    const current = session;
    session = undefined;
    if (!current) return;
    current.unsubscribeLock?.();
    current.listeners.abort();
    current.mode?.stop();
    current.targets?.clear();
    current.weapon?.dispose();
    current.engine?.dispose();
  }

  function fail(error, message = 'The range stopped unexpectedly. Try starting a new session.') {
    console.error(error);
    disposeSession();
    showMenu(message);
  }

  function pause(current, options) {
    if (!current || current !== session || current.phase === 'paused') return;
    current.phase = 'paused';
    current.engine.stop();
    current.weapon.handleBlur();
    current.player.setDragAim(false);
    if (current.player.isLocked) document.exitPointerLock?.();
    ui.showPause(options);
  }

  function activate(current) {
    if (current !== session || (!current.player.isLocked && !current.dragAim) || current.phase === 'running') return;
    current.phase = 'running';
    current.player.setDragAim(Boolean(current.dragAim));
    ui.showGame({ dragAim: current.dragAim });
    updateHUD(current);
    current.engine.start();
  }

  function lock(current) {
    if (!current || current !== session || current.phase === 'requesting') return;
    current.phase = 'requesting';
    enableAudio();
    current.player.requestPointerLock().then(() => activate(current)).catch(() => captureFailed(current));
  }

  function captureFailed(current) {
    if (current.phase !== 'requesting') return;
    pause(current, { message: 'Mouse capture is unavailable. Retry or use drag aim.', captureFailed: true });
  }

  function enableAudio() {
    if (settings.volume > 0) {
      try {
        if (!audio && window.AudioContext) audio = new AudioContext();
        audio?.resume().catch(() => {});
      } catch {
        // Audio can be unavailable while the range remains playable.
      }
    }
  }

  function playShot(hit) {
    if (audio?.state !== 'running' || settings.volume === 0) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const time = audio.currentTime;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(hit ? 380 : 150, time);
    oscillator.frequency.exponentialRampToValueAtTime(hit ? 170 : 65, time + 0.06);
    gain.gain.setValueAtTime(settings.volume / 100 * 0.085, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.07);
  }

  function updateHUD(current) {
    const ammo = current.ammo;
    const seconds = current.seconds ?? ROUND_MS / 1000;
    ui.updateHUD({
      ...current.score,
      timer: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
      mode: modeName(current.modeId),
      weapon: ammo.displayName,
      magazine: ammo.magazine,
      reserve: ammo.reserveAmmunition,
      reloading: ammo.isReloading,
      crosshairSize: settings.crosshairSize,
    });
  }

  function finish(current, durationMs) {
    const result = current.stats.finishSession({ durationMs });
    saveResult(result);
    const previous = getPersonalBest(result.modeId, result.weaponId);
    disposeSession();
    ui.showResults({ ...result, bestScore: Math.max(result.score, previous?.score ?? 0) });
  }

  function start() {
    disposeSession();
    ui.showGame();
    const current = {
      modeId: settings.modeId,
      weaponId: settings.weaponId,
      phase: 'initializing',
      dragAim: preferDragAim,
      listeners: new AbortController(),
      stats: new StatsTracker(),
    };
    session = current;

    try {
      const viewport = ui.getGameViewport();
      current.engine = new GameEngine({ mount: viewport, onError: (error) => { if (current.engine) fail(error); } });
      const { camera, scene, canvas, playerController, renderer } = current.engine.getContext();
      current.player = playerController;
      playerController.setSensitivity(settings.sensitivity);
      camera.fov = settings.fov;
      camera.updateProjectionMatrix();
      // The arena casts static shadows. Moving targets use unshadowed materials.
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;

      current.targets = new TargetManager({ scene });
      current.mode = new TrainingModeManager({ targetManager: current.targets });
      current.mode.start(current.modeId, { radius: TARGET_RADII[current.modeId] * settings.targetScale / 100 });
      current.score = current.stats.startSession({ modeId: current.modeId, weaponId: current.weaponId });
      current.weapon = new WeaponController({
        camera, canvas, playerController, scene,
        getTargets: () => current.targets.getTargetObjects(),
        isInputEnabled: () => current.phase === 'running' && (playerController.isLocked || current.dragAim),
        onShot(shot) {
          const scored = current.mode.onShot(shot);
          if (!scored) return;
          current.score = current.stats.recordShot(scored);
          current.engine.weaponView.fire();
          playShot(scored.hit);
        },
        onAmmoChange(ammo) {
          current.ammo = ammo;
          if (current.phase === 'running') updateHUD(current);
        },
      });
      current.weapon.selectWeapon(current.weaponId);
      current.engine.weaponView = new WeaponView(current.ammo.profile);
      current.engine.weaponView.resize(camera.aspect);

      const signal = current.listeners.signal;
      canvas.addEventListener('webglcontextlost', (event) => {
        fail(event, 'The graphics context was lost. Start a new session to reconnect.');
      }, { signal });
      document.addEventListener('pointerlockerror', () => captureFailed(current), { signal });
      window.addEventListener('keydown', (event) => {
        if (current.dragAim && event.key === 'Escape' && current.phase === 'running') pause(current);
      }, { signal });
      window.addEventListener('blur', () => {
        if (current.phase === 'running') pause(current);
      }, { signal });
      current.unsubscribeLock = playerController.onPointerLockChange((locked) => {
        if (locked) activate(current);
        else if (current.phase === 'running') pause(current);
      });

      current.engine.onUpdate(({ delta, frameDelta }) => {
        if (!playerController.isLocked && !current.dragAim) {
          pause(current);
          return;
        }
        current.mode.update(frameDelta);
        const { elapsedMs, remainingMs } = current.mode.getState();
        const remaining = remainingMs ?? ROUND_MS - elapsedMs;
        if (remaining <= 0.001) {
          finish(current, Math.min(elapsedMs, ROUND_MS));
          return;
        }
        const seconds = Math.ceil(remaining / 1000);
        if (seconds !== current.seconds) {
          current.seconds = seconds;
          updateHUD(current);
        }
        current.weapon.update(delta);
        current.engine.weaponView.update(delta, current.weapon, Math.hypot(playerController.velocityX, playerController.velocityZ));
      });

      updateHUD(current);
      if (current.dragAim) {
        enableAudio();
        activate(current);
      } else {
        lock(current);
      }
    } catch (error) {
      fail(error, current.engine
        ? 'The range could not start. Try starting a new session.'
        : 'WebGL could not start. Enable graphics acceleration and try again.');
    }
  }

  showMenu();
  window.addEventListener('pagehide', () => {
    disposeSession();
    if (audio && audio.state !== 'closed') audio.close().catch(() => {});
    audio = undefined;
    showMenu();
  });
}

const root = document.querySelector('#app');
if (root) {
  initialize(root);
} else {
  const message = document.createElement('p');
  message.textContent = 'VAL AIM could not find its application container.';
  document.body?.append(message);
}
