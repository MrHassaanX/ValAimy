import { modeName } from './MenuView.js';

export function resultsView(data = {}) {
  const values = [
    ['Total shots', data.totalShots ?? 0],
    ['Hits', data.hits ?? 0],
    ['Misses', data.misses ?? 0],
    ['Accuracy', `${(data.accuracy ?? 0).toFixed(1)}%`],
    ['Average reaction', Number.isFinite(data.averageReactionMs) ? `${Math.round(data.averageReactionMs)} ms` : '—'],
    ['Best score', data.bestScore ?? data.score ?? 0],
  ];
  return `
    <section class="mx-auto w-full max-w-3xl px-5 py-12 md:py-20">
      <p class="mb-3 font-mono text-sm uppercase tracking-[.24em] text-rose-400">${modeName(data.modeId)}</p>
      <h1 class="text-4xl font-black tracking-tight md:text-6xl">Session results</h1>
      <dl class="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div class="col-span-full rounded border border-rose-500/40 bg-rose-950/35 p-5">
          <dt class="text-sm text-rose-300">Final score</dt><dd class="mt-1 font-mono text-5xl font-bold">${data.score ?? 0}</dd>
        </div>
        ${values.map(([label, value]) => `
          <div class="rounded border border-white/10 bg-zinc-900/80 p-4">
            <dt class="text-sm text-zinc-400">${label}</dt><dd class="mt-1 font-mono text-xl">${value}</dd>
          </div>`).join('')}
      </dl>
      <div class="mt-7 flex flex-wrap gap-3">
        <button type="button" data-action="restart" class="rounded bg-rose-500 px-6 py-3 font-bold text-zinc-950 transition hover:bg-rose-300">Retry</button>
        <button type="button" data-action="exit" class="rounded border border-white/15 px-6 py-3 transition hover:border-rose-400">Return to menu</button>
      </div>
    </section>`;
}
