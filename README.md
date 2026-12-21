# VAL AIM

VAL AIM is a browser-based first-person aim trainer. The indoor range offers five 30-second drills, five visible first-person weapons, live ammunition and performance feedback, and a results screen with personal bests. Settings and the latest 50 completed sessions are stored in the current browser.

## Technology

Vanilla JavaScript and HTML, Three.js, Tailwind CSS v4, Vite, and Vitest.

## Installation and local development

Use Node.js 20.19+ or 22.12+ and a desktop browser with WebGL 2 and Pointer Lock support.

```sh
npm ci
npm run dev
```

Open the URL Vite prints, select a drill and weapon, and click **Play** to capture the mouse. If the browser blocks capture, choose **Play with drag aim** and hold the middle mouse button while moving the mouse to look around.

## Build

```sh
npm test
npm run build
npm run preview
```

The production build is written to `dist/`. Preview serves that build locally. GitHub Pages is currently disabled for the repository.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Look and aim |
| WASD or arrow keys | Move |
| Left mouse button | Fire |
| Right mouse button | Aim down sights on supported weapons |
| R | Reload from reserves |
| Esc | Release the pointer and pause |

Settings cover sensitivity, field of view, crosshair size, target size and sound volume. The weapon selector offers Vandal, Phantom, Sheriff, Guardian and Operator.

## Training modes

| Mode | Drill |
| --- | --- |
| Practice | Shoot a group of static targets that replenish as they are hit. |
| Flick training | Snap to a single target as it replaces itself at a new position. |
| Tracking | Keep fire on a moving target. |
| Spray control | Read the impact pattern on a persistent board and compensate for recoil. |
| Burst training | Land short bursts with a pause between strings. |

The score awards 100 points per hit and 50 more for each destroyed target. Reaction time samples the first hit on each target. Personal bests are separate for each mode and weapon combination.

## Architecture

- `src/main.js` owns the session lifecycle and connects the game and UI.
- `src/ui/` renders the menu, HUD, settings, pause and results screens. Its persistent viewport hosts the Three.js canvas.
- `src/core/` contains the arena, renderer loop and pointer-locked player controller. `GameEngine.getContext()` exposes the scene, camera, renderer, canvas and player controller. `onUpdate()` registers a frame callback and returns an unsubscribe function.
- `src/weapons/` and `src/systems/` manage weapon profiles, ammunition, recoil, spread, hit detection and bullet impacts.
- `src/targets/` and `src/modes/` manage targets and drill rules.
- `src/stats/` calculates session results. `src/storage/` keeps settings, personal bests and recent results in local storage.

## Current limitations

- The range is designed for a desktop mouse and keyboard.
- Weapon handling approximates the named weapons. Sheriff has no ADS.
- Progress belongs to the current browser profile and can be cleared with site data.
- Abandoned and restarted sessions are excluded from completed-session history.
