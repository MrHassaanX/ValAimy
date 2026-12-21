import * as THREE from 'three';

const isTarget = (object) => Boolean(object?.userData?.isAimTarget);

function findTargetRoot(object) {
  let current = object;
  while (current) {
    if (isTarget(current)) return current;
    current = current.parent;
  }
  return null;
}

export class HitDetection {
  constructor({ camera, getTargets = () => [], maxDistance = 200, random = Math.random } = {}) {
    if (!camera?.isCamera) throw new TypeError('HitDetection requires a Three.js camera.');
    if (typeof getTargets !== 'function') throw new TypeError('getTargets must be a function.');
    this.camera = camera;
    this.getTargets = getTargets;
    this.maxDistance = maxDistance;
    this.random = random;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = maxDistance;
  }

  shoot(spread = 0) {
    this.camera.updateWorldMatrix(true, false);
    const origin = this.camera.getWorldPosition(new THREE.Vector3());
    const rotation = this.camera.getWorldQuaternion(new THREE.Quaternion());
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(rotation).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation).normalize();
    const angle = Math.max(0, Number.isFinite(spread) ? spread : 0);
    const radius = Math.sqrt(Math.max(0, Math.min(1, Number(this.random?.()) || 0))) * angle;
    const directionAngle = Math.max(0, Math.min(1, Number(this.random?.()) || 0)) * Math.PI * 2;
    const direction = forward
      .addScaledVector(right, Math.tan(radius * Math.cos(directionAngle)))
      .addScaledVector(up, Math.tan(radius * Math.sin(directionAngle)))
      .normalize();
    this.raycaster.set(origin, direction);

    const targets = (this.getTargets() ?? []).filter(isTarget);
    const roots = new Set();
    for (const target of targets) {
      let root = target;
      while (root.parent) root = root.parent;
      roots.add(root);
    }
    for (const root of roots) root.updateMatrixWorld?.(true);
    const intersections = targets.length ? this.raycaster.intersectObjects(targets, true) : [];
    let validIntersection = null;
    let target = null;
    for (const intersection of intersections) {
      const candidate = findTargetRoot(intersection.object);
      if (candidate) {
        validIntersection = intersection;
        target = candidate;
        break;
      }
    }

    if (!validIntersection) {
      return {
        hit: false,
        targetId: null,
        point: this.raycaster.ray.at(this.maxDistance, new THREE.Vector3()),
        normal: null,
        object: null,
        distance: this.maxDistance,
      };
    }

    const normal = validIntersection.face?.normal
      ? validIntersection.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(validIntersection.object.matrixWorld)).normalize()
      : null;
    const targetId = target.userData.targetId ?? target.userData.id ?? target.uuid;
    return {
      hit: true,
      targetId,
      point: validIntersection.point.clone(),
      normal,
      object: validIntersection.object,
      target,
      distance: validIntersection.distance,
    };
  }
}
