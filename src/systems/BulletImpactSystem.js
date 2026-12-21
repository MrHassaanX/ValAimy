import * as THREE from 'three';

export class BulletImpactSystem {
  constructor({ scene = null, lifetime = 3, radius = 0.045 } = {}) {
    this.scene = scene;
    this.lifetime = lifetime;
    this.geometry = new THREE.SphereGeometry(radius, 8, 6);
    this.hitMaterial = new THREE.MeshBasicMaterial({ color: 0xffbd68, toneMapped: false });
    this.missMaterial = new THREE.MeshBasicMaterial({ color: 0x6de8ff, toneMapped: false });
    this.impacts = new Set();
    this.disposed = false;
  }

  setScene(scene) {
    if (this.disposed || !scene?.add) return false;
    this.scene = scene;
    for (const marker of this.impacts) scene.add(marker);
    return true;
  }

  addImpact(point, { normal = null, hit = false, targetId = null } = {}) {
    if (this.disposed || !point?.isVector3) return null;
    const marker = new THREE.Mesh(this.geometry, hit ? this.hitMaterial : this.missMaterial);
    marker.name = hit ? 'bullet impact' : 'bullet miss tracer endpoint';
    marker.position.copy(point);
    if (normal?.isVector3) marker.position.addScaledVector(normal, 0.012);
    marker.userData.targetId = targetId;
    marker.userData.isBulletImpact = true;
    marker.userData.remainingLifetime = this.lifetime;
    this.scene?.add(marker);
    this.impacts.add(marker);
    return marker;
  }

  update(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    for (const marker of this.impacts) {
      marker.userData.remainingLifetime -= delta;
      if (marker.userData.remainingLifetime <= 0) {
        marker.removeFromParent();
        this.impacts.delete(marker);
      }
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const marker of this.impacts) marker.removeFromParent();
    this.impacts.clear();
    this.geometry.dispose();
    this.hitMaterial.dispose();
    this.missMaterial.dispose();
  }
}
