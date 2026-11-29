import * as THREE from 'three';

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
const bluff: Point[] = [[-76, -34], [-48, -29], [-28, -24], [-11, -19.7],
  [2, -20.5], [12, -19.8], [15.5, -19.35], [18, -13.0], [21, -2.4],
  [27, 9], [39, 22], [56, 30], [76, 33]];
const opposite: Point[] = [[-76, -60], [-48, -52], [-28, -49], [-10, -45],
  [4, -43], [17, -39], [27, -31], [39, -17], [57, -9], [76, -6]];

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

const path = new THREE.CatmullRomCurve3([
  [0, 8.5], [0, 12.5], [1.3, 15.6], [4.9, 17.8], [10, 19.7], [15.8, 23.5],
  [23, 29], [30, 34], [38, 42], [43, 54], [51, 68],
].map(([x, z]) => new THREE.Vector3(x, 0, z)));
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

function meadowY(x: number, z: number) {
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

export function createLandscape(): THREE.Group {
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
  const ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97 });
  const green = colors([0x7c8e48, 0xa3a363, 0x637a46, 0xa7aa6d]);

  function grassColor(x: number, z: number) {
    const fields = noise(x * .105 + 12, z * .093);
    return (fields > .46 ? green[0].clone().lerp(green[1], smooth((fields - .46) / .54))
      : green[0].clone().lerp(green[2], smooth((.46 - fields) / .46)))
      .lerp(green[3], .24 * noise(x * 1.6, z * 1.6))
      .multiplyScalar(.92 + .14 * noise(x * .48, z * .54));
  }

  function surface(name: string, material: THREE.Material, columns: number,
    sample: (u: number, z: number, column: number) => [number, number, number, THREE.Color],
    rowCount = rows, first = zMin, last = zMax) {
    const positions: number[] = [];
    const shades: number[] = [];
    const triangles: number[] = [];
    for (let r = 0; r <= rowCount; r++) {
      const z = mix(first, last, r / rowCount);
      for (let c = 0; c <= columns; c++) {
        const [x, y, localZ, color] = sample(c / columns, z, c);
        positions.push(x, y, localZ);
        shades.push(color.r, color.g, color.b);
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
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    landscape.add(mesh);
  }

  surface('Bluff-top meadows', ground, 96, (u, z, c) => {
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
  surface('Far-bank meadows', ground, 44, (u, z) => {
    const edge = farEdge(z);
    const x = mix(-96, edge, u);
    return [x, farY(x, z), z, grassColor(x - 8, z + 11).multiplyScalar(.91)];
  });

  const sandstone = colors([0x4f5349, 0x717067, 0x8d867d, 0x77776a, 0xa59a8b, 0x96957a]);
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
    return [x, y, z, color];
  });
  const shoal = colors([0x827e58, 0xaaa07b, 0x898f5c]);
  surface('Far-bank shoal', ground, 5, (u, z) => {
    const x = farEdge(z) + u * (3.3 + noise(17, z * .3) * 1.6);
    return [x, farLipY - 1.92 * u, z, u === 0 ? grassColor(x - 8, z + 11).multiplyScalar(.91)
      : shoal[0].clone().lerp(shoal[1], noise(x * 1.5, z * 1.7) * .65).lerp(shoal[2], 1 - u)];
  });

  const stream = colors([0x326e85, 0x4c8799, 0x75a39b, 0x638d98]);
  surface('River current and shallows',
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76 }), 32, (u, z) => {
      const x = mix(farEdge(z), nearEdge(z) + .15, u);
      const distance = Math.min(x - farEdge(z) - 2.1, nearEdge(z) - x - 3.0);
      const current = noise(u * 21 + .5 * Math.sin(z * .17), z * .11);
      const color = stream[0].clone().lerp(stream[1], smooth(current) * .82)
        .lerp(stream[2], (1 - smooth(distance / 4.5)) * .86)
        .lerp(stream[3], .26 * noise(x * 1.65, z * .82));
      return [x, waterY, z, color];
    });

  const dust = colors([0xbdab7b, 0xcebc91, 0xac986a]);
  const road = ground.clone();
  road.polygonOffset = true;
  road.polygonOffsetFactor = -1;
  road.polygonOffsetUnits = -2;
  surface('Winding gate road', road, 10, (u, t) => {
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
  function ripple(x: number, z: number, width: number, length: number, slope: number, color: THREE.Color) {
    const dx = slope * length * .5;
    const dz = length * .5;
    const y = waterY + .009;
    strokes.push(x - width * .5, y, z, x + dx, y, z + dz, x + width * .5, y, z,
      x - width * .5, y, z, x + width * .5, y, z, x - dx, y, z - dz);
    for (let i = 0; i < 6; i++) strokeColors.push(color.r, color.g, color.b);
  }
  const glints = colors([0x86abb0, 0x9abebd, 0x74a4ae, 0xbed5c8, 0x6b969e]);
  for (let i = 0; i < 540; i++) {
    const z = range(zMin + 3, zMax - 3);
    const across = range(.12, .87);
    const x = mix(farEdge(z), nearEdge(z), across);
    const slope = mix(farEdge(z + .5) - farEdge(z - .5), nearEdge(z + .5) - nearEdge(z - .5), across);
    const length = range(.22, 1.55);
    ripple(x, z, range(.035, .19), length, slope + range(-.24, .24), choose(glints));
    if (random() < .19) ripple(x - .27, z + .15, .07, length * .65, slope, glints[2]);
  }
  for (let i = 0; i < 260; i++) {
    const z = range(zMin + 2, zMax - 2);
    const near = random() < .6;
    const shore = near ? nearEdge : farEdge;
    const x = shore(z) + (near ? -range(3.15, 3.95) : range(2.7, 3.55));
    const slope = shore(z + .5) - shore(z - .5);
    ripple(x, z, range(.06, .22), range(.22, 1.26), slope, random() < .28 ? glints[3] : glints[1]);
  }
  const ripples = new THREE.BufferGeometry();
  ripples.setAttribute('position', new THREE.Float32BufferAttribute(strokes, 3));
  ripples.setAttribute('color', new THREE.Float32BufferAttribute(strokeColors, 3));
  const highlights = new THREE.Mesh(ripples, new THREE.MeshBasicMaterial({ vertexColors: true }));
  highlights.name = 'Broken foam and current marks';
  landscape.add(highlights);

  const dummy = new THREE.Object3D();
  const rockMaterial = new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true });
  const plantMaterial = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const bladeMaterial = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });

  function batch(name: string, geometry: THREE.BufferGeometry, material: THREE.Material,
    items: Transform[], castShadow: boolean) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach(([x, y, z, sx, sy, sz, yaw, pitch, roll, color], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(pitch, yaw, roll, 'YXZ');
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color);
    });
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    landscape.add(mesh);
  }

  const boulders: Transform[] = [];
  const smallStones: Transform[] = [];
  const rocks = colors([0x958d70, 0xb4a27c, 0x837f68, 0x6e725e, 0xc7b894]);
  for (let cluster = 0; cluster < 53; cluster++) {
    const center = range(-62, 65);
    const near = random() < .79;
    for (let j = 0, count = range(2, 7); j < count; j++) {
      const z = center + range(-2.4, 2.4);
      const edge = near ? nearEdge(z) : farEdge(z);
      const offset = near ? range(-4.15, -2.7) : range(-.8, 3.5);
      const x = edge + offset;
      const y = near ? waterY + range(-.42, .8) : farLipY - .06 - Math.max(0, offset) * .41;
      const size = range(.22, 1.0) * (j === 0 ? 1.52 : 1);
      boulders.push([x, y, z, size * range(.86, 1.55), size * range(.48, .87),
        size * range(.64, 1.5), range(0, tau), range(-.28, .28), range(-.25, .25), choose(rocks)]);
    }
  }
  // Irregular vertical buttresses break up the continuous cliff face without
  // moving the tabletop or putting rocks inside the buildable area.
  const strata = colors([0x817d74, 0x9d9489, 0x928a82, 0x6f7167, 0xa59b89]);
  for (let z = -43; z < 44; z += range(1.0, 2.35)) {
    const center = z + range(-.4, .4);
    const cap = range(-1.65, -.23);
    const span = cap - waterY;
    for (const [offset, height, width] of [[2.3, .36, 1.0], [1.62, .64, .87], [1.08, .83, .7]]) {
      const y = waterY + span * height;
      boulders.push([nearEdge(center) - offset + range(-.28, .22), y, center + range(-.5, .5),
        width * range(.80, 1.34), span * range(.21, .35), range(.63, 1.4),
        range(0, tau), range(-.18, .22), range(-.16, .19), choose(strata)]);
    }
  }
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
  batch('Shore talus and field boulders', rock, rockMaterial, boulders, true);
  batch('Road grit', rock, rockMaterial, smallStones, false);

  const trunks: Transform[] = [];
  const crowns: Transform[] = [];
  const shrubs: Transform[] = [];
  const bark = colors([0x5d4835, 0x6d5238, 0x7a6347]);
  const leaves = colors([0x50683c, 0x6e8448, 0x788c4b, 0x879550, 0x9c9d56, 0xa7a053, 0x6b8153]);
  const reeds = colors([0x627b44, 0x7f914c, 0xa4a865, 0xb8ac71, 0x8c9a59]);
  const trees: Point[] = [];

  function tree(x: number, z: number, height: number, far = false) {
    if (trees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 2.05)) return;
    trees.push([x, z]);
    const y = far ? farY(x, z) : meadowY(x, z);
    const barkColor = choose(bark);
    const radius = height * range(.23, .33);
    const tilt = range(-.095, .095);
    const crownColor = choose(leaves);
    trunks.push([x, y + height * .29, z, height * .047, height * .61, height * .047,
      range(0, tau), 0, tilt, barkColor]);
    for (let n = 0; n < 6; n++) {
      const center = n === 0;
      const angle = range(0, tau) + n * 2.39996;
      const spread = center ? 0 : radius * range(.47, .82);
      const rx = Math.cos(angle) * spread - height * .27 * tilt;
      const rz = Math.sin(angle) * spread;
      if (n > 0 && n <= 3) trunks.push([x + rx * .46, y + height * .49, z + rz * .46,
        height * .022, height * .33, height * .022, Math.PI - angle, 0, .53, barkColor]);
      const scale = radius * (center ? 1.06 : range(.53, .83));
      crowns.push([x + rx, y + height * (center ? .83 : range(.60, .8)), z + rz,
        scale * range(.84, 1.18), scale * range(.80, 1.23), scale * range(.82, 1.24),
        range(0, tau), range(-.25, .25), range(-.22, .22), crownColor.clone()
          .lerp(center ? leaves[4] : leaves[0], range(.04, .28)).multiplyScalar(range(.88, 1.15))]);
    }
  }

  // Hand-placed silhouettes behind the walls, plus looser generations of
  // trees beyond the keep. Keep the road and the right foreground open.
  tree(-19.4, 1.5, 3.0);
  tree(-19, -5, 2.7);
  tree(-19.2, -10.8, 3.0);
  tree(-17.6, -16.1, 3.6);
  tree(-14.1, -18.5, 4.8);
  tree(-8.9, -20.6, 5.15);
  tree(-5.5, -17.9, 3.8);
  tree(5.6, -19.7, 4.7);
  tree(9.3, -21.2, 5.2);
  tree(15.3, -17.7, 4.2);
  tree(18.9, -9.6, 3.6);
  tree(21.3, -5.5, 3.2);
  const groves: [number, number, number, number, boolean][] = [
    [-16, -29, 7, 13, false], [2, -38, 8, 15, false], [25, -26, 8, 11, false],
    [39, -5, 10, 12, false], [46, 17, 7, 9, false], [-48, -9, 7, 10, true],
    [-35, 24, 5, 9, true], [-23, 39, 7, 11, true], [-41, 44, 6, 9, true],
  ];
  for (const [cx, cz, radius, count, far] of groves) {
    for (let i = 0; i < count; i++) {
      const angle = range(0, tau);
      const spread = radius * Math.sqrt(random());
      const x = cx + Math.cos(angle) * spread;
      const z = cz + Math.sin(angle) * spread;
      if (far ? x < farEdge(z) - 1.5 : x > nearEdge(z) + 1.4) tree(x, z, range(2.65, 5.1), far);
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
    const x = shore(z) + (near ? -3.35 : 1.75);
    for (let j = 0; j < 4; j++) {
      const size = range(.37, .81);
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
  const canopy = new THREE.IcosahedronGeometry(1, 1);
  const trunk = new THREE.CylinderGeometry(.6, 1, 1, 6);
  batch('Oak and poplar wood', trunk, plantMaterial, trunks, true);
  batch('Layered woodland canopies', canopy, plantMaterial, crowns, true);
  batch('Low hedges', canopy, plantMaterial, shrubs, true);
  batch('Meadow grass tufts', blades, bladeMaterial, grass, false);
  batch('Waterline sedges', blades, bladeMaterial, riverside, false);

  return landscape;
}
