export const SETTINGS_FIELDS = [
  { id: 'sensitivity', label: 'Mouse sensitivity', min: 0.0001, max: 0.02, step: 0.0001, defaultValue: 0.002 },
  { id: 'fov', label: 'Camera FOV', min: 50, max: 110, step: 1, defaultValue: 72, unit: '°' },
  { id: 'crosshairSize', label: 'Crosshair size', min: 6, max: 40, step: 1, defaultValue: 18, unit: ' px' },
  { id: 'targetScale', label: 'Target size', min: 60, max: 150, step: 5, defaultValue: 100, unit: '%' },
  { id: 'volume', label: 'Sound volume', min: 0, max: 100, step: 1, defaultValue: 30, unit: '%' },
];

export function normalizePreferences(settings = {}) {
  return Object.fromEntries(SETTINGS_FIELDS.map(({ id, min, max, defaultValue }) => [
    id, Number.isFinite(settings[id]) ? Math.max(min, Math.min(max, settings[id])) : defaultValue,
  ]));
}

export function settingsView(settings) {
  const values = normalizePreferences(settings);
  return `
    <section class="mx-auto w-full max-w-xl px-5 py-12 md:py-20">
      <h1 class="mb-8 text-4xl font-black tracking-tight">Settings</h1>
      <div class="divide-y divide-white/10 rounded border border-white/10 bg-zinc-900/80">
        ${SETTINGS_FIELDS.map(({ id, label, min, max, step, unit = '' }) => `
          <label class="block p-5" for="preference-${id}">
            <span class="mb-2 flex justify-between gap-3"><span>${label}</span><output class="font-mono text-rose-300" for="preference-${id}">${values[id]}${unit}</output></span>
            <input class="block w-full accent-rose-500" id="preference-${id}" data-setting="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${values[id]}">
          </label>`).join('')}
      </div>
      <button type="button" data-action="menu" class="mt-6 rounded border border-white/15 px-5 py-2 transition hover:border-rose-400">Return to menu</button>
    </section>`;
}
