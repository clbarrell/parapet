import * as THREE from 'three';
import { gateDeckHalfWidth, gatePostDepth, towerDeckHalfWidth, towerHeight, wallHeight } from './model.ts';

type Kind = 'hall' | 'cottage' | 'market' | 'workshop';
type Role = 'Archer' | 'Swordsman' | 'Pikeman';
type Point = [number, number, number];

const wood = [0x946344, 0xa5724e, 0xb28158, 0x895a3e, 0x9e6c48];
const sand = [0xceaa85, 0xd8b893, 0xc3a081, 0xdec4a3, 0xcfae8b, 0xd5b28c];
const clay = [0xac593c, 0xb76240, 0xa95840, 0xbe704e, 0xaf5b3e, 0xb96446];
const slate = [0x425f83, 0x506d90, 0x3c5577, 0x567491, 0x476380, 0x486684];
const bark = 0x62402e, oak = 0x805436, edge = 0xbd885d, pale = 0xe4c793;
const plaster = 0xe1bb8a, mortar = 0xa88563, dark = 0x392c2a;
const navy = 0x224f78, brass = 0xe2ac4e, iron = 0x566166, linen = 0xe5cda1;

const cube = new THREE.BoxGeometry(1, 1, 1);
const round = new THREE.CylinderGeometry(.5, .5, 1, 12);
const tapered = new THREE.CylinderGeometry(.34, .5, 1, 12);
const cone = new THREE.ConeGeometry(.5, 1, 12);
const sphere = new THREE.SphereGeometry(.5, 12, 8);
for (const geometry of [cube,round,tapered,cone,sphere]) geometry.userData.architectureShared = true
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
export function campTent() {
  const model = new Model();
  for (const sign of [-1, 1]) {
    model.box(linen, sign * .77, .99, 0, .07, 2.33, 2.7, 0, 0, sign * .7);
    model.beam(oak, [sign * 1.54, .09, 1.34], [0, 1.94, 1.34], .08);
  }
  model.part(triangle, 0xc5ab80, 0, .09, -1.27, 3.08, 1.84, 1, 0, 0, 0, true, flat);
  model.beam(oak, [0, 1.94, -1.42], [0, 1.94, 1.42], .09);
  model.box(oak, -1.82, .25, -.57, .65, .5, .65);
  model.box(0x73785a, 1.68, .16, .65, .48, .32, .68);
  return model.finish();
}

// A bell-cast roof: four sweeping planes with a flared skirt and a steep crown.
const spire = new THREE.LatheGeometry([new THREE.Vector2(.71, 0), new THREE.Vector2(.71, .045),
  new THREE.Vector2(.51, .21), new THREE.Vector2(.526, .214), new THREE.Vector2(.35, .42),
  new THREE.Vector2(.364, .425), new THREE.Vector2(.21, .65), new THREE.Vector2(.22, .655),
  new THREE.Vector2(.025, 1), new THREE.Vector2(0, 1)], 4).rotateY(Math.PI / 4).toNonIndexed();
