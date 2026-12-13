import * as THREE from 'three';
import { aperture } from './aperture.js';
import { gameCatalog } from '../game-catalog.js';

export const stops = { door: [-.28, 1.72, .74], scores: [1.92, .71, -.2], faq: [-.99, 4.06, -.34] };

function shellOutline(width, bottom, height, depth, into, material, parent) {
  const shape = new THREE.Shape(), half = width / 2, top = bottom + height;
  const bevel = Math.min(.068, height * .13);
  shape.moveTo(-half * .78, bottom);
  shape.bezierCurveTo(-half*.96,bottom+height*.012,-half,bottom+height*.06,-half,bottom+height*.15);
  shape.bezierCurveTo(-half*.98,bottom+height*.48,-half*1.025,top-height*.13,-half*.94,top-height*.075);
  shape.bezierCurveTo(-half*.65,top+height*.027,half*.65,top+height*.027,half*.94,top-height*.075);
  shape.bezierCurveTo(half*1.025,top-height*.13,half*.98,bottom+height*.48,half,bottom+height*.15);
  shape.bezierCurveTo(half,bottom+height*.06,half*.96,bottom+height*.012,half*.78,bottom);
  shape.quadraticCurveTo(0,bottom-height*.032,-half*.78,bottom);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 }), material);
  mesh.position.z = into; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  return mesh;
}

