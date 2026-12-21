const DEFAULT_SENSITIVITY = 0.002;
const DEFAULT_MOVE_SPEED = 5.8;
const DEFAULT_BOUNDS = { x: 21.5, z: 17.5 };

export class PlayerController {
  constructor({ camera, canvas, sensitivity = DEFAULT_SENSITIVITY, moveSpeed = DEFAULT_MOVE_SPEED, bounds = DEFAULT_BOUNDS } = {}) {
    if (!camera?.rotation || !camera?.position) {
      throw new TypeError('PlayerController requires a Three.js camera.');
    }

    this.camera = camera;
    this.canvas = canvas ?? null;
    this.sensitivity = DEFAULT_SENSITIVITY;
    this.moveSpeed = moveSpeed;
    this.bounds = { ...DEFAULT_BOUNDS, ...bounds };
    this.keys = new Set();
    this.velocityX = 0;
    this.velocityZ = 0;
    this.pitch = camera.rotation.x;
    this.yaw = camera.rotation.y;
    this.disposed = false;
    this.dragAim = false;
    this.lockListeners = new Set();
    this.document = this.canvas?.ownerDocument ?? globalThis.document ?? null;
    this.keyboardTarget = globalThis.window ?? null;

    camera.rotation.order = 'YXZ';
    this.setSensitivity(sensitivity);

    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handlePointerLockChange = this.handlePointerLockChange.bind(this);

    this.document?.addEventListener('mousemove', this.handleMouseMove);
    this.canvas?.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas?.addEventListener('pointermove', this.handlePointerMove);
    this.document?.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.keyboardTarget?.addEventListener('keydown', this.handleKeyDown);
    this.keyboardTarget?.addEventListener('keyup', this.handleKeyUp);
    this.keyboardTarget?.addEventListener('blur', this.handleBlur);
  }

  get isLocked() {
    return Boolean(this.canvas && this.document?.pointerLockElement === this.canvas);
  }

  setDragAim(active) {
    this.dragAim = active;
    this.dragX = undefined;
    if (!active) this.keys.clear();
  }

  handlePointerDown(event) {
    if (!this.dragAim || event.button !== 1) return;
    event.preventDefault();
    this.dragX = event.clientX;
    this.dragY = event.clientY;
    this.canvas?.setPointerCapture?.(event.pointerId);
  }

  handlePointerMove(event) {
    if (!this.dragAim || !(event.buttons & 4) || this.dragX === undefined) return;
    this.look(event.clientX - this.dragX, event.clientY - this.dragY);
    this.dragX = event.clientX;
    this.dragY = event.clientY;
  }

  handleMouseMove(event) {
    if (!this.isLocked || this.disposed) return;
    this.look(event.movementX, event.movementY);
  }

  look(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;
    this.pitch = Math.max(-Math.PI / 2 + 0.025, Math.min(Math.PI / 2 - 0.025, this.pitch));
    this.syncCameraRotation();
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key) && (this.isLocked || this.dragAim)) {
      event.preventDefault();
      this.keys.add(key);
    }
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  handleBlur() {
    this.keys.clear();
  }

  handlePointerLockChange() {
    for (const listener of this.lockListeners) listener(this.isLocked);
    if (!this.isLocked) this.keys.clear();
  }

  syncCameraRotation() {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(delta) {
    if (this.disposed || !Number.isFinite(delta) || delta <= 0) return;

    const forwardInput = Number(this.keys.has('w') || this.keys.has('arrowup')) - Number(this.keys.has('s') || this.keys.has('arrowdown'));
    const strafeInput = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
    const inputLength = Math.hypot(forwardInput, strafeInput) || 1;
    const forward = forwardInput / inputLength;
    const strafe = strafeInput / inputLength;
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const targetX = (forwardX * forward + rightX * strafe) * this.moveSpeed;
    const targetZ = (forwardZ * forward + rightZ * strafe) * this.moveSpeed;
    const blend = 1 - Math.exp(-12 * Math.min(delta, 0.1));

    this.velocityX += (targetX - this.velocityX) * blend;
    this.velocityZ += (targetZ - this.velocityZ) * blend;
    this.camera.position.x = Math.max(-this.bounds.x, Math.min(this.bounds.x, this.camera.position.x + this.velocityX * delta));
    this.camera.position.z = Math.max(-this.bounds.z, Math.min(this.bounds.z, this.camera.position.z + this.velocityZ * delta));

    if (!forwardInput && !strafeInput) {
      const drag = Math.exp(-14 * Math.min(delta, 0.1));
      this.velocityX *= drag;
      this.velocityZ *= drag;
    }
  }

  applyRecoil({ pitch = 0, yaw = 0 } = {}) {
    if (!Number.isFinite(pitch) || !Number.isFinite(yaw)) return;
    this.pitch = Math.max(-Math.PI / 2 + 0.025, Math.min(Math.PI / 2 - 0.025, this.pitch + pitch));
    this.yaw += yaw;
    this.syncCameraRotation();
  }

  setSensitivity(value) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError('Sensitivity must be a positive finite number.');
    }
    this.sensitivity = Math.max(0.0001, Math.min(0.02, value));
    return this.sensitivity;
  }

  onPointerLockChange(callback) {
    if (typeof callback !== 'function') throw new TypeError('Pointer lock listener must be a function.');
    this.lockListeners.add(callback);
    callback(this.isLocked);
    return () => this.lockListeners.delete(callback);
  }

  async requestPointerLock() {
    if (!this.canvas?.requestPointerLock) throw new Error('Pointer Lock API is unavailable.');
    await this.canvas.requestPointerLock();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.keys.clear();
    this.lockListeners.clear();
    this.document?.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas?.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas?.removeEventListener('pointermove', this.handlePointerMove);
    this.document?.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.keyboardTarget?.removeEventListener('keydown', this.handleKeyDown);
    this.keyboardTarget?.removeEventListener('keyup', this.handleKeyUp);
    this.keyboardTarget?.removeEventListener('blur', this.handleBlur);
    if (this.isLocked) this.document?.exitPointerLock?.();
  }
}
