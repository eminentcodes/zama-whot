import { SRGBColorSpace, TextureLoader } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gameCatalog } from '../game-catalog.js';

export async function loadPortalArt() {
  const loader = new TextureLoader();
  const names = [...Object.keys(gameCatalog), 'trophy'];
  const [host, icons] = await Promise.all([
    new GLTFLoader().loadAsync('/arcade/attendant.glb'),
    Promise.all(names.map(async name => {
      const texture = await loader.loadAsync(`/arcade/${name}.webp`);
      texture.colorSpace = SRGBColorSpace;
      return [name, texture];
    })),
  ]);
  return { host, icons: Object.fromEntries(icons) };
}
