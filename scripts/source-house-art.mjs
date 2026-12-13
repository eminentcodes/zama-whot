import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { FloatType } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const run = promisify(execFile);
const revision = '1ffb34c752ecf5d402f04cfb4b392c77f57c54bc';
const upstream = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/${revision}`;
const out = new URL('../public/arcade/', import.meta.url);
const cache = join(tmpdir(), 'arcade-house-sources');
await Promise.all([mkdir(out, { recursive: true }), mkdir(cache, { recursive: true })]);

async function source(name, url, valid) {
  const file = join(cache, name);
  try { const bytes = await readFile(file); if (valid(bytes)) return bytes; } catch {}
  await run(process.platform === 'win32' ? 'curl.exe' : 'curl', ['-fsSL', '--retry', '3', '--max-time', '240', url, '-o', file]);
  const bytes = await readFile(file);
  if (!valid(bytes)) throw new Error(`Unexpected contents for ${name}`);
  return bytes;
}

const pieces = { gem: 'Gem stone', helm: 'Anchor', shell: 'Spiral shell', joker: 'Joker', trophy: 'Trophy', host: 'Robot', stick: 'Joystick', lock: 'Locked with key', clover: 'Four leaf clover', heart: 'Red heart' };
async function piece([name, folder]) {
  const filename = `${folder.toLowerCase().replaceAll(' ', '_')}_3d.png`;
  const bytes = await source(filename, `${upstream}/assets/${encodeURIComponent(folder)}/3D/${filename}`, buffer => buffer.subarray(1, 4).toString() === 'PNG');
  await sharp(bytes).webp({ quality: 92, alphaQuality: 100 }).toFile(fileURLToPath(new URL(`${name}.webp`, out)));
  console.log(`Fluent 3D: ${name}`);
}

async function forest() {
  const url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/mossy_forest_1k.hdr';
  const bytes = await source('mossy_forest_1k.hdr', url, buffer => createHash('md5').update(buffer).digest('hex') === '6fe9187425e83905a00f32a75a4690db');
  const image = new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const width = 1440, height = 850, pixels = Buffer.alloc(width * height * 3);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const east = (col / width - .5) * 2.35;
      const up = (.5 - row / height) * 1.38 - .06;
      const longitude = Math.atan2(east, 1) + 2.4;
      const latitude = Math.atan2(up, Math.hypot(1, east));
      const texel = (Math.floor((.5 - latitude / Math.PI) * image.height) * image.width + Math.floor((.5 + longitude / (2 * Math.PI)) * image.width) % image.width) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const radiance = image.data[texel + channel] * [1.1, 1.5, 1.29][channel];
        pixels[(row * width + col) * 3 + channel] = Math.round(255 * (radiance / (1 + radiance)) ** (1 / 2.2));
      }
    }
  }
  const webp = await sharp(pixels, { raw: { width, height, channels: 3 } }).blur(1.35).webp({ quality: 80 }).toBuffer();
  await writeFile(new URL('forest.webp', out), webp);
  console.log('Poly Haven: Mossy Forest');
}

const notices = source('fluent-license.txt', `${upstream}/LICENSE`, bytes => bytes.toString().includes('MIT License')).then(bytes => writeFile(new URL('../public/licenses/fluent-emoji.txt', import.meta.url), bytes));
const attendant = source('attendant-r187.glb', 'https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/models/gltf/RobotExpressive/RobotExpressive.glb', bytes => createHash('sha256').update(bytes).digest('hex') === '047f5e5fb3bb6d378bd1df16ca6137f2a596c99b3a1b5690b4020c05aaf6f319').then(bytes => writeFile(new URL('attendant.glb', out), bytes));
await Promise.all([notices, attendant, forest(), ...Object.entries(pieces).map(piece)]);
