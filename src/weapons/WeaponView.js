import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Dimensions here are in view-space units and describe original game meshes.
const LONG_GUNS = {
  vandal: { finish: 0x454849, furniture: 0x443536, handguard: 0.43, extension: 0.21, magazineTilt: -0.26, sight: 'iron' },
  phantom: { finish: 0x444b54, furniture: 0x2f363e, handguard: 0.54, extension: 0.36, magazineTilt: -0.08, sight: 'reflex' },
  guardian: { finish: 0x6d6a5b, furniture: 0x353d34, handguard: 0.47, extension: 0.24, magazineTilt: -0.03, sight: 'reflex' },
  operator: { finish: 0x58594e, furniture: 0x3d4141, handguard: 0.48, extension: 0.49, magazineTilt: 0, sight: 'scope' },
};

export class WeaponView {
  constructor(profile) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.03, 8);
    this.model = new THREE.Group();
    this.model.name = `${profile.displayName} first-person model`;
    this.scene.add(this.model);
    this.scene.add(new THREE.HemisphereLight(0xebeff5, 0x9a7762, 2.0));
    const key = new THREE.DirectionalLight(0xffeddb, 2.9);
    key.position.set(-2, 3, -2);
    this.scene.add(key);

    this.boxGeometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.075);
    this.tubeGeometry = new THREE.CylinderGeometry(1, 1, 1, 16);
    this.roundGeometry = new THREE.SphereGeometry(1, 16, 10);
    this.scopeTube = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
    this.scopeRim = new THREE.RingGeometry(0.73, 1, 24);
    this.materials = [];
    this.dark = this.material(0x262829, 0.82, 0.12);
    this.steel = this.material(0x62666a, 0.46, 0.67);
    this.glove = this.material(0x51483d, 0.95, 0);
    this.sleeve = this.material(0x303a40, 0.95, 0);
    this.kick = 0;
    this.flashTime = 0;
    this.aim = 0;
    this.bob = 0;
    this.isSidearm = profile.category === 'sidearm';

    if (this.isSidearm) this.buildSidearm();
    else this.buildLongGun(LONG_GUNS[profile.id] ?? LONG_GUNS.vandal);

    const flashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd28a, toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(flashMaterial);
    this.flash = this.mesh(this.roundGeometry, [0.067, 0.068, 0.17], [0, 0.054, this.muzzle - 0.075], flashMaterial);
    this.flash.visible = false;
    this.update(0, {}, 0);
  }

  material(color, roughness, metalness = 0.35) {
    const material = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.materials.push(material);
    return material;
  }

  mesh(geometry, size, position, material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(...size);
    mesh.position.set(...position);
    this.model.add(mesh);
    return mesh;
  }

  box(size, position, material) {
    return this.mesh(this.boxGeometry, size, position, material);
  }

  tube(radius, length, position, material) {
    const mesh = this.mesh(this.tubeGeometry, [radius, length, radius], position, material);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  round(size, position, material) {
    return this.mesh(this.roundGeometry, size, position, material);
  }

  buildLongGun(config) {
    const finish = this.material(config.finish, 0.49);
    const furniture = this.material(config.furniture, 0.74, 0.15);
    const scoped = config.sight === 'scope';
    const receiverWidth = scoped ? 0.157 : 0.131;
    const frontZ = -0.31 - config.handguard;
    const handguardZ = -0.31 - config.handguard / 2;
    this.box([receiverWidth, 0.126, 0.52], [0, 0.018, -0.055], finish);
    this.box([receiverWidth * 0.9, 0.055, 0.42], [0, -0.052, -0.055], this.dark);
    this.box([receiverWidth * 0.92, 0.042, 0.44], [0, 0.089, -0.065], this.steel);
    this.box([0.11, 0.105, config.handguard], [0, 0.053, handguardZ], furniture);
    this.box([0.084, 0.026, config.handguard], [0, 0.112, handguardZ], this.dark);
    this.box([0.094, 0.045, 0.35], [0, -0.005, 0.31], finish);
    this.box([0.11, 0.135, 0.235], [0, -0.025, 0.42], furniture);
    this.box([0.12, 0.152, 0.03], [0, -0.025, 0.55], this.dark);

    for (let i = 0; i < 7; i += 1) {
      const z = -0.329 - i * config.handguard / 7;
      this.box([0.092, 0.012, 0.018], [0, 0.129, z], this.steel);
      for (const side of [-1, 1]) this.box([0.005, 0.016, 0.038], [side * 0.057, 0.054, z], this.dark);
    }

    this.tube(0.022, config.extension, [0, 0.054, frontZ - config.extension / 2], this.steel);
    this.muzzle = frontZ - config.extension;
    const wideMuzzle = config.extension > 0.3;
    const muzzleLength = config === LONG_GUNS.phantom ? 0.20 : 0.075;
    this.tube(wideMuzzle ? 0.042 : 0.03, muzzleLength, [0, 0.054, this.muzzle + muzzleLength / 2], this.dark);
    this.tube(0.018, 0.006, [0, 0.054, this.muzzle - 0.001], this.dark);
    this.box([0.009, 0.049, 0.13], [receiverWidth / 2, 0.036, -0.123], this.dark);
    this.box([0.026, 0.018, 0.043], [receiverWidth / 2 + 0.012, 0.009, 0.086], this.steel);

    this.box([0.077, 0.20, 0.094], [0, -0.158, 0.055], furniture).rotation.x = 0.2;
    this.magazine = this.box(
      [0.075, scoped ? 0.14 : 0.22, 0.12], [0, -0.134, -0.234], finish,
    );
    this.magazine.rotation.x = config.magazineTilt;
    this.magazineY = this.magazine.position.y;
    this.round([0.074, 0.089, 0.067], [0.026, -0.165, 0.058], this.glove);
    this.round([0.074, 0.078, 0.092], [-0.035, -0.052, handguardZ + 0.05], this.glove);
    this.round([0.077, 0.102, 0.28], [0.006, -0.233, 0.282], this.sleeve).rotation.x = -0.24;
    this.round([0.074, 0.086, 0.34], [-0.115, -0.235, handguardZ + 0.31], this.sleeve).rotation.x = -0.48;

    if (scoped) {
      this.box([0.131, 0.059, 0.24], [0, 0.125, -0.075], this.dark);
      const lining = this.material(0x20262a, 0.55, 0.08);
      lining.side = THREE.DoubleSide;
      this.mesh(this.scopeTube, [0.065, 0.43, 0.065], [0, 0.195, -0.132], lining).rotation.x = Math.PI / 2;
      for (const [radius, length, z] of [[0.085, 0.091, -0.34], [0.076, 0.078, 0.082]]) {
        this.mesh(this.scopeTube, [radius, length, radius], [0, 0.195, z], lining).rotation.x = Math.PI / 2;
        this.mesh(this.scopeRim, [radius, radius, 1], [0, 0.195, z + length / 2], finish);
      }
      this.box([0.048, 0.035, 0.047], [0, 0.267, -0.124], this.steel);
      this.sightHeight = 0.195;
    } else {
      this.box([0.062, 0.034, 0.08], [0, 0.141, frontZ + 0.05], this.dark);
      this.box([0.014, 0.028, 0.018], [0, 0.164, frontZ + 0.05], this.steel);
      const rearY = config.sight === 'reflex' ? 0.155 : 0.139;
      for (const side of [-1, 1]) {
        this.box([0.018, 0.058, 0.058], [side * 0.034, rearY, 0.036], finish);
      }
      this.sightHeight = 0.177;
    }
  }

  buildSidearm() {
    const finish = this.material(0x75797b, 0.42, 0.65);
    const grip = this.material(0x584239, 0.81, 0.08);
    this.box([0.122, 0.097, 0.38], [0, 0.018, -0.097], finish);
    this.box([0.094, 0.06, 0.42], [0, 0.092, -0.226], finish);
    this.tube(0.040, 0.38, [0, 0.054, -0.33], finish);
    this.cylinder = this.tube(0.085, 0.164, [0, 0.043, -0.12], this.steel);
    for (let i = 0; i < 6; i += 1) {
      const angle = i * Math.PI / 3;
      this.tube(0.018, 0.145, [0.068 * Math.cos(angle), 0.043 + 0.068 * Math.sin(angle), -0.12], finish);
    }
    this.box([0.084, 0.182, 0.11], [0, -0.111, 0.073], grip).rotation.x = 0.32;
    this.box([0.023, 0.026, 0.03], [0, 0.134, -0.455], this.dark);
    this.round([0.079, 0.085, 0.089], [0.036, -0.091, 0.09], this.glove);
    this.round([0.065, 0.077, 0.08], [-0.055, -0.129, 0.07], this.glove);
    this.round([0.071, 0.1, 0.24], [-0.016, -0.174, 0.27], this.sleeve).rotation.x = -0.29;
    this.muzzle = -0.52;
    this.sightHeight = 0.147;
  }

  fire() {
    this.kick = this.isSidearm ? 1.2 : 1;
    this.flashTime = 0.044;
    this.flash.visible = true;
  }

  update(delta, ammo, speed) {
    const blend = 1 - Math.exp(-17 * delta);
    this.aim += (Number(Boolean(ammo.isAiming)) - this.aim) * blend;
    this.bob += speed * delta * 2.25;
    const sway = Math.min(1, speed / 3.5) * (1 - 0.75 * this.aim);
    const reloading = ammo.isReloading
      ? Math.sin(Math.PI * (1 - ammo.reloadTimeRemaining / ammo.profile.reloadDuration))
      : 0;
    if (this.magazine) this.magazine.position.y = this.magazineY - 0.19 * reloading;
    if (this.cylinder) this.cylinder.rotation.z = reloading * 0.65;

    this.model.position.set(
      (this.isSidearm ? 0.28 : 0.44) * (1 - this.aim) + Math.sin(this.bob) * 0.016 * sway,
      THREE.MathUtils.lerp(-0.34, -this.sightHeight, this.aim) - reloading * 0.37
        + Math.cos(this.bob * 2) * 0.009 * sway,
      -0.90 + this.kick * 0.10,
    );
    this.model.rotation.set(this.kick * 0.11 - reloading * 0.31, 0.12 * (1 - this.aim), -reloading * 0.32);
    this.kick *= Math.exp(-16 * delta);
    if (this.flashTime <= 0) this.flash.visible = false;
    else this.flashTime -= delta;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  render(renderer) {
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.clearDepth();
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.autoClear = autoClear;
    }
  }

  dispose() {
    this.scene.clear();
    this.boxGeometry.dispose();
    this.tubeGeometry.dispose();
    this.roundGeometry.dispose();
    this.scopeTube.dispose();
    this.scopeRim.dispose();
    for (const material of this.materials) material.dispose();
  }
}
