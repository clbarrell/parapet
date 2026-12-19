import * as THREE from 'three';
import { ceramic, spire, tile } from './manor-roofs.ts';
import { gateDeckHalfWidth, gatePostDepth, towerDeckHalfWidth, towerHeight, wallHeight } from './model.ts';

type Kind = 'hall' | 'cottage' | 'market' | 'workshop';
type Role = 'Archer' | 'Swordsman' | 'Pikeman';
type Point = [number, number, number];

const wood = [0x946344, 0xa5724e, 0xb28158, 0x895a3e, 0x9e6c48];
const sand = [0xc3aa92, 0xd2baa1, 0xb79f8e, 0xe1ccb0, 0xc7b09a, 0xcdb69e];
const clay = [0xac593c, 0xb76240, 0xa95840, 0xbe704e, 0xaf5b3e, 0xb96446];
const slate = [0x435e80, 0x526e91, 0x384e70, 0x607e98, 0x476580, 0x466782];
const shake = [0x896148, 0x9d7858, 0x865d43, 0x9d7256, 0x947052, 0xb78962];
const pottery = [
  [0xcc883e,0xd59844,0xb07131,0xe3a84e,0xd08a3f,0xc9853d],
  clay, shake, [0xc27848,0xd48a54,0xb7693e,0xd98748,0xd78149,0xc67546],
  [0x9e513a,0xa54c35,0x8d402d,0xbd6447,0xb35841,0xaa5844], shake,
];
const bark = 0x62402e, oak = 0x805436, edge = 0xbd885d, pale = 0xe4c793;
const plaster = 0xe4c39a, mortar = 0x957e6b, dark = 0x31292a;
const navy = 0x224f78, brass = 0xe2ac4e, iron = 0x566166, linen = 0xe5cda1;

const cube = new THREE.BoxGeometry(1, 1, 1);
const crosscut = new THREE.CircleGeometry(.5,12);
const round = new THREE.CylinderGeometry(.5, .5, 1, 12);
const tapered = new THREE.CylinderGeometry(.34, .5, 1, 12);
const cone = new THREE.ConeGeometry(.5, 1, 12);
const sphere = new THREE.SphereGeometry(.5, 12, 8);
const bud = new THREE.IcosahedronGeometry(.5);
for (const geometry of [cube,round,tapered,cone,sphere,crosscut]) geometry.userData.architectureShared = true
const matte = new THREE.MeshStandardMaterial({ roughness: .94 });
const flat = new THREE.MeshStandardMaterial({ roughness: .96, side: THREE.DoubleSide });

function sample(n: number) {
  const x = Math.sin(n * 127.1 + 73.7) * 43758.5453;
  return x - Math.floor(x);
}

function pick(colors: number[], n: number) {
  return colors[Math.floor(sample(n) * colors.length)];
}

// Static miniature parts are batched per primitive and shadow policy: seams and
// individual shingles don't cost a draw each, and everything tilts as one model.
class Model {
  readonly group = new THREE.Group();
  private batches = new Map<string, {
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    shadow: boolean;
    parts: { matrix: THREE.Matrix4; color: number }[];
  }>();
  private pose = new THREE.Object3D();

  part(geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
    w: number, h: number, d: number, rx = 0, ry = 0, rz = 0, shadow = true, material = matte) {
    const key = `${geometry.id}/${material.uuid}/${shadow}`;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = { geometry, material, shadow, parts: [] };
      this.batches.set(key, batch);
    }
    this.pose.position.set(x, y, z);
    this.pose.scale.set(w, h, d);
    this.pose.rotation.set(rx, ry, rz, 'YXZ');
    this.pose.updateMatrix();
    batch.parts.push({ matrix: this.pose.matrix.clone(), color });
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
    rx = 0, ry = 0, rz = 0, shadow = true) {
    this.part(cube, color, x, y, z, w, h, d, rx, ry, rz, shadow);
  }

  log(color: number, x: number, y: number, z: number, diameter: number, h: number) {
    this.part(round, color, x, y, z, diameter, h, diameter);
  }

  oval(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.part(sphere, color, x, y, z, w, h, d);
  }

  fruit(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.part(bud, color, x, y, z, w, h, d);
  }

  beam(color: number, a: Point, b: Point, width: number, depth = width, geometry: THREE.BufferGeometry = cube) {
    const start = new THREE.Vector3(...a);
    const delta = new THREE.Vector3(...b).sub(start);
    this.pose.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
    const { x, y, z } = start.addScaledVector(delta, .5);
    const { x: rx, y: ry, z: rz } = new THREE.Euler().setFromQuaternion(this.pose.quaternion, 'YXZ');
    this.part(geometry, color, x, y, z, width, delta.length(), depth, rx, ry, rz);
  }

  // Fold a local assembly into the parent's batches before creating meshes.
  add(model: Model, x: number, y: number, z: number, yaw: number) {
    const transform = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    for (const [key, batch] of model.batches) {
      const parts = batch.parts.map(p => ({color: p.color, matrix: p.matrix.clone().premultiply(transform)}));
      const existing = this.batches.get(key);
      if (existing) existing.parts.push(...parts);
      else this.batches.set(key, {...batch, parts});
    }
  }

  finish() {
    const color = new THREE.Color();
    for (const { geometry, material, shadow, parts } of this.batches.values()) {
      const instances = new THREE.InstancedMesh(geometry, material, parts.length);
      parts.forEach((p, i) => {
        instances.setMatrixAt(i, p.matrix);
        instances.setColorAt(i, color.setHex(p.color));
      });
      instances.castShadow = shadow;
      instances.receiveShadow = true;
      instances.computeBoundingSphere();
      this.group.add(instances);
    }
    return this.group;
  }
}

const triangle = new THREE.ShapeGeometry(new THREE.Shape([
  new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1),
]));
const swallowtail = new THREE.ShapeGeometry(new THREE.Shape([
  new THREE.Vector2(-.5, 0), new THREE.Vector2(-.5, -1), new THREE.Vector2(0, -.79),
  new THREE.Vector2(.5, -1), new THREE.Vector2(.5, 0),
]));
const fly = new THREE.ShapeGeometry(new THREE.Shape([
  new THREE.Vector2(0,1.921), new THREE.Vector2(.92,.1), new THREE.Vector2(1.517,.1),
]));
export function campTent() {
  const m = new Model();
  const red = 0x9e392c;
  m.box(0x67543c, 0, .055, 0, 2.93, .105, 2.63);
  for (const s of [-1, 1]) {
    // The ridge is pitched on crossed poles. The loose ends pull back
    // to opposite pegs, leaving the firelit interior open.
    for (let j=-3;j<=3;j++) {
      const dye = Math.abs(j)===3 ? red : j%2 ? 0xdab987 : linen;
      m.box(dye, s * .77, .99, .386*j, .057, 2.41, .386, 0, 0, s * .7);
      if (j%2) m.box(oak, s * .796, 1.017, .386*j-.15, .02, 2.38, .026, 0, 0, s * .7);
    }
    m.beam(oak, [s * 1.54, .09, 1.34], [-.113*s, 2.07, 1.34], .083);
    m.beam(linen,[0,1.92,1.33],[s*.92,.12,1.32],.076);
    m.part(fly,0xaf8b5e,0,0,1.308,1,1,1,0,s>0?0:Math.PI,0,true,flat);
    for (const z of [-1.18,1.18]) {
      m.beam(pale,[s*1.22,.518,z],[s*1.965,.129,z*1.225],.037);
      m.box(bark,s*1.969,.12,z*1.225,.086,.363,.079,0,0,-s*.29);
    }
  }
  m.part(triangle, 0xb08d61, 0, .09, -1.29, 3.08, 1.84, 1, 0, 0, 0, true, flat);
  m.beam(oak, [0, 1.94, -1.42], [0, 1.94, 1.42], .095);
  m.beam(linen,[0,1.94,1.35],[0,1.94,1.44],.18);
  crate(m,-1.87,-.57,.604);
  m.box(0x73785a,1.684,.195,.65,.47,.378,.68);
  for(const z of [.44,.86])m.box(bark,1.684,.198,z,.49,.391,.075);
  return m.finish();
}

const streamer = new THREE.ShapeGeometry(new THREE.Shape([
  [0, 0], [.34, .07], [.67, -.025], [1, .04], [.77, -.22], [1.04, -.36], [.64, -.39], [.31, -.29], [0, -.37],
].map(([x, y]) => new THREE.Vector2(x, y))));
streamer.userData.flag = true;
for (const geometry of [bud, triangle, swallowtail, streamer, fly]) {
  geometry.userData.architectureShared = true;
}

function bellRoof(m: Model, x: number, y: number, z: number, w: number, h: number, d: number, color = slate[1]) {
  m.box(bark, x, y - .052, z, w * .94, .12, d * .94);
  m.box(edge, x, y - .013, z, w * .97, .046, d * .97);
  m.part(spire, color, x, y, z, w, h, d, 0, 0, 0, true, ceramic);
  m.log(brass, x, y + h, z, .135, .15);
}

function banner(m: Model, x: number, y: number, z: number, width: number, height: number) {
  m.beam(oak, [x - width * .66, y + .025, z], [x + width * .66, y + .025, z], .045, .045, round);
  m.part(swallowtail, navy, x, y, z, width, height, 1, 0, 0, 0, true, flat);
  m.box(brass, x, y - height * .39, z + .025, width * .42, width * .24, .027, 0, 0, 0, false);
  for (const s of [-1, 0, 1]) m.box(brass, x + s * width * .16, y - height * .34, z + .025, width * .1, width * (s ? .19 : .32), .027, 0, 0, 0, false);
  for (const i of [-1, 1]) m.box(brass, x + i * width * .42, y - height * .45, z + .005, .023, height * .8, .01, 0, 0, 0, false);
}

function boards(m: Model, a: number, b: number, y: number, z: number, depth: number) {
  const count = Math.ceil((b - a) / .29);
  const n = count % 2 ? count : count + 1;
  const w = (b - a) / n;
  m.box(oak, (a + b) / 2, y - .057, z, b - a, .11, depth - .03);
  for (let i = 0; i < n; i++) m.box(pick(wood, i), a + (i + .5) * w, y - .055, z, w - .011, .11, depth);
}

function masonry(m: Model, a: number, b: number, bottom: number, top: number, z: number, depth: number, seed = 0) {
  if (b <= a || top <= bottom) return;
  m.box(mortar, (a + b) / 2, (top + bottom) / 2, z, b - a, top - bottom, Math.max(.015, depth - .056));
  const rows = Math.max(1, Math.round((top - bottom) / .29)), h = (top - bottom) / rows;
  for (let row = 0; row < rows; row++) {
    let l = a;
    for (let j = 0; l < b - .04; j++) {
      const id = seed + row * 32 + j;
      let r = Math.min(b, l + (j === 0 && row % 2 ? .32 : .46 + sample(id) * .3));
      if (b - r < .2) r = b;
      const foot = bottom < .22 && row === 0;
      m.box(foot ? pick([mortar,0xa08a74,0xb09a85],id) : pick(sand, id), (l + r) / 2, bottom + (row + .5) * h, z, r - l - .018, Math.max(.03, h - .017), depth + sample(id + 4) * .045);
      l = r;
    }
  }
}

function timberGrain(m: Model, x: number, y: number, z: number, h: number, seed: number) {
  m.box(pick([0x946040, 0xb68153, 0x855839], seed + 2), x, y, z, .013, h, .008, 0, 0, (sample(seed) - .5) * .035, false);
}

function arrowSlit(m: Model, x: number, y: number, z: number, h = .48) {
  m.box(mortar, x, y, z, .19, h + .08, .061);
  m.box(dark, x, y, z + .034, .09, h, .015);
  m.box(pale, x, y - h / 2, z + .08, .24, .06, .16);
  m.box(sand[3], x, y + h / 2, z + .065, .23, .055, .14);
}

function stairs(m: Model, start: number, end: number, z: number, y: number, stone: boolean) {
  const n = Math.ceil(y / .27), tread = (end - start) / n;
  const x = (i: number) => start + (i + .5) * tread;
  for (let i = 0; i < n; i++) {
    const top = y * (i + 1) / n;
    const h = stone ? top : .135;
    m.box(pick(stone ? sand : wood, i + 18), x(i), top - h / 2, z, tread + .018, h, .75);
  }
  if (!stone) for (const j of [-1, 1]) {
    m.beam(bark, [start, .053, z + j * .27], [x(n - 1), y - .11, z + j * .27], .13);
  }
  for (const i of [1, n - 1]) {
    m.box(stone ? sand[2] : bark, x(i), y * (i + 1) / n + .28, z - .35, .11, .56, .11);
  }
  m.beam(stone ? oak : edge, [x(1), 2 * y / n + .54, z - .35], [x(n - 1), y + .54, z - .35], .095);
}

function gateLeaf(m: Model, x: number, direction: number, h: number) {
  // Leaves park lengthwise along the jambs, behind the facade.
  for (let i = 0; i < 5; i++) m.box(wood[i], x, h / 2, .43 - i * .2, .105, h - i * .018, .194, 0, 0, 0);
  for (const y of [.23, h - .24]) {
    m.box(iron, x - direction * .059, y, .035, .055, .09, 1);
    for (const z of [.4, -.02, -.4]) m.oval(brass, x - direction * .095, y, z, .041, .043, .043);
  }
  m.beam(bark, [x - direction * .075, .25, .41], [x - direction * .075, h - .24, -.45], .085);
}

function gateTorch(m: Model, x: number) {
  m.box(iron, x, 1.33, .965, .10, .19, .065);
  m.beam(oak, [x, 1.22, .98], [x, 1.48, 1.13], .057, .057, round);
  m.part(tapered, iron, x, 1.50, 1.135, .14, .105, .14, Math.PI);
  m.oval(0xdf7135, x, 1.59, 1.135, .115, .19, .105);
  m.oval(0xffd16b, x, 1.574, 1.163, .064, .116, .058);
}

// Keystones share a single voussoir. Spinning one block about the spring
// joins the arch in one batch, even on the two flanking stair turrets.
function archBlock() {
  const shape = new THREE.Shape();
  const a=Math.PI * 3/7+.009, b=Math.PI * 4/7-.009;
  shape.absarc(0,0,.86,a,b,false);
  shape.absarc(0,0,1.09,b,a,true);
  shape.closePath();
  const block = new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:2});
  block.userData.architectureShared=true;
  return block;
}
const voussoir=archBlock();
function arch(m: Model, y: number, z: number, radius: number, depth: number) {
  for (let i=-3;i<=3;i++) m.part(voussoir, i ? pick(sand,i+45) : pale, 0,y,z,radius,radius,depth,0,0,i*Math.PI/7);
}

// Local x coordinates (wall centred at the origin), also used by walking routes.
export function wallStairs(length: number, stone: boolean, gate: boolean) {
  const end = length / 2;
  return length >= 5.4 ? { start: Math.max(gate ? gateDeckHalfWidth + .13 : 0, end - (stone ? 2.83 : 2.25)), end: end - .015, z: -.98 } : undefined;
}

export function lowRails(length:number, jamb?:'left'|'right') {
  const m = new Model(), bays = Math.max(1,Math.ceil(length/1.55)), first = -length/2
  for (let i=0; i<=bays; i++) {
    const x = first+length*i/bays, height = .73+sample(i+length)*.14
    m.log(bark,x,height/2,0,.23,height)
    m.part(cone,edge,x,height+.025,0,.24,.08,.24,0,.24)
    if ((i===0 && jamb==='left') || (i===bays && jamb==='right')) {
      m.log(oak,x,height/2,0,.31,height)
      m.log(linen,x,height-.17,0,.319,.12)
    }
    if (i===bays) continue
    const next = first+length*(i+1)/bays
    for (const y of [.30,.58]) m.beam(y>.5 ? edge : oak,[x,y,.067],[next,y+(sample(i+y)-.5)*.084,.067],.165,.15,round)
  }
  m.group.name = 'Low timber rails'
  return m.finish()
}

