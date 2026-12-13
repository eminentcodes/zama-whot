import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function cloth() {
  const tile = document.createElement('canvas');
  tile.width = 1024;
  tile.height = 640;
  const pen = tile.getContext('2d');
  const pool = pen.createRadialGradient(500, 232, 18, 512, 320, 620);
  pool.addColorStop(0, '#1f1ea0');
  pool.addColorStop(.38, '#1a1a91');
  pool.addColorStop(.7, '#171784');
  pool.addColorStop(1, '#121268');
  pen.fillStyle = pool;
  pen.fillRect(0, 0, tile.width, tile.height);

  let seed = 9127;
  for (let mark = 0; mark < 2200; mark++) {
    seed = (seed * 16807) % 2147483647;
    const x = (seed / 2147483647) * tile.width;
    seed = (seed * 16807) % 2147483647;
    const y = (seed / 2147483647) * tile.height;
    pen.fillStyle = mark % 3 ? '#ffffff07' : '#05053a10';
    pen.fillRect(x, y, 1, 1);
  }

  const map = new THREE.CanvasTexture(tile);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function whotWorld(host) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const world = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40);
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, .04);
  world.environment = environment.texture;
  world.environmentIntensity = .46;
  room.dispose();
  generator.dispose();

  const clothMap = cloth();
  const clothMaterial = new THREE.MeshStandardMaterial({ map: clothMap, color: '#ffffff', metalness: .02, roughness: .88 });

  const felt = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), clothMaterial);
  felt.rotation.x = -Math.PI / 2;
  felt.position.y = 0;
  world.add(felt);

  const key = new THREE.DirectionalLight('#fff3d6', 1.35);
  key.position.set(-3.6, 7.2, 3.8);
  const fill = new THREE.DirectionalLight('#8fefff', .9);
  fill.position.set(4.2, 3.6, -3.2);
  const lamp = new THREE.PointLight('#7af4ff', 4.8, 12, 2);
  lamp.position.set(0, 2.7, 1.4);
  world.add(key, fill, new THREE.HemisphereLight('#b9c6ff', '#08083b', 1.1), lamp);

  let frame = 0;
  function draw() {
    frame = 0;
    renderer.render(world, camera);
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const ratio = width / height;
    camera.left = -2.7 * ratio;
    camera.right = 2.7 * ratio;
    camera.top = 2.7;
    camera.bottom = -2.7;
    camera.position.set(0, 5.1, 4.4);
    camera.lookAt(0, -.04, 0);
    camera.updateProjectionMatrix();
    felt.scale.set(Math.max(9.6, 5.4 * ratio * 1.2), 10.8, 1);
    renderer.setSize(width, height, false);
    draw();
  }

  function point(event) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = host.getBoundingClientRect();
    lamp.position.x = ((event.clientX - rect.left) / rect.width - .5) * 2.4;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  const sizing = new ResizeObserver(resize);
  sizing.observe(host);
  host.parentElement?.addEventListener('pointermove', point);
  host.append(renderer.domElement);
  resize();

  return () => {
    cancelAnimationFrame(frame);
    sizing.disconnect();
    host.parentElement?.removeEventListener('pointermove', point);
    felt.geometry.dispose();
    clothMaterial.dispose();
    clothMap.dispose();
    environment.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
