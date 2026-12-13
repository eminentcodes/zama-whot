import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const icons = ['joystick','wallet','arrow-right','arrow-up-right','arrow-left','compass','shield-check','lock-key','x','map-pin','eye','plug','copy','caret-left','caret-right','caret-down','arrows-clockwise','pause','play','cards','anchor','diamond','coins','trophy','door-open','question','circuitry','book-open','grid-four','user-circle','stack','ticket','scissors'];
const symbols = await Promise.all([...icons, 'speaker-high', 'speaker-slash'].map(async name => {
  const source = await readFile(new URL(`node_modules/@phosphor-icons/core/assets/duotone/${name}-duotone.svg`,root),'utf8');
  return `<symbol id="${name}" viewBox="0 0 256 256">${source.slice(source.indexOf('>')+1,source.lastIndexOf('</svg>'))}</symbol>`;
}));
await mkdir(new URL('public/licenses/', root), { recursive: true });
await writeFile(new URL('public/icons.svg',root),`<svg xmlns="http://www.w3.org/2000/svg">${symbols.join('')}</svg>`);
for(const [name, dependency] of Object.entries({fredoka:'@fontsource-variable/fredoka',nunito:'@fontsource-variable/nunito',cinzel:'@fontsource-variable/cinzel',phosphor:'@phosphor-icons/core',three:'three'})) {
  await copyFile(new URL(`node_modules/${dependency}/LICENSE`,root),new URL(`public/licenses/${name}.txt`,root));
}
