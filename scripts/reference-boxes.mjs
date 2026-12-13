import sharp from 'sharp';

const file = 'C:/Users/Great/Downloads/Telegram Desktop/photo_2026-12-12_03-28-50.jpg';
const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const masks = {
  white: (r, g, b) => r > 238 && g > 235 && b > 235,
  yellow: (r, g, b) => r > 210 && g > 170 && b < 110,
  red: (r, g, b) => r > 160 && g < 130 && b < 180 && r > g * 1.5,
  cyan: (r, g, b) => r < 100 && g > 165 && b > 175,
  teal: (r, g, b) => r < 70 && g > 65 && b > 95 && b > r * 1.4,
};

for (const [name, test] of Object.entries(masks)) {
  const seen = new Uint8Array(width * height);
  const found = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const start = y * width + x;
    if (seen[start]) continue;
    const index = start * 4;
    if (!test(data[index], data[index + 1], data[index + 2])) continue;
    const queue = [start];
    seen[start] = 1;
    let minX = x, maxX = x, minY = y, maxY = y, size = 0;
    while (queue.length) {
      const at = queue.pop(), px = at % width, py = (at / width) | 0, offset = at * 4;
      size++;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
      for (const next of [at - 1, at + 1, at - width, at + width]) {
        if (next < 0 || next >= seen.length || seen[next]) continue;
        if (Math.abs((next % width) - px) > 1) continue;
        const at = next * 4;
        if (!test(data[at], data[at + 1], data[at + 2])) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    if (size > 120) found.push({ x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, size });
  }
  console.log(name, found.sort((a, b) => b.size - a.size).slice(0, 12));
}
