import * as THREE from 'three';
import { PlayerController } from './PlayerController.js';
import { buildArena } from './buildArena.js';

export class GameEngine {
  constructor({ mount, onError = () => {} } = {}) {
    if (!mount?.appendChild) throw new TypeError('GameEngine requires a mount element.');
    if (typeof onError !== 'function') throw new TypeError('onError must be a function.');

    this.mount = mount;
    this.onError = onError;
    this.updateCallbacks = new Set();
    this.running = false;
    this.disposed = false;
    this.frameId = null;
    this.elapsed = 0;
    this.previousFrameTime = 0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x242522);
    this.scene.fog = new THREE.Fog(0x242522, 34, 78);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 130);
    this.camera.position.set(0, 1.72, 10.5);
    this.camera.rotation.order = 'YXZ';

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (error) {
      this.onError(error);
      throw error;
    }

    this.renderer.setPixelRatio(Math.min(globalThis.window?.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(mount.clientWidth || globalThis.window?.innerWidth || 1, mount.clientHeight || globalThis.window?.innerHeight || 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'absolute inset-0 h-full w-full outline-none';
    this.renderer.domElement.setAttribute('aria-label', 'Three dimensional VAL AIM training range');
    this.renderer.domElement.tabIndex = 0;
    mount.appendChild(this.renderer.domElement);

    this.arena = buildArena(this.scene);
    this.playerController = new PlayerController({ camera: this.camera, canvas: this.renderer.domElement });
    this.handleResize = this.handleResize.bind(this);
    this.renderFrame = this.renderFrame.bind(this);
    globalThis.window?.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  start() {
    if (this.disposed || this.running) return;
    this.running = true;
    this.previousFrameTime = 0;
    this.frameId = globalThis.requestAnimationFrame(this.renderFrame);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.frameId !== null) globalThis.cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }

  renderFrame(timestamp) {
    if (!this.running || this.disposed) return;
    const frameDelta = this.previousFrameTime === 0 ? 0 : (timestamp - this.previousFrameTime) / 1000;
    const delta = Math.min(frameDelta, 0.05);
    this.previousFrameTime = timestamp;
    this.elapsed += delta;

    try {
      if (delta > 0) {
        this.playerController.update(delta);
        const frame = { delta, frameDelta, elapsed: this.elapsed, deltaTime: delta, elapsedTime: this.elapsed };
        for (const callback of [...this.updateCallbacks]) {
          callback(frame);
          if (!this.running || this.disposed) return;
        }
      }

      this.renderer.render(this.scene, this.camera);
      this.weaponView?.render(this.renderer);
      this.frameId = globalThis.requestAnimationFrame(this.renderFrame);
    } catch (error) {
      this.stop();
      this.onError(error);
    }
  }

  handleResize() {
    if (this.disposed) return;
    const width = this.mount.clientWidth || globalThis.window?.innerWidth || 1;
    const height = this.mount.clientHeight || globalThis.window?.innerHeight || 1;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.weaponView?.resize(this.camera.aspect);
    this.renderer.setPixelRatio(Math.min(globalThis.window?.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height, false);
  }

  getContext() {
    return { scene: this.scene, camera: this.camera, renderer: this.renderer, canvas: this.renderer.domElement, playerController: this.playerController };
  }

  onUpdate(callback) {
    if (typeof callback !== 'function') throw new TypeError('Update callback must be a function.');
    if (this.disposed) return () => {};
    this.updateCallbacks.add(callback);
    return () => this.updateCallbacks.delete(callback);
  }

  dispose() {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    globalThis.window?.removeEventListener('resize', this.handleResize);
    this.playerController.dispose();
    this.weaponView?.dispose();
    this.updateCallbacks.clear();

    const resources = new Set();
    this.scene.traverse((object) => {
      if (object.geometry) resources.add(object.geometry);
      if (object.shadow) resources.add(object.shadow);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material || resources.has(material)) continue;
        for (const value of Object.values(material)) {
          if (value?.isTexture) resources.add(value);
        }
        resources.add(material);
      }
    });
    for (const resource of resources) resource.dispose();

    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