spire.computeVertexNormals();
const streamer = new THREE.ShapeGeometry(new THREE.Shape([
  [0, 0], [.34, .07], [.67, -.025], [1, .04], [.77, -.22], [1.04, -.36], [.64, -.39], [.31, -.29], [0, -.37],
].map(([x, y]) => new THREE.Vector2(x, y))));
for (const geometry of [cube, round, tapered, cone, sphere, triangle, swallowtail, spire, streamer]) {
  geometry.userData.architectureShared = true;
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
      m.box(pick(sand, id), (l + r) / 2, bottom + (row + .5) * h, z, r - l - .018, Math.max(.03, h - .017), depth + sample(id + 4) * .045);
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
      const spring = 1.38, inner = .86, outer = 1.09;
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        m.box(pick(sand, i + s), s * .946, spring * (i + .5) / 4, .16, .2, spring / 4 - .012, 1.6);
      }
      for (let i = 0; i < 7; i++) {
        const start = i * Math.PI / 7 + .013, finish = (i + 1) * Math.PI / 7 - .013;
        const shape = new THREE.Shape();
        shape.moveTo(inner * Math.cos(start), inner * Math.sin(start));
        shape.absarc(0, 0, inner, start, finish, false);
        shape.lineTo(outer * Math.cos(finish), outer * Math.sin(finish));
        shape.absarc(0, 0, outer, finish, start, true);
        shape.closePath();
        const voussoir = new THREE.ExtrudeGeometry(shape, { depth: 1.59, bevelEnabled: false, curveSegments: 4 });
        m.part(voussoir, pick(sand, i + 42), 0, spring, -.63, 1, 1, 1);
      }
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
  const fascia = tiles === slate ? navy : bark;
  for (const side of [-1, 1]) {
    m.box(tiles[2], ...pos(0, rise / 2, side * half / 2), width, .103, run + .078, side * slope, rotation);
    const rowCount = Math.max(2, Math.ceil(run / .29)), row = run / rowCount;
    const columns = Math.max(2, Math.ceil(width / .31)), column = width / columns;
    for (let i = 0; i < rowCount; i++) {
      const t = (i + .5) / rowCount;
      for (let j = -1; j < columns; j++) {
        const a = Math.max(-width / 2, -width / 2 + (j + (i % 2) * .5) * column);
        const b = Math.min(width / 2, -width / 2 + (j + 1 + (i % 2) * .5) * column);
        if (b - a < .05) continue;
        const id = i * 37 + j * 3 + side * 13 + width * 9;
        m.box(pick(tiles, id), ...pos((a + b) / 2, t * rise + .064 + sample(id) * .019, side * half * (1 - t)),
          b - a - .016, .055, row + .046 + sample(id + 5) * .045, side * slope, rotation);
      }
    }
    m.beam(fascia, pos(-width / 2 - .03, 0, side * half), pos(width / 2 + .03, 0, side * half), .103);
    const face = side * (width / 2 - .082);
    m.part(triangle, gable, ...pos(face, -.02, 0), depth - .17, rise, 1, 0, rotation + Math.PI / 2, 0, false, flat);
    for (const pitch of [-1, 1]) m.beam(fascia, pos(side * (width / 2 + .015), 0, pitch * half), pos(side * (width / 2 + .015), rise + .04, 0), .095);
    m.beam(fascia, pos(face, 0, 0), pos(face, rise, 0), .077);
  }
  const n = Math.ceil(width / .38);
  for (let i = 0; i < n; i++) m.part(round, pick(tiles, i + 55), ...pos((i + .5) * width / n - width / 2, rise + .071, 0), .16, width / n - .013, .16, 0, rotation, Math.PI / 2);
  for (const side of [-1, 1]) m.oval(fascia, ...pos(side * (width / 2 + .045), rise + .07, 0), .17, .15, .17);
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
    m.log(sand[1], 0, deck - .09, 0, edgeOfDeck * 2.17, .18);
    m.log(sand[2], 0, .16, 0, edgeOfDeck * 2.2, .32);
    arrowSlit(m, 0, 2.75, edgeOfDeck - .016, .64);
    arrowSlit(m, 0, 1.52, edgeOfDeck - .016, .56);
    banner(m, .58, 3.58, edgeOfDeck - .105, .32, .71);
    const merlons = 13;
    for (let i = 0; i < merlons; i++) {
      const a = i * 2 * Math.PI / merlons;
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
      m.part(spire, clay[1], 0, deck + 1.13, -1.82, 1.72, 1.36, 1.36);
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
      m.part(spire, clay[2], 0, deck + 1.70, -1.46, 2.85, 1.38, 1.16);
      pennant(m, 0, deck + 3.08, -1.46);
    } else {
      roof(m, 0, deck + 1.64, -1.39, 2.57, .7, .39, clay, wood[2]);
      pennant(m, -.9, deck + 1.97, -1.37);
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
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const smoke = new THREE.InstancedMesh(wisp, hearth, 6);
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

function window(m: Model, x: number, y: number, z: number, w: number, h: number, stone: boolean, shutters = true) {
  const frame = stone ? pale : bark;
  m.box(frame, x, y, z, w + .12, h + .12, .139);
  m.box(dark, x, y, z + .078, w, h, .03);
  m.box(navy, x, y + .015, z + .097, w * .78, h * .79, .017);
  m.box(slate[3], x - w * .175, y + h * .163, z + .107, w * .29, h * .4, .008, 0, 0, 0, false);
  m.box(frame, x, y, z + .12, .044, h, .032);
  m.box(frame, x, y, z + .12, w, .045, .032);
  m.box(stone ? sand[3] : edge, x, y - h / 2 - .025, z + .07, w + .21, .1, .245);
  if (shutters) for (const s of [-1, 1]) {
    m.box(stone ? slate[2] : wood[3], x + s * w * .79, y, z + .09, w * .43, h, .055, 0, s * .22);
    for (const dy of [-.12, .12]) m.box(stone ? slate[1] : edge, x + s * w * .79, y + dy, z + .122, w * .45, .047, .039, 0, s * .22);
  }
}

function facade(m: Model, w: number, h: number, d: number, stone: boolean, hall = false) {
  const z = d / 2;
  m.box(stone ? sand[2] : mortar, 0, .11, 0, w + .12, .22, d + .12);
  m.box(stone ? mortar : plaster, 0, (.2 + h) / 2, 0, w, h - .2, d);
  if (stone) {
    for (const s of [-1, 1]) {
      masonry(m, -w / 2, w / 2, .19, h, s * (z - .01), .068, 25 + s * 14);
      const face = new Model();
      masonry(face, -z, z, .19, h, 0, .07, s * 19);
      const side = face.finish();
      side.position.x = s * (w / 2 - .01);
      side.rotation.y = s * Math.PI / 2;
      m.group.add(side);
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
        timberGrain(m, x + .021, h * .45, z + .072, h * .54, i);
      }
      for (const v of [-1, 0, 1]) m.box(bark, s * w / 2, (h + .15) / 2, v * z, .13, h - .15, .123);
      for (const v of [-1, 1]) m.beam(oak, [s * w / 2, .33, v * z * .94], [s * w / 2, h - .12, 0], .09, .095);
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
    m.oval(0x41683c, cx, .219, z + .18, .216, .148, .211);
    m.oval(i % 2 ? 0x849a51 : 0x6d8948, cx - .025, .277, z + .205, .142, .09, .14);
    m.oval(0xb9733d, cx, .18, z - .19, .107, .081, .102);
    for (const s of [-1, 1]) {
      m.part(sphere, s < 0 ? 0x78924b : 0x54773d, cx + s * .03, .242, z - .19, .056, .133, .066, .24, 0, -s * .43);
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

export function campHearth() {
  const m = new Model();
  m.part(round, 0x564633, 0,.055,0,1.49,.12,1.33);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9;
    m.oval(i % 2 ? 0x938671 : 0xa6997e, .76*Math.cos(a),.12,.68*Math.sin(a), .4,.28,.32);
  }
  for (const s of [-1,1]) {
    m.beam(bark, [-.52,.16,s*.3],[.52,.18,-s*.3],.17,.17,round);
    m.part(cone, s === 1 ? 0xec8e36 : 0xf4bb55, .13*s,.49,0,.42,.73,.37,0,0,.17*s);
  }
  for (const [x,z] of [[-.83,.37],[.82,.37],[.16,-.74]]) m.beam(oak,[x,0,z],[0,1.7,0],.09,.09,round);
  m.beam(iron,[0,1.65,0],[0,1.07,0],.028);
  m.oval(0x4a4940,0,.96,0,.47,.36,.47);
  return m.finish();
}

export const campDeck = { height: 1.35, stairX: -.8, footZ: -3.35, landingZ: -.84 } as const;
export function timberLoad() {
  const m = new Model();
  for (const [x,y] of [[-.33,.22],[.09,.24],[.5,.22],[-.12,.54],[.29,.53]]) {
    m.beam(bark,[x,y,-1.05],[x,y,1.05],.4,.4,round);
    m.part(round,edge,x,y,1.06,.36,.035,.36,Math.PI/2);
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
  m.oval(linen, 0, .31, 0, .56, .68, .63);
  m.log(oak, 0, .61, 0, .12, .065);
  return m.finish();
}

export function campStores() {
  const m = new Model()
  boards(m,-1.13,1.13,.22,0,1.78)
  for (const x of [-1.03,1.03]) for (const z of [-.72,.73]) m.log(bark,x,.92,z,.19,1.84)
  m.box(oak,0,1.83,0,2.52,.14,2.1,.19)
  for (const x of [-1.05,-.7,-.35,0,.35,.7,1.05]) m.box(pick(wood,x*13),x,1.94,0,.36,.105,2.18,.19)
  m.box(oak,0,1.99,.99,2.57,.14,.1)
  m.box(wood[2],0,1.12,-.74,2.07,1.34,.13)
  crate(m,-.71,-.22,.55,.23)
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
    for (const z of [-.78,.59]) m.log(bark,x,.99,z,.16,1.98)
    m.beam(oak,[x,1.42,.61],[x,1.92,.12],.08)
  }
  m.box(linen,0,2,-.12,2.65,.10,1.78,.19)
  m.box(oak,0,2.13,.74,2.66,.09,.12)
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

export function provisionCart() {
  const m = new Model();
  boards(m, -.63, .63, .66, 0, 2.02);
  const rim = new THREE.TorusGeometry(.46, .067, 4, 14);
  for (const s of [-1, 1]) {
    m.part(rim, oak, s * .75, .52, 0, 1, 1, 1, 0, Math.PI / 2);
    m.part(round, iron, s * .75, .52, 0, .19, .22, .19, 0, 0, Math.PI / 2);
    for (let j = 0; j < 4; j++) m.box(edge, s * .75, .52, 0, .069, .90, .057, j * Math.PI / 4);
    m.beam(bark, [s * .49, .56, -.19], [s * .45, .18, -2.25], .11);
    for (const y of [.79, 1.02]) m.box(wood[1], s * .61, y, 0, .10, .13, 2.02);
    for (const t of [-1, 1]) m.box(bark, s * .63, .87, t * .87, .12, .57, .11);
  }
  const sacks = [[-.29, -.34], [.28, -.66], [.23, .52]].map(([x,z]) => {
    const sack = grainSack(); sack.position.set(x, .65, z); m.group.add(sack); return sack;
  });
  m.part(round, slate[1], -.27, 1.07, .34, .36, .98, .36, Math.PI / 2);
  return Object.assign(m.finish(), {sacks});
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
      m.box(pale, s * 1.80, 2.60, z, .48, .17, .39, 0, 0, -s * .61);
    }
    for (const z of [-1.29, 0, 1.29]) {
      m.box(pale, s * 1.76, 1.62, z, .16, 1.72, .68);
      m.box(dark, s * 1.84, 1.62, z, .06, 1.57, .49);
      m.box(navy, s * 1.87, 1.64, z, .04, 1.46, .39);
      m.box(brass, s * 1.9, 1.70, z, .025, .26, .26, Math.PI / 4);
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
  for (let i = 0; i < 4; i++) m.box(pale, 0, 3.45, 2.35, .069, 1.26, .055, 0, 0, i * Math.PI / 4);
  m.part(round, brass, 0, 3.45, 2.395, .29, .06, .29, Math.PI / 2);
  for (const s of [-1, 0, 1]) {
    const h = s ? .77 : 1.16;
    m.box(pale, s * .51, .75 + h / 2, -2.78, .4, h, .17);
    m.box(navy, s * .51, .75 + h / 2, -2.87, .24, h - .14, .04);
    m.box(brass, s * .51, .75 + h / 2, -2.90, .14, .14, .04, 0, 0, Math.PI / 4);
  }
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
  }
  m.box(bark, x, 6.40, z, 1.72, .18, 1.72);
  m.log(iron, x, 6.15, z, .14, .44);
  m.part(tapered, brass, x, 5.77, z, .84, .69, .84);
  m.log(brass, x, 5.44, z, .95, .12);
  m.oval(dark, x, 5.32, z, .19, .19, .19);
  m.part(spire, slate[2], x, 6.45, z, 1.94, 2.14, 1.94);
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
  }
  m.box(bark, 0, 2.05, -.1, 1.78, .08, .08);
  for (let i = -3; i <= 3; i++) {
    const x = i * .25, fabric = i % 2 ? dye : 0xf4e1b5;
    for (const s of [-1, 1]) {
      const run = .66 + s * .1, rise = .335;
      m.box(fabric, x, 2.11 - rise / 2, -.1 + s * run / 2, .251, .04,
        Math.hypot(run, rise) + .01, s * Math.atan(rise / run));
      m.box(fabric, x, 1.716, s * .655, .249, .125, .027);
      if (!preview) m.part(triangle, fabric, x, 1.66, s * .655, .249, .077, 1, Math.PI, 0, 0, false, flat);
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
      for (let k = 0; k < 9; k++) m.oval([0xb63d29, 0x80a239, 0xeea034][j + 1],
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
      m.oval(glaze, j * .26, .735 + h * .426, .36, .252, h, .252);
      m.log(glaze, j * .26, .736 + h, .36, .103, .121);
      m.log(edge, j * .26, .792 + h, .36, .137, .055);
      m.log(dark, j * .26, .821 + h, .36, .09, .008);
    }
  } else {
    for (let i = 0; i < 4; i++) m.oval(i % 2 ? 0xc87c37 : 0xe3a449, i * .19 - .553, .817, .35, .19, .166, .36);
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
    window(m, s * .62, 2.22, 1.14, .4, .5, false);
    m.box(bark, s * .62, 2.22, -1.14, .55, .63, .09);
    m.box(navy, s * .62, 2.22, -1.19, .41, .51, .03);
    m.box(oak, s * .62, 2.22, -1.22, .057, .54, .04);
    m.box(edge, s * .62, 1.93, -1.21, .61, .07, .21);
  }
  // Narrow gables turn towards the street in alternate rows.
  const endOn = index % 3 !== 1;
  roof(m, 0, 2.73, 0, endOn ? 2.66 : 3, endOn ? 3 : 2.66, 1.29, clay, lime, endOn ? Math.PI / 2 : 0);
  if (endOn) window(m, 0, 3.16, 1.28, .31, .34, false, false);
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
      m.box(sand[3], 0, 5.96, crownZ, 1.86, .17, 1.73);
      for (const s of [-1, 1]) arrowSlit(m, s * .65, 5.52, crownZ + .81, .47);
      m.box(dark, .871, 5.41, crownZ, .035, .48, .12);
      m.box(sand[3], .888, 5.17, crownZ, .1, .083, .21);
      m.part(spire, slate[1], 0, 6.03, crownZ, 2.65, 2.68, 2.47);
      m.log(brass, 0, 8.76, crownZ, .14, .22);
      for (const s of [-1, 1]) {
        const x = s * 1.61;
        circularMasonry(m, x, 1.07, 3.93, .605);
        turretRoof(m, x, 3.89, 1.07, .65);
        arrowSlit(m, x, 2.37, 1.67, .67);
        arrowSlit(m, x, 3.31, 1.67, .53);
      }
      door(m, 0, 1.5, 1.48, .92, true);
      window(m, 0, 2.38, 1.454, .48, .55, true, false);
      banner(m, 0, 5.84, crownZ + .85, .84, 1.15);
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
      m.log(iron, 0, 5.06, bellZ + .42, .09, .54);
      m.part(tapered, brass, 0, 4.65, bellZ + .42, .73, .52, .73);
      m.log(brass, 0, 4.40, bellZ + .42, .81, .10);
      m.box(bark, 0, 5.38, bellZ, 2.32, .19, 1.98);
      m.part(spire, slate[1], 0, 5.43, bellZ, 2.95, 2.04, 2.53);
      pennant(m, 0, 7.49, bellZ);
      banner(m, 0, 4.12, bellZ + .96, .91, .98);
      for (const s of [-1, 1]) {
        window(m, s * 1.36, 1.19, 1.45, .57, .57, false);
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
    facade(m, 2.42, 1.52, 1.98, stone);
    if (home?.upper) upperStorey(m, index);
    else {
      roof(m, 0, 1.52, 0, 2.82, 2.49, 1.11, tiles, gable);
      chimney(m, .76, 1.77, -.45, .92, stone);
    }
    door(m, -.55, 1.03, .99, .43, stone);
    window(m, .43, .93, 1.03, .4, .4, stone);
    m.box(oak, .43, .64, 1.17, .62, .135, .19);
    for (let i = 0; i < 6; i++) {
      const x = .43 + (i - 2.5) * .092;
      m.oval(pick([0x576b43, 0x788554, 0x687e53], i), x, .747, 1.195, .145, .137, .143);
      m.oval(pick([0xd39a56, 0xc87152, 0xe1b888], i), x, .805 + sample(i) * .053, 1.21, .061, .071, .07);
    }
    crate(m, -.91, 1.15, .275);
    kitchenGarden(m, stone);
    if (home) cottagePlot(m, home, index);
  } else if (kind === 'market') {
    facade(m, 2.56, 1.61, 1.62, stone);
    roof(m, 0, 1.61, -.07, 2.94, 2.08, .72, tiles, gable);
    m.box(dark, 0, 1.03, .845, 1.7, .81, .1);
    m.box(oak, 0, .67, 1.03, 1.85, .12, .46);
    for (let i = 0; i < 8; i++) m.box(pick(wood, i), (i - 3.5) * .213, .384, 1.094, .2, .5, .14);
    for (const s of [-1, 1]) {
      m.box(stone ? sand[2] : bark, s * 1.23, .755, 1.45, .13, 1.51, .13);
      m.box(sand[3], s * 1.23, .074, 1.45, .215, .146, .23);
      m.beam(edge, [s * 1.23, 1.1, 1.46], [s * 1.23, 1.55, .97], .064);
    }
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * .239, color = i % 2 ? linen : slate[0];
      m.box(color, x, 1.58, 1.116, .24, .038, .795, .32);
      m.box(color, x, 1.432 + sample(i) * .017, 1.5, .24, .15, .035, -.1);
    }
    m.box(oak, 0, 1.495, 1.46, 2.61, .069, .069);
    crate(m, -.69, 1.32, .29);
    crate(m, -.69, 1.3, .22, .29);
    crate(m, .88, 1.34, .32);
    for (let i = 0; i < 9; i++) {
      const x = -.57 + (i % 3) * .104 + Math.floor(i / 3) * .36;
      m.oval(pick([0xa54f3c, 0xdb9958, 0x8a8f50, 0xc57544], i), x, .754, 1 + sample(i) * .196, .111, .115, .11);
    }
    // Bulk goods sit beside the awning, rather than adding to the covered crates.
    for (const [x, z, h, color] of [[1.79, .83, .55, 0xc2a373], [1.69, 1.27, .42, 0xb09266]]) {
      m.oval(color, x, h * .43, z, .48, h, .38);
      m.log(bark, x, h * .89, z, .113, .041);
      m.oval(color, x, h * .99, z, .162, .107, .139);
    }
  } else {
    facade(m, 2.6, 1.65, 1.88, stone);
    roof(m, -.1, 1.65, -.035, 2.86, 2.36, .78, tiles, gable);
    chimney(m, 1.07, .22, .14, 2.56, stone);
    m.box(mortar, 1.07, .42, .14, .55, .84, .62);
    door(m, .27, .98, 1.21, .67, stone);
    window(m, -.66, 1.13, .996, .47, .39, stone, false);
    for (const s of [-1, 1]) m.box(oak, -.66 + s * .54, .56, 1.49, .125, 1.12, .128);
    m.box(wood[3], -.66, .62, 1.27, 1.03, .104, .47);
    m.box(tiles[2], -.66, 1.27, 1.268, 1.3, .1, .86, .29);
    for (let i = 0; i < 7; i++) m.box(pick(tiles, i + 11), -.66 + (i - 3) * .182, 1.335, 1.268, .17, .065, .875, .29);
    m.box(bark, -.66, 1.148, 1.683, 1.3, .083, .084);
    m.box(iron, -.66, .791, 1.3, .38, .095, .19);
    m.box(iron, -.61, .711, 1.3, .19, .107, .14);
    for (let i = 0; i < 5; i++) m.beam(i % 2 ? edge : oak, [.62 + (i % 3) * .14, .115 + Math.floor(i / 3) * .135, 1.01], [.62 + (i % 3) * .14, .115 + Math.floor(i / 3) * .135, 1.56 - sample(i) * .13], .12, .12, round);
    // Quench trough just beyond the smith's work surface; leave the doorway open.
    m.box(stone ? mortar : bark, -.66, .13, 2, .96, .26, .48);
    m.box(0x466b6b, -.66, .266, 2, .8, .018, .32);
    for (const s of [-1, 1]) {
      m.box(stone ? sand[2] : oak, -.66, .282, 2 + s * .20, .96, .115, .08);
      m.box(stone ? sand[3] : edge, -.66 + s * .44, .282, 2, .08, .115, .32);
    }
    m.box(0x809482, -.78, .278, 2.064, .28, .006, .033, 0, 0, 0, false);
  }
  m.group.name = `${stone ? 'Sandstone' : 'Timber'} ${kind === 'hall' && stone ? 'keep' : kind}`;
  return m.finish();
}

export function resident(role: Role | 'Rider' | 'Civilian' | 'Raider' | 'Prowler', variant: number, articulated = false, study = false, customBow = false): THREE.Group {
  const m = new Model();
  function mount(part: Model, x: number, y: number, z: number) {
    const joint = part.finish();
    joint.position.set(x, y, z);
    for (const mesh of joint.children) mesh.position.sub(joint.position);
    m.group.add(joint);
    return joint;
  }
  const skin = pick([0xd6a177, 0xc8946e, 0xa96e52, 0xe1ae81, 0x95654e], variant);
  const hair = pick([0x3e302a, 0x784a34, 0x5a3c31, 0x8c6749], variant + 3);
  const raider = role === 'Raider' || role === 'Prowler';
  const coat = role === 'Prowler' ? 0xe87b61 : raider ? 0x943d4c : role === 'Civilian' ? [0xb3674b, 0x718887, 0xceac70, 0x805c75][variant % 4] : role === 'Archer' ? pick([0x5b7568, 0x627b8f, 0x637153], variant + 6)
    : role === 'Swordsman' || role === 'Rider' ? pick(slate, variant + 5) : pick([0xa6704d, 0x84745e, 0x637a8a], variant + 11);
  const tilt = (sample(variant + 1) - .5) * .11;
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const limb = articulated ? new Model() : m;
    const x = s * .119, z = .055 + s * tilt;
    limb.oval(bark, x * 1.28, .084, z + .036, .178, .168, .277);
    limb.beam(bark, [x * 1.23, .1, z], [x, .328, z - .014], .135, .143, round);
    limb.beam(s === -1 ? 0x554b41 : 0x605248, [x, .288, z - .013], [x * .78, .64, -.037], .145, .154, round);
    limb.box(edge, x * 1.1, .298, z + .019, .148, .059, .14);
    if (articulated) {
      const leg = limb.finish();
      for (const mesh of leg.children) mesh.position.y -= .64;
      leg.position.y = .64;
      m.group.add(leg);
      legs.push(leg);
    }
  }
  if (articulated) m.group.userData.legs = legs;
  m.part(tapered, coat, 0, .683, -.023, .507, .35, .35);
  m.oval(coat, 0, .89, -.035, .548, .487, .348);
  m.part(round, bark, 0, .727, -.023, .502, .078, .366);
  m.box(brass, 0, .727, .164, .105, .063, .033);
  m.box(bark, 0, .727, .184, .051, .031, .012);
  m.oval(oak, -.232, .68, -.03, .137, .175, .138);
  m.oval(role === 'Swordsman' ? iron : linen, 0, 1.076, -.018, .328, .149, .285);
  const head = study ? new Model() : m;
  head.oval(skin, 0, 1.258, .015, .352, .37, .33);
  head.oval(skin, 0, 1.249, .179, .078, .091, .073);
  for (const s of [-1, 1]) {
    head.oval(skin, s * .17, 1.252, .01, .079, .104, .081);
    head.oval(dark, s * .07, 1.278, .169, .033, .032, .02);
    head.box(hair, s * .079, 1.309, .167, .061, .015, .02, 0, s * .17, s * .09, false);
  }
  if (Math.floor(Math.abs(variant)) % 3 !== 1) head.oval(hair, 0, 1.149, .113, .176, .136, .138);
  else head.oval(hair, 0, 1.197, .162, .073, .022, .019);
  if (role === 'Civilian') {
    head.oval(variant % 2 ? hair : linen, 0, 1.393, -.026, .383, .207, .34);
    m.box(linen, 0, .783, .151, .26, .24, .04);
  } else if (raider) {
    m.oval(coat, 0, 1.39, -.078, .48, .41, .41);
    m.oval(dark, 0, 1.024, -.085, .63, .24, .395);
    m.box(linen, 0, .91, -.208, .065, .34, .025, 0, 0, -.42);
  } else if (role === 'Archer') {
    head.oval(coat, 0, 1.375, -.053, .407, .328, .33);
    head.oval(wood[2], 0, 1.402, .055, .411, .072, .326);
    head.beam(brass, [-.158, 1.439, .011], [-.296, 1.608, -.108], .033, .025);
    m.beam(oak, [-.205, .739, -.19], [.223, 1.198, -.18], .137, .128, round);
    for (let i = 0; i < 3; i++) m.beam(linen, [.158 + i * .036, 1.12, -.181], [.245 + i * .035, 1.36 + i * .034, -.209], .022, .022, round);
  } else {
    head.oval(role === 'Swordsman' || role === 'Rider' ? iron : hair, 0, 1.4, -.02, .394, .262, .352);
    head.part(round, role === 'Swordsman' || role === 'Rider' ? iron : oak, 0, 1.366, -.017, .445, .064, .387);
    if (role === 'Swordsman' || role === 'Rider') {
      head.oval(0x899194, 0, 1.487, -.03, .089, .109, .343);
      head.box(iron, 0, 1.337, .198, .058, .127, .043);
    } else head.box(brass, 0, 1.368, .183, .071, .055, .025);
  }
  if (study) m.group.userData.head = mount(head, 0, 1.14, 0);
  const left: Point = role === 'Rider' ? [-.15, .885, .385] : role === 'Archer' ? [-.448, .943, .118] : [-.325, .77, .203];
  const right: Point = role === 'Rider' ? [.15, .885, .385] : raider ? [.37, 1.035, .17] : role === 'Archer' ? [.285, .757, .14] : role === 'Swordsman' ? [.361, .813, .123] : [.4, .86, .066];
  const rightArm = study || role === 'Raider' && articulated ? new Model() : m;
  const leftArm = study ? new Model() : m;
  if (customBow) m.group.userData.archerColours = { coat, skin };
  else for (const [side, hand] of [[-1, left], [1, right]] as const) {
    const shoulder: Point = [side * .226, 1.003, -.017];
    const elbow: Point = role === 'Rider' ? [side*.30,.811,.107] : [hand[0] * .87, (hand[1] + .91) / 2 - .045, -.005];
    const arm = side === 1 ? rightArm : leftArm;
    arm.oval(role === 'Swordsman' || role === 'Rider' ? iron : coat, ...shoulder, .21, .215, .218);
    arm.beam(coat, shoulder, elbow, .153, .153, round);
    arm.beam(role === 'Swordsman' ? iron : oak, elbow, hand, .123, .119, round);
    arm.oval(skin, ...hand, .136, .129, .123);
  }
  if (role === 'Raider') {
    rightArm.beam(bark, [.34, .7, .08], [.48, 1.7, .32], .084, .084, round);
    rightArm.box(edge, .48, 1.68, .32, .24, .23, .46, .23, 0, -.13);
    rightArm.box(iron, .48, 1.68, .48, .25, .25, .12, .23, 0, -.13);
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
    rightArm.beam(0xb2b9b3, [x + .082, y + .128, z], [x + .247, y + .601, z], .089, .032);
    rightArm.part(cone, 0xc9cec3, x + .26, y + .63, z, .089, .095, .035, 0, 0, -.35);
    leftArm.part(round, brass, -.292, .732, .307, .504, .084, .504, Math.PI / 2, .16);
    leftArm.part(round, navy, -.292, .732, .354, .453, .057, .453, Math.PI / 2, .16);
    leftArm.oval(iron, -.292, .732, .397, .123, .123, .07);
    for (const s of [-1, 1]) leftArm.box(brass, -.292 + s * .112, .732, .39, .07, .049, .014, 0, 0, Math.PI / 4);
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
