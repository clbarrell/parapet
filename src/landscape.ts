import * as THREE from 'three';
import { provisionCart } from './architecture.ts';
import { cartSite, gateRoad } from './model.ts';
import type { CampArt } from './camp-art.ts';

type Point = readonly [number, number];
type Transform = readonly [number, number, number, number, number, number, number, number, number, THREE.Color];

const zMin = -76;
const zMax = 76;
const rows = 200;
const waterY = -6.25;
const farLipY = waterY + 1;
const tau = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

function noise(x: number, z: number) {
  const hash = (a: number, b: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const a = Math.floor(x);
  const b = Math.floor(z);
  return mix(mix(hash(a, b), hash(a + 1, b), smooth(x - a)),
    mix(hash(a, b + 1), hash(a + 1, b + 1), smooth(x - a)), smooth(z - b));
}

// Interpolate the river plan independently of the ground mesh. The bend wraps
// the foreground but its upper lip never cuts into the construction terrace.
const bluff: Point[] = [[-76, -26], [-48, -17], [-32, -6], [-23, -13.6], [-16.5, -19.8], [-11, -19.7],
  [2, -20.5], [12, -19.8], [15.5, -19.35], [18, -13.0], [21, -2.4],
  [27, 9], [39, 22], [56, 30], [76, 33]];
const opposite: Point[] = [[-76, -46], [-48, -32], [-32, -22], [-19, -30], [-10, -33],
  [4, -34], [17, -33], [27, -23], [39, -13], [57, -9], [76, -6]];

function bank(points: Point[], z: number) {
  let i = 0;
  while (i < points.length - 2 && z > points[i + 1][0]) i++;
  const [za, a] = points[i];
  const [zb, b] = points[i + 1];
  const [zp, p] = points[Math.max(0, i - 1)];
  const [zn, n] = points[Math.min(points.length - 1, i + 2)];
  const t = clamp((z - za) / (zb - za));
  const m0 = (b - p) / (zb - zp) * (zb - za);
  const m1 = (n - a) / (zn - za) * (zb - za);
  return mix(a, b, smooth(t)) + t * (1 - t) * ((1 - t) * m0 - t * m1);
}

const nearEdge = (z: number) => bank(bluff, z) + (noise(16, z * .3) - .5) * .55;
const farEdge = (z: number) => bank(opposite, z) + (noise(3, z * .2) - .5) * 1.25;
export const bluffClearance = (x:number,z:number) => x-nearEdge(z);

const path = new THREE.CatmullRomCurve3(gateRoad.map(({ x, z }) => new THREE.Vector3(x, 0, z)));
const approach = path.getPoints(160).filter(p => p.z > 14 && p.z < 28);

function approachEarthwork(x: number, z: number) {
  if (z <= 16 || z >= 26 || x > 26.7) return 0;
  const bend = .095 * (x - 10) + .28 * Math.sin(x * .34);
  const bank = 1.03 * smooth(1 - Math.abs(z - (18.5 + bend)) / 1.71);
  const ditch = 1.24 * smooth(1 - Math.abs(z - (21.1 + bend)) / 1.82);
  const extent = smooth((x - nearEdge(z) - .65) / 2.5) * smooth((26.7 - x) / 4.4);
  // The packed-earth approach stays level through the cut.
  const next = approach.findIndex(p => p.z >= z);
  const a = approach[next - 1], b = approach[next];
  const roadX = mix(a.x, b.x, (z - a.z) / (b.z - a.z));
  const causeway = smooth((Math.abs(x - roadX) - 3) / 1.4);
  return (bank - ditch) * extent * causeway * smooth((z - 16) / .8);
}

export function meadowY(x: number, z: number) {
  // Leave a mesh cell of flat ground past the playable area so hills never
  // bleed into the terrace through triangle interpolation.
  const outside = Math.max(Math.abs(x) - 19.15, Math.abs(z) - 15.8);
  return smooth(outside / 9) * smooth((x - nearEdge(z)) / 6) *
    (.15 + 2.6 * noise(x * .068, z * .063) + .42 * Math.sin(z * .17)) +
    approachEarthwork(x, z);
}

function farY(x: number, z: number) {
  return farLipY + smooth((farEdge(z) - x) / 12) * (1.5 + 2.8 * noise(x * .07, z * .06));
}

export function createLandscape(site: 'camp' | 'fort' | 'sandbox', campaign = false) {
  const camp = site === 'camp';
  const landscape = new THREE.Group();
  landscape.name = 'Crestfall river bluff';
  let seed = 0x43cb17d9;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const range = (a: number, b: number) => mix(a, b, random());
  const choose = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
  const colors = (hex: number[]) => hex.map(value => new THREE.Color(value));
  const ground = new THREE.MeshLambertMaterial({ vertexColors: true });
  // One small repeating brush field under the broad vertex-colour washes. Mips
  // keep the strokes from sparkling at play zoom; no individual grass objects.
  const paper = document.createElement('canvas');
  paper.width = paper.height = 256;
  const ctx = paper.getContext('2d')!;
  ctx.fillStyle = '#eeeeef'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6600; i++) {
    const x = range(0, 256), y = range(0, 256), wide = i < 500;
    const w = wide ? range(3, 14) : range(.8, 3.4), h = w * range(.18, .67);
    ctx.fillStyle = i % 3 ? 'rgba(132,139,120,.12)' : 'rgba(251,245,219,.31)';
    for (let px = x < w ? x + 256 : x; px >= -w; px -= 256) for (let py = y < w ? y + 256 : y; py >= -w; py -= 256) {
      ctx.beginPath(); ctx.ellipse(px, py, w, h, -.45, 0, tau); ctx.fill();
    }
  }
  const pigment = new THREE.CanvasTexture(paper);
  pigment.wrapS = pigment.wrapT = THREE.RepeatWrapping;
  pigment.colorSpace = THREE.SRGBColorSpace;
  const meadow = ground.clone(); meadow.map = pigment;
  const green = colors(campaign ? [0x8b9958, 0xb6ab67, 0x65835a, 0xaaa26b]
    : camp ? [0x99a57c, 0xc3b879, 0x648a75, 0xa8ae83] : [0x869758, 0xb2a75e, 0x648853, 0xa3a263]);

  function grassColor(x: number, z: number) {
    const fields = noise(x * .105 + 12, z * .093);
    const color = (fields > .46 ? green[0].clone().lerp(green[1], smooth((fields - .46) / .54))
      : green[0].clone().lerp(green[2], smooth((.46 - fields) / .46)))
      .lerp(green[3], .24 * noise(x * 1.6, z * 1.6))
      .multiplyScalar(.92 + .14 * noise(x * .48, z * .54));
    return color;
  }

  function surface(name: string, material: THREE.Material, columns: number,
    sample: (u: number, z: number, column: number) => [number, number, number, THREE.Color],
    rowCount = rows, first = zMin, last = zMax, riverUV = false) {
    const positions: number[] = [];
    const shades: number[] = [];
    const uvs: number[] = [];
    const triangles: number[] = [];
    for (let r = 0; r <= rowCount; r++) {
      const z = mix(first, last, r / rowCount);
      for (let c = 0; c <= columns; c++) {
        const [x, y, localZ, color] = sample(c / columns, z, c);
        positions.push(x, y, localZ);
        shades.push(color.r, color.g, color.b);
        if (material === meadow) uvs.push(x / 12, localZ / 12);
        if (riverUV) uvs.push(c / columns,z);
        if (r < rowCount && c < columns) {
          const i = r * (columns + 1) + c;
          const j = i + columns + 1;
          if ((r + c) % 2) triangles.push(i, j, i + 1, i + 1, j, j + 1);
          else triangles.push(i, j, j + 1, i, j + 1, i + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
    if (uvs.length) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    landscape.add(mesh);
  }

  surface('Bluff-top meadows', meadow, 96, (u, z, c) => {
    const edge = nearEdge(z);
    const normalizedX = c <= 55 ? mix(edge, 20, c / 55) : mix(20, 76, (c - 55) / 41);
    const blend = smooth((edge - 12) / 7);
    const baseX = mix(normalizedX, mix(edge, 76, u), blend);
    const cell = mix(Math.min((20 - edge) / 55, 56 / 41), (76 - edge) / 96, blend);
    const x = baseX + Math.sin(u * Math.PI) * (noise(c * 3.1, z * 2.3) - .5) * cell * .4;
    const y = meadowY(x, z);
    const color = grassColor(x, z).lerp(new THREE.Color(0x6b6843), smooth(-approachEarthwork(x, z)) * .72);
    return [x, y, z, color];
  });
  const wetMeadow = new THREE.Color(0x677a58);
  surface('Far-bank meadows', meadow, 52, (u, z) => {
    const edge = farEdge(z);
    const x = mix(-96, edge, u);
    const color = grassColor(x-8,z+11).multiplyScalar(.91);
    if (campaign) color.lerp(wetMeadow,(1-smooth((edge-x)/5.6))*(.18+.49*noise(z*.33,5)));
    return [x, farY(x,z), z, color];
  });

  const sandstone = colors([0x414d53, 0x59646a, 0x777780, 0x70717b, 0x958d8a, 0x969382]);
  const wetStone = new THREE.Color(0x4f635c), dryStone = new THREE.Color(0xa19170);
  const offsets = [3.5, 3.0, 2.15, 1.72, 1.05, .50, 0];
  const levels = [waterY - .85, waterY + .32, -4.1, -2.85, -1.22, -.30, 0];
  const cliff = ground.clone();
  cliff.flatShading = true;
  surface('Stratified sandstone bluff', cliff, 6, (_u, z, c) => {
    const jag = (noise(z * .53, c * .41) - .5) * 1.05 + (noise(z * .21, 8) - .5) * 1.18;
    const x = nearEdge(z) - offsets[c] + (c === 6 ? 0 : jag);
    const y = levels[c] + (c === 6 ? 0 : (noise(z * .45 + c, 45) - .5) * (c === 5 ? .22 : .65));
    const color = c === 6 ? grassColor(x, z) : sandstone[c].clone()
      .lerp(sandstone[2], .25 * noise(z * .51, c * .7))
      .multiplyScalar(.82 + .3 * noise(z * 1.9, c * .82));
    if (campaign && c<6) color.lerp(wetStone,.46*(1-smooth((y-waterY-.1)/3.6))).lerp(dryStone,.22*smooth((y-waterY)/6.1));
    return [x, y, z, color];
  });
  const shoal = colors([0x827e58, 0xaaa07b, 0x898f5c]);
  surface('Far-bank shoal', ground, 5, (u, z) => {
    const x = farEdge(z) + u * (3.3 + noise(17, z * .3) * 1.6);
    return [x, farLipY - (campaign ? 1.64 : 1.92) * u, z, u === 0 ? grassColor(x - 8, z + 11).multiplyScalar(.91)
      : shoal[0].clone().lerp(shoal[1], noise(x * 1.5, z * 1.7) * .65).lerp(shoal[2], 1 - u)];
  });

  const stream = colors(campaign ? [0x123d4b,0x236b72,0x74a89a,0x508f81] : [0x195574, 0x307d99, 0x68a6a7, 0x4a8fa0]);
  const water = new THREE.MeshStandardMaterial({vertexColors:true,roughness:campaign ? .64 : .85,metalness:campaign ? .015 : 0});
  const flow = {value:0};
  if (campaign) water.onBeforeCompile = shader=>{
    shader.uniforms.riverFlow = flow;
    shader.vertexShader = 'varying vec2 riverCourse;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nriverCourse = uv;');
    shader.fragmentShader = 'uniform float riverFlow;\nvarying vec2 riverCourse;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 river = vec2(riverCourse.x * 96.0, riverCourse.y * 0.41 - riverFlow * 0.82);
      float longWave = sin(river.x + 1.8 * sin(river.y));
      float crossWave = sin(river.x * 2.1 - river.y * 1.7 + 0.8 * sin(river.y * 0.33));
      float glint = smoothstep(0.50, 1.0, longWave * 0.58 + crossWave * 0.42);
      diffuseColor.rgb *= 0.97 + 0.052 * longWave + 0.09 * glint;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal = normalize(normal + mat3(viewMatrix) * vec3(longWave * 0.027 + crossWave * 0.013, 0.0, crossWave * 0.016));
    `);
  };
  surface('River current and shallows',water,32,(u,z)=>{
      const x = mix(farEdge(z), nearEdge(z) + .15, u);
      if (campaign) {
        const cutbank = smooth((z + 21) / 14) * (1 - smooth((z - 14) / 14));
        const channel = .49 + .095 * cutbank + .04 * Math.sin(z * .12);
        const thread = smooth(1 - Math.abs(u - channel) / .28);
        const gravel = .55 + .8 * noise(z * .24,8);
        const distance = Math.min(x - farEdge(z) - 1.85, nearEdge(z) - x - 3.8);
        const shallow = 1 - smooth(distance / (2.05 + gravel * 1.42));
        const color = stream[1].clone().lerp(stream[0], thread * .94)
          .lerp(stream[2], shallow * (.64 + .22 * noise(x * .34,z * .98)))
          .lerp(stream[3], shallow * .31 * noise(u * 47,z * 1.65));
        return [x, waterY, z, color];
      }
      const distance = Math.min(x - farEdge(z) - 2.1, nearEdge(z) - x - 3.0);
      const current = noise(u * 21 + .5 * Math.sin(z * .17), z * .11);
      const color = stream[0].clone().lerp(stream[1], smooth(current) * .82)
        .lerp(stream[2], (1 - smooth(distance / 4.5)) * .86)
        .lerp(stream[3], .26 * noise(x * 1.65, z * .82));
      return [x, waterY, z, color];
    },rows,zMin,zMax,campaign);

  const dust = colors([0xbdab7b, 0xcebc91, 0xac986a]);
  const road = ground.clone();
  road.polygonOffset = true;
  road.polygonOffsetFactor = -1;
  road.polygonOffsetUnits = -2;
  if (!camp) surface('Winding gate road', road, 10, (u, t) => {
    const center = path.getPointAt(t);
    const tangent = path.getTangentAt(t);
    const bend = (u - .5) * (2.2 + .32 * Math.sin(t * 26) + .26 * noise(t * 80, u));
    const x = center.x + bend * tangent.z;
    const z = center.z - bend * tangent.x;
    const edge = smooth(Math.abs(u - .5) * 2.65 - .5);
    const ruts = Math.exp(-180 * (u - .29) ** 2) + Math.exp(-180 * (u - .71) ** 2);
    const color = dust[0].clone().lerp(dust[1], noise(x * 2.7, z * 2.7) * .58)
      .lerp(dust[2], ruts * .32).lerp(grassColor(x, z), edge);
    return [x, meadowY(x, z) + .055 * smooth((z - 15) / 3), z, color];
  }, 160, 0, 1);

  const strokes: number[] = [];
  const strokeColors: number[] = [];
  // Paired, tapering ribbons describe the current splitting around exposed rock.
  const skerries = [[-26, -9, 1.1], [-25.6, 2.2, .78], [-24.6, 3.3, .44], [-19.1, 19.9, 1.25], [-10, 27.7, .72], [3, 34, 1.4]];
  if (campaign) skerries.push(...[-15.1,-4,7.45,11.65,22.6].map((z,i)=>[nearEdge(z)-5.2-(i%2)*.52,z,.37+(i%3)*.29]));
  const foam = new THREE.Color(0xbddad3);
  const wakeShade = new THREE.Color(0x588c86);
  function wake(x:number,z:number,r:number,across:number) {
    const slope = mix(farEdge(z+.5)-farEdge(z-.5),nearEdge(z+.5)-nearEdge(z-.5),across);
    const length = campaign ? 4.15 : 4;
    const angle = campaign ? Math.atan(slope) : 0;
    for (const s of [-1,1]) for (let i = 0; i < 14; i++) {
      if (campaign && (i === 6 && s > 0 || i === 10 && s < 0)) continue;
      const t = i/14, u = (i+1)/14;
      const edge = (t:number,side:number) => {
        const width = (.08+Math.sin(Math.PI*t)**.65)*r;
        const dx = s*(width+side*.085*Math.sin(t*Math.PI));
        const dz = (t*length-1.32)*r;
        return [x+Math.cos(angle)*dx+Math.sin(angle)*dz,waterY+.019,z-Math.sin(angle)*dx+Math.cos(angle)*dz];
      };
      strokes.push(...edge(t,-1),...edge(u,-1),...edge(u,1),...edge(t,-1),...edge(u,1),...edge(t,1));
      const tone = campaign ? foam.clone().lerp(wakeShade,.12+.72*smooth((u-.25)/.74)) : foam;
      for (let j = 0; j < 6; j++) strokeColors.push(tone.r,tone.g,tone.b);
    }
  }
  for (const [x,z,r] of skerries) wake(x,z,r,.66);
  function ripple(x: number, z: number, width: number, length: number, slope: number, color: THREE.Color) {
    const dx = slope * length * .5;
    const dz = length * .5;
    const y = waterY + .009;
    strokes.push(x - width * .5, y, z, x + dx, y, z + dz, x + width * .5, y, z,
      x - width * .5, y, z, x + width * .5, y, z, x - dx, y, z - dz);
    for (let i = 0; i < 6; i++) strokeColors.push(color.r, color.g, color.b);
  }
  const glints = colors(campaign ? [0x5d8884,0x6b9390,0x537981,0x8bafa6,0x5d8687]
    : [0x86abb0, 0x9abebd, 0x74a4ae, 0xbed5c8, 0x6b969e]);
  for (let i = 0; i < 540; i++) {
    const z = range(zMin + 3, zMax - 3);
    const across = range(.12, .87);
    const x = mix(farEdge(z), nearEdge(z), across);
    const slope = mix(farEdge(z + .5) - farEdge(z - .5), nearEdge(z + .5) - nearEdge(z - .5), across);
    const length = range(.22, campaign ? 2.65 : 1.55);
    ripple(x, z, range(.035, campaign ? .12 : .19), length, slope + range(-.24, .24), choose(glints));
    if (random() < .19) ripple(x - .27, z + .15, .07, length * .65, slope, glints[2]);
  }
  for (let i = 0; i < 260; i++) {
    const z = range(zMin + 2, zMax - 2);
    const near = random() < .6;
    const shore = near ? nearEdge : farEdge;
    const x = shore(z) + (near ? -range(campaign ? 4.15 : 3.15,campaign ? 5.55 : 3.95) : range(2.7,3.55));
    const slope = shore(z + .5) - shore(z - .5);
    ripple(x, z, range(.06, .22), range(.22, 1.26), slope, random() < .28 ? glints[3] : glints[1]);
  }
  const ripples = new THREE.BufferGeometry();
  ripples.setAttribute('position', new THREE.Float32BufferAttribute(strokes, 3));
  ripples.setAttribute('color', new THREE.Float32BufferAttribute(strokeColors, 3));
  const rippleMaterial = campaign ? new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
    : new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const highlights = new THREE.Mesh(ripples, rippleMaterial);
  highlights.name = 'Broken foam and current marks';
  landscape.add(highlights);

  const dummy = new THREE.Object3D();
  const rockMaterial = new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true });
  const plantMaterial = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const bladeMaterial = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });

  function batch(name: string, geometry: THREE.BufferGeometry, material: THREE.Material|THREE.Material[],
    items: Transform[], castShadow: boolean, local?:THREE.Matrix4) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach(([x, y, z, sx, sy, sz, yaw, pitch, roll, color], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(pitch, yaw, roll, 'YXZ');
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, local ? dummy.matrix.multiply(local) : dummy.matrix);
      mesh.setColorAt(i, color);
    });
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    landscape.add(mesh);
    return mesh;
  }

  const boulders: Transform[] = [];
  const smallStones: Transform[] = [];
  const rocks = colors(campaign ? [0x838778,0xb2a68e,0x9a9581,0x626b61,0xbcb098]
    : [0x85868a, 0xa6a09a, 0x8f8790, 0x686d73, 0xb3ac99]);
  for (const [x, z, r] of skerries) boulders.push([x, waterY - .04, z, r, r * .8, r * 1.3, .44, .18, -.16, rocks[2]]);
  for (let cluster = 0; cluster < 53; cluster++) {
    const center = range(-62, 65);
    const near = random() < .79;
    for (let j = 0, count = range(2, 7); j < count; j++) {
      const z = center + range(-2.4, 2.4);
      const edge = near ? nearEdge(z) : farEdge(z);
      const shelf = campaign && near && z > -27 && z < 33;
      const offset = near ? (shelf ? range(-5.25,-3.7) : range(-4.15,-2.7)) : range(-.8,3.5);
      const x = edge + offset;
      const y = near ? waterY + (shelf ? range(-.58,.21) : range(-.42,.8)) : farLipY - .06 - Math.max(0,offset)*.41;
      const size = range(.22, shelf ? .62 : 1.0) * (j === 0 ? 1.52 : 1);
      boulders.push([x, y, z, size * range(.86, 1.55), size * range(.48, .87),
        size * range(.64, 1.5), range(0, tau), range(-.28, .28), range(-.25, .25), choose(rocks)]);
    }
  }
  // Irregular vertical buttresses break up the continuous cliff face without
  // moving the tabletop or putting rocks inside the buildable area.
  const strata = colors(campaign ? [0x8a8975,0xb2a48b,0xa39e88,0x68736c,0xbfb498]
    : [0x817f88, 0xa09793, 0x918a88, 0x636b72, 0xb0a99b]);
  const ledges: Transform[] = [];
  for (let z = -50; z < 52; z += range(1, 2.15)) {
    const angle = Math.atan(nearEdge(z + .5) - nearEdge(z - .5));
    const dy = range(1.1, 2.3);
    for (let layer = 0; layer < 3; layer++) {
      const top = -range(.18, 1.1) - layer * dy, h = dy * range(1.1, 1.65);
      ledges.push([nearEdge(z) - .38 - layer * 1.0, top - h / 2, z, range(1.3, 2.8), h,
        range(2.6, 4.7), angle + range(-.23, .23), range(-.12, .16), range(-.19, .22), choose(strata)]);
    }
  }
  for (const [x, z] of [[17, -16], [-16, -21], [22, 6], [27, -7], [31, -19]]) {
    for (let i = 0; i < 6; i++) {
      const px = x + range(-1.9, 1.9), pz = z + range(-1, 1), r = range(.55, 1.45);
      if (px < nearEdge(pz) + r || Math.abs(px) < 19.5 && Math.abs(pz) < 16.8) continue;
      ledges.push([px, meadowY(px, pz) - .18, pz, 2 * r, 1.5 * r, 2.1 * r, range(-.35, .35), .06, -.24, choose(strata)]);
    }
  }
  const nearPatch=([x,,z]:Transform)=>x<nearEdge(z) && z > -27 && z < 32;
  const bed = new THREE.LatheGeometry([new THREE.Vector2(.89, -.5), new THREE.Vector2(1, -.29),
    new THREE.Vector2(.81, .28), new THREE.Vector2(.63, .46), new THREE.Vector2(0, .5)], 6);
  batch('Bedded bluff ledges',bed,rockMaterial,campaign ? ledges.filter(p=>!nearPatch(p)) : ledges,true);
  const ledgesFallback = campaign ? batch('Near bluff ledges',bed,rockMaterial,ledges.filter(nearPatch),true) : undefined;
  for (let i = 0; i < 220; i++) {
    const distance = range(.02, .63);
    const point = path.getPointAt(distance);
    const angle = path.getTangentAt(distance);
    const across = range(-1.08, 1.08);
    const x = point.x + angle.z * across;
    const z = point.z - angle.x * across;
    const size = range(.024, .105);
    smallStones.push([x, meadowY(x, z) + .055 * smooth((z - 15) / 3), z,
      size * 1.6, size * .24, size, range(0, tau), 0, 0, choose(rocks)]);
  }
  const rock = new THREE.IcosahedronGeometry(1, 0);
  const stoneFallback = batch('Shore talus and field boulders', rock, rockMaterial, boulders, true);
  if (campaign) {
    const shingle:Transform[] = [];
    const gravel = colors([0x9b9674,0x777e67,0xb6a98a,0x929583,0x636f63,0x7d8b78]);
    for (const side of ['near','far']) {
      for (let i=0; i<550; i++) {
        const z = range(-51,49);
        const cluster = noise(z*.47,side==='near' ? 15 : 6);
        if (cluster<.36 && random()<.9) continue;
        const radius = range(.072,.30)*(i%13 ? 1 : 1.42);
        const offset = range(.8,3.4);
        const [x,y] = side==='near' ? [nearEdge(z)-range(4.34,5.35+cluster),waterY+range(-.105,.008)]
          : [farEdge(z)+offset,Math.max(waterY-.14,farLipY-1.64*offset/(3.3+noise(17,z*.3)*1.6))];
        shingle.push([x,y,z,radius*range(1,1.52),radius*range(.32,.64),radius*.86,range(0,tau),0,0,choose(gravel)]);
      }
    }
    batch('Pebble shoals and limestone shingle',rock,rockMaterial,shingle,false);
  }
  // Worn carriage setts reach the same gate as the old road; leave the ruts broken.
  for (let row = 0; row < 150; row++) {
    const t = (row + .65) / 186, center = path.getPointAt(t), tangent = path.getTangentAt(t);
    for (let j = -2; j <= 2; j++) {
      if (random() < (Math.abs(j) === 2 ? .45 : .16)) continue;
      const v = j * .35 + (row % 2 - .5) * .16 + range(-.04, .04);
      const x = center.x + tangent.z * v, z = center.z - tangent.x * v;
      smallStones.push([x, meadowY(x, z) + .065, z, range(.27, .36), .045, range(.31, .45),
        Math.atan2(tangent.x, tangent.z) + range(-.11, .11), 0, .025, choose(dust)]);
    }
  }
  if (!camp) batch('Worn gate road setts', new THREE.BoxGeometry(), rockMaterial, smallStones, false);

  const trunks: Transform[] = [];
  const crowns: Transform[] = [];
  const shrubs: Transform[] = [];
  const bark = colors([0x5d4835, 0x6d5238, 0x7a6347]);
  const leaves = colors(camp ? [0x315e55, 0x64826b, 0x54785b, 0x84975e, 0xabb177, 0xbd9a54, 0x54766a] : [0x375e49, 0x52764b, 0x64834a, 0x78904a, 0x91a05a, 0xab9e4c, 0x4f7962]);
  const reeds = colors([0x627b44, 0x7f914c, 0xa4a865, 0xb8ac71, 0x8c9a59]);
  const trees: Point[] = [];
  const alderZ = 3.1, alderX = nearEdge(alderZ)+.72;
  const woodland = {
    Alder:{poses:[] as Transform[],trunks:[] as Transform[],crowns:[] as Transform[]},
    Pine:{poses:[] as Transform[],trunks:[] as Transform[],crowns:[] as Transform[]},
  };

  function tree(x: number, z: number, height: number, far = false, pineStand = false) {
    if (far ? x > farEdge(z) - .6 : x < nearEdge(z) + .4) return;
    if (campaign && Math.hypot(x-alderX,z-alderZ)<2.9) return;
    if (trees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 2.05)) return;
    trees.push([x, z]);
    const y = far ? farY(x, z) : meadowY(x, z);
    const barkColor = choose(bark);
    const selector = random();
    const pine = campaign && !far && x > nearEdge(z)+5
      && selector < (pineStand ? .87 : .08+.44*smooth((x-12)/16)*noise(x*.17,z*.17));
    const poplar = campaign ? pine : selector < .41;
    const radius = height * (poplar ? range(.13, .19) : range(.25, .34));
    const tilt = range(-.095, .095);
    const crownColor = choose(leaves).clone();
    if (campaign && far) crownColor.lerp(green[2],.57).multiplyScalar(.89);
    const group = campaign && (far ? x > farEdge(z)-10 && z>-28 && z<21 : Math.hypot(x + 3,z + 1)<43)
      ? woodland[pine ? 'Pine' : 'Alder'] : undefined;
    const yaw = range(0, tau);
    if (group) {
      const size = (group===woodland.Pine ? 1.08 : .95)*height;
      const tint = new THREE.Color().lerp(crownColor,far ? .36 : .15);
      group.poses.push([x,y-.055,z,size,size,size,yaw,0,tilt,tint]);
    }
    const wood = group?.trunks ?? trunks, foliage = group?.crowns ?? crowns;
    wood.push([x, y + height * .29, z, height * .047, height * .61, height * .047, yaw, 0, tilt, barkColor]);
    for (let n = 0; n < 6; n++) {
      const center = n === 0;
      const angle = range(0, tau) + n * 2.39996;
      const spread = center ? 0 : radius * range(.58, .95);
      const rx = Math.cos(angle) * spread - height * .27 * tilt;
      const rz = Math.sin(angle) * spread;
      if (n > 0 && n <= 3) wood.push([x + rx * .46, y + height * .49, z + rz * .46,
        height * .022, height * .33, height * .022, Math.PI - angle, 0, .53, barkColor]);
      const scale = radius * (center ? 1.06 : range(.53, .83));
      foliage.push([x + rx, y + height * (center ? .81 : range(.46, .73)), z + rz,
        scale * range(.84, 1.18), scale * (poplar ? 1.95 : range(.88, 1.28)), scale * range(.82, 1.24),
        range(0, tau), range(-.25, .25), range(-.22, .22), crownColor.clone()
          .lerp(center ? leaves[4] : leaves[0], range(.14, .4)).multiplyScalar(center ? 1.12 : range(.76, 1.05))]);
    }
  }

  // Hand-placed silhouettes behind the walls, plus looser generations of
  // trees beyond the keep. Keep the road and the right foreground open.
  tree(-19.4, 1.5, 3.0);
  tree(-19, -5, 2.7);
  tree(-19.2, -10.8, 3.0);
  tree(-16, -16.8, 3.6);
  tree(-14.1, -18.5, 4.8);
  tree(-8.9, -20.6, 5.15);
  tree(-5.5, -17.9, 3.8);
  tree(5.6, -19.7, 4.7);
  tree(9.3, -21.2, 5.2);
  tree(15.3, -17.7, 4.2);
  tree(18.9, -9.6, 3.6);
  tree(21.3, -5.5, 3.2);
  const groves: [number, number, number, number, boolean, boolean?][] = [
    [-9, -29, 7, 13, false], [2, -38, 8, 15, false], [25, -26, 8, 11, false],
    [39, -5, 10, 12, false], [46, 17, 7, 9, false], [-48, -9, 7, 10, true],
    [-35, 24, 5, 9, true], [-23, 39, 7, 11, true], [-41, 44, 6, 9, true],
  ];
  if (campaign) groves.push(
    [23,12,6,10,false,true],[17,-24,6,9,false,true],[30,-9,6,7,false,true],
    [-34,-25,8.5,18,true],[-44,-20,8.4,20,true],[-43,-7,8,21,true],
    [-48,9,9,19,true],[-40,17,6.7,12,true],[-62,0,12,27,true],[-60,-27,9,18,true]);
  for (const [cx, cz, radius, count, far, pineStand] of groves) {
    for (let i = 0; i < count; i++) {
      const angle = range(0, tau);
      const spread = radius * Math.sqrt(random());
      const x = cx + Math.cos(angle) * spread;
      const z = cz + Math.sin(angle) * spread;
      if (campaign && !far && (x < 19.6 && z > -16.1 && z < 18 || z>14 && z<36 && Math.abs(x-(z-14)*1.3)<6)) continue;
      if (far ? x < farEdge(z) - 1.5 : x > nearEdge(z) + 1.4) tree(x,z,range(2.65,far && campaign ? 4.8 : 5.1),far,pineStand);
    }
  }
  if (campaign) {
    for (const [x,z,height] of [[-18.85,5.2,3.9],[-18.75,-2.8,3.4],[-17.25,-18.8,4.4],[-12.25,-16.65,4.6],
      [1.15,-18.5,3.9],[8.35,-16.85,4.1],[12.8,-19.1,4.9],[19.8,-13.9,4.3],[22.9,-9.1,3.9],[-38.6,5,4.3]]) {
      tree(x,z,height,x<-30);
    }
    for (const z of [-31,-23,-13,-6,4,12,22,35]) for (const [dz,offset,height] of
      [[-2.8,4.4,3.68],[.1,3.8,4.95],[1.38,6.4,4.02],[3.2,2.8,2.51]]) {
      const at = z + dz + noise(z,7)*1.3;
      tree(farEdge(at)-offset,at,height*(.83+.26*noise(z,2)),true);
    }
  }

  const grass: Transform[] = [];
  const riverside: Transform[] = [];
  for (let i = 0; i < 685; i++) {
    const z = range(-48, 43);
    const lip = nearEdge(z);
    const x = i < 290 ? lip + range(.23, 2) : range(lip + 2, 43);
    if (Math.abs(x) < 18.8 && Math.abs(z) < 15.8) continue;
    if (z > 8 && z < 35 && Math.abs(x - (z < 15 ? 0 : (z - 15) * 1.54)) < 2.5) continue;
    const y = meadowY(x, z);
    const size = range(.15, .49);
    grass.push([x, y - .018, z, size, size * range(.6, 1.14), size, range(0, tau), 0, 0, choose(reeds)]);
    if (i % 8 === 0 && (x < -16.7 || z < -16 || x > 21)) {
      const scale = range(.32, .75);
      shrubs.push([x, y + scale * .3, z, scale * 1.3, scale * .75, scale,
        range(0, tau), .16, 0, choose(leaves)]);
      shrubs.push([x + scale * .7, y + scale * .23, z + scale * .2, scale * .78, scale * .55,
        scale * .7, range(0, tau), -.14, 0, choose(leaves)]);
    }
  }
  for (let i = 0; i < 105; i++) {
    const z = range(-46, 48);
    const near = random() < .5;
    const shore = near ? nearEdge : farEdge;
    const x = shore(z) + (near ? (campaign ? -4.24 : -3.35) : 1.75);
    const bed = campaign && !near && noise(z*.21,14)>.5;
    const stalks = bed ? 8 : 4;
    for (let j = 0; j < stalks; j++) {
      const size = range(.37,bed ? 1.24 : .81);
      riverside.push([x + range(-.33, .33), waterY + (near ? .16 : .28), z + range(-.55, .55),
        size * .62, size, size * .62, range(0, tau), range(-.16, .16), 0, choose(reeds)]);
    }
  }

  const blades = new THREE.BufferGeometry();
  const bladeVertices: number[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.39996;
    const bx = Math.cos(angle);
    const bz = Math.sin(angle);
    const offset = .09 + i * .055;
    const width = range(.039, .099);
    const height = range(.48, 1.18);
    const a = [bx * offset - bz * width, 0, bz * offset + bx * width];
    const b = [bx * offset + bz * width, 0, bz * offset - bx * width];
    const c = [bx * (offset + .16) + bz * width * .54, height * .58, bz * (offset + .16) - bx * width * .54];
    const d = [bx * (offset + .16) - bz * width * .54, height * .58, bz * (offset + .16) + bx * width * .54];
    const tip = [bx * (offset + .33), height, bz * (offset + .33)];
    bladeVertices.push(...a, ...b, ...c, ...a, ...c, ...d, ...d, ...c, ...tip);
  }
  blades.setAttribute('position', new THREE.Float32BufferAttribute(bladeVertices, 3));
  blades.computeVertexNormals();
  const canopy = new THREE.DodecahedronGeometry(1, camp ? 1 : 0);
  // Keep the cut-paper outline, but light the mass of foliage rather than each
  // polygon. Cool undersides join the lobes; the top leaves catch the sun.
  const leafTones: number[] = [];
  const leaf = new THREE.Color(), underside = new THREE.Color(0x8fa9a0), tip = new THREE.Color(0xfff4d2);
  const crownVertices = canopy.attributes.position;
  for (let i = 0; i < crownVertices.count; i++) {
    const x = crownVertices.getX(i), y = crownVertices.getY(i), z = crownVertices.getZ(i);
    if (camp) {
      // Three scallops around a leaning crown, rather than a sphere of leaves.
      const scallop = 1 + .13 * Math.sin(3 * Math.atan2(z, x) + 1.5*y);
      crownVertices.setXYZ(i, x*scallop + .15*y, y*(1-.13*y), z*scallop*(1-.17*y));
    }
    canopy.attributes.normal.setXYZ(i, x, y, z);
    leaf.copy(underside).lerp(tip, smooth(.49 + .48 * y));
    leafTones.push(leaf.r, leaf.g, leaf.b);
  }
  canopy.setAttribute('color', new THREE.Float32BufferAttribute(leafTones, 3));
  const foliage = new THREE.MeshLambertMaterial({ vertexColors: true });
  const trunk = new THREE.CylinderGeometry(.6, 1, 1, 6);
  batch('Oak and poplar wood', trunk, plantMaterial, trunks, !campaign);
  batch('Layered woodland canopies', canopy, foliage, crowns, !campaign);
  const woodlandFallback = Object.entries(woodland).map(([key,group])=>({key,poses:group.poses,meshes:[
    batch(`${key} trunks`,trunk,plantMaterial,group.trunks,true), batch(`${key} crowns`,canopy,foliage,group.crowns,true),
  ]}));
  batch('Low hedges', canopy, foliage, shrubs, true);
  batch('Meadow grass tufts', blades, bladeMaterial, grass, false);
  const reedsFallback = batch('Waterline sedges', blades, bladeMaterial, riverside, false);

  const scenery = new Set<string>();
  function plant(art:CampArt,key:string,poses:Transform[],shadow:boolean,scale:'height'|'stone'|'meters'='height') {
    const model = art.get(key);
    if (!model || scenery.has(key) || !poses.length) return false;
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3());
    if (Math.min(size.x,size.y,size.z)<.001) return false;
    const center = bounds.getCenter(new THREE.Vector3());
    const normalization = new THREE.Matrix4();
    if (scale==='stone') normalization.makeScale(2/size.x,2/size.y,2/size.z);
    else if (scale==='height') normalization.makeScale(1/size.y,1/size.y,1/size.y);
    normalization.multiply(new THREE.Matrix4().makeTranslation(-center.x,scale==='stone' ? -center.y : -bounds.min.y,-center.z));
    model.traverse(part=>{
      if (part instanceof THREE.Mesh) batch(`Bramblewick ${key}`,part.geometry,part.material,poses,shadow,
        normalization.clone().multiply(part.matrixWorld));
    });
    scenery.add(key);
    return true;
  }
  const dryFlowers = campaign ? grass.filter(([x,,z],i)=>i%5===0 && z > -23 && z < 18 && x < 25) : [];
  const pale = new THREE.Color(0xefead5);
  const recolor = (items:Transform[],tint:THREE.Color):Transform[] => items.map(([x,y,z,sx,sy,sz,a,b,c])=>[x,y,z,sx,sy,sz,a,b,c,tint]);

  if (!camp) {
    const cart = provisionCart();
    const [cartX, cartZ] = site === 'fort' ? [cartSite.x + .6, cartSite.z] : [10.6, 21.45];
    cart.rotation.y = site === 'fort' ? Math.PI / 2 : 1.12;
    cart.position.set(cartX, meadowY(cartX, cartZ), cartZ);
    landscape.add(cart);
  }
  return Object.assign(landscape,{animate(time:number) { flow.value=time*.00145 },useArt(art:CampArt) {
    if (!campaign) return;
    for (const {key,poses,meshes} of woodlandFallback) {
      if (plant(art,key,poses,true)) for (const mesh of meshes) mesh?.removeFromParent();
    }
    if (art.has('Stone') && plant(art,'Stone',recolor(boulders,pale),true,'stone')) stoneFallback?.removeFromParent();
    if (art.has('Reeds') && plant(art,'Reeds',recolor(riverside.filter((_,i)=>i%2===0),pale),false)) reedsFallback?.removeFromParent();
    if (art.has('Flowers')) plant(art,'Flowers',recolor(dryFlowers,new THREE.Color(0xffffff)),false);
    const alder = art.get('BendAlder');
    if (alder && !scenery.has('BendAlder')) {
      const tree = alder.clone();
      tree.position.set(alderX,meadowY(alderX,alderZ),alderZ);
      tree.rotation.y=-.25;
      tree.scale.setScalar(.98);
      landscape.add(tree);
      scenery.add('BendAlder');
    }
    const limestone = art.get('LimestoneShelf');
    if (limestone && !scenery.has('LimestoneShelf')) {
      limestone.updateMatrixWorld(true);
      limestone.traverse(part=>{
        if (!(part instanceof THREE.Mesh)) return;
        // Blender's section is straight so the beds can be edited in profile.
        // Its length and elevation are already in game metres.
        const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
        const position = geometry.getAttribute('position');
        const normals = geometry.getAttribute('normal');
        if (normals) {
          // Inverse transpose of x' = x + nearEdge(z).
          const normal = new THREE.Vector3();
          for (let i=0;i<position.count;i++) {
            const z=position.getZ(i);
            const slope=(nearEdge(z+.08)-nearEdge(z-.08))/.16;
            normal.set(normals.getX(i),normals.getY(i),normals.getZ(i)-slope*normals.getX(i)).normalize();
            normals.setXYZ(i,normal.x,normal.y,normal.z);
          }
        }
        for (let i=0;i<position.count;i++) position.setX(i,position.getX(i)+nearEdge(position.getZ(i)));
        geometry.computeBoundingSphere();
        const bed = new THREE.Mesh(geometry,part.material);
        bed.name=part.name;
        bed.castShadow=bed.receiveShadow=true;
        landscape.add(bed);
      });
      ledgesFallback?.removeFromParent();
      scenery.add('LimestoneShelf');
    }
    if (art.has('Scree')) {
      const mulched = new THREE.Color(0xb1bbae);
      const shingle = [-21.9,-15.6,-8.25,-1.15,6.1,13.45,19.3,26.6].map((z):Transform=>{
        const r=noise(z,.4);
        return [nearEdge(z)-4.42-r*.26,waterY-.10+r*.18,z+.34,.83+r*.31,.68+r*.15,.72+r*.34,
          Math.atan(nearEdge(z+.5)-nearEdge(z-.5)),.09*r,0,mulched];
      });
      plant(art,'Scree',shingle,true,'meters');
    }
  }});
}