export function wall(length: number, stone: boolean, gate: boolean, closed = false, hit?: number, stoneGate = stone, gateFront?: THREE.Group, breach?:number): THREE.Group {
  const m = new Model();
  const highDeck = stone || gate && stoneGate
  const end = length / 2, deck = wallHeight(highDeck ? 'stone' : 'timber');
  const rise = deck-wallHeight('timber')
  const opening = gate ? (stoneGate ? 1.03 : .99) : 0;
  const stoneHit = gate && hit!==undefined && Math.abs(hit)<1.1 ? stoneGate : stone
  const segments: [number,number][] = gate ? [[-end,-opening],[opening,end]] : [[-end,end]];
  const runs = breach===undefined || gate && Math.abs(breach)<1.1 ? segments :
    segments.flatMap(([a,b])=>[[a,Math.min(b,breach-1.04)],[Math.max(a,breach+1.04),b]].filter(([from,to])=>to-from>.15));
  for (const [a, b] of runs) {
    if (stone) {
      masonry(m, a, b, 0, deck - .12, 0, 1.12, 100 + a * 8);
      m.box(sand[2], (a + b) / 2, .105, 0, b - a, .21, 1.29);
      m.box(sand[3], (a + b) / 2, 2.2, 0, b - a, .14, 1.29);
      for (const x of [a + .12, b - .12]) {
        m.box(sand[2], x, .82, .593, .235, 1.6, .24);
        m.box(sand[3], x, 1.63, .61, .275, .13, .271);
      }
    } else {
      m.box(mortar, (a + b) / 2, .11, 0, b - a, .22, .9);
      const n = Math.ceil((b - a) / .235), gap = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const x = a + (i + .5) * gap, damaged = hit !== undefined && Math.abs(x - hit) < .74;
        const h = (damaged ? 1.41 : 2.12) + sample(i + a) * .12 + rise;
        m.box(pick(wood, i + a), x, (h + .15) / 2, .42, gap - .017, h - .15, .24);
        if (damaged) m.box(pale, x, h, .42, gap - .024, .044, .23, 0, 0, (i % 2 ? 1 : -1) * .17);
        else m.part(cone, pick(wood, i + a), x, h + .105, .42, gap * 1.08, .22, .25, 0, Math.PI / 12);
        timberGrain(m, x - gap * .24, h * .61, .545, .32 + sample(i) * .57, i);
      }
      for (const y of [.36, 1.57+rise]) m.box(oak, (a + b) / 2, y, .549, b - a, .14, .10);
      const spans = Math.max(1, Math.round((b - a) / 1.65));
      for (let i = 0; i <= spans; i++) {
        const x = THREE.MathUtils.lerp(a + .09, b - .09, i / spans);
        m.box(bark, x, .99+rise/2, .605, .18, 1.98+rise, .16);
        m.box(edge, x, 1.19, .697, .21, .065, .025);
        m.beam(oak, [x, .22, -.55], [x, 1.68+rise, -.215], .14);
      }
      m.box(bark, (a + b) / 2, 1.68+rise, -.19, b - a, .19, .86);
    }
  }
  if (hit !== undefined) {
    const x = THREE.MathUtils.clamp(hit, -end + .5, end - .5);
    if (stoneHit) {
      const scar = gate && Math.abs(x)<1.1 ? 1.14 : x
      m.beam(dark,[scar-.19,.16,.72],[scar+.12,.61,.72],.079)
      m.beam(dark,[scar+.12,.61,.72],[scar-.11,1.07,.72],.066)
      for (let i=0;i<4;i++) m.box(pick(sand,i),scar+.39*(i-1.5),.16,.86+.12*(i%2),.31,.25,.27,.26*i,.55*i)
    } else {
      m.beam(pale, [x - .65, .13, 1.48], [x + .40, .92, .72], .17);
      m.beam(wood[1], [x + .78, .13, 1.18], [x + .23, .48, .72], .18);
    }
  }
  if (gate) {
    if (gateFront) m.group.add(gateFront);
    else if (stoneGate) {
      const spring = 1.38, inner = .86;
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        m.box(pick(sand, i + s), s * .946, spring * (i + .5) / 4, .16, .2, spring / 4 - .012, 1.6);
      }
      arch(m,spring,-.63,1,1.59);
      const top = deck - .08;
      for (let i = 0; i < 5; i++) {
        const low = spring + (top - spring) * i / 5;
        const high = spring + (top - spring) * (i + 1) / 5;
        const limit = Math.sqrt(Math.max(0, inner * inner - (low - spring) ** 2));
        if (limit === 0) masonry(m, -opening, opening, low, high, 0, 1.09, 70 + i);
        else {
          masonry(m, -opening, -limit, low, high, 0, 1.09, 70 + i);
          masonry(m, limit, opening, low, high, 0, 1.09, 80 + i);
        }
      }
      // Projecting entrance piers leave the wall walk open behind the front.
      for (const s of [-1, 1]) {
        masonry(m, s * 1.21 - .17, s * 1.21 + .17, 0, deck, .72, .46, 86 + s);
        m.box(sand[2], s * 1.21, .11, .74, .4, .22, .52);
        banner(m, s * 1.21, 2.51, 1.01, .31, .67);
        gateTorch(m, s * 1.21);
      }
      m.box(pale, 0, 2.37, .94, .23, .29, .18);
      m.box(brass, 0, 2.39, 1.04, .09, .09, .025, 0, 0, Math.PI / 4);
      m.box(sand[1], 0, 2.64, .76, 2.78, .25, .48);
      m.box(pale, 0, 2.786, .77, 2.85, .067, .51);
      for (const s of [-1, 1]) {
        const x = s * 1.14;
        masonry(m, x - .24, x + .24, 2.81, 3.7, .77, .49, 90 + s);
        m.box(pale, x, 3.73, .77, .59, .11, .58);
      }
      m.box(sand[2], 0, 2.99, .77, .46, .36, .39);
      m.box(pale, 0, 3.18, .78, .53, .074, .44);
      for (const s of [-1,1]) {
        m.box(mortar,s*.94,2.45,.92,.173,.34,.21);
        m.box(pale,s*.94,2.59,1,.209,.13,.23);
      }
      banner(m,0,3.14,1.09,.42,.56);
    } else {
      for (const s of [-1, 1]) {
        m.box(bark, s * .99, .97, .07, .22, 1.94, 1.14);
        m.box(sand[2], s * .99, .125, .07, .28, .25, 1.19);
        m.beam(edge, [s * .87, 1.36, .59], [s * .61, 1.68, .59], .14);
      }
      for (const z of [-.43, .53]) m.box(bark, 0, 1.72, z, 2.1, .22, .18);
      m.box(oak, 0, 1.97, .465, 2.05, .33, .22);
      m.box(edge, 0, 2.16, .465, 2.15, .08, .27);
      for (const x of [-.8, -.42, 0, .42, .8]) m.box(brass, x, 1.98, .59, .048, .048, .025, 0, 0, Math.PI / 4);
      for (const s of [-1, 1]) {
        m.box(oak, s * 1.085, 1.12, .65, .18, 1.85, .18);
        for (const y of [.49, 1.75]) m.box(iron, s * 1.085, y, .744, .23, .075, .025);
      }
      m.box(bark, 0, 2.177, .58, 2.3, .11, .32);
      m.part(triangle, oak, 0, 2.2, .68, 1.64, .46, 1, 0, 0, 0, true, flat);
      for (const s of [-1, 1]) m.beam(edge, [s * .84, 2.218, .703], [0, 2.68, .703], .086);
      m.box(brass, 0, 2.366, .708, .127, .127, .036, 0, 0, Math.PI / 4);
      for (const side of [-1, 1]) banner(m, side * 1.67, 2.14, .75, .73, 1.13);
    }
    if (closed) {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const x = (i + .5) * .18;
          const h = stoneGate ? 1.38 + Math.sqrt(.86 ** 2 - x ** 2) : 1.65;
          m.box(wood[i], s * x, h / 2, .47, .174, h, .13);
        }
        for (const y of [.34, 1.23]) m.box(iron, s * .48, y, .55, .81, .09, .055);
        m.oval(iron, s * .12, .84, .57, .10, .12, .095);
      }
    } else for (const s of [-1, 1]) gateLeaf(m, s * (opening - .11), s, stoneGate ? 1.85 : 1.43);
    // A covered passage below; a wider, continuous guard deck above it.
    const half = gateDeckHalfWidth, rear = -gatePostDepth - .57;
    for (const s of [-1, 1]) {
      const x = s * (half - .14);
      if (stoneGate) masonry(m, x - .15, x + .15, 0, deck - .13, rear / 2 - .18, 1.06, 71 + s);
      else {
        m.box(sand[2], x, .105, rear + .16, .37, .21, .38);
        m.box(bark, x, deck / 2, rear + .16, .21, deck, .24);
        m.beam(oak, [x, .87, rear + .16], [x, deck - .08, -.42], .15);
      }
    }
    if (stoneGate) {
      m.box(sand[2], 0, deck - .22, rear + .16, half * 2, .29, .28);
      m.box(sand[1], 0, deck - .076, (rear - .64) / 2, half * 2, .15, -.64 - rear);
      for (let i = -2; i <= 2; i++) m.box(pick(sand, i + 24), i * .51, deck - .032, -1.08, .5, .07, .94);
    } else {
      m.box(bark, 0, deck - .21, rear + .15, half * 2, .27, .21);
      boards(m, -half, half, deck, (rear - .64) / 2, -.64 - rear);
    }
    const rail = stoneGate ? sand[2] : oak;
    const access = rear + .06;
    m.box(rail, 0, deck + .37, access, half * 2, .12, .12);
    for (const x of [-half + .06, 0, half - .06]) m.box(rail, x, deck + .17, access, .14, .42, .15);
    for (const s of [-1, 1]) m.box(rail, s * (half - .055), deck + .37, (access - .56) / 2, .12, .12, -.56 - access);
  }
  if (stone) {
    m.box(mortar, 0, deck - .067, -.02, length, .13, 1.26);
    for (const s of [-1, 1]) {
      let left = -end;
      for (let i = 0; left < end - .01; i++) {
        let right = Math.min(end, left + (i === 0 && s > 0 ? .32 : .62 + .16 * sample(i + s)));
        if (end - right < .18) right = end;
        m.box(pick(sand, i + s * 11), (left + right) / 2, deck - .065, s * .318 - .075, right - left - .012, .13, s > 0 ? .735 : .515);
        left = right;
      }
    }
    m.box(sand[2], 0, deck + .13, .53, length, .27, .25);
    const n = Math.max(2, Math.round(length / .67)), space = length / n;
    for (let i = 0; i < n; i++) {
      const x = -end + (i + .5) * space;
      m.box(pick(sand, i), x, deck + .38, .53, space * .62, .35, .29);
      m.box(pale, x, deck + .573, .53, space * .71, .07, .34);
    }
  } else {
    boards(m, -end, end, deck, -.15, .99);
  }
  const stair = wallStairs(length, highDeck, gate);
  const railEnd = stair ? end - .62 : end;
  for (const [from, to] of gate ? [[-end, -gateDeckHalfWidth], [gateDeckHalfWidth, railEnd]] : [[-end, railEnd]]) {
    if (to <= from + .1) continue;
    const color = stone ? sand[2] : bark;
    m.box(color, (to + from) / 2, deck + .32, -.576, to - from, .093, .09);
    const n = Math.max(1, Math.ceil((to - from) / .95));
    for (let i = 0; i <= n; i++) m.box(color, THREE.MathUtils.lerp(from + .055, to - .05, i / n), deck + .18, -.576, .11, .36, .12);
  }
  if (stair) {
    stairs(m, stair.start, stair.end, stair.z, deck, highDeck);
    m.box(stone ? sand[1] : oak, end - .22, deck - .065, -.658, .42, .13, .34);
  }
  m.group.name = `${(gate ? stoneGate : stone) ? 'Sandstone' : 'Timber'} ${gate ? 'gatehouse' : 'rampart'}`;
  return m.finish();
}

// Pitched roof with lap joints, exposed fascias and a tiled ridge. y is the eave.
function roof(m: Model, x: number, y: number, z: number, width: number, depth: number, rise: number,
  tiles: number[], gable: number, rotation = 0) {
  const c = Math.cos(rotation), s = Math.sin(rotation), half = depth / 2;
  const slope = Math.atan2(rise, half), run = Math.hypot(rise, half);
  const pos = (u: number, v: number, w: number): Point => [x + u * c + w * s, y + v, z - u * s + w * c];
  const fascia = tiles === slate ? 0x283f5b : bark;
  for (const side of [-1, 1]) {
    m.box(fascia, ...pos(0, rise / 2, side * half / 2), width, .094, run + .038, side * slope, rotation);
    const rowCount = Math.max(2, Math.ceil(run / .29)), row = run / rowCount;
    const columns = Math.max(2, Math.ceil(width / .31)), column = width / columns;
    for (let i = 0; i < rowCount; i++) {
      const t = (i + .5) / rowCount;
      for (let j = -1; j < columns; j++) {
        const a = Math.max(-width / 2, -width / 2 + (j + (i % 2) * .5) * column);
        const b = Math.min(width / 2, -width / 2 + (j + 1 + (i % 2) * .5) * column);
        if (b - a < .05) continue;
        const id = i * 37 + j * 3 + side * 13 + width * 9;
        m.part(tile, pick(tiles, id), ...pos((a + b) / 2, t * rise + .072 + sample(id) * .012, side * half * (1 - t)),
          b - a - .009, .058, row + .047 + sample(id + 5) * .019, slope, rotation + (side < 0 ? Math.PI : 0), 0, false, ceramic);
      }
    }
    m.beam(fascia, pos(-width / 2 - .03, 0, side * half), pos(width / 2 + .03, 0, side * half), .128);
    const face = side * (width / 2 - .082);
    m.part(triangle, gable, ...pos(face, -.02, 0), depth - .17, rise, 1, 0, rotation + Math.PI / 2, 0, false, flat);
    for (const pitch of [-1, 1]) m.beam(fascia, pos(side * (width / 2 + .015), 0, pitch * half), pos(side * (width / 2 + .015), rise + .04, 0), .095);
    if (tiles !== slate && rise > .65) {
      // The little king post and braces sit proud of the plaster gable.
      const outer = face + side * .028;
      m.beam(bark, pos(outer, 0, 0), pos(outer, rise, 0), .09);
      for (const dir of [-1, 1]) m.beam(oak, pos(outer, 0, dir * half * .62), pos(outer, rise * .68, 0), .074);
      m.beam(bark, pos(outer, -.01, -.88 * half), pos(outer, -.01, .88 * half), .13);
    }
  }
  const n = Math.ceil(width / .38);
  for (let i = 0; i < n; i++) m.part(round, pick(tiles, i + 55), ...pos((i + .5) * width / n - width / 2, rise + .071, 0), .16, width / n - .013, .16, 0, rotation, Math.PI / 2);
  for (const side of [-1, 1]) m.fruit(fascia, ...pos(side * (width / 2 + .045), rise + .07, 0), .17, .15, .17);
}

function circularMasonry(m: Model, x: number, z: number, top: number, radius: number, bottom = 0) {
  const height = top - bottom, count = Math.ceil(height / .29), h = height / count;
  m.log(mortar, x, (top + bottom) / 2, z, radius * 1.88, height);
  for (let row = 0; row < count; row++) for (let i = 0; i < 14; i++) {
    const a = (i + (row % 2) * .5) * 2 * Math.PI / 14;
    const id = i + row * 23 + x * 37;
    m.box(pick(sand, id), x + Math.sin(a) * radius * .935, bottom + (row + .5) * h, z + Math.cos(a) * radius * .935,
      radius * .425 - .018, h - .015, radius * .135 + sample(id) * .035, 0, a);
  }
  m.log(sand[2], x, bottom + .105, z, radius * 2.12, .21);
  m.log(pale, x, top - .095, z, radius * 2.15, .17);
}

export function wallJoint(stone: boolean, end: boolean): THREE.Group {
  const m = new Model();
  if (stone) {
    // The drum hides either wall's square cut at any rotation, without tower bulk.
    circularMasonry(m, 0, 0, 2.55, .805);
    m.log(end ? pale : sand[1], 0, 2.503, 0, end ? 1.79 : 1.74, .11);
  } else {
    m.box(mortar, 0, .107, 0, 1.48, .214, 1.48);
    m.box(oak, 0, 1.015, 0, 1.44, 1.61, 1.44);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) m.box(bark, s * .636, 1.015, t * .636, .212, 1.61, .212);
      for (let i = -2; i <= 2; i++) {
        m.box(wood[i + 2], i * .209, 1.015, s * .722, .198, 1.61, .03);
        m.box(wood[2 - i], s * .722, 1.015, i * .209, .03, 1.61, .198);
      }
    }
    for (const y of [.31, 1.66]) m.box(end ? iron : bark, 0, y, 0, 1.51, .105, 1.51);
    boards(m, -.77, .77, 1.858, 0, 1.54);
  }
  m.group.name = `${stone ? 'Sandstone' : 'Timber'} ${end ? 'rampart end' : 'rampart joint'}`;
  return m.finish();
}

function pennant(m: Model, x: number, y: number, z: number) {
  m.log(oak, x, y + .36, z, .055, .75);
  m.oval(brass, x, y + .754, z, .09, .09, .09);
  m.part(streamer, navy, x, y + .68, z, .80, .80, 1, 0, -.32, 0, true, flat);
}

export function gatePennant() {
  const m = new Model();
  pennant(m, 0, 0, 0);
  m.part(triangle, brass, .12, .516, .053, .20, .22, 1, 0, -.32, -Math.PI / 2, false, flat);
  const flag = m.finish();
  flag.scale.set(3.7, 3.3, 3.7);
  return flag;
}

