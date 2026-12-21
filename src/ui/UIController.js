import { menuView } from './MenuView.js';
import { hudView } from './HUDView.js';
import { SETTINGS_FIELDS, settingsView } from './SettingsView.js';
import { resultsView } from './ResultsView.js';

export function createUI(root, handlers = {}) {
  if (!root?.ownerDocument) throw new TypeError('createUI requires a DOM root.');

  const shell = root.ownerDocument.createElement('main');
  shell.className = 'min-h-dvh bg-zinc-950 bg-[radial-gradient(ellipse_at_top_right,#321822,transparent_55%)] text-zinc-100';
  shell.innerHTML = `
    <div class="relative h-dvh overflow-hidden bg-zinc-950" data-game hidden>
      <div class="absolute inset-0" data-viewport></div>
      ${hudView()}
    </div>
    <div data-screen></div>`;
  root.replaceChildren(shell);

  const game = shell.querySelector('[data-game]');
  const viewport = shell.querySelector('[data-viewport]');
  const screen = shell.querySelector('[data-screen]');
  const hudFields = Object.fromEntries([...shell.querySelectorAll('[data-hud-field]')]
    .map((field) => [field.dataset.hudField, field]));
  const hud = shell.querySelector('[data-hud]');
  const crosshair = shell.querySelector('[data-crosshair]');
  let menuData = {};
  let preferences = {};

  function showMenu(data = menuData) {
    menuData = data;
    game.hidden = true;
    hud.hidden = true;
    screen.className = '';
    screen.innerHTML = menuView(data);
    screen.querySelector('[data-menu-error]').textContent = data.error ?? '';
  }

  function showGame({ dragAim = false } = {}) {
    screen.className = '';
    screen.replaceChildren();
    game.hidden = false;
    hud.hidden = false;
    hud.querySelector('[data-drag-controls]').hidden = !dragAim;
  }

  function showPause({ message = 'Resume when you’re ready.', captureFailed = false } = {}) {
    hud.hidden = true;
    screen.className = 'absolute inset-0 grid place-items-center bg-zinc-950/75 p-5 backdrop-blur-sm';
    screen.innerHTML = `
      <section aria-labelledby="pause-title" class="w-full max-w-md rounded border border-white/15 bg-zinc-900 p-6 shadow-2xl">
        <h1 id="pause-title" class="text-4xl font-black">Paused</h1>
        <p data-pause-message role="status" class="mb-6 mt-2 text-zinc-300"></p>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-action="resume" class="rounded bg-rose-500 px-4 py-2 font-bold text-zinc-950 hover:bg-rose-300">Resume</button>
          <button type="button" data-action="restart" class="rounded border border-white/15 px-4 py-2 hover:border-rose-400">Restart</button>
          <button type="button" data-action="exit" class="rounded border border-white/15 px-4 py-2 hover:border-rose-400">Return to menu</button>
        </div>
        <button type="button" data-action="dragAim" class="mt-3 rounded border border-white/15 px-4 py-2 hover:border-rose-400" ${captureFailed ? '' : 'hidden'}>Play with drag aim</button>
      </section>`;
    screen.querySelector('[data-pause-message]').textContent = message;
    screen.querySelector('[data-action="resume"]').focus();
  }

  function showScreen(markup) {
    game.hidden = true;
    hud.hidden = true;
    screen.className = '';
    screen.innerHTML = markup;
  }

  const actions = {
    settings: () => showScreen(settingsView(preferences)),
    menu: () => showMenu(),
    start: () => handlers.onStart?.(),
    pause: () => handlers.onPause?.(),
    resume: () => handlers.onResume?.(),
    dragAim: () => handlers.onDragAim?.(),
    restart: () => handlers.onRestart?.(),
    exit: () => handlers.onExit?.(),
  };
  function onClick(event) {
    const action = event.target.closest('button[data-action]')?.dataset.action;
    if (Object.hasOwn(actions, action)) actions[action]();
  }

  function onChange({ target }) {
    if (target.name === 'mode') {
      menuData = { ...menuData, modeId: target.value };
      handlers.onModeChange?.(target.value);
    }
    if (target.name === 'weapon') {
      menuData = { ...menuData, weaponId: target.value };
      handlers.onWeaponChange?.(target.value);
    }
  }

  function onInput({ target }) {
    const field = SETTINGS_FIELDS.find(({ id }) => id === target.dataset.setting);
    if (!field) return;
    const value = target.valueAsNumber;
    target.labels[0].querySelector('output').value = `${value}${field.unit ?? ''}`;
    preferences = { ...preferences, [field.id]: value };
    handlers.onSettingsChange?.({ [field.id]: value });
  }

  shell.addEventListener('click', onClick);
  shell.addEventListener('change', onChange);
  shell.addEventListener('input', onInput);

  return {
    showMenu(data) {
      if (data?.settings) preferences = data.settings;
      showMenu(data);
    },
    showGame,
    updateHUD(data) {
      const values = {
        mode: data.mode, timer: data.timer, weapon: data.weapon,
        score: data.score, hits: data.hits, misses: data.misses,
        accuracy: Number.isFinite(data.accuracy) ? `${data.accuracy.toFixed(1)}%` : undefined,
        magazine: data.magazine, reserve: data.reserve,
        reload: data.reloading ? 'Reloading…' : data.magazine === 0 ? 'R · Reload' : '',
      };
      for (const [key, value] of Object.entries(values)) {
        const label = value == null ? '—' : String(value);
        if (hudFields[key].textContent !== label) hudFields[key].textContent = label;
      }
      if (Number.isFinite(data.crosshairSize)) {
        const size = `${data.crosshairSize}px`;
        if (crosshair.style.getPropertyValue('--crosshair') !== size) crosshair.style.setProperty('--crosshair', size);
      }
    },
    showPause,
    showResults: (data) => showScreen(resultsView(data)),
    showSettings(data) {
      preferences = data ?? preferences;
      showScreen(settingsView(preferences));
    },
    getGameViewport: () => viewport,
    destroy() {
      shell.removeEventListener('click', onClick);
      shell.removeEventListener('change', onChange);
      shell.removeEventListener('input', onInput);
      shell.remove();
    },
  };
}
