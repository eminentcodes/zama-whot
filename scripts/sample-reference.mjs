import sharp from 'sharp';

const file = 'C:/Users/Great/Downloads/Telegram Desktop/photo_2026-12-12_03-28-50.jpg';
const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const at = (x, y) => {
  const index = (Math.round(y) * info.width + Math.round(x)) * 4;
  return `#${[data[index], data[index + 1], data[index + 2]].map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
};

for (const [name, x, y] of [
  ['background top', 207, 90],
  ['background middle', 207, 360],
  ['background bottom', 140, 690],
  ['background right', 350, 620],
  ['background left', 18, 620],
  ['white card', 204, 214],
  ['white card edge', 154, 214],
  ['red back', 37, 337],
  ['red back 2', 29, 355],
  ['market back', 204, 465],
  ['yellow hand', 360, 300],
  ['yellow hand 1', 340, 250],
  ['yellow hand 2', 350, 260],
  ['yellow hand 3', 330, 270],
  ['yellow hand 4', 380, 440],
  ['yellow hand 5', 325, 450],
  ['red card', 30, 320],
  ['red card 2', 40, 340],
  ['market', 190, 470],
  ['market 2', 210, 480],
  ['yellow hand edge', 334, 345],
  ['top button', 28, 27],
  ['exit button', 387, 27],
  ['teal panel', 382, 600],
  ['turn rail border', 202, 365],
  ['turn rail fill', 206, 380],
  ['seat plate', 54, 382],
]) console.log(name.padEnd(20), at(x, y));
console.log('image', info.width, info.height);
