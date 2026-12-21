import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from 'three';

const MAX_IMPACTS = 512;

export class SprayMode {
  constructor({ spawn, emit }, {
    size = 1.42, radius = size, distance = 5,
    position = { x: 0, y: 1.8, z: -distance },
  } = {}) {
    this.spawn = spawn;
    this.emit = emit;
    this.options = { position, radius, color: 0x4787b4 };
    this.impacts = [];
  }

  start() {
    this.board = this.spawn(this.options);
    if (!this.board) return;

    const geometry = new BufferGeometry();
    this.positions = new BufferAttribute(new Float32Array(MAX_IMPACTS * 3), 3);
    geometry.setAttribute('position', this.positions);
    geometry.setDrawRange(0, 0);

    this.markers = new Points(geometry, new PointsMaterial({
      color: 0xff714f, size: 0.065, toneMapped: false,
    }));
    this.markers.name = 'Spray impact marks';
    this.markers.frustumCulled = false;
    this.markers.raycast = () => {};
    this.board.add(this.markers);
    this.markerIndex = 0;
  }

  onShot({ hit, targetId, point }) {
    if (!hit || targetId !== this.board?.userData.targetId || !point?.isVector3) return;
    const local = this.board.worldToLocal(point.clone());
    const impact = {
      x: point.x, y: point.y, z: point.z,
      surfaceX: local.x, surfaceY: local.y,
    };
    if (this.impacts.length === MAX_IMPACTS) this.impacts.shift();
    this.impacts.push(impact);

    // Flatten the visualization just above the face. Only the board receives hits.
    this.positions.setXYZ(this.markerIndex, local.x, local.y, this.options.radius * 0.103);
    this.markerIndex = (this.markerIndex + 1) % MAX_IMPACTS;
    this.positions.needsUpdate = true;
    this.markers.geometry.setDrawRange(0, this.impacts.length);
    this.emit('spray-impact', { targetId, impact: { ...impact } });
  }

  getState() {
    return { sprayImpacts: this.impacts.map((impact) => ({ ...impact })) };
  }
}