export function tower(stone: boolean, gateFlank: boolean): THREE.Group {
  const m = new Model();
  const deck = towerHeight(stone ? 'stone' : 'timber'), edgeOfDeck = towerDeckHalfWidth;
  if (stone) {
    circularMasonry(m, 0, 0, deck - .075, edgeOfDeck);
    m.log(mortar, 0, deck - .24, 0, edgeOfDeck * 2.05, .21);
    m.log(sand[1], 0, deck - .09, 0, edgeOfDeck * 2.17, .18);
    m.log(sand[2], 0, .16, 0, edgeOfDeck * 2.2, .32);
    m.log(mortar, 0, .42, 0, edgeOfDeck*2.14,.22);
    m.log(sand[3], 0, .54, 0, edgeOfDeck*2.2,.102);
    for (const s of [-1,1]) {
      const flank=new Model();
      arrowSlit(flank,0,2.28,edgeOfDeck-.016,.84);
      arrowSlit(flank,0,3.36,edgeOfDeck-.016,.57);
      m.add(flank,0,0,0,s*.81);
    }
    arrowSlit(m, 0, 2.75, edgeOfDeck - .016, .64);
    arrowSlit(m, 0, 1.52, edgeOfDeck - .016, .56);
    banner(m,0,deck-.08,edgeOfDeck+.112,.66,.91);
    const merlons = 13;
    for (let i = 0; i < merlons; i++) {
      const a = i * 2 * Math.PI / merlons;
      m.box(sand[1],Math.sin(a)*edgeOfDeck,deck-.34,Math.cos(a)*edgeOfDeck,.22,.42,.289,0,a);
      m.box(sand[3],Math.sin(a)*edgeOfDeck,deck-.19,Math.cos(a)*edgeOfDeck,.28,.126,.361,0,a);
      m.box(pick(sand,11+i),Math.sin(a)*.975,deck+.012,Math.cos(a)*.975,.444,.037,.61,0,a,0,false);
      if (i === 6 || i === 7) continue; // clear the courtyard-side stair landing
      m.box(sand[2], Math.sin(a) * edgeOfDeck, deck + .105, Math.cos(a) * edgeOfDeck, .673, .21, .215, 0, a);
      m.box(pick(sand, i + 50), Math.sin(a) * edgeOfDeck, deck + .295, Math.cos(a) * edgeOfDeck, .365, .31, .245, 0, a);
      m.box(pale, Math.sin(a) * edgeOfDeck, deck + .472, Math.cos(a) * edgeOfDeck, .414, .064, .265, 0, a);
    }
    // Small stair turret with its entrance on the protected face of the tower.
    for (const s of [-1, 1]) masonry(m, s * .43 - .17, s * .43 + .17, 0, deck, -1.61, .95, 120 + s);
    masonry(m, -.6, .6, 1.91, deck - .09, -1.61, .95, 128);
    m.box(dark, 0, .89, -1.84, .54, 1.72, .05);
    m.box(pale, 0, 1.8, -2.105, .69, .2, .17);
    m.box(sand[2], 0, .1, -2.05, .93, .2, .44);
    m.box(sand[1], 0, deck - .072, -1.63, 1.26, .144, .97);
    m.box(sand[2], 0, deck + .15, -2.075, 1.27, .3, .16);
    for (const s of [-1, 1]) m.box(sand[2], s * .56, deck + .15, -1.68, .16, .3, .8);
    // Give the gateway its own silhouette. The other towers stay open so their
    // stair heads don't screen the rear posts from the play camera.
    if (gateFlank) {
      for (const s of [-1, 1]) m.box(sand[1], s * .49, deck + .6, -1.82, .19, 1.2, .55);
      m.box(dark,0,deck+.55,-1.985,.89,1.08,.17);
      for(const s of [-1,1])m.beam(oak,[s*.45,deck+.75,-1.62],[s*.11,deck+1.12,-1.62],.099);
      bellRoof(m, 0, deck + 1.13, -1.82, 1.72, 1.48, 1.41);
      pennant(m, 0, deck + 2.48, -1.82);
    } else pennant(m, -.99, deck, -.42);
  } else {
    const low = .86, high = 1.12;
    m.box(0xc89e6d, 0, 2.68, 0, 1.97, 1.30, 1.96);
    m.box(bark, 0, 2.03, 0, 2.12, .15, 2.13);
    window(m, 0, 2.73, 1, .48, .39, false, false);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      m.box(sand[2], x * low, .115, z * low, .4, .23, .4);
      m.beam(bark, [x * low, .2, z * low], [x * high, deck, z * high], .21);
      m.box(edge, x * .87, 2.04, z * .88, .24, .115, .24);
    }
    for (const y of [.54, 1.77, 3.22]) for (const s of [-1, 1]) {
      m.box(oak, 0, y, s * .85, 1.81, .145, .14);
      m.box(oak, s * .86, y, 0, .145, .14, 1.81);
    }
    for (const s of [-1, 1]) {
      m.beam(wood[1], [s * .89, .56, -.78], [s * .89, 3.25, .91], .125);
      m.beam(wood[3], [s * .9, .56, .79], [s * .9, 3.25, -.91], .125);
      m.beam(wood[2], [s * .78, .57, .89], [-s * .92, 3.25, .92], .135);
      m.box(bark, s * 1.27, deck + .25, 1.17, .15, .59, .15);
      m.box(bark, s * 1.27, deck + .25, -1.17, .15, .59, .15);
      m.box(oak, s * 1.27, deck + .43, 0, .14, .13, 2.43);
      m.box(oak, s * .82, deck + .43, -1.25, .92, .13, .136);
    }
    boards(m, -edgeOfDeck, edgeOfDeck, deck, 0, edgeOfDeck * 2);
    for (let i = 0; i < 11; i++) m.box(pick(wood, i), (i - 5) * .237, deck + .2, 1.31, .225, .41, .125);
    m.box(edge, 0, deck + .43, 1.32, 2.68, .095, .18);
    banner(m, 0, deck + .24, 1.41, .96, 1.31);
    for (const x of [-1.17, 1.17]) {
      m.box(bark, x, deck + .84, -1.27, .128, 1.68, .128);
      m.beam(oak, [x, deck + 1.16, -1.27], [x, deck + 1.69, -1.64], .08);
    }
    m.box(bark, 0, deck + 1.63, -1.41, 2.56, .17, .81);
    if (gateFlank) {
      bellRoof(m, 0, deck + 1.70, -1.46, 2.85, 1.38, 1.16, clay[2]);
      pennant(m, 0, deck + 3.08, -1.46);
    } else {
      // Cover the rear lookout. Leave the front half of the deck visible.
      for (const s of [-1,1]) {
        m.box(bark, s*1.17, deck+.95, -.19,.122,1.77,.128);
        m.beam(oak,[s*1.17,deck+1.18,-.19],[s*1.17,deck+1.73,-.69],.113);
        m.box(edge,s*1.17,deck+1.71,-.78,.134,.145,1.53);
      }
      roof(m, 0, deck + 1.73, -.87, 2.91, 1.68, .7, clay, wood[2]);
      pennant(m, -.9, deck + 2.44, -.87);
    }
    const rear = edgeOfDeck + .07;
    for (const x of [-.24, .24]) m.beam(oak, [x, .025, -rear - .1], [x, deck + .28, -rear], .079);
    for (let i = 1; i < Math.ceil(deck / .27); i++) m.beam(edge, [-.265, i * .27, -rear - .08], [.265, i * .27, -rear - .08], .057);
  }
  m.group.name = stone ? 'Sandstone watchtower' : 'Timber watchtower';
  return m.finish();
}

// Six soft billboards share one draw per working chimney. They don't enter the
// pick or shadow passes, and only the clock changes while the camera is still.
const wisp = new THREE.PlaneGeometry();
wisp.userData.architectureShared = true;
const hearth = new THREE.ShaderMaterial({
  uniforms: { clock: { value: 0 } }, transparent: true, depthWrite: false,
  vertexShader: `uniform float clock; varying vec2 local; varying float fade;
    void main() {
      float t = fract(clock + float(gl_InstanceID) / 6. + modelMatrix[3].x * .31);
      vec3 drift = vec3(t*t*1.25 + .09*sin(t*8.), t*2.35, -.15*t);
      vec4 center = modelViewMatrix * vec4(drift, 1.);
      center.xy += position.xy * (.22 + 1.12*t);
      gl_Position = projectionMatrix * center;
      fade = smoothstep(0., .14, t) * (1.-t); local = uv*2.-1.;
    }`,
  fragmentShader: `varying vec2 local; varying float fade;
    void main() {
      gl_FragColor = vec4(.81,.80,.75, .46*fade*(1.-smoothstep(.08,1.,length(local))));
      #include <colorspace_fragment>
    }`,
});

function chimney(m: Model, x: number, y: number, z: number, h: number, stone: boolean) {
  const palette = stone ? sand : clay;
  m.box(stone ? mortar : clay[4], x, y + h / 2, z, .4, h, .42);
  const n = Math.ceil(h / .165);
  for (let i = 0; i < n; i++) {
    m.box(pick(palette, i), x, y + (i + .5) * h / n, z, .434, h / n - .014, .454);
    m.box(stone ? mortar : clay[4], x + (i % 2 - .5) * .23, y + (i + .5) * h / n, z + .228, .017, h / n - .01, .009, 0, 0, 0, false);
  }
  m.box(palette[3], x, y + h + .035, z, .55, .12, .55);
  m.log(palette[2], x, y + h + .13, z, .23, .15);
  m.log(dark, x, y + h + .207, z, .143, .012);
  if (typeof matchMedia==='function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const smoke = new THREE.InstancedMesh(wisp, hearth, 6);
    smoke.name = 'Flue';
    smoke.position.set(x, y + h + .21, z);
    smoke.boundingSphere = new THREE.Sphere(new THREE.Vector3(.5, 1.2, 0), 2);
    smoke.raycast = () => {};
    smoke.onBeforeRender = () => { hearth.uniforms.clock.value = performance.now() / 4600; };
    m.group.add(smoke);
  }
}

function door(m: Model, x: number, z: number, h: number, w: number, stone: boolean) {
  m.box(stone ? sand[2] : bark, x, .13 + h / 2, z, w + .19, h + .13, .143);
  m.box(dark, x, .13 + h / 2, z + .076, w + .015, h, .035);
  for (let i = 0; i < 6; i++) m.box(wood[(i + 2) % 5], x + (i - 2.5) * w / 6, .13 + h / 2, z + .105, w / 6 - .011, h - .02, .03);
  for (const t of [.27, .76]) m.box(iron, x - w * .16, .13 + h * t, z + .131, w * .64, .049, .026);
  m.oval(brass, x + w * .31, .13 + h * .49, z + .145, .063, .066, .056);
  m.box(stone ? sand[3] : edge, x, .148 + h, z + .05, w + .28, .13, .22);
  m.box(sand[2], x, .071, z + .15, w + .27, .142, .39);
}

function window(m: Model, x: number, y: number, z: number, w: number, h: number, stone: boolean, shutters = true, dye = wood[3]) {
  const frame = stone ? pale : bark;
  m.box(frame, x, y, z, w + .12, h + .12, .139);
  m.box(dark, x, y, z + .078, w, h, .03);
  m.box(navy, x, y + .015, z + .097, w * .78, h * .79, .017);
  m.box(slate[3], x - w * .175, y + h * .163, z + .107, w * .29, h * .4, .008, 0, 0, 0, false);
  m.box(frame, x, y, z + .12, .044, h, .032);
  m.box(frame, x, y, z + .12, w, .045, .032);
  m.box(stone ? sand[3] : edge, x, y - h / 2 - .025, z + .07, w + .21, .1, .245);
  if (shutters) for (const s of [-1, 1]) {
    m.box(stone ? slate[2] : dye, x + s * w * .79, y, z + .09, w * .43, h, .055, 0, s * .22);
    for (const dy of [-1, 1]) m.box(stone ? slate[1] : edge, x + s * w * .79, y + dy*h*.32, z + .122, w * .45, .047, .039, 0, s * .22);
  }
}

function facade(m: Model, w: number, h: number, d: number, stone: boolean, hall = false, lime = plaster) {
  const z = d / 2;
  m.box(stone ? sand[2] : mortar, 0, .11, 0, w + .12, .22, d + .12);
  m.box(stone ? mortar : lime, 0, (.2 + h) / 2, 0, w, h - .2, d);
  if (stone) {
    for (const s of [-1, 1]) {
      masonry(m, -w / 2, w / 2, .19, h, s * (z - .01), .068, 25 + s * 14);
      const face = new Model();
      masonry(face, -z, z, .19, h, 0, .07, s * 19);
      m.add(face, s * (w / 2 - .01), 0, 0, s * Math.PI / 2);
    }
    m.box(pale, 0, h - .08, 0, w + .17, .16, d + .16);
    if (hall) m.box(sand[2], 0, h * .59, 0, w + .12, .13, d + .12);
  } else {
    const posts = hall ? 5 : 4;
    for (const s of [-1, 1]) {
      for (let i = 0; i < posts; i++) {
        const x = (i / (posts - 1) - .5) * w;
        m.box(bark, x, (h + .16) / 2, s * z, .125, h - .16, .13);
        if (i < posts - 1) m.beam(wood[3], [x, h - .145, s * z], [x + .41 * w / (posts - 1), h - .58, s * z], .087, .09);
        timberGrain(m, x + .021, h * .45, s * (z + .072), h * .54, i);
      }
      for (const v of [-1, 0, 1]) m.box(bark, s * w / 2, (h + .15) / 2, v * z, .13, h - .15, .123);
      for (const v of [-1, 1]) m.beam(oak, [s * w / 2, .33, v * z * .94], [s * w / 2, h - .12, 0], .09, .095);
      for (const v of [-1, 1]) m.box(wood[1], s * (w / 2 - .08), h - .15, v * (z + .08), .119, .18, .23, -.44*v);
    }
    for (const y of [.26, h - .07]) m.box(bark, 0, y, 0, w + .135, .13, d + .133);
    if (hall) m.box(oak, 0, h * .61, 0, w + .118, .117, d + .117);
  }
}

function crate(m: Model, x: number, z: number, size: number, bottom = 0) {
  m.box(bark, x, bottom + size / 2, z, size, size, size);
  for (let i = 0; i < 3; i++) {
    m.box(wood[i + 1], x, bottom + size * (i + .5) / 3, z + size * .511, size - .025, size / 3 - .015, .036);
    m.box(wood[i + 1], x + size * .514, bottom + size * (i + .5) / 3, z, .033, size / 3 - .015, size - .028);
  }
  m.beam(edge, [x - size * .41, bottom + size * .11, z + size * .555], [x + size * .43, bottom + size * .92, z + size * .555], .043);
}

function kitchenGarden(m: Model, stone: boolean) {
  // Leave the front door clear; the two crop rows read from above the eaves.
  const x = .66, z = 1.77;
  m.box(0x69482f, x, .064, z, 1.24, .128, .92);
  if (stone) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) m.box(pick(sand, i + s), x + (i - 2.5) * .205, .085, z + s * .4, .195, .17, .12);
      for (let i = 0; i < 3; i++) m.box(pick(sand, i + s + 9), x + s * .56, .085, z + (i - 1) * .22, .12, .17, .21);
    }
  } else {
    for (const s of [-1, 1]) {
      m.box(edge, x, .088, z + s * .41, 1.24, .176, .1);
      m.box(oak, x + s * .567, .088, z, .106, .176, .72);
      for (const end of [-1, 1]) m.box(bark, x + s * .56, .1, z + end * .4, .105, .2, .1);
    }
  }
  for (const s of [-1, 1]) m.box(0x855c3e, x, .13, z + s * .19, 1.03, .061, .25);
  for (let i = 0; i < 4; i++) {
    const cx = x + (i - 1.5) * .25;
    m.fruit(0x41683c, cx, .219, z + .18, .216, .148, .211);
    m.fruit(i % 2 ? 0x849a51 : 0x6d8948, cx - .025, .277, z + .205, .142, .09, .14);
    m.fruit(0xb9733d, cx, .18, z - .19, .107, .081, .102);
    for (const s of [-1, 1]) {
      m.part(bud, s < 0 ? 0x78924b : 0x54773d, cx + s * .03, .242, z - .19, .056, .133, .066, .24, 0, -s * .43);
    }
  }
}

function barrel(m: Model, x: number, z: number, diameter: number, h: number) {
  for (const s of [-1, 1]) {
    m.part(tapered, wood[1], x, h * (.5 + s * .25), z, diameter, h * .504, diameter, s < 0 ? Math.PI : 0);
    m.log(iron, x, h * (.5 + s * .25), z, diameter * .91, .047);
  }
  m.log(bark, x, h + .013, z, diameter * .74, .035);
  m.log(edge, x, h + .024, z, diameter * .63, .017);
  for (const s of [-1, 1]) m.box(oak, x, h + .034, z + s * diameter * .102, diameter * .56, .009, .019);
}

// Both tents share a cut of canvas. Bow the ridge and pull out the toes of
// the fly instead of using a solid triangular prism for the roof.
export function canvasTent(common: boolean, roofedHall = false, guard = false) {
  const m = new Model(), w = common ? 2.12 : 1.48, d = common ? 2.62 : 1.8, h = roofedHall ? 3.36 : common ? 2.95 : 2.05;
  const eave = roofedHall ? 1.45 : .12;
  const colors = guard ? [0x6c8677, 0x91a28d, 0xa9b39a] : common ? [0xd8b16f, 0xd0a365, 0xe0ba7c] : [0xa95437, 0xb66442, 0xac5a39];
  const xyz: number[] = [], rgb: number[] = [];
  function panel(a: Point, b: Point, c: Point, tint: number) {
    const color = new THREE.Color(tint);
    for (const p of [a, b, c]) { xyz.push(...p); rgb.push(color.r, color.g, color.b); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const cloth = (u: number, t: number): Point => [s * (w * u - .18 * Math.sin(Math.PI * u) * Math.sin(Math.PI * t)),
      (h - .19 * Math.sin(t * Math.PI)) * (1 - u) + eave * u, (2 * t - 1) * d * (1 - .035 * u)];
    for (const [u, v] of [[0, .55], [.55, 1]]) {
      const a = cloth(u,i/5), b = cloth(v,i/5), c = cloth(u,(i+1)/5), e = cloth(v,(i+1)/5);
      panel(a, s < 0 ? b : c, s < 0 ? c : b, colors[i % 3]);
      panel(c, s < 0 ? b : e, s < 0 ? e : b, colors[i % 3]);
    }
  }
  if (roofedHall) for (const end of [-1, 1]) {
    // Close both gables behind the rafters with two seams of the old canvas.
    const z = end * (d - .22);
    const peak: Point = [0, h - .01, z], sill: Point = [0, eave, z];
    panel([-end * w, eave, z], sill, peak, 0xb28c57);
    panel(sill, [end * w, eave, z], peak, 0xbe9a62);
  } else for (const s of [-1,1]) {
    // Pin the tent flaps back from the ridge to frame the entrance.
    const peak: Point = [0,h,d], corner: Point = [s*w,eave,d*.965];
    const tie: Point = [s*w*.48,h*.32,d*1.035], hem: Point = [s*w*.49,eave,d*.97];
    panel(peak, s < 0 ? corner : tie, s < 0 ? tie : corner, colors[2]);
    panel(tie, s < 0 ? corner : hem, s < 0 ? hem : corner, colors[0]);
  }
  const fabric = new THREE.BufferGeometry();
  fabric.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  fabric.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  fabric.computeVertexNormals();
  const fly = new THREE.Mesh(fabric, new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide, roughness: 1}));
  fly.castShadow = fly.receiveShadow = true; m.group.add(fly);
  if (roofedHall) {
    // The original fly becomes a roof on hand-hewn walls, with the old way in still facing the fire.
    for (const side of [-1,1]) {
      const x = side*1.86;
      for (const z of [-2.34,0,2.34]) m.log(bark,x,.74,z,.17,1.48);
      for (let i=0; i<6; i++) {
        const y = .16+i*.21, timber = pick(wood,i+side);
        m.beam(timber,[x,y,-2.42],[x,y+.035,2.42],.212,.22,round);
        m.beam(timber,[side*.62,y,2.35],[x,y+.022,2.35],.214,.22,round);
        if (side===1) m.beam(timber,[-1.86,y,-2.35],[1.86,y+.022,-2.35],.214,.22,round);
      }
      m.log(edge,side*.64,.84,2.4,.18,1.68);
      for (const z of [-2.48,2.48]) m.beam(oak,[0,h,z],[side*1.98,1.43,z],.13,.13,round);
    }
    for (const z of [-2.38, 2.38]) m.box(oak,0,1.39,z,3.91,.17,.17);
    door(m,0,2.30,1.33,1.17,false);
    m.group.name = 'Rough log-and-canvas hall';
    return m.finish();
  }
  for (const end of [-1, 1]) {
    const z = end * d;
    if (!guard || end<0)
      m.part(triangle, end === 1 ? 0x48362a : colors[1], 0, .08, z * .86, w * 1.87, h * .88, 1, 0, 0, 0, true, flat);
    m.log(bark, 0, h / 2, z, .1, h + .16);
    for (const s of [-1, 1]) {
      m.beam(colors[2], [0,h,z], [s*w,.12,z*.965], .086);
      const peg: Point = [s * (w + .54), .17, z * 1.13];
      m.beam(pale, [s * w * .76,h*.26,z*.974], peg, .031, .031, round);
      m.log(oak, peg[0], .11, peg[2], .085, .25);
    }
  }
  if (guard) for (const side of [-1,1]) {
    const x=side*.59;
    for (const offset of [-.26,.26]) for (const z of [-.16,1.12])
      m.log(oak,x+offset,.13,z,.095,.26);
    m.box(bark,x,.26,.48,.63,.13,1.48);
    m.box(side<0?0xb79868:0xa07953,x,.36,.48,.54,.12,1.36);
    m.box(0xdcc3a0,x,.43,1.01,.46,.13,.28);
  }
  const tent=m.finish();
  if (guard) {
    tent.scale.set(.83,.91,.74);
    tent.name='Two-bunk canvas guard tent';
  }
  return tent;
}

