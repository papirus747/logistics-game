// Wobbly Cargo: items, trucks, and the living route scenery.
import { THREE, clone, fitted, models, mulberry, textTexture, puffTex, sfx } from './core.js';

export const S = 0.25;      // grid cell, metres
export const FURN = 2.0;    // one real-world scale for every furniture model
export const CAR = 2.1;     // scale of Kenney car-kit vehicles

// ------------------------------------------------------------------ items
export const ITEMS = {
  sofa:     { model: 'loungeSofa', mass: 6, value: 70, name: { ru: 'Диван', en: 'Sofa' } },
  fridge:   { model: 'kitchenFridge', mass: 16, value: 90, heavy: true, name: { ru: 'Холодильник', en: 'Fridge' } },
  washer:   { model: 'washer', mass: 14, value: 80, heavy: true, name: { ru: 'Стиралка', en: 'Washer' } },
  tv:       { model: 'televisionModern', mass: 2.5, value: 150, fragile: 3.4, name: { ru: 'Телевизор', en: 'TV' } },
  aqua:     { model: null, mass: 5, value: 120, fragile: 3.0, name: { ru: 'Аквариум', en: 'Aquarium' } },
  bookcase: { model: 'bookcaseClosed', mass: 7, value: 60, name: { ru: 'Шкаф', en: 'Bookcase' } },
  lamp:     { model: 'lampRoundFloor', mass: 1.2, value: 60, fragile: 2.8, name: { ru: 'Торшер', en: 'Floor lamp' } },
  plant:    { model: 'pottedPlant', mass: 2, value: 50, fragile: 3.0, name: { ru: 'Фикус', en: 'Ficus' } },
  chair:    { model: 'chairCushion', mass: 2, value: 40, name: { ru: 'Стул', en: 'Chair' } },
  radio:    { model: 'radio', mass: 1, value: 45, fragile: 3.2, name: { ru: 'Радио', en: 'Radio' } },
  bear:     { model: 'bear', mass: 0.4, value: 30, bouncy: true, name: { ru: 'Мишка', en: 'Teddy' } },
  box:      { model: 'cardboardBoxClosed', mass: 2, value: 20, name: { ru: 'Коробка', en: 'Box' } },
};
export const ORDER = ['sofa', 'fridge', 'washer', 'tv', 'aqua', 'bookcase', 'lamp', 'plant', 'chair', 'radio', 'bear', 'box', 'box', 'box'];

