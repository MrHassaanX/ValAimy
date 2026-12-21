import * as THREE from 'three';

const COLORS = { floor: 0x111925, wall: 0x171f2c, trim: 0x273648, cyan: 0x31d9f3, blue: 0x3378b8, amber: 0xe6a85c };

export function buildArena(scene) {
  const arena = new THREE.Group();
  arena.name = 'VAL AIM / procedural training bay';
  scene.add(arena);

  const floorMaterial = new THREE.MeshStandardMaterial({ color: COLORS.floor, roughness: 0.78, metalness: 0.24 });
  const wallMaterial = new THREE.MeshStandardMaterial({ color: COLORS.wall, roughness: 0.84, metalness: 0.16 });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: COLORS.trim, roughness: 0.55, metalness: 0.54 });
  const cyanLight = new THREE.MeshStandardMaterial({ color: 0x59eaff, emissive: COLORS.cyan, emissiveIntensity: 2.2, roughness: 0.32 });
  const blueLight = new THREE.MeshStandardMaterial({ color: 0x4ca8e8, emissive: COLORS.blue, emissiveIntensity: 1.45, roughness: 0.38 });
  const amberLight = new THREE.MeshStandardMaterial({ color: 0xffd193, emissive: COLORS.amber, emissiveIntensity: 1.4, roughness: 0.4 });

  const box = (name, size, position, material, { castShadow = true, receiveShadow = true } = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    arena.add(mesh);
    return mesh;
  };
  const strip = (name, width, height, depth, position, yOrMaterial, z, material) => {
    const coordinates = Array.isArray(position) ? position : [position, yOrMaterial, z];
    const surface = Array.isArray(position) ? yOrMaterial : material;
    return box(name, [width, height, depth], coordinates, surface, { castShadow: false, receiveShadow: false });
  };

  box('reinforced floor', [52, 0.35, 42], [0, -0.2, -1], floorMaterial);
  const floorGrid = new THREE.GridHelper(50, 50, 0x254256, 0x1d2b39);
  floorGrid.name = 'subtle floor grid';
  floorGrid.position.set(0, -0.018, -1);
  floorGrid.material.transparent = true;
  floorGrid.material.opacity = 0.38;
  arena.add(floorGrid);

  box('left outer wall', [1, 10, 42], [-25.5, 4.8, -1], wallMaterial);
  box('right outer wall', [1, 10, 42], [25.5, 4.8, -1], wallMaterial);
  box('range back wall', [52, 10, 1], [0, 4.8, -21.5], wallMaterial);
  box('entry wall', [52, 10, 1], [0, 4.8, 19.5], wallMaterial);
  box('ceiling', [52, 0.5, 42], [0, 9.8, -1], wallMaterial, { castShadow: false });

  for (const side of [-1, 1]) {
    strip(`side wall edge ${side}`, 0.16, 8.8, 40, side * 24.85, 4.75, -1, trimMaterial);
    strip(`side cyan rail ${side}`, 0.12, 0.13, 35, side * 24.22, 1.35, -1, cyanLight);
    strip(`side upper rail ${side}`, 0.09, 0.1, 35, side * 24.22, 7.8, -1, blueLight);
    for (let i = 0; i < 5; i += 1) {
      const z = 14 - i * 7.5;
      box(`wall buttress ${side}/${i}`, [0.42, 8.7, 0.65], [side * 24.15, 4.7, z], trimMaterial);
      strip(`buttress marker ${side}/${i}`, 0.07, 0.75, 0.09, [side * 23.91, 2.2, z - 0.52], i % 2 === 0 ? cyanLight : amberLight);
    }
  }

  for (let i = 0; i < 7; i += 1) {
    const x = -21 + i * 7;
    box(`ceiling support ${i}`, [0.28, 0.5, 41], [x, 9.48, -1], trimMaterial, { castShadow: false });
    strip(`ceiling light ${i}`, 0.16, 0.035, 31, [x, 9.18, -2], i % 3 === 0 ? blueLight : cyanLight);
  }

  strip('front threshold light', 50, 0.06, 0.13, [0, 0.015, 18.3], cyanLight);
  strip('range end light', 50, 0.06, 0.13, [0, 0.015, -20.6], blueLight);

  for (const x of [-18, 18]) {
    box(`side equipment plinth ${x}`, [4.2, 1.2, 5.2], [x, 0.6, 1], trimMaterial);
    box(`side equipment console ${x}`, [3.4, 0.55, 2.2], [x, 1.45, -0.3], wallMaterial);
    strip(`console status light ${x}`, 2.6, 0.045, 0.06, [x, 1.75, -1.39], x < 0 ? cyanLight : amberLight);
    strip(`console side light ${x}`, 0.055, 0.2, 1.15, [x + (x < 0 ? 1.72 : -1.72), 1.5, -0.3], blueLight);
  }

  for (const x of [-8, 0, 8]) {
    const panel = box(`target backboard ${x}`, [4.5, 5.7, 0.28], [x, 3.75, -19.7], trimMaterial);
    panel.rotation.y = x === 0 ? 0 : -Math.sign(x) * 0.06;
    const screenMaterial = new THREE.MeshStandardMaterial({ color: 0x0b1720, emissive: 0x072b38, emissiveIntensity: 0.42, metalness: 0.3, roughness: 0.54 });
    box(`target screen ${x}`, [3.5, 4.7, 0.12], [x, 3.95, -19.48], screenMaterial);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.045, 8, 48), x === 0 ? cyanLight : blueLight);
    ring.name = `training target ring ${x}`;
    ring.position.set(x, 3.95, -19.37);
    arena.add(ring);
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), x === 0 ? amberLight : cyanLight);
    center.name = `target center ${x}`;
    center.position.set(x, 3.95, -19.3);
    arena.add(center);
    for (const yOffset of [-1.95, 1.95]) {
      strip(`target screen rail ${x}/${yOffset}`, 2.6, 0.025, 0.025, [x, 3.95 + yOffset, -19.38], x === 0 ? cyanLight : blueLight);
    }
  }

  for (const x of [-16, 16]) {
    box(`range divider base ${x}`, [0.35, 1.4, 8], [x, 0.7, -10], trimMaterial);
    strip(`range divider illuminated cap ${x}`, 0.1, 0.09, 8.2, [x, 1.43, -10], x < 0 ? blueLight : cyanLight);
  }

  const hemisphere = new THREE.HemisphereLight(0xc9eeff, 0x11131d, 1.25);
  hemisphere.name = 'cool ambient fill';
  arena.add(hemisphere);
  const keyLight = new THREE.DirectionalLight(0xd8f4ff, 2.35);
  keyLight.name = 'overhead softbox';
  keyLight.position.set(-5, 8.8, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -19;
  keyLight.shadow.camera.right = 19;
  keyLight.shadow.camera.top = 14;
  keyLight.shadow.camera.bottom = -14;
  keyLight.shadow.bias = -0.00045;
  arena.add(keyLight);
  const farLight = new THREE.PointLight(0x27bfe6, 34, 27, 1.8);
  farLight.name = 'range target illumination';
  farLight.position.set(0, 5.5, -15.5);
  arena.add(farLight);
  for (const [x, color] of [[-20, 0x32b7d8], [20, 0xf0a654]]) {
    const sideLight = new THREE.PointLight(color, 18, 12, 2);
    sideLight.name = `equipment fill ${x}`;
    sideLight.position.set(x, 5, 2);
    arena.add(sideLight);
  }

  return arena;
}