export function guardTent() {
  const m = new Model();
  m.log(oak,-1.11,.9,1.38,.10,1.80);
  m.beam(oak,[-1.44,1.41,1.42],[-.78,1.41,1.42],.072);
  m.part(swallowtail,0x275b54,-1.11,1.41,1.45,.58,.63,1,0,0,0,true,flat);
  m.box(0xe0bf77,-1.11,1.12,1.466,.27,.055,.022);
  m.box(0xe0bf77,-1.11,1.12,1.466,.055,.27,.022);
  const group=m.finish();
  group.add(canvasTent(false,false,true));
  return group;
}

// The red standard and the lean of the spears make the mustering camp
// recognisable from above, even on a bank ringed by trees.
export function musterRack(count:number){
  const m=new Model();
  const red=0xa3342a;
  m.log(oak,-.76,1.7,0,.105,3.4);
  m.oval(brass,-.76,3.45,0,.148,.181,.148);
  m.part(streamer,red,-.76,3.35,0,1.69,1.84,1,0,-.2,0,true,flat);
  for(const side of [-1,1])m.beam(oak,[.84*side,.03,0],[.84*side,1.19,0],.116);
  m.box(bark,0,.88,0,1.88,.11,.116);
  for(let j=0;j<2+count;j++){
    const x=-.56+.269*j,h=1.86+sample(j+1)*.226;
    m.beam(oak,[x-.09,.08,.415],[x+.06,h,-.236],.055);
    m.part(cone,0xb3b6ad,x+.071,h+.095,-.268,.164,.31,.151,-.32);
  }
  for(const u of [-.41,.46]){
    for(const [r,z,tint] of [[.86,.503,iron],[.786,.57,red],[.64,.59,0x7c2b23],[.245,.622,brass]]){
      m.part(round,tint,u,.499,z,r,.074,r,Math.PI/2-.18);
    }
    m.oval(iron,u,.499,.694,.174,.161,.144);
  }
  return m.finish();
}

export function campHearth() {
  const fire=new Model();
  const m = new Model();
  m.part(round, 0x564633, 0,.055,0,1.49,.12,1.33);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    m.fruit(i % 2 ? 0x938671 : 0xa6997e, .76*Math.cos(a),.12,.68*Math.sin(a), .48,.31,.38);
  }
  for (const s of [-1,1]) {
    m.beam(bark, [-.52,.16,s*.3],[.52,.18,-s*.3],.17,.17,round);
    fire.part(cone, s===1?0xff972a:0xffc451,.13*s,.284,0,.42,.638,.391,0,0,.17*s,false);
    fire.part(cone,0xffda64,.119*s,.198,.153,.234,.441,.239,.18,0,-.23*s,false);
  }
  for (const [x,z] of [[-.83,.37],[.82,.37],[.16,-.74]]) m.beam(oak,[x,0,z],[0,1.7,0],.09,.09,round);
  m.beam(iron,[0,1.65,0],[0,1.07,0],.028);
  m.oval(0x363b3e,0,.932,0,.55,.418,.55);
  m.log(iron,0,1.055,0,.501,.066);
  m.log(dark,0,1.09,0,.427,.022);
  for(const s of [-1,1]){
    m.beam(iron,[s*.24,.987,0],[0,1.325,0],.037);
    m.box(0xf5ad46,.326*s,.184,.16*s,.157,.099,.147,.23,0,.21);
  }
  const flames=fire.finish();
  flames.name='Hearth';
  flames.userData.articulated=true;
  flames.position.y=.183;
  m.group.add(flames);
  return m.finish();
}

export const campDeck = { height: 1.35, stairX: -.8, footZ: -3.35, landingZ: -.84 } as const;
export function timberLoad() {
  const m = new Model();
  for (const [x,y] of [[-.33,.22],[.09,.24],[.5,.22],[-.12,.54],[.29,.53]]) {
    const z=.925 + sample(x*27)*.165;
    m.beam(pick([0x714332,bark,0x5e3c28],x),[x,y,-z],[x,y,z],.4,.4,round);
    for (const s of [-1,1]){
      const angle=s>0?0:Math.PI;
      m.part(crosscut,0xe5b97a,x,y,s*(z+.006),.34,.34,1,0,angle);
      m.part(crosscut,edge,x-.024,y,s*(z+.013),.236,.236,1,0,angle);
      m.part(crosscut,0xcc9356,x-.026,y+.034,s*(z+.02),.109,.109,1,0,angle);
    }
  }
  for (const z of [-.65,.58]) {
    for (const [a,b] of [[-.538,-.292], [.715,.478]]) {
      m.beam(0xd0a269,[a,.231,z],[b,.728,z],.041);
      m.box(bark,a,.18,z,.113,.36,.14);
    }
    m.box(0xd0a269,.085,.725,z,.772,.041,.043);
  }
  return m.finish();
}

export function campWatch() {
  const m = new Model(), {height: y, stairX: x, footZ, landingZ} = campDeck;
  boards(m, -3.46, 3.46, y, 0, 1.68);
  for (const s of [-1,1]) {
    m.box(bark,0,y-.22,s*.67,6.9,.25,.17);
    for (const u of [-3.18,0,3.18]) m.log(oak,u,(y-.12)/2,s*.67,.26,y-.12);
    for (const u of [-3.18,0]) m.beam(edge,[u,.18,s*.69],[u+3.18,y-.26,s*.69],.14,.105);
  }
  for (const u of [-3.23,-1.08,1.08,3.23]) m.log(oak,u,y+.36,.77,.14,.85);
  m.box(edge,0,y+.75,.77,6.62,.13,.14);
  for (let i=0;i<8;i++) {
    const d = (landingZ-footZ)/8;
    m.box(wood[i%wood.length],x,y*(i+1)/8-.065,footZ+(i+.5)*d,1.06,.13,d+.024);
  }
  for (const s of [-1,1]) m.beam(bark,[x+s*.41,.035,footZ],[x+s*.41,y-.16,landingZ],.14);
  m.log(bark,3.18,y+1.06,.73,.11,2.19);
  m.part(streamer,navy,3.18,y+2.05,.73,.85,.93,1,0,0,0,true,flat);
  return m.finish();
}

function grainSack() {
  const m = new Model();
  m.oval(0xd3b585, 0, .29, 0, .56, .608, .584);
  m.oval(linen,0,.642,0,.196,.13,.165);
  m.log(oak, 0, .61, 0, .12, .065);
  m.log(0xb28652,0,.574,0,.156,.054);
  return m.finish();
}

export function campStores() {
  const m = new Model()
  boards(m,-1.13,1.13,.22,0,1.78)
  // Staddle stones under a ventilated floor, with a pulley in the gable.
  for(const s of [-1,1]){
    const x=1.03*s
    for(const z of [-.72,.73]){
      m.box(sand[2], x,.105,z,.34,.21,.34)
      m.box(sand[1], x,.204,z,.423,.086,.423)
      m.box(bark,x,.93,z,.176,1.64,.157)
      m.beam(oak,[x,1.21,z],[x,1.672,z*.36],.095)
    }
    for(let i=0;i<5;i++)m.box(wood[i%5],x,.336+i*.149,0,.08,.129,1.37)
    m.box(bark,x,1.022,0,.144,.085,1.441)
    m.beam(edge,[x,.344,.63],[x,1.416,-.652],.087)
    m.box(bark,x,1.632,0,.14,.152,2.066)
    m.beam(edge,[x,1.14,.73],[x*.59,1.605,.73],.126)
    m.box(iron,x,.354,.73,.192,.088,.199)
  }
  roof(m,0,1.704,0,2.064,2.53,.847,shake,wood[1],Math.PI/2)
  m.box(bark,0,1.631,.75,2.22,.193,.19)
  m.box(bark,0,2.174,.957,.12,.107,.835)
  m.part(round,iron,.056,2.108,1.286,.207,.055,.207,0,0,Math.PI/2)
  m.box(linen,0,1.924,1.335,.023,.448,.025)
  m.box(oak,0,1.683,1.335,.056,.079,.061)
  for(let i=0;i<11;i++)m.box(wood[(3*i)%5],(i-5)*.187,.963,-.742,.18,1.453,.13)
  for (const s of [-1,1])m.beam(bark,[s*.959,.264,-.832],[0,1.547,-.832],.113)
  crate(m,-.661,-.225,.55,.23)
  crate(m,-.638,-.241,.376,.784)
  crate(m,-.70,.419,.423,.226)
  crate(m,.217,-.424,.435,.226)
  for (const s of [-1,1])m.box(bark,s*.448,.144,.975,.155,.263,.241)
  m.box(wood[2],0,.132,1.016,1.05,.112,.279)
  const sacks = [-.13,.62].map(x=>{
    const sack = grainSack(); sack.position.set(x,.22,.28); sack.visible = false; m.group.add(sack)
    return sack
  })
  m.group.name = 'Covered timber stores'
  return Object.assign(m.finish(),{sacks})
}

export function musterBuilding(hall:'garrison'|'barracks'|'range'|'stable') {
  const m = new Model()
  const width=hall==='garrison'?1.08:hall==='barracks'?1.78:hall==='stable'?1.32:1.55
  const depth=hall==='garrison'?.80:hall==='stable'?.94:1.13
  const eave=hall==='barracks'?1.85:hall==='garrison'?1.74:1.43
  const rise=hall==='stable'?.69:hall==='barracks'?.98:.49
  const hue=hall==='range'?0x879174:hall==='stable'?0x755746:hall==='garrison'?0x4e7468:0x627581
  const roof=hall==='stable'?wood[3]:hue
  const half=width+.14
  m.box(mortar,0,.14,0,width*2,.27,depth*2)
  for (const x of [-width,width]) for (const z of [-depth,depth])
    m.box(bark,x,eave/2,z,.17,eave,.17)
  for (let x=-width+.1;x<width;x+=.20) {
    m.box(pick(wood,x*12),x,eave*.52,-depth+.07,.192,eave*.83,.13)
    if (hall==='garrison'||hall==='barracks') {
      if (Math.abs(x)>.38) m.box(pick(wood,x*16),x,eave*.49,depth-.08,.192,eave*.8,.13)
    }
  }
  for (const side of [-1,1]) {
    if (hall!=='range') m.box(side<0?oak:wood[2],side*(width-.09),eave*.48,0,.16,eave*.75,depth*2-.08)
    m.part(triangle,pick(wood,side+9),0,eave,side*(depth-.06),2*width,rise,1,0,side>0?0:Math.PI,0,true,flat)
    const slope=Math.atan2(rise,half), near=half/2
    m.box(roof,side*near,eave+rise/2,0,Math.hypot(half,rise),.12,depth*2+.35,0,0,-side*slope)
    for (let z=-depth-.1;z<depth+.11;z+=.25)
      m.beam(pick([roof,hue,edge,hue],z*12+side),[0,eave+rise+.08,z],[side*half,eave+.08,z],.072)
    m.beam(edge,[0,eave+rise,side*(depth+.17)],[side*half,eave,side*(depth+.17)],.10)
  }
  if (hall==='garrison' || hall==='barracks') {
    for (const sign of [-1,1]) {
      m.box(oak,sign*.40,.87,depth+.02,.13,1.50,.16)
      m.box(dark,sign*(width-.33),1.26,depth+.01,.27,.27,.11)
      m.box(pale,sign*(width-.33),1.28,depth+.078,.04,.28,.03)
    }
    m.box(oak,0,1.60,depth+.04,.92,.15,.19)
    m.part(swallowtail,hue,0,eave+rise-.10,depth+.19,hall==='garrison'?.41:.62,.68,1,0,0,0,true,flat)
    m.box(brass,0,eave+rise-.32,depth+.21,.17,.14,.03,0,0,Math.PI/4)
    if (hall==='barracks') {
      for (const x of [-1.48,-1.08,1.08,1.48]) {
        m.beam(iron,[x,.48,depth+.18],[x+.06,1.20,depth+.18],.044)
        m.part(round,hue,x,.66,depth+.23,.28,.065,.34,Math.PI/2)
      }
      m.box(bark,0,.35,depth+.19,2.94,.16,.16)
    }
  } else if (hall==='range') {
    for (const x of [-.92,.92]) {
      m.beam(edge,[x,.14,depth-.33],[x,1.22,depth-.15],.12)
      for (const [size,tint,z] of [[.80,0xcaac71,0],[.60,bark,.035],[.39,linen,.061],[.17,clay[1],.085]])
        m.part(round,tint,x,.97,depth-.08+z,size,.06,size,Math.PI/2)
    }
  } else {
    for (const x of [-.90,0,.90]) m.box(edge,x,.72,depth-.28,.12,1.12,.18)
    m.box(clay[2],0,.68,depth-.28,2.23,.12,.12)
    m.box(oak,-1.08,.39,depth+.14,.56,.34,.42)
    for (const x of [.59,.84,1.08]) m.log(0xc0a167,x,.28,depth+.09,.23,.28)
  }
  m.group.name={garrison:'Guardroom with shield pennant',barracks:'Infantry barracks and arms rack',
    range:'Archery range and straw targets',stable:'Stable with stalls and grain trough'}[hall]
  return m.finish()
}

export function masonsYard() {
  const m = new Model()
  for (const x of [-1.18,1.18]) {
    for (const z of [-.78,.59]) {
      const top=z<0?2.08:1.807
      m.log(bark,x,top/2,z,.16,top)
    }
    m.beam(oak,[x,1.42,.61],[x,1.92,.12],.08)
  }
  for (let i=0;i<7;i++) {
    const x=(i-3)*.391
    const tint=i%2?0xd5b689:0xe4c99f
    m.box(tint,x,1.971,-.137,.392,.057,1.84,.208)
    m.box(tint,x,1.715,.763,.39,.145,.056,-.08)
    m.box(0x8c5343,x,1.662,.765,.39,.051,.059)
  }
  m.box(oak,0,1.773,.696,2.792,.12,.12)
  m.box(oak,0,2.128,-.937,2.82,.122,.12)
  for(const s of [-1,1]){
    m.box(bark,s*1.176,1.885,-.12,.106,.104,1.908,.205)
    m.box(linen,s*1.176,1.576,.59,.196,.113,.193)
  }
  m.box(bark,0,.56,-.43,2.18,.13,.66)
  for (const x of [-.88,.88]) m.box(oak,x,.29,-.43,.16,.58,.53)
  masonry(m,-.48,.35,.64,.94,-.45,.55,26)
  m.beam(wood[2],[.48,.68,-.47],[.9,.68,-.22],.063)
  m.box(iron,.91,.7,-.22,.17,.10,.19,0,.4)
  for (let i=0;i<5;i++) {
    const x = -.96+(.46*i)%1.88, z = .44+.33*(i%2)
    m.box(pick(sand,i+9),x,.18,z,.42,.32,.41,.06,.24*i)
    if (i%2===0) m.box(pick(sand,i+21),x,.43,z,.33,.17,.29,0,-.25)
  }
  // A braced lifting jib, capstan and a bedded block outside the lean-to.
  const x=-1.565, z=-.376
  m.box(mortar,x,.144,z,.618,.315,.787)
  m.box(wood[1],x,1.652,z,.214,3.121,.233)
  m.box(bark,x,2.827,.097,.173,.191,2.206)
  m.beam(oak,[x,1.336,z],[x,2.771,.82],.142)
  m.beam(iron,[x,3.175,z],[x,2.939,1.14],.042)
  m.beam(iron,[x,3.119,z],[x,2.942,-.91],.038)
  for(const y of [.44,1.23,2.664,3.015])m.box(iron,x,y,z,.25,.106,.266)
  for (const side of [-1,1]) {
    m.part(round,oak,x+side*.158,.866,z,.447,.092,.447,0,0,Math.PI/2)
    m.box(edge,x-.213,.866,z,.073,.079,.837,side*.832)
    m.beam(bark,[x,.414,.984],[x+side*.24,.222,1.167],.032)
  }
  m.part(round,iron,x,2.757,1.085,.279,.183,.279,0,0,Math.PI/2)
  m.box(edge,x,1.642,1.164,.044,2.307,.044)
  m.box(sand[1],x,.263,1.093,.607,.412,.507)
  for (const side of [-1,1]) {
    m.box(bark,x+side*.179,.253,1.09,.044,.445,.54)
    m.beam(bark,[x,.683,1.167],[x+side*.179,.478,1.091],.044)
  }
  m.group.name = 'Mason’s yard'
  return m.finish()
}

