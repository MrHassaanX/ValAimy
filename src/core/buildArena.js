import * as THREE from 'three';

function surfaceTexture(base, fleck, repeatX, repeatY) {
  const canvas = globalThis.document?.createElement('canvas');
  if (!canvas) return null;
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = fleck;
  for (let i = 0; i < 3000; i += 1) {
    const noise = Math.sin(i * 127.1) * 43758.5453;
    const shift = Math.sin(i * 311.7) * 12479.159;
    ctx.globalAlpha = 0.18 + (i % 8) / 15;
    ctx.fillRect((noise - Math.floor(noise)) * 256, (shift - Math.floor(shift)) * 256, 1 + i % 3, 1 + i % 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}

function label(text, width, height) {
  const canvas = globalThis.document?.createElement('canvas');
  if (!canvas) return null;
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#202222';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#dcad62';
  ctx.fillRect(0, 112, 512, 9);
  ctx.fillStyle = '#f1e5c7';
  ctx.font = 'bold 64px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 57);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
}

export function buildArena(scene) {
  const arena = new THREE.Group();
  arena.name = 'VAL AIM / indoor training bay';
  scene.add(arena);

  const surface = (color, roughness, metalness = 0, map = null) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
  const walls = surface(0xc5baa6, 0.96, 0, surfaceTexture('#b4ad9e', '#8a867e', 6, 3));
  const tiles = surface(0xa6a49a, 0.93, 0, surfaceTexture('#797970', '#58584f', 12, 10));
  const absorption = surface(0x4e504d, 0.95);
  const steel = surface(0x525553, 0.61, 0.57);
  const edge = surface(0xa19780, 0.69, 0.35);
  const amber = surface(0xa97b38, 0.64, 0.08);
  const safety = new THREE.MeshBasicMaterial({ color: 0xc79f55, toneMapped: false });
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xfff5d8, emissive: 0xffecd1, emissiveIntensity: 2.1, roughness: 0.52,
  });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const box = (name, size, position, material, castsShadow = false) => {
    const mesh = new THREE.Mesh(cube, material);
    mesh.name = name;
    mesh.scale.set(...size);
    mesh.position.set(...position);
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    arena.add(mesh);
    return mesh;
  };

  box('sealed concrete floor', [52, 0.35, 42], [0, -0.18, -1], tiles);
  box('left side wall', [1, 7, 42], [-25.5, 3.49, -1], walls);
  box('right side wall', [1, 7, 42], [25.5, 3.49, -1], walls);
  box('range back wall', [52, 7, 1], [0, 3.49, -21.5], absorption);
  box('entry wall', [52, 7, 1], [0, 3.49, 19.5], walls);
  box('acoustic ceiling', [52, 0.42, 42], [0, 7.0, -1], absorption);

  for (const side of [-1, 1]) {
    box('wall base trim', [0.23, 0.54, 40], [side * 24.83, 0.28, -1], steel);
    box('acoustic wall panels', [0.21, 2.75, 40], [side * 24.85, 3.75, -1], absorption);
    for (let i = 0; i < 10; i += 1) {
      box('wall panel joint', [0.08, 2.75, 0.038], [side * 24.7, 3.75, 17 - i * 4], edge);
    }
  }

  for (const x of [-12, -4, 4, 12]) {
    box('painted lane edge', [0.06, 0.01, 29.2], [x, 0, -4.2], safety);
    box('target carrier rail', [0.18, 0.19, 35], [x, 6.6, -2], steel);
  }

  box('firing line', [50, 0.016, 0.17], [0, 0, 9.3], safety);
  for (const x of [-18, -12, -6.8, 6.8, 12, 18]) {
    box('shooting booth partition', [0.18, 2.48, 2.35], [x, 1.28, 11.85], absorption, true);
    box('partition edge guard', [0.23, 2.54, 0.12], [x, 1.28, 10.7], amber, true);
    box('partition frame', [0.21, 0.09, 2.35], [x, 2.57, 11.85], steel);
  }

  for (const z of [13.8, 7, 0.5, -6, -12.5, -18.5]) {
    box('angled ceiling baffle', [50, 0.68, 0.2], [0, 6.46, z - 0.68], absorption).rotation.x = -0.33;
    for (const x of [-15, -5, 5, 15]) {
      box('overhead fixture', [3.4, 0.15, 0.52], [x, 6.57, z], steel);
      box('white fixture diffuser', [3.23, 0.07, 0.28], [x, 6.46, z], lamp);
    }
  }

  for (let i = 0; i < 9; i += 1) {
    const baffle = box('sloped backstop', [50, 0.36, 2.08], [0, 0.46 + i * 0.71, -20.16], steel);
    baffle.rotation.x = 0.33;
  }
  box('backstop base', [50, 0.4, 1.1], [0, 0.2, -19.36], absorption);

  for (const [name, x] of [['LANE 01', -8], ['LANE 02', 0], ['LANE 03', 8]]) {
    const sign = label(name, 3.5, 0.875);
    if (sign) {
      sign.name = name;
      sign.position.set(x, 4.96, -18.96);
      arena.add(sign);
    }
    box('lane marker plate', [3.65, 0.99, 0.11], [x, 4.96, -19.04], edge);
  }
  for (const z of [0, -5, -10, -15]) {
    for (const x of [-4.1, 4.1]) {
      box('distance stripe', [0.74, 0.016, 0.076], [x, 0.001, z], edge);
    }
  }

  const ambient = new THREE.HemisphereLight(0xf1ede4, 0x85807b, 1.54);
  ambient.name = 'range ambient fill';
  arena.add(ambient, new THREE.AmbientLight(0xcad4df, 0.36));
  const overhead = new THREE.DirectionalLight(0xfff2d8, 2.08);
  overhead.name = 'overhead range light';
  overhead.position.set(-6, 10, 3);
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(1024, 1024);
  overhead.shadow.camera.left = -21;
  overhead.shadow.camera.right = 21;
  overhead.shadow.camera.top = 18;
  overhead.shadow.camera.bottom = -18;
  overhead.shadow.bias = -0.0004;
  arena.add(overhead);

  return arena;
}
