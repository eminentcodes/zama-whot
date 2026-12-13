import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { workshop } from './workbench.js';
import { buildHouse, stops } from './house-model.js';

export function studio(host, { model = buildHouse, art, house = true, capture = false, paused = false, onStop, onPins } = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: capture, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0); renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = house ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = house ? .89 : 1.14;
  const scene = new THREE.Scene();
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, .035); room.dispose(); generator.dispose();
  scene.environment = environment.texture; scene.environmentIntensity = .74;
  const root = new THREE.Group(); scene.add(root);
  const animate = model(root, workshop(), art);
  const key = new THREE.DirectionalLight(0xffe0a6, 2.8); key.position.set(-4, 9, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: .1, far: 30 }); key.shadow.normalBias = .025; key.shadow.bias = -.00025;
  const rim = new THREE.DirectionalLight(0x70efff, 2.2); rim.position.set(4, 4, -5);
  scene.add(key, rim, new THREE.HemisphereLight(0xdbe4ff, 0x16165f, house ? .86 : 1.05));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShadowMaterial({ color: 0x00062e, opacity: .3 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = house ? -.10 : -.35; ground.receiveShadow = true; scene.add(ground);
  const camera = new THREE.OrthographicCamera(-5, 5, 4, -4, .1, 70);
  const aim = new THREE.Vector3(house ? stops.door[0] : 0, house ? 2.24 : .77, house ? stops.door[2] : .12);
  const project = new THREE.Vector3(), ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  let delta = 0, bearing = 0, frame = 0, last = 0, time = 0, visible = true, alive = true, opening = 0;
  let turn = 0, focus = null, traveling = false;
  function draw() {
    camera.position.set((house ? .58 : 5.1) + bearing * 4, house ? 3.98 : 6.75, house ? 15.4 : 11.3);
    if (house) { aim.y=2.24-.52*opening; camera.zoom=1+opening*opening*3.7; camera.updateProjectionMatrix(); }
    camera.lookAt(aim); camera.updateMatrixWorld();
    renderer.render(scene, camera);
    if (onPins && !traveling) {
      const points = {};
      for (const [name, coords] of Object.entries(stops)) { project.set(...coords).project(camera); points[name] = [(project.x + 1) * 50, (1 - project.y) * 50]; }
      onPins(points);
    }
  }
  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    const span = Math.max(house ? 5.24 : 3.54, (house ? 5.9 : 6.05) * height / width) / 2;
    camera.top = span; camera.bottom = -span; camera.left = -span * width / height; camera.right = -camera.left;
    renderer.setSize(width, height, false); camera.updateProjectionMatrix(); draw();
  }
  function loop(now) {
    frame = 0;
    if (!alive || paused || traveling || !visible || document.hidden || capture) return;
    if (now - last >= 38) {
      time += Math.min(.06, (now - last) / 1000); last = now; bearing += (delta - bearing) * .13;
      animate?.(time, opening, turn, focus); draw();
    }
    frame = requestAnimationFrame(loop);
  }
  function resetLoop() { cancelAnimationFrame(frame); last = performance.now(); loop(last); }
  function wake(name) { focus = name; }
  function hit(event) {
    const rect = host.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    for (const hit of ray.intersectObject(root, true)) {
      let item = hit.object;
      while (item && !item.userData.stop) item = item.parent;
      if (item) return item.userData.stop;
    }
  }
  const signal = new AbortController(), options = { signal: signal.signal };
  if (onStop) {
    host.addEventListener('pointermove', event => { if (event.pointerType === 'mouse' && !traveling) { wake(hit(event)); host.style.cursor = focus ? 'pointer' : ''; delta = pointer.x * .12; } }, options);
    host.addEventListener('pointerleave', () => { delta = 0; wake(null); }, options);
    host.addEventListener('click', event => { const name = hit(event); if (name) onStop(name); }, options);
  }
  const sizing = new ResizeObserver(resize); sizing.observe(host);
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resetLoop(); }); visibility.observe(host);
  document.addEventListener('visibilitychange', resetLoop, options);
  renderer.domElement.setAttribute('aria-hidden', 'true'); host.append(renderer.domElement); animate?.(0,0); resize(); resetLoop();
  return {
    canvas: renderer.domElement,
    hover: wake,
    enter(amount, rotation) { traveling=true; opening=amount; turn=rotation; animate?.(time,opening,turn); draw(); },
    pause(value) { paused = value; if (paused) { bearing = delta = 0; draw(); } resetLoop(); },
    dispose() {
      if (!alive) return;
      alive = false; cancelAnimationFrame(frame); sizing.disconnect(); visibility.disconnect(); signal.abort();
      const resources = new Set(); scene.traverse(item => { if (item.geometry) resources.add(item.geometry); for (const material of [].concat(item.material || [])) { resources.add(material); if (material.map) resources.add(material.map); } });
      resources.forEach(resource => resource.dispose()); key.shadow.dispose(); environment.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
