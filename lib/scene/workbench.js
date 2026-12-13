import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function workshop() {
  const materials = new Map();
  const shapes = new Map();
  function paint(color, metal = 0, roughness = .32, glow = false) {
    const key = [color, metal, roughness, glow].join(':');
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness, emissive: glow ? color : 0, emissiveIntensity: glow ? 1.35 : 0 }));
    return materials.get(key);
  }
  function part(parent, geometry, material, at) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function shape(key, make) { if (!shapes.has(key)) shapes.set(key, make()); return shapes.get(key); }
  function group(parent, at = [0, 0, 0], stop) {
    const item = new THREE.Group(); item.position.set(...at); parent.add(item);
    if (stop) item.userData.stop = stop;
    return item;
  }
  function box(parent, at, size, material, radius = .07) {
    const bevel = Math.min(radius, ...size.map(side => side / 2));
    return part(parent, shape(`box:${size}:${bevel}`, () => new RoundedBoxGeometry(...size, 2, bevel)), material, at);
  }
  function drum(parent, at, top, bottom, height, material, sides = 48) {
    return part(parent, shape(`drum:${top}:${bottom}:${height}:${sides}`, () => new THREE.CylinderGeometry(top, bottom, height, sides)), material, at);
  }
  function ball(parent, at, radius, material) {
    return part(parent, shape(`orb:${radius}`, () => new THREE.SphereGeometry(radius, 32, 20)), material, at);
  }
  function rim(parent, at, radius, tube, material, arc = Math.PI * 2) {
    return part(parent, shape(`rim:${radius}:${tube}:${arc}`, () => new THREE.TorusGeometry(radius, tube, 10, 64, arc)), material, at);
  }
  function label(parent, at, width, height, words, { ink = '#fff5cf', fill, size = 84, font = 'Fredoka, sans-serif', weight = 650 } = {}) {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = Math.round(640 * height / width);
    const pen = canvas.getContext('2d');
    if (fill) { pen.fillStyle = fill; pen.fillRect(0, 0, canvas.width, canvas.height); }
    pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `${weight} ${size}px ${font}`;
    pen.fillText(words, canvas.width / 2, canvas.height / 2 + 2, canvas.width * .94);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    const plane = part(parent, new THREE.PlaneGeometry(width, height), material, at); plane.castShadow = false;
    return plane;
  }
  return { paint, part, group, box, drum, ball, rim, label };
}
