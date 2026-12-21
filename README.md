# VAL AIM

A browser based first person aim training environment built with Three.js, Vite and Tailwind CSS v4.

## Run locally

```sh
npm install
npm run dev
```

Click **Initialize Session** to enter pointer lock. Use **W A S D** to move, the mouse to aim, and **Escape** to release pointer lock. Click the range to resume.

## Scripts

- `npm run dev` starts the Vite development server.
- `npm run build` creates the production bundle in `dist/`.
- `npm run preview` serves the production bundle locally.
- `npm test` runs the Vitest suite.

## Engine API

`GameEngine` is exported from `src/core/GameEngine.js`. It accepts `{ mount, onError }`, starts and stops its animation loop, and returns `{ scene, camera, renderer, canvas, playerController }` from `getContext()`. `onUpdate(callback)` passes `{ delta, elapsed, deltaTime, elapsedTime }` and returns an unsubscribe function.

`PlayerController` is exported from `src/core/PlayerController.js`; `buildArena(scene)` is exported from `src/core/buildArena.js`.