export function refugeShelf(height:number) {
  const m = new Model()
  m.part(tapered,0x8c7e62,0,height*.33,0,5.65,height*.66,5.65,Math.PI,Math.PI/12)
  m.log(0x9ca173,0,height*.72,0,5.18,height*.56)
  for (let i=0;i<12;i++) {
    const a = (i+.2)*Math.PI/6
    const edge = 2.32+sample(i)*.22
    m.part(cube,pick([0x918679,0xa29782,0xaaa18e],i),Math.sin(a)*edge,.19,Math.cos(a)*edge,.43+sample(i+7)*.22,.35,.61,.14*i,a,.12)
  }
  const steps = new Model()
  for (let i=0;i<5;i++) {
    const y = height*(5-i)/5
    steps.box(pick(sand,i),0,y/2,2.15+i*.235,1.12,y,.3)
  }
  m.group.name = 'Raised refuge shelf'
  return Object.assign(m.finish(),{steps:steps.finish()})
}

export function innerRefuge(stage:'hold'|'tower'|'shell') {
  const m = new Model()
  if (stage==='hold') {
    facade(m,2.77,2.8,2.52,false,true)
    for (const x of [-1.29,1.29]) for (const z of [-1.06,1.06]) {
      m.log(bark,x,1.49,z,.28,2.98)
      m.beam(edge,[x,.22,z],[x*.89,2.16,z*.83],.13)
    }
    roof(m,0,2.8,0,3.03,2.74,1.56,clay,plaster)
    door(m,0,1.34,1.72,.84,false)
    banner(m,0,2.62,1.44,.61,.69)
    pennant(m,0,4.41,0)
  } else if (stage==='tower') {
    facade(m,2.9,4.43,2.8,true,true)
    const upperZ=-.27
    masonry(m,-1.05,1.05,4.16,7.48,upperZ,2.15,167)
    m.box(sand[3],0,4.43,upperZ,2.56,.22,2.56)
    m.box(pale,0,7.38,upperZ,2.35,.19,2.46)
    for (const side of [-1,1]) {
      const x=side*1.15
      circularMasonry(m,x,-.85,6.75,.51)
      m.log(sand[3],x,6.57,-.85,1.17,.17)
      turretRoof(m,x,6.67,-.85,.59)
      arrowSlit(m,side*.68,6.58,upperZ+1.10,.69)
      arrowSlit(m,side*.84,3.35,1.45,.68)
    }
    m.box(sand[3],0,5.62,upperZ+1.105,1.73,.09,.15)
    roof(m,0,7.45,upperZ,2.73,2.77,1.94,slate,sand[1])
    door(m,0,1.45,1.81,1.05,true)
    banner(m,0,5.21,upperZ+1.11,.75,1.24)
    pennant(m,0,9.41,upperZ)
  } else {
    const n=16, radius=2.19
    for (let i=1;i<n-1;i++) {
      const a = (i+.5)*Math.PI*2/n, x = Math.sin(a)*radius, z = Math.cos(a)*radius
      const rows=z<-.55?10:z<.65?8:6
      for (let row=0;row<rows;row++) m.box(pick(sand,i*9+row),x,(row+.5)*.31,z,.925,.303,.40,0,a)
      const top=rows*.31
      m.box(sand[3],x,top+.04,z,.92,.10,.49,0,a)
      m.box(pale,x,top+.22,z,.47,.30,.38,0,a)
    }
    for (const side of [-1,1]) {
      circularMasonry(m,side*.86,1.92,2.62,.37)
      m.log(pale,side*.86,2.59,1.92,.82,.13)
      for (let i=0;i<4;i++) {
        const a=i*Math.PI/2
        m.box(pale,side*.86+.29*Math.sin(a),2.76,1.92+.29*Math.cos(a),.27,.27,.18,0,a)
      }
    }
    m.box(oak,0,1.65,1.96,1.65,.18,.16)
    const crownZ=-.96
    masonry(m,-1.18,1.18,0,3.60,crownZ,1.54,194)
    masonry(m,-1.63,1.63,3.44,6.16,crownZ,2.04,196)
    for (const side of [-1,1]) {
      m.box(sand[2],side*1.29,3.19,crownZ,.36,.84,1.59)
      m.box(sand[3],side*1.49,3.46,crownZ,.38,.27,1.98)
      arrowSlit(m,side*.96,5.19,crownZ+1.045,.81)
    }
    m.box(sand[3],0,3.78,crownZ,3.42,.17,2.19)
    m.box(pale,0,6.02,crownZ,3.55,.22,2.30)
    roof(m,0,6.14,crownZ,3.98,2.65,2.02,slate,sand[1])
    circularMasonry(m,-1.53,-1.50,6.89,.56)
    m.log(sand[3],-1.53,6.71,-1.50,1.22,.16)
    turretRoof(m,-1.53,6.81,-1.50,.58)
    pennant(m,0,8.17,crownZ)
    banner(m,0,4.59,crownZ+1.055,.91,1.28)
    banner(m,.86,1.89,2.29,.34,.74)

  }
  m.group.name = stage==='hold' ? 'Timber strongpoint' : stage==='tower' ? 'Great tower' : 'Shell keep'
  return m.finish()
}

export function protectedSupplies(shell:boolean) {
  const m = new Model(), x=.87, z=shell ? .43 : 1.54
  circularMasonry(m,x,z,.53,.34)
  m.log(0x47888c,x,.545,z,.55,.025)
  for (const side of [-1,1]) m.log(bark,x+side*.43,.7,z,.10,1.4)
  m.box(slate[0],x,1.38,z,1.02,.12,.85,.17)
  m.group.name = 'Covered cistern and protected reserve'
  const sack = grainSack()
  sack.position.set(shell ? -.82 : -1.03, 0, shell ? .45 : 1.56)
  m.group.add(sack)
  return Object.assign(m.finish(),{sack})
}

const wheelBand = new THREE.TorusGeometry(.46, .058, 5, 16);
const ironTyre = new THREE.TorusGeometry(.507, .018, 4, 16);
export function provisionCart(hitched=false) {
  const m = new Model(), axle = new Model();
  boards(m, -.63, .63, .66, 0, 2.02);
  axle.part(round, bark, 0, 0, 0, .13, 1.68, .13, 0, 0, Math.PI/2);
  for (const s of [-1, 1]) {
    axle.part(wheelBand, oak, s * .76, 0, 0, 1, 1, 1, 0, Math.PI/2);
    axle.part(ironTyre, iron, s * .76, 0, 0, 1, 1, 1, 0, Math.PI/2);
    axle.part(round, iron, s * .76, 0, 0, .2, .24, .2, 0, 0, Math.PI/2);
    axle.part(round, brass, s * .89, 0, 0, .114, .04, .114, 0, 0, Math.PI/2);
    for (let j = 0; j < 5; j++) axle.box(edge, s * .76, 0, 0, .067, .9, .045, j * Math.PI / 5);
    m.beam(bark, [s * .49, .56, -.19], [s * .52, hitched ? .92 : .18, -2.25], .09);
    for (const y of [.79, 1.02]) m.box(wood[1], s * .61, y, 0, .10, .13, 2.02);
    for (const t of [-1, 1]) m.box(bark, s * .63, .87, t * .87, .12, .57, .11);
  }
  const wheels=axle.finish();
  wheels.position.y=.52;
  wheels.userData.articulated=true;
  m.group.add(wheels);
  const sacks = [[-.29, -.34], [.28, -.66], [.23, .52]].map(([x,z]) => {
    const sack = grainSack(); sack.position.set(x, .65, z); m.group.add(sack); return sack;
  });
  m.part(round, slate[1], -.27, 1.07, .34, .36, .98, .36, Math.PI / 2);
  return Object.assign(m.finish(), {sacks,wheels});
}

function turretRoof(m: Model, x: number, y: number, z: number, radius: number) {
  const h = radius * 2.17;
  for (let band = 0; band < 5; band++) {
    const t = band / 5, r = radius * (1.1 - t * 1.02);
    m.part(cone, slate[(band + 1) % slate.length], x, y + (t + (1 - t) * .5) * h, z, r * 2.0, (1 - t) * h, r * 2.0, 0, Math.PI / 12);
    for (let i = 0; i < 12; i++) {
      const a = (i + .5) / 12 * 2 * Math.PI;
      m.box(pick(slate, i + band * 16), x + r * .94 * Math.sin(a), y + t * h + .07, z + r * .94 * Math.cos(a), r * .475, .133, .063, -.4, a);
    }
  }
  m.oval(brass, x, y + h + .031, z, .1, .125, .1);
}

export function chapel() {
  const m = new Model();
  // Nave, slate ridge and a lower, narrower chancel at the far end.
  facade(m, 3.46, 3.15, 4.18, true);
  roof(m, 0, 3.15, 0, 4.58, 3.91, 2.13, slate, sand[3], Math.PI / 2);
  masonry(m, -1.05, 1.05, 0, 2.13, -2.4, .70);
  roof(m, 0, 2.13, -2.4, .97, 2.37, 1.21, slate, sand[1], Math.PI / 2);
  for (const s of [-1, 1]) {
    // Raised stone ribs frame three tall blue windows on each flank.
    for (const z of [-1.94, -.64, .64, 1.94]) {
      m.box(sand[1], s * 1.77, 1.29, z, .39, 2.58, .31);
      m.box(mortar, s * 1.84, .21, z, .46, .42, .42);
      m.box(sand[0], s * 1.84, .795, z, .402, .794, .388);
      m.box(sand[3], s * 1.87, 1.244, z, .418, .105, .415);
      m.box(pale, s * 1.80, 2.60, z, .48, .17, .39, 0, 0, -s * .61);
    }
    for (const z of [-1.29, 0, 1.29]) {
      m.box(pale, s * 1.76, 1.62, z, .16, 1.72, .68);
      m.box(dark, s * 1.84, 1.62, z, .06, 1.57, .49);
      m.box(navy, s * 1.87, 1.64, z, .04, 1.46, .39);
      m.part(triangle, navy, s*1.861, 2.36, z, .453, .299, 1, 0, s*Math.PI/2, 0, false, flat);
      for(const h of [1.19,2.14])m.box(0x448180, s*1.901, h, z, .026, .246, .246, Math.PI/4);
      m.box(sand[3], s*1.916, 1.649, z, .037, 1.592, .042);
      m.box(brass, s * 1.928, 1.70, z, .035, .254, .254, Math.PI / 4);
      m.box(0xaa4437, s * 1.949, 1.70, z, .026, .135, .135, Math.PI / 4);
      m.box(sand[3], s * 1.79, .77, z, .31, .12, .81);
      for (const t of [-1, 1]) {
        m.beam(pale, [s * 1.80, 2.43, z + t * .31], [s * 1.80, 2.76, z], .13);
      }
    }
  }
  // Round-headed, iron-bound double doors and the fan of stone above.
  m.box(sand[2], 0, .065, 2.31, 1.56, .13, .41);
  m.box(pale, 0, .15, 2.23, 1.34, .09, .34);
  m.box(dark, 0, .80, 2.14, 1.12, 1.24, .11);
  m.part(round, dark, 0, 1.42, 2.14, 1.12, .11, 1.12, Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * .107, h = 1.22 + Math.sqrt(.54 ** 2 - x * x);
    m.box(pick(wood, i), x, .19 + h / 2, 2.20, .096, h, .05);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) m.box(pick(sand, j + 12), s * .65, .317 + j * .246, 2.19, .21, .23, .25);
    for (const y of [.47, 1.16]) m.box(iron, s * .33, y, 2.24, .45, .075, .04);
    m.oval(brass, s * .105, .85, 2.27, .079, .081, .054);
  }
  for (let i = -5; i <= 5; i++) {
    const a = i * Math.PI / 11;
    m.box(i === 0 ? pale : pick(sand, 25 + i), .649 * Math.sin(a), 1.42 + .649 * Math.cos(a), 2.19,
      .18, i === 0 ? .36 : .23, .26, 0, 0, -a);
  }
  // Wheel window over the door, three narrow lights in the chancel.
  m.part(round, mortar, 0, 3.45, 2.21, 1.48, .14, 1.48, Math.PI / 2);
  m.part(round, navy, 0, 3.45, 2.30, 1.23, .07, 1.23, Math.PI / 2);
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4;
    m.box(i%2?0x438481:0xb14e39,.385*Math.sin(a),3.45+.385*Math.cos(a),2.341,.194,.29,.018,0,0,-a);
    m.box(sand[3],.659*Math.sin(a),3.45+.659*Math.cos(a),2.27,.529,.112,.143,0,0,-a);
  }
  for (let i = 0; i < 4; i++) m.box(pale, 0, 3.45, 2.35, .069, 1.26, .055, 0, 0, i * Math.PI / 4);
  m.part(round, brass, 0, 3.45, 2.395, .29, .06, .29, Math.PI / 2);
  m.part(round, 0x8d4329, 0, 3.45, 2.432, .141, .031, .141, Math.PI / 2);
  for (const s of [-1, 0, 1]) {
    const h = s ? .77 : 1.16;
    m.box(pale, s * .51, .75 + h / 2, -2.78, .4, h, .17);
    m.box(navy, s * .51, .75 + h / 2, -2.87, .24, h - .14, .04);
    m.box(brass, s * .51, .75 + h / 2, -2.90, .14, .14, .04, 0, 0, Math.PI / 4);
  }
  // A narrow louvred opening ventilates the roof over the choir.
  m.box(mortar,0,4.032,-2.233,.518,.607,.105);
  m.box(dark,0,4.037,-2.292,.37,.502,.034);
  for(let j=0;j<4;j++)m.box(oak,0,3.865+.114*j,-2.319,.358,.063,.087,-.4);
  m.box(sand[3],0,3.708,-2.265,.618,.102,.228);
  // The offset bell tower shares the nave's left corner. Keep the stage
  // open on all sides so the gilt bell silhouettes against the sky.
  const x = -1.46, z = 1.80;
  masonry(m, x - .71, x + .71, 0, 4.94, z, 1.42, 82);
  for (const y of [.19, 3.15, 4.91]) m.box(sand[3], x, y, z, 1.64, .21, 1.66);
  arrowSlit(m, x, 4.02, z + .75, .87);
  for (const s of [-1, 1]) m.box(sand[1], x - .72, 1.64, z + s * .60, .19, 2.91, .24);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    m.box(bark, x + s * .62, 5.68, z + t * .62, .18, 1.48, .18);
    m.beam(oak, [x + s * .62, 5.92, z + t * .62], [x + s * .16, 6.35, z + t * .62], .106);
    m.beam(oak, [x + s * .62, 5.92, z + t * .62], [x + s * .62, 6.35, z + t * .16], .106);
    m.box(sand[1],x+s*.62,5.067,z+t*.62,.303,.238,.303);
    m.box(edge,x+s*.62,6.212,z+t*.62,.32,.107,.32);
  }
  m.box(bark, x, 6.40, z, 1.72, .18, 1.72);
  m.log(iron, x, 6.15, z, .14, .44);
  m.part(tapered, brass, x, 5.77, z, .84, .69, .84);
  m.log(brass, x, 5.44, z, .95, .12);
  m.oval(dark, x, 5.32, z, .19, .19, .19);
  bellRoof(m, x, 6.45, z, 1.94, 2.14, 1.94);
  m.log(brass, x, 8.87, z, .09, .82);
  m.box(brass, x, 9.03, z, .53, .09, .09);
  m.oval(brass, x, 8.57, z, .23, .23, .23);
  m.group.name = 'Chapel of the bell';
  return m.finish();
}

// The square carries foot traffic right across its centre. Keep the stone
// flush with the road and let the outer courses follow the edge of a terrace.
function marketPaving(m: Model, height: (x: number, z: number) => number) {
  const flags = [0xb8ae9d, 0xbcb39f, 0xaca594, 0xc3b9a7, 0xb6a68e];
  const trim = [0x8f897e, 0x999385, 0xa39b88];
  // Bonded courses with half stones on alternate rows and a central lozenge.
  for (let row = 0; row < 24; row++) {
    for (let col = 0; col < 16 + row % 2; col++) {
      const key = row * 17 + col;
      const edge = 3 - .052 * sample(key + 4);
      const left = Math.max(-edge, (col - 8 - .5 * (row % 2)) * .375);
      const right = Math.min(edge, (col - 7 - .5 * (row % 2)) * .375);
      const x = (left + right) / 2, z = (row - 11.5) / 4;
      if (Math.abs(x) + Math.abs(z) > 5.55) continue;
      const border = Math.max(Math.abs(x), Math.abs(z)) > 2.67 && Math.min(Math.abs(x), Math.abs(z)) > 1.07;
      const d = Math.abs(x) + Math.abs(z);
      const color = d < .43 ? 0xb77e59 : pick(border || d > .5 && d < .96 ? trim : flags, key);
      const y = height(x, z);
      const pitch = Math.atan((height(x, z - .125) - height(x, z + .125)) * 4);
      const roll = Math.atan((height(right, z) - height(left, z)) / (right - left));
      m.box(color, x, y - .05 + sample(key + 7) * .005, z,
        right - left - .017, .15, .234, pitch, (sample(key + 1) - .5) * .052, roll, false);
    }
  }
}

