import { GameEngine } from './core/GameEngine.js';
import './styles/tailwind.css';

const app = document.querySelector('#app');

app.innerHTML = `
  <main class="relative min-h-screen overflow-hidden bg-[#080b12] text-slate-100">
    <div id="arena" class="absolute inset-0"></div>
    <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_25%,rgba(5,8,14,.58)_100%)]"></div>
    <div class="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#080b12]/70 via-transparent to-[#080b12]/80"></div>
    <header class="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-5 sm:p-8">
      <div><p class="text-[10px] font-bold tracking-[0.45em] text-cyan-300">VAL / AIM</p><p class="mt-1 text-[10px] tracking-[0.25em] text-slate-500">TACTICAL TRAINING SYSTEM</p></div>
      <div class="text-right"><p class="text-[10px] font-semibold tracking-[0.32em] text-slate-400">RANGE 01</p><p class="mt-1 flex items-center justify-end gap-2 text-[10px] tracking-[0.18em] text-emerald-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]"></span> SYSTEM ONLINE</p></div>
    </header>
    <div class="pointer-events-none absolute left-1/2 top-1/2 z-10 h-5 w-5 -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
      <span class="absolute left-1/2 top-0 h-1.5 w-px -translate-x-1/2 bg-cyan-200 shadow-[0_0_7px_#67e8f9]"></span><span class="absolute bottom-0 left-1/2 h-1.5 w-px -translate-x-1/2 bg-cyan-200 shadow-[0_0_7px_#67e8f9]"></span><span class="absolute left-0 top-1/2 h-px w-1.5 -translate-y-1/2 bg-cyan-200 shadow-[0_0_7px_#67e8f9]"></span><span class="absolute right-0 top-1/2 h-px w-1.5 -translate-y-1/2 bg-cyan-200 shadow-[0_0_7px_#67e8f9]"></span><span class="absolute left-1/2 top-1/2 h-0.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"></span>
    </div>
    <section id="start-panel" class="absolute left-1/2 top-1/2 z-20 w-[min(92vw,520px)] -translate-x-1/2 -translate-y-1/2 border border-white/10 bg-slate-950/75 p-7 text-center shadow-2xl shadow-cyan-950/30 backdrop-blur-xl sm:p-10">
      <div class="mx-auto mb-5 flex h-10 w-10 items-center justify-center border border-cyan-300/50 text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,.13)]"><span class="text-lg">＋</span></div><p class="text-[10px] font-semibold tracking-[0.42em] text-cyan-300">LIVE FIRE / SIMULATION</p><h1 class="mt-3 text-4xl font-black tracking-[0.08em] sm:text-5xl">ENTER THE <span class="text-cyan-300">RANGE</span></h1><p class="mx-auto mt-4 max-w-sm text-sm leading-6 text-slate-400">A controlled environment for precision, movement and focus. Lock in and take your position.</p>
      <button id="start-button" class="mt-7 w-full border border-cyan-200/70 bg-cyan-300 px-5 py-3 text-xs font-black tracking-[0.24em] text-slate-950 transition hover:bg-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-100 focus:ring-offset-2 focus:ring-offset-slate-950">INITIALIZE SESSION <span class="ml-2">↗</span></button>
      <p class="mt-4 text-[10px] tracking-[0.14em] text-slate-500">W A S D <span class="mx-1 text-slate-700">/</span> MOVE <span class="mx-2 text-slate-700">·</span> MOUSE <span class="mx-1 text-slate-700">/</span> AIM <span class="mx-2 text-slate-700">·</span> ESC <span class="mx-1 text-slate-700">/</span> PAUSE</p>
    </section>
    <div id="toast" class="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 text-center text-xs tracking-[0.12em] text-rose-300" role="status" aria-live="polite"></div>
    <footer class="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-5 sm:p-8"><div><p class="text-[9px] tracking-[0.3em] text-slate-500">MOVEMENT</p><p class="mt-1 text-[10px] tracking-[0.13em] text-slate-300">W A S D <span class="text-slate-600">·</span> FREE LOOK</p></div><div class="text-right"><p class="text-[9px] tracking-[0.3em] text-slate-500">SESSION STATUS</p><p id="session-status" class="mt-1 text-[10px] tracking-[0.13em] text-cyan-200">AWAITING OPERATOR</p></div></footer>
  </main>
`;

const arenaMount = document.querySelector('#arena');
const startPanel = document.querySelector('#start-panel');
const startButton = document.querySelector('#start-button');
const status = document.querySelector('#session-status');
const toast = document.querySelector('#toast');

function showError(error) {
  toast.textContent = error?.message ?? 'Unable to initialize the training environment.';
}

try {
  const engine = new GameEngine({ mount: arenaMount, onError: showError });
  const { playerController } = engine.getContext();
  playerController.onPointerLockChange((locked) => {
    startPanel.classList.toggle('hidden', locked);
    status.textContent = locked ? 'SESSION ACTIVE' : 'AWAITING OPERATOR';
  });
  startButton.addEventListener('click', async () => {
    toast.textContent = '';
    try {
      await playerController.requestPointerLock();
    } catch {
      toast.textContent = 'Pointer lock was unavailable. Click the range again to retry.';
    }
  });
  engine.start();
  window.addEventListener('beforeunload', () => engine.dispose(), { once: true });
} catch (error) {
  showError(error);
  status.textContent = 'RENDERER UNAVAILABLE';
  startButton.disabled = true;
  startButton.textContent = 'WEBGL REQUIRED';
}
