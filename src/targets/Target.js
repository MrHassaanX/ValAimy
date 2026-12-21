import { CylinderGeometry, Group, Mesh, MeshBasicMaterial } from 'three';

const SPAWN_SECONDS = 0.16;
const FLASH_SECONDS = 0.14;

export class Target {
  constructor({ radius, position, color = 0x32d7eb, movement = null }) {
    this.radius = radius;
    this.origin = position.clone();
    this.movement = movement;
    this.age = 0;
    this.flash = 0;

    const object = new Group();
    object.name = 'Aim target';
    object.userData.isAimTarget = true;
    object.userData.targetId = object.uuid;
    object.position.copy(position);
    this.object = object;
    this.id = object.uuid;

    // The cylinder's axis becomes Z so the face points towards the range entrance.
    this.addDisc(radius, radius * 0.12, 0, 0x1a2d40);
    this.face = this.addDisc(radius * 0.92, radius * 0.018, radius * 0.06, color);
    this.faceColor = this.face.material.color.clone();
    this.addDisc(radius * 0.59, radius * 0.018, radius * 0.073, 0x203547);
    this.addDisc(radius * 0.27, radius * 0.018, radius * 0.086, 0xeafaff);
    this.update(0);
  }

  addDisc(radius, depth, z, color) {
    const geometry = new CylinderGeometry(radius, radius, depth, 48);
    const material = new MeshBasicMaterial({ color, toneMapped: false });
    const disc = new Mesh(geometry, material);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = z;
    this.object.add(disc);
    return disc;
  }

  flashHit() {
    this.flash = FLASH_SECONDS;
    this.face.material.color.set(0xffae62);
  }

  update(delta) {
    this.age += delta;
    const progress = Math.min(1, this.age / SPAWN_SECONDS);
    this.object.scale.setScalar(1 - 0.22 * (1 - progress) ** 3);

    if (this.movement) {
      const { speed, xAmplitude, yAmplitude } = this.movement;
      const phase = this.age * speed;
      this.object.position.x = this.origin.x + Math.sin(phase) * xAmplitude;
      this.object.position.y = this.origin.y + Math.sin(phase * 2) * yAmplitude;
    }

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - delta);
      if (this.flash === 0) this.face.material.color.copy(this.faceColor);
    }
  }

  dispose() {
    this.object.removeFromParent();
    this.object.traverse(({ geometry, material }) => {
      geometry?.dispose();
      material?.dispose();
    });
    this.object.clear();
  }
}