// Stalls open onto the crossing. The fruit, cloth, pottery and bread
// stands share a timber frame, with a distinct dye and stock at each corner.
function marketStall(index: number, preview: boolean) {
  const m = new Model();
  const dye = [0xad403a, 0x385f84, 0x427761, 0xcb8235][index];
  for (const s of [-1, 1]) {
    for (const z of [-.46, .42]) {
      m.box(oak, s * .737, .86, z, .08, 1.8, .08);
      m.box(bark, s * .737, .115, z, .108, .23, .108);
    }
    m.box(edge, s * .737, 1.72, -.02, .082, .08, 1.19);
    m.beam(oak, [s * .737, 1.55, .405], [s * .737, 2.08, -.1], .06);
    m.beam(oak, [s * .737, 1.55, -.445], [s * .737, 2.08, -.1], .06);
    m.box(oak, 0, 1.735, s * .52, 1.76, .066, .07);
    if (!preview) {
      m.beam(bark,[s*.737,1.73,-.1],[s*.737,2.117,-.1],.073);
      m.box(brass,s*.888,2.072,-.1,.077,.116,.113,0,0,.12);
      m.box(dye,s*.737,1.316,.422,.105,.178,.105);
      m.box(linen,s*.737,1.246,.422,.107,.046,.107);
    }
  }
  m.box(bark, 0, 2.05, -.1, 1.78, .08, .08);
  for (let i = -3; i <= 3; i++) {
    const x = i * .25, fabric = i % 2 ? dye : 0xf4e1b5;
    for (const s of [-1, 1]) {
      const run = .66 + s * .1, rise = .335;
      const sag = .046;
      for (const part of [0,1]) {
        const slope = rise / 2 + (part ? -sag : sag);
        m.box(fabric, x, 2.11 - rise*(part+.5)/2 - sag/2, -.1 + s*run*(part+.5)/2, .25, .034,
          Math.hypot(run*.5,slope) + .011, s * Math.atan2(slope,run*.5));
      }
      const hem=1.704+.024*Math.sin(i*2+index);
      m.box(fabric, x, hem, s*.655, .25, .177, .027);
      if (!preview) m.part(triangle, fabric, x, hem-.086, s*.655, .249, .08, 1, Math.PI, 0, 0, false, flat);
    }
  }
  m.box(bark, 0, .356, .318, 1.43, .665, .43);
  m.box(edge, 0, .7, .345, 1.48, .09, .494);
  if (preview) return m;
  for (let i = 0; i < 9; i++) m.box(pick(wood, i), (i - 4) * .154, .38, .544, .146, .55, .044);
  m.box(oak, 0, .119, .557, 1.416, .106, .05);
  m.box(oak, 0, .37, -.46, 1.42, .11, .069);
  if (index === 0 || index === 2) {
    crate(m, -.48, -.26, .377);
    crate(m, -.48, -.266, .289, .377);
    barrel(m, .469, -.265, .408, .54);
  } else {
    for (let i = -1; i <= 1; i++) {
      m.oval(i ? 0xbe9362 : 0xdcb581, i * .398, .236, -.281, .418, .5, .384);
      m.log(bark, i * .398, .454, -.281, .09, .04);
      m.oval(0xdcb581, i * .398, .49, -.281, .146, .089, .144);
    }
  }
  if (index === 0) {
    for (let j = -1; j <= 1; j++) {
      m.box(bark, j * .45, .766, .36, .42, .049, .425);
      for (let k = 0; k < 9; k++) m.fruit([0xb63d29, 0x80a239, 0xeea034][j + 1],
        j * .45 + (k % 3 - 1) * .129, .85 + sample(k + j) * .045, .235 + Math.floor(k / 3) * .125, .14, .139, .14);
    }
  } else if (index === 1) {
    for (let j = -1; j <= 1; j++) {
      for (let k = 0; k < 3 + j; k++) m.box(pick([navy, dye, linen, 0xad523b], j * 4 + k),
        j * .428, .785 + k * .072, .362, .401, .074, .386, 0, sample(k) * .12);
    }
  } else if (index === 2) {
    for (let j = -2; j <= 2; j++) {
      const glaze = j % 2 ? 0x8a462d : 0xcb6744, h = j % 2 ? .198 : .318;
      m.fruit(glaze, j * .26, .735 + h * .426, .36, .252, h, .252);
      m.log(glaze, j * .26, .736 + h, .36, .103, .121);
      m.log(edge, j * .26, .792 + h, .36, .137, .055);
      m.log(dark, j * .26, .821 + h, .36, .09, .008);
    }
  } else {
    for (let i = 0; i < 4; i++) m.fruit(i % 2 ? 0xc87c37 : 0xe3a449, i * .19 - .553, .817, .35, .19, .166, .36);
    for (let i = 0; i < 2; i++) m.log(i ? 0xffd577 : 0xd7973f, .414, .82 + .123 * i, .34, .359 - .055 * i, .123);
  }
  return m;
}

export function marketSquare(stalls: {x: number, z: number}[], height: (x: number, z: number) => number, preview: boolean) {
  const m = new Model();
  // The plot overlay already tints the ground. Leave the lanes legible.
  if (preview) {
    for (const side of [-2.96, 2.96]) {
      m.box(linen, 0, 0, side, 6, .04, .08);
      m.box(linen, side, 0, 0, .08, .04, 5.84);
    }
  } else marketPaving(m, height);
  for (const {x, z} of stalls) {
    const stall = marketStall(Number(x > 0) + 2 * Number(z > 0), preview);
    const angle = z > 0 ? Math.PI : 0;
    if (preview) {
      // The well can occupy a different corner as the player moves the ghost.
      const group = stall.finish();
      group.name = 'Stall';
      group.position.set(x, 0, z);
      group.rotation.y = angle;
      m.group.add(group);
    } else m.add(stall, x, height(x, z), z, angle);
  }
  if (!preview) {
    // Tie a single cord between two complete frames. The crossing stays
    // clear above the cart and central sightline as well as underfoot.
    const pair = stalls.find(a => a.z < 0 && stalls.some(b => a.x === b.x && b.z > 0));
    if (pair) {
      const {x, z} = pair;
      const start = new THREE.Vector3(x + .737, height(x, z) + 2.77, z + .42);
      const end = new THREE.Vector3(x - .737, height(x, -z) + 2.77, -z - .42);
      for (const p of [start, end]) {
        m.box(oak, p.x, p.y - .562, p.z, .068, 1.25, .068);
        m.log(brass, p.x, p.y + .05, p.z, .116, .124);
      }
      const angle = Math.atan2(start.z - end.z, end.x - start.x);
      let previous = start;
      for (let i = 1; i <= 10; i++) {
        const p = start.clone().lerp(end, i / 10);
        p.y -= .23 * Math.sin(i * Math.PI / 10);
        m.beam(bark, previous.toArray(), p.toArray(), .022);
        if (i < 10) m.part(triangle, [brass, navy, linen, 0xad403a][i % 4],
          p.x, p.y, p.z, .268, .346, 1, Math.PI, angle, 0, false, flat);
        previous = p;
      }
    }
  }
  return m.finish();
}

export type Household = { upper?: boolean; residents: number; extending?: boolean };

// A small gabled loft window breaks up long runs of parallel roof ridges.
// The boxed sides end inside the slope. No change to the ground floor.
function dormer(m: Model, x: number, eave: number, z: number, dye: number[], lime: number) {
  m.box(lime, x, eave - .21, z - .29, .66, .45, .56);
  m.box(bark, x, eave - .43, z, .76, .082, .13);
  for (const s of [-1,1]) m.box(bark, x + .295*s, eave - .21, z, .08, .43, .088);
  m.box(dark, x, eave - .206, z, .37, .32, .059);
  for (let i=0; i<3; i++) m.box(wood[2-i], x, eave - .30 + i*.091, z + .045, .39, .043, .078, .18);
  roof(m,x,eave,z-.28,.86,.84,.352,dye,lime,Math.PI/2);
}

const shutters = [0x416760, 0x9f5437, 0x507389, 0x7b5437, 0x576b4c];

// The jetty sits on the original frame. All decoration stays clear of the
// step, kitchen garden and lane so the household can remain in residence.
function upperStorey(m: Model, index: number) {
  const lime = [0xe7c797, 0xd1ada0, 0xe6d2ac, 0xdbc48f][index % 4];
  m.box(lime, 0, 2.13, 0, 2.58, 1.14, 2.23);
  m.box(bark, 0, 1.60, 0, 2.73, .17, 2.35);
  m.box(oak, 0, 2.67, 0, 2.76, .14, 2.37);
  for (let i = -3; i <= 3; i++) m.box(wood[3], i * .39, 1.48, 0, .12, .14, 2.47);
  for (const s of [-1, 1]) {
    for (const j of [-1, 0, 1]) {
      m.box(bark, j * 1.28, 2.14, s * 1.11, .1, 1.05, .1);
      m.box(bark, s * 1.28, 2.14, j * 1.11, .1, 1.05, .1);
    }
    for (const t of [-1, 1]) {
      m.beam(oak, [s * 1.28, 1.65, t * 1.09], [s * 1.28, 2.61, 0], .087);
      m.beam(oak, [s * 1.23, 1.68, t * 1.11], [s * .82, 2.06, t * 1.11], .078);
    }
    window(m, s * .62, 2.22, 1.14, .4, .5, false, true, shutters[index % shutters.length]);
    m.box(bark, s * .62, 2.22, -1.14, .55, .63, .09);
    m.box(navy, s * .62, 2.22, -1.19, .41, .51, .03);
    m.box(oak, s * .62, 2.22, -1.22, .057, .54, .04);
    m.box(edge, s * .62, 1.93, -1.21, .61, .07, .21);
  }
  // Narrow gables turn towards the street in alternate rows.
  const endOn = index % 3 !== 1;
  const tiles=pottery[index % pottery.length];
  roof(m, 0, 2.73, 0, endOn ? 2.66 : 3, endOn ? 3 : 2.66, 1.39, tiles, lime, endOn ? Math.PI / 2 : 0);
  if (endOn) {
    window(m, 0, 3.16, 1.28, .31, .34, false, false);
    for (const s of [-1,1]) {
      m.box(bark, s * .49, 2.991, 1.276,.079,.475,.075);
      m.box(edge, s * .49, 2.98, 1.317, .107,.102,.046,0,0,.785);
    }
    m.box(bark,0,3.47,1.282,1.22,.116,.108);
  } else dormer(m, -.27, 3.43, 1.18, tiles, lime);
  chimney(m, .76, 2.91, -.45, 1.23, false);
}

function cottagePlot(m: Model, home: Household, index: number) {
  if (home.extending) {
    for (const s of [-1, 1]) {
      for (const z of [-1.17, 0, 1.19]) m.log(oak, s * 1.47, 1.37, z, .09, 2.74);
      m.box(wood[2], s * 1.46, 1.39, 0, .39, .1, 2.59);
      m.beam(bark, [s * 1.47, .12, -1.12], [s * 1.47, 1.38, 1.13], .087);
      m.beam(edge, [s * 1.47, 2.21, -1.2], [s * 1.47, 2.21, 1.2], .072);
    }
    boards(m, -1.57, 1.57, 1.46, 1.25, .36);
    m.beam(bark, [-1.48, 2.07, 1.2], [1.48, 2.07, 1.2], .075);
    for (const x of [.61, .97]) m.beam(oak, [x, .16, 1.99], [x, 1.91, 1.44], .069);
    for (let i = 0; i < 7; i++) m.box(edge, .79, .32 + i * .23, 1.94 - i * .072, .39, .056, .06);
    return;
  }
  if (home.residents < 1) return;
  // Tuck firewood beneath the kitchen window and peg the washing to
  // the back wall. Even at an angle the sides stay clear for neighbours.
  for (let i = 0; i < 5; i++) {
    const y = .14 + i * .092;
    m.beam(wood[i], [.08, y, 1.21], [.76 - .09 * sample(i), y, 1.21], .102, .102, round);
  }
  if (home.residents >= 2) {
    for (const x of [-1.17, 1.17]) m.box(oak, x, 1.18, -1.12, .065, .068, .28);
    m.beam(bark, [-1.17, 1.16, -1.23], [1.17, 1.16, -1.23], .028);
    for (let i = 0; i < 3; i++) {
      const h = [.39, .54, .33][(i + index) % 3], x = (i - 1) * .56;
      const cloth = i === 1 ? [0xb75241, 0x497191, 0xd69b3f][index % 3] : linen;
      m.box(cloth, x, 1.16 - h / 2, -1.23, .415, h, .043, .12);
      m.box(oak, x + .13, 1.18, -1.23, .045, .09, .063);
    }
  }
  if (home.residents >= 3) {
    barrel(m, 1.07, 1.17, .31, .43);
    if (home.upper) banner(m, 1.25, 2.54, 1.22, .29, .56);
  }
}

function keepEntrance(m: Model) {
  const z = 1.52, spring=1.26;
  m.box(dark,0,.704,z,1.2,1.19,.149);
  m.part(round,dark,0,spring,z,1.2,.152,1.2,Math.PI/2);
  for(let i=0;i<10;i++) {
    const x=(i-4.5)*.114,h=spring-.159+Math.sqrt(.577*.577-x*x);
    m.box(pick(wood,i+130),x,.159+h/2,z+.086,.104,h,.052);
  }
  arch(m,spring,z-.044,.69,.245);
  for (const s of [-1,1]) {
    for(let i=0;i<4;i++) m.box(pick(sand,i+s+41),s*.67,.257+.287*i,z+.072,.164,.271,.238);
    for(const y of [.452,1.19]) {
      m.box(iron,s*.323,y,z+.137,.452,.064,.07);
      m.box(brass,s*.171,y,z+.182,.049,.049,.028,0,0,.785);
    }
    m.oval(brass,s*.108,.836,z+.161,.071,.08,.071);
    m.box(pale,s*.681,1.191,z+.09,.23,.104,.269);
  }
  m.box(sand[1],0,.06,z+.236,1.7,.12,.564);
  m.box(sand[3],0,.146,z+.095,1.567,.112,.404);
  m.box(pale,0,1.939,z+.074,.257,.244,.286);
  m.box(navy,0,1.939,z+.224,.126,.126,.03,0,0,Math.PI/4);
}

// The lord's chamber projects from the older masonry on a corbel table.
// A band of dark lights below the eaves breaks up the tall central lantern.
function keepGallery(m: Model,z: number) {
  m.box(sand[1],0,5.269,z,2.02,.188,1.92);
  m.box(pale,0,5.37,z,2.14,.079,2.053);
  m.box(dark,0,5.665,z,1.897,.581,1.79);
  m.box(sand[2],0,5.956,z,2.146,.129,2.021);
  for (let face=0;face<4;face++){
    const gallery=new Model(), depth=face%2?.946:.891, half=face%2?.89:.945;
    for(let i=-2;i<=2;i++){
      const x=i*half*.49;
      gallery.box(sand[2],x,5.117,depth-.034,.118,.34,.17,-.42);
      gallery.box(sand[3],x,5.649,depth+.045,.113,.526,.157);
      gallery.box(pale,x,5.856,depth+.056,.188,.105,.197);
    }
    for (let i=-2;i<=1;i++) {
      const x=(i+.5)*half*.49;
      gallery.box(navy,x,5.609,depth+.016,.319,.365,.04);
      gallery.box(0x82a2b3,x-.065,5.661,depth+.045,.096,.226,.021);
    }
    m.add(gallery,0,0,z,face*Math.PI/2);
  }
  banner(m,0,5.976,z+1.09,.76,1.219);
}