function itemVisual(def) { return def.model ? fitted(def.model, FURN) : makeAquarium(1.0, 0.6, 0.5); }
export function computeFootprints() {
  for (const def of Object.values(ITEMS)) {
    def.size = itemVisual(def).userData.size.clone();
    def.w = Math.max(1, Math.ceil((def.size.x - 0.02) / S)); // along truck length (x)
    def.d = Math.max(1, Math.ceil((def.size.z - 0.02) / S)); // across the truck (z)
  }
}
function makeAquarium(w, h, dpt) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, dpt), new THREE.MeshPhysicalMaterial({ color: 0xcfefff, transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false }));
  const water = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.7, dpt * 0.9), new THREE.MeshStandardMaterial({ color: 0x2fa6de, transparent: true, opacity: 0.7, roughness: 0.2 }));
  water.position.y = -h * 0.12;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.05, dpt + 0.03), new THREE.MeshStandardMaterial({ color: 0x22223b }));
  rim.position.y = h / 2; const base = rim.clone(); base.position.y = -h / 2;
  const sand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.06, dpt * 0.9), new THREE.MeshStandardMaterial({ color: 0xf2d49b }));
  sand.position.y = -h / 2 + 0.05;
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xff7f11, roughness: 0.4 });
  const fish = []; for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), fishMat); f.rotation.z = Math.PI / 2;
    f.position.set((i - 1) * 0.25, -0.05 + i * 0.05, (i - 1) * 0.1); g.add(f); fish.push(f);
  }
  const weed = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0x3a9d5d }));
  weed.position.set(w * 0.33, -h / 2 + 0.17, 0);
  [glass, water, rim, base, sand, weed].forEach((m) => { m.castShadow = m !== glass && m !== water; m.receiveShadow = true; g.add(m); });
  g.userData.size = new THREE.Vector3(w, h, dpt); g.userData.fish = fish;
  return g;
}
let itemSeq = 0;
export function createItem(type) {
  const def = ITEMS[type];
  const it = { id: ++itemSeq, type, def, rot: false, cell: null, base: 0, strap: false, foam: false };
  it.mesh = new THREE.Group();
  const inner = itemVisual(def); it.inner = inner; it.mesh.add(inner);
  it.size = inner.userData.size.clone();
  it.mesh.userData.item = it;
  it.foamMesh = new THREE.Mesh(new THREE.BoxGeometry(it.size.x + 0.08, it.size.y + 0.06, it.size.z + 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 1 }));
  it.foamMesh.visible = false; it.mesh.add(it.foamMesh);
  const strapMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.6 });
  it.strapMesh = new THREE.Group();
  for (const x of [-it.size.x / 4, it.size.x / 4]) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, it.size.z + 0.06), strapMat); top.position.set(x, it.size.y / 2 + 0.02, 0);
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, it.size.y + 0.04, 0.03), strapMat); s1.position.set(x, 0, it.size.z / 2 + 0.02);
    const s2 = s1.clone(); s2.position.z = -it.size.z / 2 - 0.02;
    it.strapMesh.add(top, s1, s2);
  }
  it.strapMesh.visible = false; it.mesh.add(it.strapMesh);
  it.mesh.traverse((o) => { if (o.isMesh && o !== it.foamMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return it;
}

// ------------------------------------------------------------------ trucks
// Truck frame: x = forward, y = up, z = towards the camera (near side). Cargo areas are built here, on Kenney chassis.
export const TRUCKS = {
  flat: { model: 'truck-flat', x0: -2.45, cols: 10, rows: 9, floor: 1.32, limit: 2.0, rail: 0.45, head: 1.25,
          vmax: 11, k: 105, d: 10, stats: [0.9, 0.35, 0.55] },
  box:  { model: 'delivery-flat', x0: -2.95, cols: 13, rows: 8, floor: 1.5, limit: 2.0, roof: true,
          vmax: 7.5, k: 70, d: 6.5, stats: [0.5, 0.8, 0.95] },
};
const woodTex = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#b07a4f'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(80,45,20,${0.08 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * 64; g.moveTo(0, y); g.bezierCurveTo(80, y + 6, 170, y - 6, 256, y + 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const netTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,159,28,0.95)'; g.lineWidth = 6;
  for (let i = -128; i <= 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
export function createTruck(kind) {
  const def = TRUCKS[kind];
  const root = new THREE.Group();
  const m = clone(def.model); m.rotation.y = Math.PI / 2; m.scale.setScalar(CAR); root.add(m);
  root.updateMatrixWorld(true);
  const wheels = [];
  m.traverse((o) => { if (/^wheel-/.test(o.name)) {
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3());
    wheels.push({ node: o, front: /front/.test(o.name), x: c.x, R: (b.max.y - b.min.y) / 2, y0: o.position.y });
  } });
  const wx = [Math.min(...wheels.map((w) => w.x)), Math.max(...wheels.map((w) => w.x))];
  const R = wheels[0].R;
  const L = def.cols * S, W = def.rows * S, x0 = def.x0, x1 = x0 + L, zw = W / 2;
  const t = { kind, def, root, model: m, wheels, wx, R, L, W, parts: {} };
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
  const box = (sx, sy, sz, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; root.add(b); return b; };
  // cargo floor: planks
  for (let j = 0; j < def.rows; j += 1) {
    const p = box(L + 0.16, 0.08, S - 0.015, wood, x0 + L / 2, def.floor - 0.04, -zw + (j + 0.5) * S);
    p.material = wood.clone(); p.material.color.setHSL(0.07, 0.35, 0.62 + (j % 3) * 0.04);
  }
  if (kind === 'flat') {
    const stake = new THREE.MeshStandardMaterial({ color: 0x5b3a29, roughness: 0.9 });
    for (const z of [-zw - 0.05, zw + 0.05]) {
      for (let i = 0; i < 3; i++) { const b = box(L + 0.14, 0.1, 0.06, wood, x0 + L / 2, def.floor + 0.1 + i * 0.15, z); b.material = wood; }
      for (let i = 0; i <= 4; i++) box(0.07, def.rail + 0.05, 0.08, stake, x0 + (i / 4) * L, def.floor + def.rail / 2, z);
    }
    for (let i = 0; i < 3; i++) box(0.06, 0.1, W + 0.16, wood, x0 - 0.05, def.floor + 0.1 + i * 0.15, 0);
    // headboard frame protecting the cab
    const metal = new THREE.MeshStandardMaterial({ color: 0x3d405b, roughness: 0.5, metalness: 0.3 });
    box(0.08, def.head, 0.08, metal, x1 + 0.05, def.floor + def.head / 2, -zw); box(0.08, def.head, 0.08, metal, x1 + 0.05, def.floor + def.head / 2, zw);
    box(0.08, 0.08, W + 0.08, metal, x1 + 0.05, def.floor + def.head, 0);
    for (let i = 1; i < 5; i++) box(0.04, def.head, 0.04, metal, x1 + 0.05, def.floor + def.head / 2, -zw + (i / 5) * W);
  } else {
    const H = def.limit, wallMat = new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.8 });
    const frame = new THREE.MeshStandardMaterial({ color: 0x3d405b, roughness: 0.5, metalness: 0.2 });
    const logo = new THREE.MeshStandardMaterial({ map: textTexture(['WOBBLY', 'CARGO'], { w: 512, h: 256, bg: '#f6f1e7', fg: '#ff9f1c', stripe: '#3a86ff' }), roughness: 0.8 });
    const yc = def.floor + H / 2;
    const far = box(L + 0.1, H, 0.06, [wallMat, wallMat, wallMat, wallMat, wallMat, logo], x0 + L / 2, yc, -zw - 0.04);
    far.material = [wallMat, wallMat, wallMat, wallMat, wallMat, wallMat];
    const farLogo = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.8, H * 0.6), logo); farLogo.position.set(x0 + L / 2, yc, -zw - 0.075); farLogo.rotation.y = Math.PI; root.add(farLogo);
    const front = box(0.08, H, W + 0.12, wallMat, x1 + 0.04, yc, 0);
    const roof = box(L + 0.2, 0.07, W + 0.2, wallMat, x0 + L / 2, def.floor + H + 0.035, 0);
    const roofTrim = box(L + 0.24, 0.1, 0.06, frame, x0 + L / 2, def.floor + H + 0.02, zw + 0.08);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(L, H), new THREE.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 }));
    net.material.map = netTex.clone(); net.material.map.repeat.set(L / 0.45, H / 0.45); net.material.map.needsUpdate = true;
    net.position.set(x0 + L / 2, yc, zw + 0.03); root.add(net);
    // corner posts on the near side so the open box still reads as a truck body
    for (const x of [x0 - 0.04, x1 + 0.04]) box(0.09, H + 0.08, 0.09, frame, x, yc, zw + 0.05);
    const sill = box(L + 0.2, 0.12, 0.1, frame, x0 + L / 2, def.floor - 0.02, zw + 0.06);
    // rear doors (hinged on the sides)
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.8 });
    const doors = [];
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group(); hinge.position.set(x0 - 0.06, yc, s * zw); root.add(hinge);
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.05, H, zw), doorMat); d.position.z = -s * zw / 2; d.castShadow = true; hinge.add(d);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, H * 0.9, 0.04), frame); bar.position.set(-0.03, 0, -s * zw * 0.8); hinge.add(bar);
      doors.push({ hinge, s });
    }
    const lamp = new THREE.PointLight(0xfff1d6, 5, 7, 1.2); lamp.position.set(x0 + L / 2, def.floor + H - 0.3, 0.4); root.add(lamp);
    t.parts = { roof, roofTrim, net, doors, front, far, sill };
  }
  return t;
}
// open = packing view (roof off, net rolled up, doors open); closed = driving
export function setTruckOpen(t, open, k = 1) {
  if (t.kind !== 'box') return;
  const p = t.parts, H = t.def.limit;
  p.roof.position.y = t.def.floor + H + 0.035 + (open ? 6 : 0) * k; p.roof.visible = !open || k < 1;
  p.roofTrim.visible = !open;
  p.net.scale.y = open ? Math.max(0.02, 1 - k) : 1; p.net.position.y = t.def.floor + H - (H * p.net.scale.y) / 2;
  for (const d of p.doors) { d.hinge.rotation.y = d.s * (open ? 1.9 * k : 0); d.hinge.visible = !open || k < 0.98; }
}

