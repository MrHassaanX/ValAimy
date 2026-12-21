import { listWeaponProfiles } from '../weapons/weaponRegistry.js';

export const MODES = [
  { id: 'practice', name: 'Practice', description: 'Build consistency against static targets.' },
  { id: 'flick', name: 'Flick training', description: 'Snap to targets as they change positions.' },
  { id: 'tracking', name: 'Tracking', description: 'Stay on target through continuous movement.' },
  { id: 'spray', name: 'Spray control', description: 'Manage recoil through sustained fire.' },
  { id: 'burst', name: 'Burst training', description: 'Land short bursts with deliberate resets.' },
];

export function modeName(id) {
  return MODES.find((mode) => mode.id === id)?.name ?? 'Practice';
}

export function menuView({ modeId = 'practice', weaponId = 'vandal' } = {}) {
  return `
    <section class="mx-auto w-full max-w-6xl px-5 py-8 md:px-10 md:py-12">
      <div class="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <span class="font-mono text-sm font-bold tracking-[.32em] text-rose-400">VAL AIM</span>
        <button type="button" data-action="settings" class="rounded border border-white/15 px-4 py-2 text-sm transition hover:border-rose-400 hover:text-rose-300">Settings</button>
      </div>
      <h1 class="text-5xl font-black tracking-tight md:text-7xl">Training range<span class="text-rose-500">.</span></h1>
      <div class="mt-9 grid gap-7 md:grid-cols-[1fr_1.2fr]">
        <fieldset class="min-w-0">
          <legend class="mb-3 text-sm font-semibold uppercase tracking-[.2em] text-zinc-400">Training mode</legend>
          <div class="grid gap-2">
            ${MODES.map((mode) => `
              <label class="flex cursor-pointer items-center gap-3 rounded border border-white/10 bg-zinc-900/75 px-4 py-3 transition hover:border-rose-400/60 has-checked:border-rose-500 has-checked:bg-rose-950/45">
                <input class="accent-rose-500" type="radio" name="mode" value="${mode.id}" ${mode.id === modeId ? 'checked' : ''}>
                <span><span class="block font-semibold">${mode.name}</span><span class="text-sm text-zinc-400">${mode.description}</span></span>
              </label>`).join('')}
          </div>
        </fieldset>
        <fieldset class="min-w-0">
          <legend class="mb-3 text-sm font-semibold uppercase tracking-[.2em] text-zinc-400">Weapon</legend>
          <div class="grid gap-2">
            ${listWeaponProfiles().map((weapon) => `
              <label class="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded border border-white/10 bg-zinc-900/75 px-4 py-3 transition hover:border-rose-400/60 has-checked:border-rose-500 has-checked:bg-rose-950/45">
                <input class="accent-rose-500" type="radio" name="weapon" value="${weapon.id}" ${weapon.id === weaponId ? 'checked' : ''}>
                <span class="min-w-24 font-semibold">${weapon.displayName}</span>
                <span class="text-sm capitalize text-zinc-400">${weapon.fireMode}</span>
                <span class="ml-auto font-mono text-xs text-zinc-300">${weapon.magazineCapacity} mag · ${weapon.fireRate} RPM</span>
              </label>`).join('')}
          </div>
        </fieldset>
      </div>
      <div class="mt-7 flex flex-wrap items-center gap-5 border-t border-white/10 pt-6">
        <button type="button" data-action="start" class="rounded bg-rose-500 px-10 py-3 font-bold text-zinc-950 transition hover:bg-rose-300">Play</button>
        <p class="text-sm text-zinc-400">WASD Move · Mouse Aim & shoot · R Reload · Esc Pause</p>
      </div>
      <p data-menu-error role="status" class="mt-4 text-sm text-rose-300"></p>
    </section>`;
}