export function building(kind: Kind, stone: boolean, home?: Household, index = 0): THREE.Group {
  const m = new Model();
  const tiles = stone ? slate : clay;
  const gable = stone ? sand[1] : plaster;
  if (kind === 'hall') {
    if (stone) {
      facade(m, 3.6, 3.64, 2.85, true, true);
      roof(m, 0, 3.64, 0, 3.92, 3.2, 1.14, slate, sand[1]);
      const crownZ = -.46;
      masonry(m, -.86, .86, 3.52, 6.03, crownZ, 1.58, 215);
      keepGallery(m,crownZ);
      bellRoof(m, 0, 6.03, crownZ, 2.65, 2.68, 2.47);
      m.log(brass, 0, 8.78, crownZ, .12, .19);
      for (const s of [-1, 1]) {
        const x = s * 1.61;
        circularMasonry(m, x, 1.07, 3.93, .605);
        m.log(mortar,x,.175,1.07,1.354,.35);
        m.log(sand[3],x,.376,1.07,1.366,.091);
        m.log(mortar,x,3.648,1.07,1.291,.091);
        m.log(pale,x,3.721,1.07,1.343,.085);
        turretRoof(m, x, 3.89, 1.07, .682);
        arrowSlit(m, x, 2.37, 1.67, .67);
        arrowSlit(m, x, 3.31, 1.67, .53);
        const flank = new Model();
        arrowSlit(flank,0,2.81,.602,.774);
        m.add(flank,x,0,1.07,s*Math.PI/2);
        const side=new Model();
        for(const u of [-1,1]){
          const p=(.49+u*.515)*s;
          window(side,p,2.856,.049,.355,.693,true,false);
          arrowSlit(side,p,1.231,.046,.645);
        }
        side.box(sand[2],0,.316,.057,2.872,.239,.236);
        m.add(side,s*1.8,0,0,s*Math.PI/2);
        window(m,s*.275,2.881,1.465,.326,.585,true,false);
        const rear = new Model();
        window(rear, s*.781,2.834,.062,.482,.643,true);
        arrowSlit(rear,s*1.242,1.31,.05,.677);
        m.add(rear,0,0,-1.425,Math.PI);
      }
      keepEntrance(m);
      for(let i=-3;i<=3;i++)m.box(sand[1],i*.287,3.411,1.529,.135,.251,.176,-.35);
      pennant(m, 0, 8.85, crownZ);
    } else {
      facade(m, 4.22, 2.14, 2.81, false, true);
      roof(m, 0, 2.14, 0, 4.67, 3.4, 1.31, clay, plaster);
      // The settlement's bell lantern rises out of the hall, not out of a playable deck.
      const bellZ = -.18;
      m.box(plaster, 0, 3.43, bellZ, 2.05, 1.36, 1.72);
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        m.box(bark, s * .99, 4.06, bellZ + t * .82, .16, 2.62, .16);
        m.beam(edge, [s * .99, 4.93, bellZ + t * .82], [s * .64, 5.34, bellZ + t * .82], .095);
      }
      m.box(oak, 0, 4.05, bellZ, 2.27, .20, 1.93);
      for(const s of [-1,1]) {
        const side=new Model();
        window(side,0,3.542,1.074,.63,.52,false,false);
        m.add(side,0,0,bellZ,s*Math.PI/2);
        m.box(edge,0,4.173,bellZ+s*.94,2.253,.094,.101);
        m.box(oak,0,4.391,bellZ+s*.875,2.104,.067,.081);
      }
      m.log(iron, 0, 5.06, bellZ + .42, .09, .54);
      m.part(tapered, brass, 0, 4.65, bellZ + .42, .73, .52, .73);
      m.log(brass, 0, 4.40, bellZ + .42, .81, .10);
      m.box(bark, 0, 5.38, bellZ, 2.32, .19, 1.98);
      bellRoof(m, 0, 5.43, bellZ, 2.95, 2.04, 2.53);
      pennant(m, 0, 7.49, bellZ);
      banner(m, 0, 4.12, bellZ + .96, .91, .98);
      for (const s of [-1, 1]) {
        window(m, s * 1.36, 1.19, 1.45, .57, .57, false);
        const side=new Model();
        for (const sign of [-1,1]) {
          window(side,sign*.699,1.55,.039,.378,.487,false,false);
          side.box(oak,sign*.596,2.33,.193,.084,.48,.087);
        }
        m.add(side,s*2.11,0,0,s*Math.PI/2);
        const rear=new Model();
        window(rear,s*1.43,1.12,1.425,.449,.524,false,true,0x416760);
        m.add(rear,0,0,0,Math.PI);
        m.box(bark, s * .62, .89, 1.74, .122, 1.75, .122);
        m.box(sand[2], s * .62, .095, 1.74, .21, .19, .22);
      }
      door(m, 0, 1.46, 1.19, .78, false);
      roof(m, 0, 1.71, 1.397, 1.14, 1.48, .66, clay, plaster, Math.PI / 2);
      banner(m, 0, 2.03, 1.982, .35, .48);
      chimney(m, 1.63, 2.25, -.33, 1.52, false);
    }
    // Flank the approach without crowding the threshold.
    for (const x of [-1.41, -.89]) m.box(stone ? sand[2] : bark, x, .151, 2.02, .142, .302, .27);
    for (const z of [1.948, 2.092]) m.box(edge, -1.15, .325, z, .85, .073, .132);
    barrel(m, 1.04, 2.02, .46, .54);
    barrel(m, 1.51, 1.94, .39, .42);
  } else if (kind === 'cottage') {
    const lime=[0xf0d3a5,0xdeb68f,0xe3c5aa,0xe6cea9,0xe4ba87][index % 5];
    const cladding=stone ? tiles : pottery[index % pottery.length];
    facade(m, 2.42, 1.52, 1.98, stone, false, lime);
    if (home?.upper) upperStorey(m, index);
    else {
      const endOn = index % 5 === 2;
      const rise = 1.1 + sample(71*index) * .22;
      roof(m, 0, 1.52, 0, endOn ? 2.49 : 2.82, endOn ? 2.82 : 2.49, rise, cladding, stone ? gable : lime, endOn ? Math.PI / 2 : 0);
      if (!endOn && index % 3 === 0) dormer(m, -.48, 2.13, 1.14, cladding, lime);
      if (endOn) window(m,0,1.92,1.19,.25,.27,false,false);
      chimney(m, index%2===0?.76:-.78, 1.71, -.52, 1.1, stone);
    }
    door(m, -.55, 1.03, .99, .43, stone);
    window(m, .43, .93, 1.03, .4, .4, stone, true, shutters[index % shutters.length]);
    for (const s of [-1,1]) {
      const side=new Model();
      // Tuck the side lights under the framing rather than beyond the lot.
      window(side, s*.49, 1.13, .012, .282, .292, stone, false);
      m.add(side, s*1.21, 0, 0, s*Math.PI/2);
    }
    const rear=new Model();
    if (!home || home.residents < 2) window(rear,0,.831,1.022,.395,.367,stone,false);
    for (const s of [-1,1]) rear.beam(oak,[s*1.14,.289,1.014],[s*.478,1.301,1.014],.074);
    m.add(rear,0,0,0,Math.PI);
    m.box(oak, .43, .64, 1.17, .62, .135, .19);
    for (let i = 0; i < 6; i++) {
      const x = .43 + (i - 2.5) * .092;
      m.fruit(pick([0x576b43, 0x788554, 0x687e53], i), x, .747, 1.195, .145, .137, .143);
      m.fruit(pick([0xd39a56, 0xc87152, 0xe1b888], i), x, .805 + sample(i) * .053, 1.21, .061, .071, .07);
    }
    crate(m, -.91, 1.15, .275);
    kitchenGarden(m, stone);
    if (home) cottagePlot(m, home, index);
  } else if (kind === 'market') {
    facade(m, 2.56, 1.61, 1.62, stone);
    roof(m, 0, 1.61, -.07, 2.94, 2.08, .99, tiles, gable);
    m.box(dark, 0, 1.03, .845, 1.7, .81, .1);
    m.box(oak, 0, .67, 1.142, 1.85, .12, .58);
    for (let i = 0; i < 8; i++) m.box(pick(wood, i), (i - 3.5) * .213, .342, 1.285, .2, .63, .14);
    const rear=new Model();
    door(rear,0,.88,1.236,.665,stone);
    m.add(rear,0,0,0,Math.PI);
    for (const s of [-1, 1]) {
      const flank=new Model();
      window(flank,0,1,0,.47,.519,stone,true,0x486378);
      m.add(flank,s*1.35,0,0,s*Math.PI/2);
      m.box(stone ? sand[2] : bark, s * 1.23, .706, 1.633, .13, 1.412, .13);
      m.box(sand[3], s * 1.23, .074, 1.633, .215, .146, .23);
      m.beam(edge, [s * 1.23, 1.1, 1.633], [s * 1.23, 1.55, .97], .064);
      m.box(brass,s*1.23,1.154,1.633,.15,.063,.152);
      m.beam(bark,[s*1.23,1.365,1.633],[s*1.23,1.586,.887],.079);
    }
    // Two pitches give the striped sail a belly. The front hem dips
    // independently where each strip was stitched between the battens.
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * .252, color = i % 2 ? 0xf2d9a0 : 0x346582;
      m.box(color,x,1.599,1.144,.252,.044,.483,.436);
      m.box(color,x,1.473,1.555,.252,.044,.425,.136);
      const hem=1.354+sample(i)*.028;
      m.box(color, x, hem, 1.765, .251, .185, .035, -.1);
      m.part(triangle,color,x,hem-.09,1.776,.249,.092,1,Math.PI,0,0,false,flat);
    }
    m.box(oak, 0, 1.401, 1.676, 2.733, .069, .069);
    crate(m, -1.033, 1.308, .29);
    crate(m, -1.033, 1.3, .22, .29);
    crate(m, .948, 1.378, .32);
    for (let j=-1;j<=1;j++) {
      m.box(edge,j*.533,.767,1.21,.48,.082,.449);
      for(let i=0;i<7;i++)m.fruit([0xb43824,0xe7aa39,0x67903d][j+1],
        j*.533+(i%3-1)*.148,.86+(i===6?.126:0),1.164+(i%2)*.14,.174,.173,.184);
    }
    // Gilt scales mark the merchant's booth above the grain sacks.
    m.box(oak,1.59,1.576,.78,.91,.079,.079);
    m.beam(oak,[1.302,1.213,.78],[1.635,1.543,.78],.073);
    m.box(bark,1.765,1.196,.78,.57,.498,.087);
    for(const s of [-1,1]){
      m.box(iron,1.765+s*.155,1.482,.78,.039,.147,.039);
      m.box(navy,1.765,1.196,.78+s*.045,.496,.425,.047);
      m.box(brass,1.765,1.194,.78+s*.078,.034,.327,.029);
      m.box(brass,1.765,1.285,.78+s*.08,.362,.037,.029);
      for(const u of [-1,1]){
        m.box(brass,1.765+u*.141,1.207,.78+s*.085,.024,.157,.029);
        m.box(brass,1.765+u*.141,1.13,.78+s*.085,.121,.041,.03);
      }
    }
    // Bulk goods sit beside the awning, rather than adding to the covered crates.
    for (const [x, z, h, color] of [[1.79, .83, .55, 0xc2a373], [1.69, 1.27, .42, 0xb09266]]) {
      m.oval(color, x, h * .43, z, .48, h, .38);
      m.log(bark, x, h * .89, z, .113, .041);
      m.oval(color, x, h * .99, z, .162, .107, .139);
    }
  } else {
    facade(m, 2.6, 1.65, 1.88, stone);
    const shingles=stone?slate:shake;
    roof(m, -.044, 1.65, -.035, 2.96, 2.36, .935, shingles, gable);
    chimney(m, 1.07, .22, .14, 2.56, stone);
    m.box(mortar, 1.07, .42, .14, .55, .84, .62);
    door(m, .27, .98, 1.21, .67, stone);
    window(m, -.66, 1.13, .996, .47, .39, stone, false);
    for (const s of [-1, 1]) m.box(oak, -.66 + s * .54, .56, 1.49, .125, 1.12, .128);
    m.box(wood[3], -.66, .62, 1.27, 1.03, .104, .47);
    m.box(shingles[2], -.66, 1.27, 1.268, 1.3, .1, .86, .29);
    for (let i = 0; i < 7; i++) m.box(pick(shingles, i + 11), -.66 + (i - 3) * .182, 1.335, 1.268, .17, .065, .875, .29);
    m.box(bark, -.66, 1.148, 1.683, 1.3, .083, .084);
    for(let i=0;i<3;i++)m.box(i%2?edge:pale,-.712,.718+i*.082,1.336,.785-i*.082,.077,.156,0,.05*i);
    for (let i = 0; i < 5; i++) m.beam(i % 2 ? edge : oak, [.62 + (i % 3) * .14, .115 + Math.floor(i / 3) * .135, 1.01], [.62 + (i % 3) * .14, .115 + Math.floor(i / 3) * .135, 1.56 - sample(i) * .13], .12, .12, round);
    // A splitting block and working axe face the lane. Saw horses and
    // half-sawn oak rest against the back wall, clear of the door.
    m.log(bark,-.857,.244,1.99,.581,.481);
    m.log(0xd9aa69,-.857,.482,1.99,.486,.024);
    m.log(edge,-.868,.49,1.992,.243,.017);
    m.box(iron,-.882,.603,1.99,.112,.291,.227,0,0,.282);
    m.box(0xb6c4bc,-.848,.528,1.99,.138,.095,.287,0,0,.32);
    m.beam(oak,[-.963,.635,1.99],[-.262,1.062,1.99],.067,.067,round);
    for(let i=0;i<9;i++){
      const a=i*2.399;
      m.box(i%2?edge:pale,-.862+.451*Math.cos(a),.036,1.96+.418*Math.sin(a),.173,.067,.051,0,a/2);
    }
    for(const x of [-.543,.543])for(const s of [-1,1])
      m.beam(oak,[x,.03,-1.427+s*.288],[x,.756,-1.427-s*.179],.089);
    m.beam(bark,[-1.019,.751,-1.427],[1.027,.751,-1.427],.311,.311,round);
    for(const s of [-1,1])m.part(round,pale,s*1.024,.751,-1.427,.245,.019,.245,0,0,Math.PI/2);
  }
  m.group.name = `${stone ? 'Sandstone' : 'Timber'} ${kind === 'hall' && stone ? 'keep' : kind}`;
  return m.finish();
}

// Small round forms on the crowd appear hundreds of times. Keep a separate
// set of smooth, low-sided primitives for cloth, faces and leather.
const bead = new THREE.SphereGeometry(.5, 8, 5);
const sleeve = new THREE.CylinderGeometry(.5, .5, 1, 7);
for(const shape of [bead,sleeve])shape.userData.architectureShared=true;
class FigurePart extends Model {
  override oval(color:number,x:number,y:number,z:number,w:number,h:number,d:number){
    this.part(bead,color,x,y,z,w,h,d);
  }
  override beam(color:number,a:Point,b:Point,width:number,depth=width,geometry:THREE.BufferGeometry=cube){
    super.beam(color,a,b,width,depth,geometry===round?sleeve:geometry);
  }
}
type Dress = {job?:string; armoured?:boolean; captain?:boolean; knight?:boolean; mounted?:boolean};

