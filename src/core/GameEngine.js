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
    this.scene.background = new THREE.Color(0x080d14);
    this.scene.fog = new THREE.Fog(0x080d14, 34, 78);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 130);
    this.camera.position.set(0, 1.72, 10.5);
    this.camera.rotation.order = 'YXZ';

    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (error) {
      this.onError(error);
      throw error;
    }

    this.renderer.setPixelRatio(Math.min(globalThis.window?.devicePixelRatio || 1, 2));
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
    const delta = this.previousFrameTime === 0 ? 0 : Math.min((timestamp - this.previousFrameTime) / 1000, 0.05);
    this.previousFrameTime = timestamp;
    this.elapsed += delta;

    if (delta > 0) {
      this.playerController.update(delta);
      const frame = { delta, elapsed: this.elapsed, deltaTime: delta, elapsedTime: this.elapsed };
      for (const callback of [...this.updateCallbacks]) {
        try {
          callback(frame);
        } catch (error) {
          this.onError(error);
        }
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.frameId = globalThis.requestAnimationFrame(this.renderFrame);
  }

  handleResize() {
    if (this.disposed) return;
    const width = this.mount.clientWidth || globalThis.window?.innerWidth || 1;
    const height = this.mount.clientHeight || globalThis.window?.innerHeight || 1;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(globalThis.window?.devicePixelRatio || 1, 2));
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
    this.updateCallbacks.clear();

    this.scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          for (const value of Object.values(material)) {
            if (value?.isTexture) value.dispose();
          }
          material.dispose();
        }
      }
    });

    this.scene.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