// ------------------------------------------------------------------ instanced scatter with wind
const windUniform = { value: 0 };
export function tickWind(t) { windUniform.value = t; }
const windMats = new Map();
function windMaterial(mat) {
  if (windMats.has(mat)) return windMats.get(mat);
  const m = mat.clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform;
    sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wpw = instanceMatrix * vec4(0.,0.,0.,1.);
      #else
        vec4 wpw = vec4(0.);
      #endif
      float hgt = max(transformed.y, 0.0);
      transformed.x += sin(uWind * 1.7 + wpw.x * 0.31 + wpw.z * 0.17) * 0.06 * hgt * hgt;
      transformed.z += cos(uWind * 1.3 + wpw.x * 0.23) * 0.03 * hgt * hgt;`);
  };
  m.customProgramCacheKey = () => 'wind';
  windMats.set(mat, m); return m;
}
// place many copies of one model; list = [{x,y,z,s,ry}]
export function instanced(group, name, list, { wind = false, shadow = true } = {}) {
  if (!list.length) return;
  const src = models[name]; src.updateMatrixWorld(true);
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  src.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const mat = wind ? (Array.isArray(o.material) ? mats.map(windMaterial) : windMaterial(o.material)) : o.material;
    const im = new THREE.InstancedMesh(o.geometry, mat, list.length);
    list.forEach((p, i) => {
      e.set(0, p.ry || 0, 0); q.setFromEuler(e);
      tmp.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.sy || p.s, p.s)).multiply(o.matrixWorld);
      im.setMatrixAt(i, tmp);
    });
    im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; group.add(im);
  });
}

// ------------------------------------------------------------------ routes
export const ROUTES = {
  dirt: { len: 170, stats: [0.6, 0.9], mood: 'golden' },
  hwy:  { len: 240, stats: [0.95, 0.2], mood: 'day' },
};
const bump = (x, c, a, w) => { const d = (x - c) / w; return Math.abs(d) < 1 ? a * 0.5 * (1 + Math.cos(Math.PI * d)) : 0; };
const ramp = (x, a, b, h) => (x > a && x < b ? (x - a) / (b - a) * h : 0);
export function routeHeight(route) {
  if (route === 'hwy') {
    return (x) => (x < 12 ? 0 : (1.8 * Math.sin((x - 12) / 24) + 0.5 * Math.sin((x - 12) / 8.1)) * Math.min(1, (x - 12) / 12))
      + bump(x, 78, 0.14, 1.1) + bump(x, 160, 0.14, 1.1);
  }
  const feats = [[20, 0.16, 1.3], [24, 0.2, 1.2], [29, 0.22, 1.5], [41, -0.2, 2.0], [50, 0.2, 1.2], [53.5, 0.2, 1.2], [57, 0.2, 1.2],
    [118, 0.2, 1.3], [122, 0.18, 1.2], [135, -0.2, 2], [142, 0.22, 1.4]];
  return (x) => {
    let h = 0;
    if (x > 10 && x < 92) h += 0.9 * Math.sin((x - 10) / 10) * Math.min(1, (x - 10) / 6) * Math.min(1, (92 - x) / 6);
    if (x > 112 && x < 160) h += 0.6 * Math.sin((x - 112) / 8) * Math.min(1, (x - 112) / 5) * Math.min(1, (160 - x) / 5);
    for (const [c, a, w] of feats) h += bump(x, c, a, w);
    h += ramp(x, 72, 78, 1.05);
    return h;
  };
}
export const RIVER = { x0: 96, x1: 110 }; // dirt route: wooden bridge
// terrain height away from the road
const ROAD = { z0: -5.8, z1: 1.8 }; export const LANE_OPP = -3.9;
function terrainAt(H, route, x, z) {
  let y = H(x);
  const back = Math.max(0, -z + ROAD.z0 - 3); // distance behind the far verge
  y += Math.min(1, back / 10) * (0.6 * Math.sin(x / 13 + 1) + 0.5 * Math.sin(x / 5.3 + z / 7) + back * 0.05);
  if (route === 'dirt' && x > RIVER.x0 - 4 && x < RIVER.x1 + 4) {
    const k = Math.min(1, (x - RIVER.x0 + 4) / 4, (RIVER.x1 + 4 - x) / 4);
    y -= 2.2 * Math.max(0, k) ** 1.5;
  }
  return y;
}

export function buildRoute(group, route, rideState) {
  const H = routeHeight(route), L = ROUTES[route].len, rng = mulberry(route === 'hwy' ? 3 : 11);
  const xA = -40, xB = L + 50;
  const anim = { sway: [], spin: [], smoke: [], traffic: [], birds: [], water: null, flags: [], tractor: null };
  // ---- ground mesh (grid over x, z)
  const zs = [-70, -45, -30, -22, -16, -12, -9, -7, -6, ROAD.z0 - 0.4, ROAD.z0, ROAD.z1, ROAD.z1 + 0.4, 3, 4, 5];
  const grass = new THREE.Color(route === 'hwy' ? 0x7cc35a : 0x8cc45a), grass2 = new THREE.Color(route === 'hwy' ? 0x6db14f : 0x9ccc5e);
  const roadC = new THREE.Color(route === 'hwy' ? 0x5c5f73 : 0xcaa06b), soil = new THREE.Color(0x9b6b43);
  const pos = [], col = [], idx = []; const c = new THREE.Color();
  const fields = route === 'dirt' ? [[12, 46, -22, -8], [126, 150, -26, -10]] : [[40, 70, -30, -12], [190, 215, -28, -12]];
  const inField = (x, z) => fields.some(([a, b, z0, z1]) => x > a && x < b && z > z0 && z < z1);
  const xs = []; for (let x = xA; x <= xB; x += 1) xs.push(x);
  for (const x of xs) for (const z of zs) {
    const onRoad = z >= ROAD.z0 && z <= ROAD.z1;
    pos.push(x, onRoad ? (route === 'dirt' && x > RIVER.x0 - 4 && x < RIVER.x1 + 4 ? terrainAt(H, route, x, -8) : terrainAt(H, route, x, 0)) - 0.0 : terrainAt(H, route, x, z) - 0.02, z);
    if (onRoad) c.copy(roadC).multiplyScalar(0.96 + 0.04 * Math.sin(x * 1.7)); else if (inField(x, z)) c.copy(soil); else c.copy(grass).lerp(grass2, 0.5 + 0.5 * Math.sin(x * 0.21 + z * 0.37));
    col.push(c.r, c.g, c.b);
  }
  const nz = zs.length;
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nz - 1; j++) { const a = i * nz + j, b = a + nz; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; group.add(ground);
  // the road itself sits on H(x) (and becomes a bridge over the river)
  {
    const p = [], ix = [], cl = []; const zz = [ROAD.z0, ROAD.z0 + 0.25, ROAD.z1 - 0.25, ROAD.z1];
    for (let x = xA; x <= xB; x += 0.5) for (const z of zz) { p.push(x, H(x) + 0.02, z); const e = z === ROAD.z0 || z === ROAD.z1; c.copy(roadC).multiplyScalar(e ? 0.9 : 1); cl.push(c.r, c.g, c.b); }
    const n = (xB - xA) / 0.5;
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); rg.setIndex(ix); rg.computeVertexNormals();
    const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); road.receiveShadow = true;
    group.add(road);
  }
  const strip = (x0, x1, z, w, color, step = 0.5, dash = 0) => { // painted lines / tyre tracks following the road
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    for (let x = x0; x < x1; x += dash ? dash * 2 : step) {
      const len = dash || step, y0 = H(x), y1 = H(x + len);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, w), mat); m.position.set(x + len / 2, (y0 + y1) / 2 + 0.035, z); m.rotation.z = Math.atan2(y1 - y0, len); m.receiveShadow = true; group.add(m);
    }
  };
  if (route === 'hwy') { strip(xA, xB, (ROAD.z0 + ROAD.z1) / 2, 0.14, 0xffffff, 0.5, 2); strip(xA, xB, ROAD.z1 - 0.35, 0.12, 0xf1f1f1, 2); strip(xA, xB, ROAD.z0 + 0.35, 0.12, 0xf1f1f1, 2); }
  else { strip(xA, RIVER.x0 - 0.5, -1.05, 0.5, 0xa77b4c, 1); strip(xA, RIVER.x0 - 0.5, 1.0, 0.5, 0xa77b4c, 1); strip(RIVER.x1 + 0.5, xB, -1.05, 0.5, 0xa77b4c, 1); strip(RIVER.x1 + 0.5, xB, 1.0, 0.5, 0xa77b4c, 1); }
  // front face of the diorama
  [[0, 0.35, 0x5a8f3c], [0.35, 1.3, 0x8b5e3c], [1.3, 2.6, 0x6f4a2f], [2.6, 7, 0x56392a]].forEach(([d0, d1, color]) => {
    const p = [], ix = [];
    xs.forEach((x) => { const y = terrainAt(H, route, x, 5); p.push(x, y - d0, 5, x, y - d1, 5); });
    for (let i = 0; i < xs.length - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gg.setIndex(ix); gg.computeVertexNormals();
    group.add(new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide })));
  });
  // ---- nature (instanced, with wind)
  const T = (x, z) => terrainAt(H, route, x, z);
  const lists = {};
  const add = (n, p) => (lists[n] = lists[n] || []).push(p);
  const treesA = ['tree_pineRoundA', 'tree_pineTallA', 'tree_cone'], treesB = ['tree_oak', 'tree_default', 'tree_fat'];
  const busy = (x) => (route === 'dirt' && x > RIVER.x0 - 5 && x < RIVER.x1 + 5);
  const forest = (x) => route === 'dirt' ? (x > 60 && x < 95) : (x > 95 && x < 150);
  for (let x = xA; x < xB; x += 1.1) {
    const dense = forest(x) ? 3 : 1;
    for (let k = 0; k < dense; k++) {
      const z = -8 - rng() * (forest(x) ? 30 : 40);
      if (inField(x, z) || (busy(x) && z > -14)) continue;
      if (rng() < (forest(x) ? 0.9 : 0.42)) { const list = forest(x) || rng() < 0.4 ? treesA : treesB; const n = list[Math.floor(rng() * 3)]; add(n, { x: x + rng(), y: T(x, z) - 0.05, z, s: 3 + rng() * 2.4, ry: rng() * 6.3 }); }
      else if (rng() < 0.3) add(rng() < 0.5 ? 'rock_largeA' : 'rock_tallA', { x, y: T(x, z) - 0.1, z, s: 2 + rng() * 2, ry: rng() * 6 });
    }
    // near verge: low flowers and grass only (never hide the truck)
    if (rng() < 0.7) { const z = ROAD.z1 + 0.6 + rng() * 2.6; add(['grass_large', 'flower_redA', 'flower_yellowA', 'flower_purpleA'][Math.floor(rng() * 4)], { x: x + rng(), y: T(x, z), z, s: 2 + rng() * 1.2, ry: rng() * 6 }); }
    if (rng() < 0.6) { const z = ROAD.z0 - 0.8 - rng() * 2.5; add(rng() < 0.5 ? 'grass_large' : 'plant_bush', { x: x + rng(), y: T(x, z), z, s: 2 + rng() * 1.5, ry: rng() * 6 }); }
  }
  // fields with crops
  for (const [a, b, z0, z1] of fields) for (let x = a + 1; x < b - 0.5; x += 1.4) for (let z = z0 + 1; z < z1 - 0.5; z += 1.6) {
    const n = route === 'dirt' && a < 60 ? (rng() < 0.75 ? 'crops_cornStageD' : 'crop_pumpkin') : rng() < 0.85 ? 'crops_cornStageD' : 'crop_pumpkin';
    add(n, { x: x + rng() * 0.3, y: T(x, z), z, s: 2.4 + rng() * 0.4, ry: rng() < 0.5 ? 0 : Math.PI });
  }
  const windy = new Set([...treesA, ...treesB, 'grass_large', 'flower_redA', 'flower_yellowA', 'flower_purpleA', 'plant_bush', 'crops_wheatStageB', 'crops_cornStageD']);
  for (const [n, list] of Object.entries(lists)) instanced(group, n, list, { wind: windy.has(n), shadow: !/grass|flower|crops/.test(n) });
  // fences along the fields and the far verge
  const fence = [];
  for (const [a, b, , z1] of fields) for (let x = a; x < b; x += 1.0) fence.push({ x, y: T(x, z1 + 0.6), z: z1 + 0.6, s: 2.1, ry: 0 });
  instanced(group, route === 'hwy' ? 'fence_simple' : 'fence_planks', fence);
  // ---- houses: start, village, destination
  const house = (n, x, z, s, ry = 0) => { const m = clone(n); m.scale.setScalar(s); m.rotation.y = ry; m.position.set(x, T(x, z), z); group.add(m);
    const b = new THREE.Box3().setFromObject(m); anim.smoke.push({ x: b.max.x - (b.max.x - b.min.x) * 0.3, y: b.max.y, z: (b.min.z + b.max.z) / 2, t: rng() * 2, parts: [] }); return m; };
  house('building-type-c', -8, -13, 7.5);
  sign(group, -2.5, T(-2.5, -6.6), -6.6, route === 'hwy' ? ['ПРОДАН', 'SOLD'] : ['ПРОДАН', 'SOLD']);
  const village = route === 'dirt' ? [[118, 'building-type-a'], [133, 'building-type-h'], [148, 'building-type-k']] : [[175, 'building-type-a'], [187, 'building-type-h'], [200, 'building-type-k'], [214, 'building-type-c']];
  for (const [x, n] of village) house(n, x, -13 - rng() * 3, 6.5 + rng());
  const home = house('building-type-f', L + 2, -13, 7.5);
  finishGate(group, L - 6, H(L - 6), anim);
  balloons(group, L - 3, T(L - 3, -7), -7.2, anim);
  // ---- route specials
  if (route === 'dirt') {
    // wooden ramp
    const rampG = new THREE.Group(); group.add(rampG);
    const plank = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
    for (let x = 72; x < 78; x += 0.5) { const y0 = H(x), y1 = H(x + 0.5); const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 3.4), plank); p.position.set(x + 0.25, (y0 + y1) / 2, 0); p.rotation.z = Math.atan2(y1 - y0, 0.5); p.castShadow = p.receiveShadow = true; rampG.add(p); }
    for (let x = 73; x <= 78; x += 1.5) for (const z of [-1.5, 1.5]) { const hh = H(x - 0.1) - H(71.9); const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, hh, 0.16), plank); post.position.set(x - 0.1, H(71.9) + hh / 2, z); rampG.add(post); }
    sign(group, 66, H(66), ROAD.z1 + 0.7, ['!'], 0xffd166);
    // river + bridge
    const water = new THREE.Mesh(new THREE.PlaneGeometry(RIVER.x1 - RIVER.x0 + 8, 90, 1, 1), new THREE.MeshStandardMaterial({ color: 0x3aa8d8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }));
    water.rotation.x = -Math.PI / 2; water.position.set((RIVER.x0 + RIVER.x1) / 2, H(RIVER.x0) - 1.6, -30); group.add(water); anim.water = water;
    const deck = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 });
    for (let x = RIVER.x0 - 4; x < RIVER.x1 + 4; x += 0.45) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 7.4), deck); p.position.set(x + 0.22, H(x) - 0.03, (ROAD.z0 + ROAD.z1) / 2); p.castShadow = p.receiveShadow = true; group.add(p); }
    for (const z of [ROAD.z0 - 0.2, ROAD.z1 + 0.2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(RIVER.x1 - RIVER.x0 + 8, 0.12, 0.12), deck); rail.position.set((RIVER.x0 + RIVER.x1) / 2, H(RIVER.x0) + 0.9, z); rail.castShadow = true; group.add(rail);
      for (let x = RIVER.x0 - 4; x <= RIVER.x1 + 4; x += 2) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), deck); p.position.set(x, H(x) + 0.45, z); p.castShadow = true; group.add(p); }
    }
    for (const x of [RIVER.x0 + 1, (RIVER.x0 + RIVER.x1) / 2, RIVER.x1 - 1]) for (const z of [ROAD.z0 + 0.3, ROAD.z1 - 0.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 3, 8), deck); p.position.set(x, H(x) - 1.6, z); group.add(p); }
    // camp by the forest
    const tent = clone('tent_detailedOpen'); tent.scale.setScalar(2.6); tent.position.set(84, T(84, -11), -11); tent.rotation.y = 0.4; group.add(tent);
    const fire = clone('campfire_logs'); fire.scale.setScalar(2.2); fire.position.set(87, T(87, -9.5), -9.5); group.add(fire);
    anim.smoke.push({ x: 87, y: T(87, -9.5) + 0.4, z: -9.5, t: 0, parts: [], fire: true });
    // a tractor working the field
    const tr = clone('tractor'); tr.scale.setScalar(CAR); tr.rotation.y = Math.PI / 2; tr.position.set(20, T(20, -15), -15); group.add(tr);
    anim.tractor = { m: tr, x: 20, dir: 1, a: 14, b: 44, z: -15, T };
    for (const x of [8, 140]) { const l = clone('log_large'); l.scale.setScalar(2.4); l.position.set(x, T(x, -6.5), -6.5); l.rotation.y = 1.3; group.add(l); }
  } else {
    // guard rail and lamp posts along the highway; wind turbines on the hills; a billboard
    const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc8, roughness: 0.4, metalness: 0.5 });
    for (let x = xA; x < xB; x += 3) { const y0 = H(x), y1 = H(x + 3);
      const r = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.22, 0.06), metal); r.position.set(x + 1.5, (y0 + y1) / 2 + 0.55, ROAD.z1 + 0.5); r.rotation.z = Math.atan2(y1 - y0, 3); r.castShadow = true; group.add(r);
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), metal); p.position.set(x, y0 + 0.3, ROAD.z1 + 0.5); group.add(p); }
    for (let x = 10; x < xB; x += 26) { const y = H(x);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), metal); pole.position.set(x, y + 3, ROAD.z0 - 0.7); pole.castShadow = true; group.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.6), metal); arm.position.set(x, y + 5.95, ROAD.z0 + 0.05); group.add(arm);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfff3c4, emissiveIntensity: 0.3 })); bulb.position.set(x, y + 5.85, ROAD.z0 + 0.75); group.add(bulb); }
    for (let i = 0; i < 6; i++) turbine(group, 20 + i * 42 + rng() * 10, -36 - rng() * 16, T, anim);
    billboard(group, 120, T(120, -9), -9, anim);
    for (const x of [78, 160]) { for (let k = -2; k <= 2; k++) cone(group, x + k * 1.6 - 5, H(x + k * 1.6 - 5), ROAD.z1 - 0.4); sign(group, x - 9, H(x - 9), ROAD.z1 + 0.7, ['!'], 0xffd166); }
  }
  // clouds and birds
  for (let i = 0; i < 16; i++) anim.spin.push({ cloud: addCloud(group, xA + i * ((xB - xA) / 16) + rng() * 8, 16 + rng() * 8, -45 - rng() * 30, 2 + rng() * 2) });
  for (let f = 0; f < 3; f++) anim.birds.push(flock(group, xA + f * 80 + rng() * 30, 14 + rng() * 6, -14 - rng() * 12, 3 + Math.floor(rng() * 3)));
  // traffic on the opposite lane
  const cars = route === 'hwy' ? ['sedan', 'taxi', 'van', 'suv', 'hatchback-sports', 'police', 'garbage-truck'] : ['sedan', 'van', 'suv', 'tractor'];
  anim.carNames = cars; anim.H = H; anim.nextCar = 0; anim.carGap = route === 'hwy' ? 3.5 : 9;
  anim.group = group; anim.rng = rng; anim.home = home; anim.T = T;
  return { H, L, anim, terrain: T };
}
function addCloud(group, x, y, z, s) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.15 });
  const c = new THREE.Group();
  [[0, 0, 1.4], [1.3, -0.2, 1.1], [-1.3, -0.3, 1], [0.5, 0.6, 1]].forEach(([dx, dy, r]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat); m.position.set(dx, dy, 0); c.add(m); });
  c.position.set(x, y, z); c.scale.setScalar(s); group.add(c); return c;
}
export { addCloud };
function sign(group, x, y, z, lines, color = 0xffffff) {
  const s = clone('sign'); s.scale.setScalar(2.2); s.position.set(x, y, z); s.rotation.y = -0.3; group.add(s);
  const b = new THREE.Box3().setFromObject(s);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.55), new THREE.MeshStandardMaterial({ map: textTexture(lines.slice(0, 1), { w: 256, h: 140, bg: '#' + new THREE.Color(color).getHexString(), font: '900 74px Nunito, sans-serif' }) }));
  t.position.set(x + 0.02, b.max.y - 0.42, z + 0.12); t.rotation.y = -0.3; group.add(t);
}
function cone(group, x, y, z) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xff7b25, roughness: 0.6 }));
  m.position.set(x, y + 0.3, z); m.castShadow = true; group.add(m);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0xffffff })); b.position.set(x, y + 0.32, z); group.add(b);
}
function turbine(group, x, z, T, anim) {
  const y = T(x, z), white = new THREE.MeshStandardMaterial({ color: 0xf8f9fb, roughness: 0.6 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 16, 10), white); tower.position.set(x, y + 8, z); tower.castShadow = true; group.add(tower);
  const hub = new THREE.Group(); hub.position.set(x, y + 16, z + 0.6); group.add(hub);
  for (let i = 0; i < 3; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.12), white); bl.position.y = 3.5; const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI * 2) / 3; arm.add(bl); hub.add(arm); }
  hub.add(new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), white));
  anim.spin.push({ obj: hub, speed: 0.8 + Math.random() * 0.5 });
}
function billboard(group, x, y, z) {
  const metal = new THREE.MeshStandardMaterial({ color: 0x3d405b, roughness: 0.6 });
  for (const dx of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 0.2), metal); p.position.set(x + dx, y + 2, z); p.castShadow = true; group.add(p); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(7, 3, 0.15), [metal, metal, metal, metal, new THREE.MeshStandardMaterial({ map: textTexture(['WOBBLY CARGO', '★ ★ ★ ★ ★'], { w: 1024, h: 440, bg: '#ff9f1c', fg: '#ffffff', font: '900 110px Nunito, sans-serif' }) }), metal]);
  board.position.set(x, y + 5, z); board.castShadow = true; group.add(board);
}
function finishGate(group, x, y, anim) {
  const pole = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  for (const z of [ROAD.z0 - 0.4, ROAD.z1 + 0.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 8), pole); p.position.set(x, y + 3, z); p.castShadow = true; group.add(p); }
  const tex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#22223b' : '#ffffff'; g.fillRect(i * 32, j * 32, 32, 32); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, ROAD.z1 - ROAD.z0 + 0.8), new THREE.MeshStandardMaterial({ map: tex }));
  banner.position.set(x, y + 5.6, (ROAD.z0 + ROAD.z1) / 2); banner.castShadow = true; group.add(banner);
  // little flags that flutter
  const cols = [0xff9f1c, 0x3a86ff, 0x06d6a0, 0xef476f, 0xffd166];
  for (let i = 0; i < 12; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 3), new THREE.MeshStandardMaterial({ color: cols[i % 5], side: THREE.DoubleSide })); f.rotation.x = Math.PI; f.position.set(x, y + 5.1, ROAD.z0 + (i + 0.5) * (ROAD.z1 - ROAD.z0) / 12); group.add(f); anim.flags.push(f); }
}
function balloons(group, x, y, z, anim) {
  const cols = [0xef476f, 0xffd166, 0x3a86ff, 0x06d6a0, 0xff9f1c];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.3 })); b.scale.y = 1.2;
    const h = 3 + i * 0.35; b.position.set(x + (i - 2) * 0.45, y + h, z + (i % 2) * 0.3); b.castShadow = true; group.add(b);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, h, 4), new THREE.MeshBasicMaterial({ color: 0x666666 })); s.position.set(x + (i - 2) * 0.2, y + h / 2, z); group.add(s);
    anim.flags.push(b); b.userData.balloon = b.position.clone();
  }
}
function flock(group, x, y, z, n) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x3d405b, side: THREE.DoubleSide, roughness: 1 });
  const birds = [];
  for (let i = 0; i < n; i++) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.1), mat); b.add(body);
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.45), mat); wl.rotation.x = -Math.PI / 2; wl.position.z = 0.22;
    const wr = wl.clone(); wr.position.z = -0.22;
    const L = new THREE.Group(); L.add(wl); const R = new THREE.Group(); R.add(wr); b.add(L, R);
    b.position.set(x - i * 0.9, y + (i % 2) * 0.4, z + i * 0.7); b.scale.setScalar(1.4); group.add(b);
    birds.push({ b, L, R, ph: i * 0.7 });
  }
  return { birds, v: 5 + Math.random() * 2 };
}

// per-frame scenery animation; t = time, cx = camera/truck x
export function animateRoute(anim, t, dt, cx, traffic = true) {
  tickWind(t);
  for (const s of anim.spin) { if (s.obj) s.obj.rotation.z -= dt * s.speed; if (s.cloud) { s.cloud.position.x += dt * 0.6; } }
  for (const f of anim.birds) for (const b of f.birds) {
    b.b.position.x += f.v * dt; const fl = Math.sin(t * 9 + b.ph) * 0.7; b.L.rotation.x = fl; b.R.rotation.x = -fl; b.b.position.y += Math.sin(t * 2 + b.ph) * dt * 0.3;
    if (b.b.position.x > cx + 70) b.b.position.x -= 120;
  }
  for (const f of anim.flags) { if (f.userData.balloon) { f.position.y = f.userData.balloon.y + Math.sin(t * 1.5 + f.userData.balloon.x) * 0.12; } else f.rotation.z = Math.sin(t * 6 + f.position.z) * 0.25; }
  if (anim.water) { anim.water.material.color.setHSL(0.55, 0.65, 0.53 + Math.sin(t * 2) * 0.02); }
  if (anim.tractor) { const tr = anim.tractor; tr.x += tr.dir * dt * 1.6; if (tr.x > tr.b || tr.x < tr.a) { tr.dir *= -1; tr.m.rotation.y = tr.dir > 0 ? Math.PI / 2 : -Math.PI / 2; } tr.m.position.set(tr.x, tr.T(tr.x, tr.z), tr.z); }
  // chimney smoke
  for (const s of anim.smoke) {
    if (Math.abs(s.x - cx) > 60) continue;
    s.t -= dt; if (s.t <= 0) { s.t = s.fire ? 0.25 : 0.5;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: s.fire ? 0xd9d9d9 : 0xf2f2f2, transparent: true, opacity: 0.5, depthWrite: false }));
      m.position.set(s.x, s.y, s.z); m.scale.setScalar(0.6); anim.group.add(m); s.parts.push({ m, life: 3 }); }
    for (let i = s.parts.length - 1; i >= 0; i--) { const p = s.parts[i]; p.life -= dt; p.m.position.y += dt * 0.9; p.m.position.x += dt * 0.5; p.m.scale.setScalar(0.6 + (3 - p.life) * 0.5); p.m.material.opacity = Math.max(0, p.life / 3 * 0.45); if (p.life <= 0) { anim.group.remove(p.m); s.parts.splice(i, 1); } }
  }
  // traffic: spawn ahead, drive towards us on the opposite lane
  anim.nextCar -= dt;
  if (traffic && anim.nextCar <= 0 && anim.traffic.length < 4) {
    anim.nextCar = anim.carGap + anim.rng() * anim.carGap;
    const n = anim.carNames[Math.floor(anim.rng() * anim.carNames.length)];
    const m = clone(n); m.scale.setScalar(CAR); m.rotation.y = -Math.PI / 2; anim.group.add(m);
    const wheels = []; m.traverse((o) => { if (/^wheel-/.test(o.name)) wheels.push(o); });
    anim.traffic.push({ m, x: cx + 55, v: n === 'tractor' ? 3 : n === 'garbage-truck' ? 6 : 8 + anim.rng() * 4, wheels, honked: false });
  }
  for (let i = anim.traffic.length - 1; i >= 0; i--) {
    const c = anim.traffic[i]; c.x -= c.v * dt;
    const y0 = anim.H(c.x - 1.3), y1 = anim.H(c.x + 1.3);
    c.m.position.set(c.x, (y0 + y1) / 2, LANE_OPP); c.m.rotation.z = Math.atan2(y1 - y0, 2.6) * -1; c.m.rotation.set(0, -Math.PI / 2, 0); c.m.rotateX(-Math.atan2(y1 - y0, 2.6));
    c.wheels.forEach((w) => { w.rotation.x += c.v * dt / 0.6; });
    if (!c.honked && c.x < cx + 6) { c.honked = true; sfx.passBy(); }
    if (c.x < cx - 45) { anim.group.remove(c.m); anim.traffic.splice(i, 1); }
  }
  if (Math.random() < dt * 0.25) sfx.bird();
}
export { ROAD };
