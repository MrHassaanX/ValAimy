export function hudView() {
  return `
    <div class="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-7" data-hud hidden>
      <header class="flex items-start justify-between gap-2">
        <div class="rounded border border-white/15 bg-zinc-950/85 px-3 py-2">
          <p class="text-xs uppercase tracking-widest text-rose-300" data-hud-field="mode"></p>
          <p class="font-mono text-2xl tabular-nums" data-hud-field="timer"></p>
        </div>
        <button type="button" data-action="pause" class="pointer-events-auto rounded border border-white/15 bg-zinc-950/90 px-3 py-2 text-sm hover:border-rose-400">Pause</button>
      </header>
      <div data-crosshair class="absolute left-1/2 top-1/2 size-[var(--crosshair,18px)] -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
        <span class="absolute left-0 top-1/2 h-px w-[32%] -translate-y-1/2 bg-white shadow-[0_0_4px_#000]"></span>
        <span class="absolute right-0 top-1/2 h-px w-[32%] -translate-y-1/2 bg-white shadow-[0_0_4px_#000]"></span>
        <span class="absolute left-1/2 top-0 h-[32%] w-px -translate-x-1/2 bg-white shadow-[0_0_4px_#000]"></span>
        <span class="absolute bottom-0 left-1/2 h-[32%] w-px -translate-x-1/2 bg-white shadow-[0_0_4px_#000]"></span>
      </div>
      <p data-drag-controls class="absolute inset-x-0 top-20 mx-auto w-fit rounded bg-zinc-950/85 px-3 py-2 text-center text-xs text-white" hidden>Middle mouse drag to aim · Left fire · Esc pause</p>
      <footer class="flex flex-wrap items-end justify-between gap-2">
        <dl class="flex flex-wrap gap-4 rounded border border-white/15 bg-zinc-950/85 px-4 py-2 sm:gap-7">
          ${[['score', 'Score'], ['hits', 'Hits'], ['misses', 'Misses'], ['accuracy', 'Accuracy']].map(([field, label]) => `
            <div><dt class="text-xs text-zinc-400">${label}</dt><dd class="font-mono tabular-nums" data-hud-field="${field}"></dd></div>`).join('')}
        </dl>
        <div class="rounded border border-white/15 bg-zinc-950/85 px-4 py-2 text-right">
          <p class="text-xs uppercase tracking-widest text-zinc-400" data-hud-field="weapon"></p>
          <p class="font-mono text-xl tabular-nums"><span data-hud-field="magazine"></span><span class="text-zinc-400"> / <span data-hud-field="reserve"></span></span></p>
          <p class="text-xs text-rose-300" data-hud-field="reload"></p>
        </div>
      </footer>
    </div>`;
}