export function resident(role: Role | 'Rider' | 'Civilian' | 'Raider' | 'Prowler', variant: number, articulated = false, study = false, customBow = false, dress:Dress={}): THREE.Group {
  const m = new FigurePart();
  function mount(part: Model, x: number, y: number, z: number) {
    const joint = part.finish();
    joint.position.set(x, y, z);
    for (const mesh of joint.children) mesh.position.sub(joint.position);
    m.group.add(joint);
    return joint;
  }
  const skin = pick([0xe3ab7c, 0xcb8f63, 0xa96e52, 0xe5b184, 0x95654e], variant);
  const hair = pick([0x392a26, 0x82402a, 0x5a3c31, 0xa27241, 0x9f9686], variant + 3);
  const raider = role === 'Raider' || role === 'Prowler';
  const civic = role === 'Civilian', watch = role === 'Swordsman' || role === 'Rider';
  const coat = role === 'Prowler' ? 0xe87b61 : raider ? pick([0xa03434,0x942d44,0xb6462f],variant+2)
    : civic ? [0xb56645,0x447781,0xd5a351,0x795079,0x58806c,0x914754,0x426697][variant % 7]
    : role === 'Archer' ? pick([0x397264,0x396a80,0x427355], variant + 6)
    : watch ? pick([0x225997,0x265185,0x2b6086],variant+5) : pick([0xa6704d,0x84745e,0x637a8a], variant + 11);
  const leather=0x563429, steel=0x657883, bone=0xf3deb0;
  const trim=raider?0xd48748:civic?linen:brass;
  const tilt = (sample(variant + 1) - .5) * .065;
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const thigh=articulated?new FigurePart():m,calf=articulated?new FigurePart():m,shoe=articulated?new FigurePart():m;
    const x=s*.119, z=.032+s*tilt, cuff=dress.armoured?steel:leather;
    shoe.oval(leather,x*1.24,.084,z+.036,.178,.16,.268);
    shoe.box(dark,x*1.24,.025,z+.036,.152,.046,.216);
    calf.beam(cuff,[x*1.24,.084,z],[x,.355,.042],.136,.149,round);
    calf.part(round,dress.armoured?brass:oak,x*1.05,.306,.04,.154,.054,.166);
    thigh.beam(raider?0x483535:0x524943,[x,.318,.041],[x*.78,.64,0],.161,.16,round);
    if (articulated) {
      const leg=thigh.finish(),shin=calf.finish(),boot=shoe.finish();
      const hip=new THREE.Vector3(x*.78,.64,0),knee=new THREE.Vector3(x,.34,.04),ankle=new THREE.Vector3(x*1.24,.084,z);
      for(const [joint,origin] of [[leg,hip],[shin,knee],[boot,ankle]] as const)
        for(const mesh of joint.children)mesh.position.sub(origin);
      leg.position.copy(hip);
      shin.position.subVectors(knee,hip);
      boot.position.subVectors(ankle,knee);
      leg.add(shin);
      shin.add(boot);
      leg.userData={shin,boot,hipX:hip.x};
      m.group.add(leg);
      legs.push(leg);
    }
  }
  if (articulated) m.group.userData.legs = legs;
  m.part(tapered, coat, 0, .683, -.023, .507, .35, .35);
  m.part(round,trim,0,.527,-.023,.51,.035,.35);
  m.oval(coat, 0, .89, -.035, .548, .487, .348);
  m.part(round, leather, 0, .727, -.023, .502, .078, .366);
  m.box(brass, 0, .727, .164, .105, .063, .033);
  m.box(bark, 0, .727, .184, .051, .031, .012);
  m.oval(oak, -.232, .68, -.03, .137, .175, .138);
  m.oval(watch?steel:linen,0,1.076,-.018,.345,.157,.304);
  const head = study ? new FigurePart() : m;
  head.oval(skin,0,1.26,.012,.366,.382,.35);
  head.oval(skin,0,1.24,.184,.064,.081,.071);
  for(const s of [-1,1]){
    head.oval(skin,s*.174,1.241,.005,.071,.099,.077);
    head.oval(dark,s*.067,1.273,.171,.037,.046,.021);
    head.box(hair,s*.077,1.313,.156,.073,.019,.02,0,s*.3,s*(raider?.28:.08),false);
    head.oval(hair,s*.155,1.301,-.007,.081,.133,.159);
  }
  head.oval(hair,0,1.277,-.082,.371,.337,.211);
  const bearded=raider||variant%4===0;
  if(bearded){
    head.oval(hair,0,1.139,.108,.224,.136,.167);
    for(const s of [-1,1])head.oval(hair,s*.116,1.188,.105,.078,.125,.096);
  }else head.oval(0x733f33,0,1.175,.155,.065,.017,.019);
  if(civic){
    // Headgear and aprons are readable from the overhead game camera.
    const job=dress.job;
    const cap=job==='wood'||job==='build'?0x8e462d:job==='fish'?0x3c5c81:job==='trade'?0x6a364c:coat;
    const apron=job==='wood'||job==='build'||job==='stone'?oak:bone;
    if(job==='farm'){
      head.part(round,0xc2843f,0,1.369,0,.6,.036,.544,-.065,0,.056);
      head.part(tapered,0xe5be66,0,1.426,-.007,.386,.149,.366);
      head.part(round,leather,0,1.4,-.007,.376,.039,.36);
    }else if(job==='stone'||(!job||job==='idle')&&variant%4===2){
      head.oval(bone,0,1.383,-.036,.429,.218,.388);
      head.oval(linen,0,1.285,-.177,.229,.174,.203);
      for(const s of [-1,1])head.oval(linen,s*.169,1.294,-.067,.085,.202,.229);
    }else if(job&&job!=='idle'){
      head.oval(cap,.025,1.4,-.032,.424,.228,.404);
      head.part(round,job==='trade'?brass:leather,0,1.36,-.007,.399,.048,.36);
      if(job==='trade')head.oval(cap,.119,1.413,.025,.27,.139,.359);
    }else{
      head.oval(hair,0,1.377,-.011,.39,.204,.362);
      if(variant%2)head.oval(hair,0,1.338,-.185,.168,.206,.187);
    }
    m.box(apron,0,.897,.129,.225,.251,.042);
    m.box(apron,0,.628,.149,.292,.168,.046);
    for(const s of [-1,1])m.beam(apron,[s*.091,.938,.132],[s*.15,1.086,.025],.037);
    m.oval(cap,0,1.057,.059,.365,.089,.176);
  }else if(raider){
    const hood=variant%3;
    if(hood===1){
      head.oval(iron,0,1.392,-.023,.418,.282,.395);
      head.part(cone,iron,0,1.498,-.023,.363,.221,.34);
    }else{
      head.oval(coat,0,1.406,-.053,.45,.321,.415);
      head.oval(coat,0,1.347,-.175,.369,.388,.224);
    }
    head.part(round,hood===0?leather:coat,0,1.357,-.009,.442,.071,.412);
    if(hood===2)head.oval(0xcf8a55,0,1.532,-.057,.111,.123,.111);
    m.oval(0x382627,0,1.027,-.055,.632,.218,.431);
    m.oval(coat,0,1.065,-.004,.533,.113,.426);
    m.beam(leather,[-.208,.756,.056],[.171,1.023,.136],.079,.054);
    m.beam(bone,[-.178,.766,-.144],[.164,1.034,-.206],.071,.052);
    m.box(brass,.092,.961,.164,.071,.073,.026,0,0,.61);
  }else if(role==='Archer'){
    head.oval(coat,0,1.401,-.056,.426,.302,.387);
    head.oval(0x31534a,0,1.36,.027,.447,.083,.395);
    head.part(round,leather,0,1.414,-.004,.414,.039,.394);
    head.beam(bone,[-.142,1.419,.012],[-.282,1.62,-.141],.071,.037);
    head.beam(brass,[-.153,1.42,.041],[-.298,1.634,-.136],.024,.023);
    m.beam(leather,[-.2,.77,.06],[.159,1.051,.135],.073,.045);
    m.beam(oak,[-.209,.732,-.19],[.205,1.156,-.216],.178,.16,round);
    m.beam(brass,[.153,1.11,-.21],[.18,1.138,-.21],.188,.172,round);
    for(let i=0;i<3;i++){
      const top:Point=[.245+i*.044,1.358+i*.023,-.238];
      m.beam(edge,[.137+i*.038,1.107,-.193],top,.023);
      m.beam(linen,[top[0]-.046,top[1]-.097,-.222],top,.041);
    }
  }else{
    head.oval(watch?steel:hair,0,1.402,-.021,.414,.286,.396);
    head.part(round,watch?dark:oak,0,1.36,-.012,.451,.068,.414);
    if(watch){
      const band=dress.armoured||role==='Rider'?brass:0xbbc4c4;
      head.part(round,band,0,1.391,-.014,.447,.031,.409);
      head.oval(band,0,1.476,-.011,.055,.16,.34);
      head.box(steel,0,1.334,.2,.046,.144,.04);
      for(const s of [-1,1]){
        head.box(steel,s*.185,1.286,-.009,.052,.131,.123,.125);
        head.box(brass,s*.146,1.364,.143,.026,.03,.028);
      }
      if(dress.armoured||role==='Rider'){
        head.part(cone,steel,0,1.492,-.017,.366,.231,.343);
        head.oval(brass,0,1.594,-.016,.066,.073,.068);
      }
      m.box(navy,0,.891,.113,.262,.275,.06);
      m.box(brass,0,.908,.153,.101,.101,.025,0,0,Math.PI/4);
      m.oval(navy,0,1.046,.023,.476,.136,.288);
      if(dress.armoured){
        // A folded surcoat with a split hem. Cloth swings behind the
        // belt, leaving the shield arm and both boot contacts independent.
        const cloak=new FigurePart();
        for(let i=-2;i<=2;i++){
          const x=i*.108,tint=i%2?0x234d91:0x17386f;
          const end:Point=[x*1.38,.419+Math.abs(i)*.032,-.397+(i%2===0?.008:-.021)];
          cloak.beam(tint,[x,.999,-.147],end,.161,.053);
          cloak.beam(brass,end,[end[0],end[1]+.04,end[2]+.016],.158,.056);
        }
        cloak.oval(navy,0,1.039,-.078,.623,.161,.38);
        cloak.oval(brass,0,1.103,-.039,.486,.063,.32);
        cloak.box(brass,0,.782,-.315,.134,.136,.035,.37,0,.786);
        m.group.userData.cloak=mount(cloak,0,1.063,-.157);
      }
    }else head.box(brass,0,1.368,.183,.071,.055,.025);
  }
  if(dress.knight||dress.captain){
    const color=dress.knight?bone:0x3160ac;
    head.beam(brass,[0,1.502,-.09],[0,1.632,-.117],.051,.05,round);
    head.oval(color,0,1.657,-.166,.133,.158,.241);
    head.oval(color,0,1.591,-.285,.126,.189,.143);
  }
  if(study)m.group.userData.head=mount(head,0,1.14,0);
  const left: Point = civic ? [-.31,.662,.178] : role === 'Rider' ? [-.15, .885, .385] : role === 'Archer' ? [-.448, .943, .118] : [-.325, .77, .203];
  const right: Point = civic ? [.31,.662,.178] : role === 'Rider' ? [.15, .885, .385] : raider ? [.37, 1.035, .17] : role === 'Archer' ? [.285, .757, .14] : role === 'Swordsman' ? [.361, .813, .123] : [.4, .86, .066];
  const rightArm = study || role === 'Raider' && articulated ? new FigurePart() : m;
  const leftArm = study ? new FigurePart() : m;
  if (customBow) m.group.userData.archerColours = { coat, skin };
  else for (const [side, hand] of [[-1, left], [1, right]] as const) {
    const shoulder: Point = [side * .226, 1.003, -.017];
    const elbow: Point = role === 'Rider' ? [side*.30,.811,.107] : [hand[0] * .87, (hand[1] + .91) / 2 - .045, -.005];
    const arm = side === 1 ? rightArm : leftArm;
    arm.oval(watch?steel:coat,...shoulder,.217,.215,.218);
    arm.beam(coat, shoulder, elbow, .153, .153, round);
    arm.beam(watch?steel:civic?skin:leather,elbow,hand,.122,.118,round);
    const cuff:Point=[(hand[0]+elbow[0])*.5,(hand[1]+elbow[1])*.5,(hand[2]+elbow[2])*.5];
    arm.beam(watch?brass:civic?bone:oak,cuff,elbow,.134,.133,round);
    arm.oval(watch?leather:skin,...hand,.136,.129,.123);
  }
  if (role === 'Raider') {
    rightArm.beam(bark, [.34, .7, .08], [.48, 1.7, .32], .084, .084, round);
    rightArm.box(iron,.48,1.656,.343,.122,.176,.375,.23,0,-.13);
    rightArm.box(steel,.48,1.578,.467,.133,.256,.147,.23,0,-.13);
    rightArm.box(0xd1d6ce,.48,1.536,.545,.106,.285,.031,.23,0,-.13);
    rightArm.box(oak,.48,1.741,.314,.092,.05,.088,.23,0,-.13);
    rightArm.beam(leather,[.359,.839,.113],[.397,1.114,.18],.092,.091,round);
    if (articulated && !study) m.group.userData.axeArm = mount(rightArm, .226, 1.003, -.017);
  } else if (role === 'Archer' && !customBow) {
    const [x, y, z] = left;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x + .132, y - .49, z), new THREE.Vector3(x - .018, y - .31, z),
      new THREE.Vector3(x - .015, y, z), new THREE.Vector3(x + .055, y + .28, z), new THREE.Vector3(x + .22, y + .43, z),
    ]);
    leftArm.part(new THREE.TubeGeometry(curve, 12, .035, 6), edge, 0, 0, 0, 1, 1, 1);
    leftArm.beam(linen, [x + .132, y - .49, z], [x + .22, y + .43, z], .012, .012, round);
  } else if (role === 'Rider') {
    // Sling the shield across the back to free both hands for the reins.
    m.part(round, brass, 0, .906, -.238, .51, .07, .51, Math.PI / 2);
    m.part(round, navy, 0, .906, -.274, .455, .045, .455, Math.PI / 2);
    m.box(brass, 0, .906, -.303, .167, .167, .028, 0, 0, Math.PI/4);
    m.oval(iron, 0, .906, -.33, .095, .095, .06);
  } else if (role === 'Swordsman') {
    const [x, y, z] = right;
    rightArm.beam(bark, [x - .048, y - .107, z], [x + .046, y + .134, z], .057, .056, round);
    rightArm.oval(brass, x - .048, y - .108, z, .078, .079, .073);
    rightArm.beam(brass, [x - .04, y + .159, z], [x + .198, y + .061, z], .051);
    // Mounted guards close to the wider reach of a cavalry sword.
    // Store the visible point for both the workshop and contact checks.
    const extra=dress.mounted?.53:0;
    const dx=extra*Math.sin(.35),dy=extra*Math.cos(.35);
    rightArm.beam(0xb2b9b3, [x + .082, y + .128, z], [x + .247+dx, y + .601+dy, z], .089, .032);
    rightArm.beam(0xe7e8de,[x+.112,y+.116,z],[x+.274+dx,y+.592+dy,z],.023,.034);
    rightArm.part(cone, 0xc9cec3, x + .26+dx, y + .63+dy, z, .089, .095, .035, 0, 0, -.35);
    m.group.userData.bladeTip=new THREE.Vector3(x+.26+dx+.0475*Math.sin(.35),y+.63+dy+.0475*Math.cos(.35),z);
    leftArm.part(round, brass, -.292, .732, .307, .504, .084, .504, Math.PI / 2, .16);
    leftArm.part(round, navy, -.292, .732, .354, .453, .057, .453, Math.PI / 2, .16);
    leftArm.box(brass,-.285,.732,.384,.228,.224,.028,0,.16,Math.PI/4);
    leftArm.oval(steel,-.286,.732,.405,.121,.121,.077);
    for(const s of [-1,1])leftArm.box(bone,-.285+s*.174,.732,.392-s*.026,.033,.032,.016,0,.16,Math.PI/4);
  } else if (role === 'Pikeman') {
    const [x, y, z] = right;
    rightArm.beam(oak, [x + .05, .045, z - .06], [x - .051, 1.974, z + .082], .058, .058, round);
    rightArm.beam(iron, [x - .045, 1.85, z + .068], [x - .056, 2.021, z + .081], .077, .077, round);
    rightArm.part(cone, 0xb0b8b1, x - .062, 2.089, z + .093, .126, .235, .09, 0, 0, .055);
    rightArm.box(brass, x - .054, 1.878, z + .11, .088, .066, .034);
    rightArm.part(swallowtail, slate[1], x + .059, 1.863, z + .089, .197, .248, 1, 0, -.2, .22, true, flat);
  }
  if (study) {
    m.group.userData.leftArm = mount(leftArm, -.226, 1.003, -.017);
    const arm = mount(rightArm, .226, 1.003, -.017);
    m.group.userData.rightArm = arm;
    if (role === 'Raider') m.group.userData.axeArm = arm;
    const grip = new THREE.Object3D();
    grip.position.set(...right).sub(arm.position);
    arm.add(grip);
    m.group.userData.grip = grip;
  }
  if (role !== 'Civilian') m.group.name = role;
  const figure = m.finish();
  if (!study || role === 'Civilian') return figure;
  // The visual pose can sit below the root without moving its post or pick target.
  const actor = new THREE.Group();
  actor.userData = { ...figure.userData, figure };
  actor.add(figure);
  return actor;
}

export function workProps(job: 'split' | 'wash' | 'stack' | 'sweep') {
  const station = new Model(), tool = new Model();
  if (job === 'split') {
    station.log(bark, .38, .24, .77, .68, .48);
    station.log(pale, .38, .49, .77, .63, .06);
    station.box(edge, .37, .61, .77, .26, .23, .28, 0, .35, .12);
    tool.beam(oak, [0, -.15, -.07], [0, .57, .2], .075, .075, round);
    tool.box(0x98a0a0, 0, .56, .31, .15, .25, .31, .35);
  } else if (job === 'wash') {
    station.log(bark, 0, .32, .72, 1.25, .64);
    station.log(0x719b9a, 0, .641, .72, 1.08, .028);
    for (const y of [.16, .51]) station.log(edge, 0, y, .72, 1.27, .067);
    station.box(linen, -.4, .64, 1.04, .39, .095, .57, -.24, .3, .24);
    tool.box(0xffe4af, -.08, -.07, .12, .46, .11, .37, .13, .12, .2);
  } else if (job === 'stack') {
    for (const x of [-.39, .03, .45]) for (const y of [.14, .36]) {
      station.beam(bark, [x, y, .8], [x, y, 1.45], .24, .24, round);
      station.log(pale, x, y, 1.46, .21, .043);
    }
    tool.beam(edge, [-.34, 0, 0], [.22, 0, .09], .21, .21, round);
  } else {
    for (const x of [-.34, -.17, .17, .37]) station.box(pale, x + .3, .024, .69 + x * x, .075, .039, .25, 0, x * 6);
    tool.beam(oak, [0, .41, -.24], [0, -.69, .47], .075, .075, round);
    tool.box(0xc2a16a, 0, -.76, .53, .45, .22, .24, -.52);
    tool.box(bark, 0, -.682, .49, .37, .054, .25, -.52);
  }
  return { station: station.finish(), tool: tool.finish() };
}

export function campBench() {
  const m = new Model();
  m.box(edge, 0, .41, 0, 1.58, .14, .52);
  for (const x of [-.56, .56]) m.box(bark, x, .18, 0, .14, .36, .4);
  m.box(0x54667a, -.38, .53, -.04, .56, .11, .42, 0, .2);
  m.log(oak, .47, .59, -.07, .19, .22);
  return m.finish();
}

const carvedHead = new THREE.IcosahedronGeometry(.5, 1);
carvedHead.userData.architectureShared = true;

export function carvedDefender(role: 'Archer' | 'Swordsman', variant: number, scarf = false) {
  const m = new Model(), archer = role === 'Archer';
  const blue = 0x174f86, steel = 0xe4f0e7, gold = 0xe8b955;
  const skin = pick([0xd6a177, 0xc8946e, 0xa96e52, 0xe1ae81, 0x95654e], variant);
  m.group.userData.legs = [-1, 1].map(s => {
    const leg = new Model(), x = s * (archer ? .20 : .15);
    leg.beam(bark, [s * .13, 0, 0], [x, -.54, s * .045], .16);
    leg.box(bark, x, -.56, .06 + s * .045, .20, .16, .28);
    leg.group.position.y = .64;
    m.group.add(leg.group);
    return leg.finish();
  });
  m.part(tapered, blue, 0, .84, 0, archer ? .56 : .65, .55, .45);
  m.box(bark, 0, .69, 0, .53, .075, .38);
  m.part(carvedHead, skin, 0, 1.28, .043, .43, .42, .4);
  if (archer) {
    m.part(carvedHead, blue, 0, 1.48, -.035, .55, .45, .54);
    m.beam(blue, [0, 1.47, -.19], [0, 1.76, -.29], .30, .28);
    if (scarf) {
      m.part(tapered, 0xf6d792, 0, 1.17, 0, .55, .12, .46);
      m.box(0xdcb767,.18,.98,-.21,.14,.42,.075,0,.12,-.16);
    }
    const hand: Point = [-.86, 1.51, .32];
    m.beam(blue, [-.23, 1.08, 0], hand, .17);
    m.beam(blue, [.21, 1.04, 0], [.26, .8, .21], .15);
    const lower: Point = [-.47, .93, .23], upper: Point = [-.47, 2.36, .23];
    const bow = new THREE.CatmullRomCurve3([
      lower, [-.8, 1.19, .3], hand, [-.8, 2.02, .3], upper,
    ].map(p => new THREE.Vector3(...p)));
    m.part(new THREE.TubeGeometry(bow, 10, .077, 5), 0xffe0a0, 0, 0, 0, 1, 1, 1);
    m.beam(0xc0b095, lower, upper, .024);
    m.beam(oak, [-.18, .75, -.23], [.28, 1.37, -.31], .23, .22);
    for (const x of [.20, .34]) {
      m.beam(bark, [x, 1.23, -.33], [x + .16, 1.72, -.35], .045);
      m.beam(linen, [x + .11, 1.58, -.35], [x + .16, 1.72, -.35], .091);
    }
  } else {
    m.part(carvedHead, steel, 0, 1.45, -.025, .51, .37, .49);
    m.beam(blue, [-.24, 1.04, 0], [-.37, .85, .27], .19);
    m.beam(blue, [.23, 1.04, 0], [.39, .96, .18], .17);
    m.part(round, gold, -.38, .83, .37, .76, .10, .76, Math.PI / 2, .24);
    m.part(round, blue, -.38, .83, .427, .64, .045, .64, Math.PI / 2, .24);
    m.box(gold, -.38, .83, .46, .19, .19, .026, 0, 0, Math.PI / 4);
    m.beam(steel, [.41, 1.05, .18], [.97, 1.92, .20], .18, .054);
    m.beam(gold, [.30, 1.1, .18], [.53, .95, .18], .065);
  }
  m.group.name = role;
  return m.finish();
}