function enamelFace() {
  const positions=[], colors=[], indices=[], sides=64, bands=9;
  const cream=new THREE.Color('#fff6d9'), edge=new THREE.Color('#b2aa81'), pigment=new THREE.Color();
  for(let band=0;band<=bands;band++) {
    const radius=Math.max(.0001,band/bands);
    for(let side=0;side<=sides;side++) {
      const angle=side/sides*Math.PI*2, east=Math.cos(angle), up=Math.sin(angle);
      const horiz=Math.sign(east)*Math.abs(east)**.34*radius, vert=Math.sign(up)*Math.abs(up)**.34*radius;
      positions.push(.397*horiz,.31*vert,.055+.068*(1-radius**3));
      pigment.copy(cream).lerp(edge,.31*radius**4+.11*Math.max(0,-vert+horiz*.34));
      colors.push(pigment.r,pigment.g,pigment.b);
      if(band && side){const end=band*(sides+1)+side;indices.push(end-sides-2,end-1,end,end-sides-2,end,end-sides-1);}
    }
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

function halo() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d'), gradient = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0,'rgba(180,247,255,.85)'); gradient.addColorStop(.22,'rgba(112,239,255,.4)'); gradient.addColorStop(1,'rgba(33,37,180,0)');
  pen.fillStyle = gradient; pen.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function buildHouse(root, tools, art) {
  const { paint, group, box, drum, part, ball, label } = tools;
  const jade = paint('#292ab9', .48, .2), green = paint('#13146b', .42, .26), black = paint('#0a0b4d', .32, .3);
  const orange = paint('#d51f3d', .5, .24), gold = paint('#ffe000', .42, .24), mint = paint('#70efff', .28, .18, true);
  const body = group(root, [-.28, 0, 0], 'door');
  shellOutline(3.23, .18, 3.01, .78, -.7, green, body);
  shellOutline(3.19, .20, 2.94, .22, .13, jade, body);
  shellOutline(3.1, .33, 2.77, .065, .425, gold, body);
  shellOutline(2.94, .43, 2.53, .04, .546, black, body);
  shellOutline(3.31, 2.87, .49, .88, -.54, orange, body);
  shellOutline(3.2, 3.05, .31, .85, -.53, gold, body);
  shellOutline(3.19, .13, .26, .81, -.47, jade, body);
  shellOutline(3.19, .19, .12, .045, .425, mint, body);
  const window = aperture();
  part(body, new THREE.PlaneGeometry(2.79, 2.3), window, [0, 1.71, .602]);
  const enamel=enamelFace();
  const glaze=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.24,metalness:.12,clearcoat:1,clearcoatRoughness:.16});
  const shutters = [];
  const font = getComputedStyle(document.body).getPropertyValue('--poppins').trim() || 'Poppins, sans-serif';
  const games = Object.keys(gameCatalog), lone = games.length === 1;
  for (const [index, id] of games.entries()) {
    const side = index % 2 ? 1 : -1, row = index < 2 ? 1 : -1;
    const horizontal = lone ? 0 : side * .69, vertical = lone ? 1.73 : 1.72 + row * .545;
    const tile = group(body, [horizontal, vertical, .64]);
    tile.rotation.y = side * .038;
    box(tile, [0,0,0], lone ? [2.42,1.72,.14] : [1.325,1.04,.14], orange, .12);
    part(tile,enamel,glaze,[0,.008,.052]).scale.set(lone ? 2.72 : 1.58,lone ? 2.48 : 1.57,1);
    const ink = new THREE.MeshBasicMaterial({ map: art.icons[id], transparent: true, toneMapped: false, depthWrite: false });
    const cover = part(tile, new THREE.PlaneGeometry(lone ? 1.8 : 1.07,lone ? 1.15 : .70), ink, [0,lone ? .18 : .118,lone ? .19 : .194]); cover.castShadow = false;
    box(tile,[0,lone ? -.61 : -.326,lone ? .155 : .158],[lone ? 2.08 : 1.15,lone ? .28 : .235,.03],black,.1);
    label(tile,[0,lone ? -.606 : -.322,lone ? .188 : .19],lone ? 1.9 : 1.05,lone ? .27 : .242,lone ? 'WHOT' : gameCatalog[id].title,{font,size:113,ink:'#fff4cc'});
    shutters.push({ tile, horizontal, vertical, side, row });
  }
  for (const side of [-1,1]) {
    for (const height of [1.1,2.36]) {
      const jewel = part(body, new THREE.OctahedronGeometry(.128), gold, [side * 1.55,height,.48]); jewel.scale.y = 1.3;
      ball(body, [side * 1.55,height,.574], .047, mint);
    }
    const fin = part(body, new THREE.ConeGeometry(.21,.58,4), orange, [side * .23,3.55,-.21]); fin.rotation.z = side * .32;
  }
  const plate = group(root, [1.92,-.02,-.25], 'scores');
  plate.scale.setScalar(.8);
  drum(plate,[0,.07,0],.63,.7,.18,black); drum(plate,[0,.19,0],.58,.64,.10,gold);
  drum(plate,[0,.36,0],.32,.49,.31,green); drum(plate,[0,.53,0],.46,.39,.07,gold);
  const trophy = part(plate,new THREE.PlaneGeometry(1.02,1.02),new THREE.MeshBasicMaterial({map:art.icons.trophy,transparent:true,depthWrite:false,toneMapped:false}),[0,.99,0]); trophy.rotation.y=.12; trophy.castShadow=false;
  const attendant = art.host.scene;
  attendant.userData.stop = 'faq';
  const bounds = new THREE.Box3().setFromObject(attendant), natural = bounds.getSize(new THREE.Vector3());
  const hostScale = 1.28 / natural.y;
  attendant.scale.setScalar(hostScale); attendant.position.set(-.71,3.37 - bounds.min.y * hostScale,-.34); attendant.rotation.y = .16;
  attendant.traverse(mesh => { if (!mesh.isMesh) return; mesh.castShadow=true; mesh.receiveShadow=true; if (mesh.material?.name==='Main') mesh.material.color.set('#70efff'); });
  body.add(attendant);
  const mixer = new THREE.AnimationMixer(attendant), wave = THREE.AnimationClip.findByName(art.host.animations, 'Wave');
  if (wave) { const greeting = mixer.clipAction(wave); greeting.play(); greeting.timeScale = .72; mixer.setTime(.55); }
  const glow = halo();
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({map:glow, transparent:true, opacity:.55, depthWrite:false, blending:THREE.AdditiveBlending}));
  haze.position.set(-.28,1.61,-1.18); haze.scale.set(6.6,6.1,1); root.add(haze);
  const lightPool = new THREE.Mesh(new THREE.PlaneGeometry(6.4,4.4),new THREE.MeshBasicMaterial({map:glow,transparent:true,opacity:.63,depthWrite:false,blending:THREE.AdditiveBlending}));
  lightPool.position.set(-.23,-.072,.36); lightPool.rotation.x=-Math.PI/2; root.add(lightPool);
  const dust = [];
  for (let index=0;index<29;index++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:glow,color:index%3 ? 0xb9f4ff : 0xffef83,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending}));
    const phase=index*2.399963, radius=1.65+(index%7)*.235;
    sprite.scale.setScalar(.07+(index%3)*.027); root.add(sprite); dust.push({sprite,phase,radius});
  }
  let previous=0, warmed=0, tipped=0, greeting=0;
  return (time, opening = 0, turn = 0, focus = null) => {
    const elapsed = Math.max(0, Math.min(.075, time-previous));
    warmed = THREE.MathUtils.damp(warmed, Number(focus === 'door'), 11, elapsed);
    tipped = THREE.MathUtils.damp(tipped, Number(focus === 'scores'), 10, elapsed);
    greeting = THREE.MathUtils.damp(greeting, Number(focus === 'faq'), 9, elapsed);
    body.rotation.y = turn * Math.PI * 2;
    trophy.rotation.z = .11 * tipped; trophy.position.y = .99 + .13 * tipped;
    attendant.rotation.y = .16 + .23 * greeting; mixer.timeScale = 1 + greeting * .8;
    mixer.update(Math.max(0,Math.min(.075,time-previous))); previous=time;
    window.uniforms.clock.value=time; window.uniforms.opening.value=opening;
    for (const {tile,horizontal,vertical,side,row} of shutters) {
      tile.position.x=horizontal+side*2.4*opening; tile.position.y=vertical+row*1.9*opening;
      tile.position.z=.64+warmed*.07; tile.rotation.z=side*row*opening*1.7;
      tile.scale.setScalar(1-opening*.92);
    }
    for (const {sprite,phase,radius} of dust) { sprite.position.set(-.26+Math.cos(phase+time*.09)*radius,.24+((phase+time*.18)%4.6),Math.sin(phase+time*.09)*radius*.65); }
    haze.material.opacity=.48+Math.sin(time*.88)*.045+opening*.23;
  };
}
