// Wobbly Cargo — playable prototype. Three.js + cannon-es, CC0 models by Kenney (kenney.nl).
import * as THREE from 'three';
import { GLTFLoader } from '../lib/addons/loaders/GLTFLoader.js';
import * as CANNON from '../lib/cannon-es.js';

// ------------------------------------------------------------------ constants
const S = 0.25;                // grid cell, metres
const FURN = 2.0;              // one real-world scale for every furniture model
const G = 12;                  // gravity
const STEP = 1 / 120;
const lang = (navigator.language || 'en').startsWith('ru') ? 'ru' : 'en';
const TX = {
  ru: {
    title: 'Wobbly Cargo', order: 'Заказ №1 · переезд в деревню', orderSub: 'Довези как можно больше целым. Всё не влезет — выбирай, что брать.',
    items: 'Вещи', truck: 'Грузовик', route: 'Маршрут', load: 'Грузить →', speed: 'Скорость', soft: 'Мягкость', space: 'Место',
    length: 'Длина', rough: 'Ухабы', fragile: 'хрупкое', heavy: 'тяжёлое',
    packHint: 'Тащи вещи снизу в кузов. Нажми на вещь в кузове, чтобы повернуть.', strap: 'Ремень', foam: 'Пенопласт', back: 'Назад', go: 'Поехали!',
    loaded: 'В кузове', strapHint: 'Нажми на вещь в кузове, чтобы пристегнуть', foamHint: 'Нажми на вещь, чтобы обложить пенопластом',
    cargo: 'Груз', skip: 'Быстрее ▶▶', delivered: 'Доставлено!', resTitle: 'Итог доставки', intact: 'цел', broken: 'разбито', lost: 'выпало', left: 'не взяли',
    bonus: 'Бонус за время', total: 'Очки', repack: 'Перепаковать', change: 'Другой грузовик', best: 'Рекорд',
    pickup: 'Пикап', pickupD: 'Быстрый, жёсткая подвеска, открытый кузов', box: 'Фургон', boxD: 'Много места и стенки, но медленный и раскачивается',
    hwy: 'Шоссе', hwyD: 'Длинное, но ровное', dirt: 'Просёлок', dirtD: 'Короткий, кочки и трамплин',
  },
  en: {
    title: 'Wobbly Cargo', order: 'Order #1 · moving to the village', orderSub: 'Deliver as much as you can in one piece. Not everything fits, so choose.',
    items: 'Items', truck: 'Truck', route: 'Route', load: 'Load up →', speed: 'Speed', soft: 'Softness', space: 'Space',
    length: 'Length', rough: 'Bumps', fragile: 'fragile', heavy: 'heavy',
    packHint: 'Drag items from below into the truck bed. Tap an item in the bed to rotate it.', strap: 'Strap', foam: 'Foam', back: 'Back', go: 'Drive!',
    loaded: 'Loaded', strapHint: 'Tap an item in the bed to strap it down', foamHint: 'Tap an item to wrap it in foam',
    cargo: 'Cargo', skip: 'Faster ▶▶', delivered: 'Delivered!', resTitle: 'Delivery report', intact: 'intact', broken: 'broken', lost: 'fell out', left: 'left behind',
    bonus: 'Time bonus', total: 'Score', repack: 'Repack', change: 'Change truck', best: 'Best',
    pickup: 'Pickup', pickupD: 'Fast, stiff suspension, open bed', box: 'Box truck', boxD: 'Lots of room and walls, but slow and wobbly',
    hwy: 'Highway', hwyD: 'Long but smooth', dirt: 'Dirt road', dirtD: 'Short, bumps and a jump',
  },
}[lang];

// item catalogue: footprint (w×h cells), physics mass, value, fragility (impact speed that breaks it)
const ITEMS = {
  sofa:   { model: 'loungeSofa', mass: 6, value: 70, name: { ru: 'Диван', en: 'Sofa' } },
  tv:     { model: 'televisionModern', mass: 2.5, value: 150, fragile: 3.4, name: { ru: 'Телевизор', en: 'TV' } },
  fridge: { model: 'kitchenFridge', mass: 16, value: 90, heavy: true, name: { ru: 'Холодильник', en: 'Fridge' } },
  lamp:   { model: 'lampRoundFloor', mass: 1.2, value: 60, fragile: 2.8, name: { ru: 'Торшер', en: 'Floor lamp' } },
  plant:  { model: 'pottedPlant', mass: 2, value: 50, fragile: 3.0, name: { ru: 'Фикус', en: 'Ficus' } },
  washer: { model: 'washer', mass: 14, value: 80, heavy: true, name: { ru: 'Стиралка', en: 'Washer' } },
  bear:   { model: 'bear', mass: 0.4, value: 30, bouncy: true, name: { ru: 'Мишка', en: 'Teddy' } },
  box:    { model: 'cardboardBoxClosed', mass: 2, value: 20, name: { ru: 'Коробка', en: 'Box' } },
  radio:  { model: 'radio', mass: 1, value: 45, fragile: 3.2, name: { ru: 'Радио', en: 'Radio' } },
  aqua:   { model: null, mass: 5, value: 120, fragile: 3.0, name: { ru: 'Аквариум', en: 'Aquarium' } },
};
const ORDER = ['sofa', 'tv', 'fridge', 'lamp', 'plant', 'washer', 'bear', 'box', 'box', 'radio', 'aqua'];

const TRUCKS = {
  pickup: { model: 'truck', scale: 2, cols: 8, rows: 8, bedX0: -2.62, floor: 1.1, rearWall: 0.5, frontX: -0.6, roof: null,
            wheels: [-1.52, 1.72], R: 0.6, k: 110, d: 11, vmax: 11, stats: [0.9, 0.35, 0.5] },
  box:    { model: 'delivery', scale: 2, cols: 12, rows: 9, bedX0: -3.08, floor: 0.72, rearWall: 2.4, frontX: -0.06, roof: 3.12,
            wheels: [-1.22, 2.02], R: 0.6, k: 75, d: 7, vmax: 7.5, stats: [0.5, 0.8, 0.95] },
};
const ROUTES = {
  hwy:  { len: 230, stats: [0.95, 0.2] },
  dirt: { len: 140, stats: [0.55, 0.9] },
};

// ------------------------------------------------------------------ sound
let actx = null;
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (actx.state === 'suspended') actx.resume(); return actx; }
function tone(f0, f1, dur, type = 'sine', vol = 0.1, delay = 0) {
  const a = audio(); if (!a) return; const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol = 0.2, freq = 1200) {
  const a = audio(); if (!a) return;
  const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; src.buffer = b; src.connect(f).connect(g).connect(a.destination); src.start();
}
const sfx = {
  pick: () => tone(500, 750, 0.07, 'triangle', 0.08),
  drop: () => { tone(260, 140, 0.12, 'sine', 0.15); noise(0.06, 0.08, 400); },
  bad: () => tone(170, 120, 0.12, 'square', 0.04),
  rotate: () => tone(600, 900, 0.06, 'sine', 0.07),
  strap: () => { noise(0.18, 0.12, 2500); tone(300, 500, 0.1, 'triangle', 0.06, 0.12); },
  thud: (v) => { tone(120, 60, 0.12, 'sine', Math.min(0.25, 0.04 * v)); },
  crash: () => { noise(0.45, 0.35, 3000); noise(0.3, 0.25, 6000); tone(900, 300, 0.2, 'triangle', 0.06); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.12)),
  horn: () => { tone(330, 330, 0.25, 'square', 0.05); tone(415, 415, 0.25, 'square', 0.04); },
};
let engine = null;
function engineStart() {
  const a = audio(); if (!a || engine) return;
  const o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 45; o2.frequency.value = 22.5; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0.035;
  o.connect(f); o2.connect(f); f.connect(g).connect(a.destination); o.start(); o2.start(); engine = { o, o2, g };
}
function engineSet(v) { if (engine) { engine.o.frequency.value = 40 + v * 5; engine.o2.frequency.value = 20 + v * 2.5; } }
function engineStop() { if (engine) { engine.g.gain.value = 0.0001; engine.o.stop(); engine.o2.stop(); engine = null; } }

// ------------------------------------------------------------------ renderer & scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 400);
scene.fog = new THREE.Fog(0xbfe3f5, 45, 140);

// sky dome with a soft gradient
{
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5fb6ea) }, bottom: { value: new THREE.Color(0xe6f6ff) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = normalize(vP - cameraPosition).y; gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.05, 0.45, h)), 1.); }',
  });
  const sky = new THREE.Mesh(geo, mat); sky.name = 'sky'; sky.frustumCulled = false; scene.add(sky);
  scene.userData.sky = sky;
}
const hemi = new THREE.HemisphereLight(0xdff2ff, 0x7a9a55, 1.5); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 60 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
scene.add(sun, sun.target);
function sunFollow(x, y) { sun.position.set(x - 8, y + 18, 14); sun.target.position.set(x, y, 0); }

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ models
const models = {};
async function loadModels() {
  const loader = new GLTFLoader();
  const names = new Set(['truck', 'delivery', ...Object.values(ITEMS).map((i) => i.model).filter(Boolean),
    'tree_pineRoundA', 'tree_oak', 'tree_default', 'tree_pineTallA', 'rock_largeA', 'rock_smallA', 'plant_bushLarge', 'plant_bush', 'flower_redA', 'grass_large']);
  // all models come in one file: glTF JSON + base64 binary per model, rebuilt into GLB in memory (no data: URLs, no extra requests)
  const res = await fetch('models/bundle.json');
  if (!res.ok) throw new Error('models/bundle.json: HTTP ' + res.status);
  const bundle = await res.json();
  const toGLB = (entry) => {
    const enc = new TextEncoder();
    let js = enc.encode(JSON.stringify(entry.gltf)); const jpad = (4 - (js.length % 4)) % 4;
    const bin = Uint8Array.from(atob(entry.bin), (c) => c.charCodeAt(0)); const bpad = (4 - (bin.length % 4)) % 4;
    const total = 12 + 8 + js.length + jpad + 8 + bin.length + bpad;
    const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length + jpad, true); dv.setUint32(16, 0x4e4f534a, true); u8.set(js, 20); u8.fill(0x20, 20 + js.length, 20 + js.length + jpad);
    const o = 20 + js.length + jpad; dv.setUint32(o, bin.length + bpad, true); dv.setUint32(o + 4, 0x004e4942, true); u8.set(bin, o + 8);
    return out;
  };
  await Promise.all([...names].map(async (n) => {
    if (!bundle[n]) throw new Error('model missing: ' + n);
    const g = await loader.parseAsync(toGLB(bundle[n]), '');
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n] = g.scene;
  }));
}
const clone = (n) => models[n].clone(true);
function computeFootprints() {
  for (const [k, def] of Object.entries(ITEMS)) {
    const g = def.model ? fitted(def.model, FURN) : makeAquarium(1.0, 0.6);
    def.size = g.userData.size.clone();
    def.w = Math.max(1, Math.ceil((def.size.x - 0.03) / S)); def.h = Math.max(1, Math.ceil((def.size.y - 0.03) / S));
  }
}

// a model wrapped and scaled (uniformly, real-world) so its bounding box is centred on the origin
function fitted(name, k) {
  const m = clone(name);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  m.position.set(-c.x * k, -c.y * k, -c.z * k); m.scale.setScalar(k);
  const g = new THREE.Group(); g.add(m);
  g.userData.size = new THREE.Vector3(size.x * k, size.y * k, size.z * k);
  return g;
}

function makeAquarium(w, h) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), new THREE.MeshPhysicalMaterial({ color: 0xcfefff, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0, depthWrite: false }));
  const water = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, h * 0.7, 0.44), new THREE.MeshStandardMaterial({ color: 0x2fa6de, transparent: true, opacity: 0.7, roughness: 0.2 }));
  water.position.y = -h * 0.12;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.05, 0.53), new THREE.MeshStandardMaterial({ color: 0x22223b }));
  rim.position.y = h / 2; const base = rim.clone(); base.position.y = -h / 2;
  const sand = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.06, 0.44), new THREE.MeshStandardMaterial({ color: 0xf2d49b }));
  sand.position.y = -h / 2 + 0.05;
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xff7f11, roughness: 0.4 });
  const fish = []; for (let i = 0; i < 2; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), fishMat); f.rotation.z = Math.PI / 2;
    f.position.set((i - 0.5) * 0.3, -0.03 + i * 0.05, 0.05); g.add(f); fish.push(f);
  }
  const weed = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0x3a9d5d }));
  weed.position.set(w * 0.33, -h / 2 + 0.17, 0);
  [glass, water, rim, base, sand, weed].forEach((m) => { m.castShadow = m !== glass && m !== water; m.receiveShadow = true; g.add(m); });
  g.userData.size = new THREE.Vector3(w, h, 0.5); g.userData.fish = fish; g.userData.water = water;
  return g;
}

// ------------------------------------------------------------------ item meshes
let itemSeq = 0;
function createItem(type) {
  const def = ITEMS[type];
  const it = { id: ++itemSeq, type, def, rot: false, cell: null, strap: false, foam: false, state: 'tray' };
  it.mesh = new THREE.Group();
  const inner = def.model ? fitted(def.model, FURN) : makeAquarium(1.0, 0.6);
  it.inner = inner; it.mesh.add(inner);
  it.size = inner.userData.size.clone();
  it.mesh.userData.item = it;
  // foam + strap decorations
  it.foamMesh = new THREE.Mesh(new THREE.BoxGeometry(it.size.x + 0.06, it.size.y + 0.06, it.size.z + 0.08),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 1 }));
  it.foamMesh.visible = false; it.mesh.add(it.foamMesh);
  const strapMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.6 });
  it.strapMesh = new THREE.Group();
  [-it.size.z / 2 + 0.05, it.size.z / 2 - 0.05].forEach((z) => {
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, it.size.y + 0.08, 0.04), strapMat); s1.position.z = z;
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, it.size.z), strapMat); s2.position.y = it.size.y / 2 + 0.04;
    it.strapMesh.add(s1); if (z > 0) it.strapMesh.add(s2);
  });
  it.strapMesh.visible = false; it.mesh.add(it.strapMesh);
  it.mesh.traverse((o) => { if (o.isMesh && o !== it.foamMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return it;
}
// ------------------------------------------------------------------ truck
function createTruck(kind) {
  const def = TRUCKS[kind];
  const root = new THREE.Group();
  const m = clone(def.model); m.rotation.y = -Math.PI / 2; m.scale.setScalar(def.scale); root.add(m);
  const wheels = [];
  m.traverse((o) => {
    if (/^wheel_/.test(o.name)) wheels.push({ node: o, back: /back/.test(o.name), y0: o.position.y });
    if (o.isMesh && o.parent && !/^wheel_/.test(o.parent.name) && !/^wheel_/.test(o.name)) {
      // cut-away: remove the near wall of the cargo box so the load is visible
      o.material = o.material.clone();
      o.material.side = THREE.DoubleSide;
      o.material.clippingPlanes = truckClip;
      o.material.clipIntersection = true;
    }
  });
  // interior floor & back panel to read as a diorama
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 });
  const len = def.frontX - def.bedX0;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 1.3), floorMat);
  floor.position.set(def.bedX0 + len / 2 - 0.05, def.floor - 0.04, 0); floor.receiveShadow = true; root.add(floor);
  for (let i = 0; i <= def.cols; i++) { // floor planks
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.085, 1.3), new THREE.MeshStandardMaterial({ color: 0x6d4c41 }));
    p.position.set(def.bedX0 + i * S, def.floor - 0.04, 0); root.add(p);
  }
  {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(len, (def.roof || def.floor + 0.5) - def.floor), new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 1 }));
    back.position.set(def.bedX0 + len / 2 - 0.05, ((def.roof || def.floor + 0.5) + def.floor) / 2, -0.62); back.receiveShadow = true; root.add(back);
    const hh = (def.roof || def.floor + 0.5) - def.floor;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.26, hh), new THREE.MeshStandardMaterial({ color: 0xd6dae0, roughness: 1, side: THREE.DoubleSide }));
    front.rotation.y = -Math.PI / 2; front.position.set(def.frontX - 0.01, def.floor + hh / 2, 0); root.add(front);
    if (def.roof) { const ceil = new THREE.Mesh(new THREE.PlaneGeometry(def.frontX - def.bedX0, 1.26), new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 1, side: THREE.DoubleSide }));
      ceil.rotation.x = Math.PI / 2; ceil.position.set((def.frontX + def.bedX0) / 2, def.roof - 0.01, 0); root.add(ceil);
      const lamp = new THREE.PointLight(0xfff1d6, 6, 6, 1.2); lamp.position.set((def.frontX + def.bedX0) / 2, def.roof - 0.3, 0.6); root.add(lamp); }
  }
  return { kind, def, root, model: m, wheels };
}
const truckClip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.3), new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
function updateTruckClip(truck) {
  // cut-away of the near side of the cargo area: clipped where z > 0.3 AND x < frontX AND y > floor (truck frame)
  const a = truck.root.rotation.z, c = Math.cos(a), s = Math.sin(a);
  const p = new THREE.Vector3(truck.def.frontX - 0.02, truck.def.floor + 0.12, 0).applyMatrix4(truck.root.matrixWorld);
  truckClip[1].normal.set(c, s, 0); truckClip[1].constant = -truckClip[1].normal.dot(p);
  truckClip[2].normal.set(s, -c, 0); truckClip[2].constant = -truckClip[2].normal.dot(p);
}

// ------------------------------------------------------------------ world decor
function addCloud(group, x, y, z, s) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const c = new THREE.Group();
  [[0, 0, 1.4], [1.3, -0.2, 1.1], [-1.3, -0.3, 1], [0.5, 0.6, 1]].forEach(([dx, dy, r]) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat); m.position.set(dx, dy, 0); c.add(m);
  });
  c.position.set(x, y, z); c.scale.setScalar(s); group.add(c); return c;
}
function scatterNature(group, x0, x1, heightAt, rng, density = 1) {
  const trees = ['tree_pineRoundA', 'tree_oak', 'tree_default', 'tree_pineTallA'];
  for (let x = x0; x < x1; x += 2.2 / density) {
    const z = -6 - rng() * 16;
    const n = rng() < 0.7 ? trees[Math.floor(rng() * trees.length)] : ['rock_largeA', 'plant_bushLarge', 'plant_bush'][Math.floor(rng() * 3)];
    const m = clone(n); const sc = n.startsWith('tree') ? 3.2 + rng() * 2 : 2.2 + rng();
    m.scale.setScalar(sc); m.rotation.y = rng() * Math.PI * 2;
    m.position.set(x + rng() * 1.5, heightAt(x) - 0.05, z); group.add(m);
    if (rng() < 0.5) { const f = clone(rng() < 0.5 ? 'flower_redA' : 'grass_large'); f.scale.setScalar(2.5); f.position.set(x + rng() * 2, heightAt(x), -1.8 - rng() * 1.2); group.add(f); }
  }
}
function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// diorama ground: grass top, road strip, layered earth on the front face
function buildGround(group, xs, heightAt, roadColor) {
  const n = xs.length;
  const zs = [-40, -1.6, -1.35, 1.35, 1.6, 3.2];
  const cols = [0x7cc35a, 0x7cc35a, roadColor, roadColor, 0x7cc35a, 0x7cc35a];
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) for (let j = 0; j < zs.length; j++) {
    const z = zs[j], y = heightAt(xs[i]) - (j === 2 || j === 3 ? 0 : 0.02) + (j === 0 ? -0.3 : 0);
    pos.push(xs[i], y, z); c.set(cols[j]); if (j === 0) c.multiplyScalar(0.92); col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const a = i * zs.length + j, b = a + zs.length;
    if (j === 1 || j === 3) { // road edge: duplicate colour band handled by vertex colours
    }
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const top = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false }));
  top.receiveShadow = true; group.add(top);
  // front face strata
  const layers = [[0, 0.35, 0x5a8f3c], [0.35, 1.3, 0x8b5e3c], [1.3, 2.6, 0x6f4a2f], [2.6, 6, 0x56392a]];
  layers.forEach(([d0, d1, color]) => {
    const p = [], ix = [];
    for (let i = 0; i < n; i++) { const y = heightAt(xs[i]); p.push(xs[i], y - d0, 3.2, xs[i], y - d1, 3.2); }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gg.setIndex(ix); gg.computeVertexNormals();
    group.add(new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide })));
  });
  // dashed centre line for asphalt
  if (roadColor === 0x5c5f73) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    for (let x = xs[0]; x < xs[n - 1]; x += 4) {
      const y0 = heightAt(x), y1 = heightAt(x + 1.8);
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.12), mat);
      m.position.set(x + 0.9, (y0 + y1) / 2 + 0.01, 0); m.rotation.z = Math.atan2(y1 - y0, 1.8); m.receiveShadow = true; group.add(m);
    }
  }
}

// ------------------------------------------------------------------ road profiles
function routeHeight(route) {
  if (route === 'hwy') {
    return (x) => (x < 12 ? 0 : 1.6 * Math.sin((x - 12) / 22) * Math.min(1, (x - 12) / 10) + 0.5 * Math.sin((x - 12) / 7.3) * Math.min(1, (x - 12) / 10)
      + bump(x, 60, 0.12, 1.2) + bump(x, 140, 0.12, 1.2));
  }
  const feats = [[18, 0.16, 1.4], [24, 0.18, 1.3], [30, 0.22, 1.6], [44, -0.2, 2.2], [55, 0.2, 1.3], [58.5, 0.2, 1.3], [62, 0.2, 1.3], [92, 0.22, 1.4], [104, -0.22, 2], [112, 0.2, 1.3], [116, 0.2, 1.3]];
  return (x) => {
    let h = x < 10 ? 0 : 0.7 * Math.sin((x - 10) / 9) * Math.min(1, (x - 10) / 6);
    for (const [c, a, w] of feats) h += bump(x, c, a, w);
    // ramp + landing
    if (x > 70 && x < 76) h += (x - 70) / 6 * 1.0;
    else if (x >= 76 && x < 77) h += 1.0 * (1 - (x - 76) / 1.0);
    return h;
  };
}
function bump(x, c, a, w) { const d = (x - c) / w; return Math.abs(d) < 1 ? a * 0.5 * (1 + Math.cos(Math.PI * d)) : 0; }

// ------------------------------------------------------------------ UI helpers
const ui = document.getElementById('ui');
const floaters = document.getElementById('floaters');
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
function floater(text, color, worldPos) {
  const v = worldPos.clone().project(camera);
  const f = el(`<div class="floater" style="color:${color};left:${(v.x * 0.5 + 0.5) * innerWidth}px;top:${(-v.y * 0.5 + 0.5) * innerHeight}px">${text}</div>`);
  floaters.appendChild(f); setTimeout(() => f.remove(), 1200);
}
const money = (v) => `$${v}`;
let best = 0; try { best = +localStorage.getItem('wobbly-best') || 0; } catch (e) { /* no storage */ }

// ------------------------------------------------------------------ game state
const game = {
  stage: 'order', truckKind: 'pickup', route: 'dirt', items: [], layout: null, boosters: { strap: 2, foam: 2 }, mode: null,
};
window.__game = game; game.cam = camera; game.THREE = THREE;

let pack = null;   // packing-stage objects
let ride = null;   // ride-stage objects

// ================================================================== ORDER SCREEN
function showOrder() {
  game.stage = 'order';
  clearUI();
  const chips = ORDER.map((t) => { const d = ITEMS[t]; return `<span class="chip">${d.name[lang]} <b>${money(d.value)}</b>${d.fragile ? `<span class="tag">${TX.fragile}</span>` : ''}${d.heavy ? `<span class="tag heavy">${TX.heavy}</span>` : ''}</span>`; }).join('');
  const bars = (labels, vals) => labels.map((l, i) => `<div class="stat"><span>${l}</span><div class="bar"><i style="width:${vals[i] * 100}%"></i></div></div>`).join('');
  const truckCard = (k, name, d) => `<button class="card ${game.truckKind === k ? 'sel' : ''}" data-truck="${k}"><div class="t">${name}</div><div class="d">${d}</div>${bars([TX.speed, TX.soft, TX.space], TRUCKS[k].stats)}</button>`;
  const routeCard = (k, name, d) => `<button class="card ${game.route === k ? 'sel' : ''}" data-route="${k}"><div class="t">${name}</div><div class="d">${d}</div>${bars([TX.length, TX.rough], ROUTES[k].stats)}</button>`;
  const o = el(`<div id="order"><div class="panel">
    <h1>${TX.title}</h1><p class="sub">${TX.order}. ${TX.orderSub}</p>
    <h2>${TX.items}</h2><div class="chips">${chips}</div>
    <h2>${TX.truck}</h2><div class="cards">${truckCard('pickup', TX.pickup, TX.pickupD)}${truckCard('box', TX.box, TX.boxD)}</div>
    <h2>${TX.route}</h2><div class="cards">${routeCard('dirt', TX.dirt, TX.dirtD)}${routeCard('hwy', TX.hwy, TX.hwyD)}</div>
    <div class="row">${best ? `<span class="sub">${TX.best}: ${best}</span>` : ''}<button class="btn" style="--c:var(--accent)" id="toPack">${TX.load}</button></div>
  </div></div>`);
  ui.appendChild(o);
  o.querySelectorAll('[data-truck]').forEach((b) => b.onclick = () => { if (game.truckKind !== b.dataset.truck) { game.truckKind = b.dataset.truck; game.layout = null; } sfx.pick(); showOrder(); });
  o.querySelectorAll('[data-route]').forEach((b) => b.onclick = () => { game.route = b.dataset.route; sfx.pick(); showOrder(); });
  o.querySelector('#toPack').onclick = () => { audio(); startPack(); };
  if (!pack) buildShowroom();
}
function clearUI() { ui.innerHTML = ''; }

// a pretty backdrop behind the order screen (and the packing yard)
function buildShowroom() {
  disposeStage();
  pack = { group: new THREE.Group() };
  scene.add(pack.group);
  const flat = () => 0;
  const xs = []; for (let x = -40; x <= 40; x += 1) xs.push(x);
  buildGround(pack.group, xs, flat, 0xcfc6b4);
  scatterNature(pack.group, -38, 38, flat, mulberry(7), 0.8);
  addCloud(pack.group, -12, 12, -30, 2.2); addCloud(pack.group, 10, 14, -36, 2.8); addCloud(pack.group, 25, 11, -28, 1.8);
  sunFollow(-3, 0);
  camera.position.set(-3.2, 4.2, 15); camera.lookAt(-3.2, 1.3, 0);
  pack.camTarget = { pos: camera.position.clone(), look: new THREE.Vector3(-3.2, 1.3, 0) };
}

function disposeStage() {
  for (const st of [pack, ride]) if (st && st.group) { scene.remove(st.group); }
  if (ride && ride.truck) scene.remove(ride.truck.root);
  if (pack && pack.truck) scene.remove(pack.truck.root);
  pack = null; ride = null;
}

// ================================================================== PACKING
const thumbs = {};
function makeThumbs() {
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  r.setSize(160, 128); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(-2, 4, 5); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 160 / 128, 0.05, 50);
  for (const [k, def] of Object.entries(ITEMS)) {
    const g = def.model ? fitted(def.model, FURN) : makeAquarium(1.0, 0.6);
    g.rotation.y = -0.45; sc.add(g);
    const sz = def.size, rad = Math.max(sz.x, sz.y) * 0.62 + 0.1;
    cam.position.set(-rad * 0.35, rad * 0.35, rad * 3.4); cam.lookAt(0, 0, 0);
    r.render(sc, cam); thumbs[k] = r.domElement.toDataURL('image/png'); sc.remove(g);
  }
  r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
}

// frame the cargo bed between the top bar and the item tray, seen from a low 3/4 angle
function bedFrame(def) {
  const x0 = def.bedX0 - 0.15, x1 = def.bedX0 + def.cols * S + 0.15, y0 = def.floor - 0.35, y1 = def.floor + def.rows * S + 0.1;
  const corners = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [-0.8, 0.8]) corners.push(new THREE.Vector3(x, y, z));
  const topEl = document.querySelector('.top'), trayEl = document.getElementById('tray');
  const yTop = (topEl ? topEl.getBoundingClientRect().bottom : 70) + 14, yBot = (trayEl ? trayEl.getBoundingClientRect().top : innerHeight - 150) - 10;
  const H = innerHeight, W = innerWidth;
  const dir = new THREE.Vector3(-0.38, 0.42, 1).normalize();
  const look = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const cam = camera.clone(); let dist = 6;
  for (let k = 0; k < 40; k++) {
    cam.position.copy(look).addScaledVector(dir, dist); cam.lookAt(look); cam.updateMatrixWorld(true);
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const c of corners) { const v = c.clone().project(cam); const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H; minx = Math.min(minx, sx); maxx = Math.max(maxx, sx); miny = Math.min(miny, sy); maxy = Math.max(maxy, sy); }
    const fit = Math.max((maxx - minx) / (W * 0.9), (maxy - miny) / Math.max(120, yBot - yTop));
    dist *= 1 + (fit - 1) * 0.7;
    const dy = (miny + maxy) / 2 - (yTop + yBot) / 2, dx = (minx + maxx) / 2 - W / 2;
    const wpp = 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / H; // world units per pixel at the target
    look.y -= dy * wpp * 0.8; look.x += dx * wpp * 0.8;
  }
  return { pos: look.clone().addScaledVector(dir, dist), look };
}
window.addEventListener('resize', () => { if (game.stage === 'pack' && pack && pack.truck) pack.camTarget = bedFrame(pack.truck.def); });

function startPack() {
  game.stage = 'pack';
  clearUI();
  if (!pack || !pack.group) buildShowroom();
  if (pack.truck) scene.remove(pack.truck.root);
  if (pack.items) pack.items.forEach((it) => pack.group.remove(it.mesh));
  if (pack.gridGroup) pack.group.remove(pack.gridGroup);
  game.boosters = { strap: 2, foam: 2 };
  const truck = createTruck(game.truckKind); pack.truck = truck;
  truck.root.position.set(0, 0, 0); scene.add(truck.root); truck.root.updateMatrixWorld(true); updateTruckClip(truck);
  const def = truck.def;
  pack.cols = def.cols; pack.rows = def.rows;
  pack.grid = Array.from({ length: def.rows }, () => Array(def.cols).fill(0));
  pack.items = ORDER.map(createItem);
  pack.items.forEach((it) => { it.mesh.visible = false; pack.group.add(it.mesh); });
  const prev = game.layout;
  pack.items.forEach((it, i) => {
    const p = prev && prev[i];
    if (p && p.cell) { it.rot = p.rot; applyRot(it); if (canPlace(it, p.cell[0], p.cell[1])) { placeAt(it, p.cell[0], p.cell[1]); it.strap = p.strap && useBooster('strap'); it.foam = p.foam && useBooster('foam'); return; } it.rot = false; applyRot(it); }
  });
  relayout(false);
  refreshDecor();
  // grid overlay: faint 25 cm lines, brighter every metre
  pack.gridGroup = new THREE.Group(); pack.group.add(pack.gridGroup);
  const x0 = def.bedX0, y0 = def.floor, z = 0.64;
  const lines = (step, opacity) => {
    const pts = [];
    for (let i = 0; i <= def.cols; i += step) pts.push(x0 + i * S, y0, z, x0 + i * S, y0 + def.rows * S, z);
    for (let j = 0; j <= def.rows; j += step) pts.push(x0, y0 + j * S, z, x0 + def.cols * S, y0 + j * S, z);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    pack.gridGroup.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity })));
  };
  lines(1, 0.16); lines(4, 0.5);
  pack.ghost = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x06d6a0, transparent: true, opacity: 0.35, depthWrite: false }));
  pack.ghost.visible = false; pack.gridGroup.add(pack.ghost);

  const top = el(`<div class="top panel">
      <div class="grow" id="phint">${TX.packHint}</div>
      <span class="val" id="pval"></span>
      <button class="btn" style="--c:#ff4d6d" id="bStrap"></button>
      <button class="btn" style="--c:#8d99ae" id="bFoam"></button>
      <button class="btn" style="--c:#6c757d" id="bBack">${TX.back}</button>
      <button class="btn" style="--c:var(--good)" id="bGo">${TX.go}</button></div>`);
  ui.appendChild(top);
  ui.appendChild(el('<div id="tray" class="panel"></div>'));
  top.querySelector('#bStrap').onclick = () => setMode(game.mode === 'strap' ? null : 'strap');
  top.querySelector('#bFoam').onclick = () => setMode(game.mode === 'foam' ? null : 'foam');
  top.querySelector('#bBack').onclick = () => { saveLayout(); showOrder(); };
  top.querySelector('#bGo').onclick = () => { saveLayout(); startRide(); };
  setMode(null);
  renderTray();
  updatePackHud();
  pack.camTarget = bedFrame(def);
}
function renderTray() {
  const tray = document.getElementById('tray'); if (!tray) return;
  const free = pack.items.filter((it) => !it.cell);
  tray.innerHTML = free.length ? '' : `<div class="empty">✓</div>`;
  for (const it of free) {
    const d = it.def;
    const c = el(`<div class="icard" data-id="${it.id}">${thumbs[it.type] ? `<img src="${thumbs[it.type]}" alt="">` : ''}
      <div class="nm">${d.name[lang]}</div><div class="pr">${money(d.value)}${d.fragile ? '<span class="tag">!</span>' : ''}${d.heavy ? '<span class="tag heavy">kg</span>' : ''}</div></div>`);
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault(); audio();
      if (game.mode) setMode(null);
      it.rot = false; applyRot(it);
      const p = pointerWorld(e);
      it.mesh.visible = true; it.mesh.position.set(p.x, p.y, 0.35);
      drag = { it, off: new THREE.Vector3(0, -0.1, 0), start: p.clone(), moved: true, wasCell: null, fromTray: true };
      c.classList.add('lifted');
      sfx.pick(); dragMove(e);
    });
    tray.appendChild(c);
  }
}
function useBooster(k) { if (game.boosters[k] > 0) { game.boosters[k]--; return true; } return false; }
function setMode(m) {
  game.mode = m;
  const bs = document.getElementById('bStrap'), bf = document.getElementById('bFoam');
  if (!bs) return;
  bs.textContent = `${TX.strap} ×${game.boosters.strap}`; bf.textContent = `${TX.foam} ×${game.boosters.foam}`;
  bs.classList.toggle('on', m === 'strap'); bf.classList.toggle('on', m === 'foam');
  bs.disabled = game.boosters.strap === 0 && m !== 'strap'; bf.disabled = game.boosters.foam === 0 && m !== 'foam';
  document.getElementById('phint').textContent = m === 'strap' ? TX.strapHint : m === 'foam' ? TX.foamHint : TX.packHint;
}
function saveLayout() { game.layout = pack.items.map((it) => ({ cell: it.cell, rot: it.rot, strap: it.strap, foam: it.foam })); }
function updatePackHud() {
  const v = pack.items.filter((i) => i.cell).reduce((s, i) => s + i.def.value, 0);
  const all = pack.items.reduce((s, i) => s + i.def.value, 0);
  document.getElementById('pval').textContent = `${TX.loaded}: ${money(v)} / ${money(all)}`;
  document.getElementById('bGo').disabled = v === 0;
}
function refreshDecor() { pack.items.forEach((it) => { it.foamMesh.visible = it.foam; it.strapMesh.visible = it.strap; }); }

const fw = (it) => (it.rot ? it.def.h : it.def.w);
const fh = (it) => (it.rot ? it.def.w : it.def.h);
const ih = (it) => (it.rot ? it.size.x : it.size.y); // real height of the item as placed
function applyRot(it) { it.mesh.rotation.z = it.rot ? Math.PI / 2 : 0; }
function cellCenter(it, i, j) {
  const d = pack.truck.def;
  return new THREE.Vector3(d.bedX0 + (i + fw(it) / 2) * S, d.floor + j * S + ih(it) / 2 + 0.002, 0);
}
// visual stacking: an item rests on the real top of whatever is under it (cells are rounded up, so no floating gaps)
function stackBases(items) {
  const placed = items.filter((x) => x.cell).sort((a, b) => a.cell[1] - b.cell[1]);
  for (const it of placed) {
    const [i, j] = it.cell; let base = 0;
    for (const o of placed) {
      if (o === it || o.base === undefined) continue;
      const [i2, j2] = o.cell;
      if (j2 + fh(o) <= j && i2 < i + fw(it) && i < i2 + fw(o)) base = Math.max(base, o.base + ih(o));
    }
    it.base = base;
  }
  items.forEach((x) => { if (!x.cell) delete x.base; });
}
function relayout(animate) {
  pack.items.forEach((x) => delete x.base);
  stackBases(pack.items);
  const d = pack.truck.def;
  for (const it of pack.items) if (it.cell) {
    const p = new THREE.Vector3(d.bedX0 + (it.cell[0] + fw(it) / 2) * S, d.floor + it.base + ih(it) / 2 + 0.002, 0);
    if (!it.home || !it.home.equals(p) || it.mesh.position.distanceTo(p) > 0.001) {
      it.home = p;
      if (animate && !(drag && drag.it === it)) tweenTo(it.mesh, p, 0.22); else it.mesh.position.copy(p);
    }
  }
}
function canPlace(it, i, j) {
  if (i < 0 || j < 0 || i + fw(it) > pack.cols || j + fh(it) > pack.rows) return false;
  for (let y = j; y < j + fh(it); y++) for (let x = i; x < i + fw(it); x++) if (pack.grid[y][x] && pack.grid[y][x] !== it.id) return false;
  return true;
}
// drop to the lowest free row in that column span (things don't float)
function settleRow(it, i, j) { let y = j; while (y > 0 && canPlace(it, i, y - 1)) y--; return y; }
function mark(it, v) { if (!it.cell) return; const [i, j] = it.cell; for (let y = j; y < j + fh(it); y++) for (let x = i; x < i + fw(it); x++) pack.grid[y][x] = v; }
function placeAt(it, i, j, fromPos) {
  mark(it, 0); it.cell = [i, j]; mark(it, it.id); it.state = 'bed'; it.mesh.visible = true;
  if (fromPos) it.mesh.position.copy(fromPos);
}
function unplace(it) {
  mark(it, 0); it.cell = null; it.state = 'tray'; it.mesh.visible = false;
  if (it.strap) { it.strap = false; game.boosters.strap++; } if (it.foam) { it.foam = false; game.boosters.foam++; }
  refreshDecor(); setMode(game.mode);
}
// after removing something, items above drop down
function gravityPass() {
  let moved = true;
  while (moved) {
    moved = false;
    for (const it of pack.items.filter((x) => x.cell).sort((a, b) => a.cell[1] - b.cell[1])) {
      const [i, j] = it.cell; mark(it, 0); const y = settleRow(it, i, j); mark(it, it.id);
      if (y !== j) { const from = it.mesh.position.clone(); placeAt(it, i, y, from); moved = true; }
    }
  }
  relayout(true);
}
const tweens = [];
function tweenTo(obj, to, dur) { tweens.push({ obj, from: obj.position.clone(), to: to.clone(), t: 0, dur }); }
function runTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur), e = 1 - Math.pow(1 - k, 3);
    tw.obj.position.lerpVectors(tw.from, tw.to, e); if (k >= 1) tweens.splice(i, 1);
  }
}
function squash(it) { it.squash = 0.25; }

// ---------------- pointer input for packing
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
let drag = null;
function pointerWorld(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3(); ray.ray.intersectPlane(plane, p); return p;
}
function pickItem(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const placed = pack.items.filter((i) => i.cell);
  const hits = ray.intersectObjects(placed.map((i) => i.mesh), true);
  for (const h of hits) { let o = h.object; while (o && !o.userData.item) o = o.parent; if (o) return o.userData.item; }
  const p = pointerWorld(e);
  return placed.find((it) => Math.abs(p.x - it.mesh.position.x) < fw(it) * S / 2 + 0.05 && Math.abs(p.y - it.mesh.position.y) < ih(it) / 2 + 0.05) || null;
}
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (game.stage !== 'pack') return;
  audio();
  const it = pickItem(e); if (!it) return;
  if (game.mode) {
    const k = game.mode;
    if (it[k]) { it[k] = false; game.boosters[k]++; } else if (game.boosters[k] > 0) { it[k] = true; game.boosters[k]--; sfx.strap(); squash(it); } else sfx.bad();
    refreshDecor(); setMode(game.boosters[k] > 0 ? k : null); return;
  }
  const p = pointerWorld(e);
  drag = { it, off: it.mesh.position.clone().sub(p), start: p.clone(), moved: false, wasCell: it.cell };
  sfx.pick();
});
function dragMove(e) {
  if (!drag || game.stage !== 'pack') return;
  const p = pointerWorld(e);
  if (!drag.moved && p.distanceTo(drag.start) > 0.12) { drag.moved = true; if (drag.it.cell) mark(drag.it, 0); }
  if (!drag.moved) return;
  const it = drag.it;
  it.mesh.position.set(p.x + drag.off.x, p.y + drag.off.y, 0.35);
  const d = pack.truck.def;
  const i = Math.round((it.mesh.position.x - fw(it) * S / 2 - d.bedX0) / S);
  let j = Math.round((it.mesh.position.y - ih(it) / 2 - d.floor) / S);
  const inBed = it.mesh.position.x > d.bedX0 - 0.7 && it.mesh.position.x < d.bedX0 + d.cols * S + 0.7 && it.mesh.position.y > d.floor - 0.8;
  drag.target = null;
  if (inBed) {
    const ci = Math.max(0, Math.min(pack.cols - fw(it), i));
    j = Math.max(0, Math.min(pack.rows - fh(it), j));
    let ok = canPlace(it, ci, j);
    if (!ok) { for (let y = j + 1; y + fh(it) <= pack.rows && !ok; y++) if (canPlace(it, ci, y)) { j = y; ok = true; } }
    if (ok) j = settleRow(it, ci, j);
    const c = cellCenter(it, ci, j);
    pack.ghost.visible = true; pack.ghost.position.set(c.x, d.floor + j * S + fh(it) * S / 2, 0.65); pack.ghost.scale.set(fw(it) * S, fh(it) * S, 1);
    pack.ghost.material.color.set(ok ? 0x06d6a0 : 0xef476f);
    if (ok) drag.target = [ci, j];
  } else pack.ghost.visible = false;
}
window.addEventListener('pointermove', dragMove);
window.addEventListener('pointerup', () => {
  if (!drag || game.stage !== 'pack') return;
  const it = drag.it; pack.ghost.visible = false;
  if (!drag.moved) {
    if (it.cell && it.def.w !== it.def.h) { // tap: rotate in place
      const [i, j] = it.cell; mark(it, 0); it.rot = !it.rot;
      const y = canPlace(it, i, j) ? settleRow(it, i, j) : -1;
      if (y >= 0) { applyRot(it); placeAt(it, i, y, it.mesh.position.clone()); gravityPass(); sfx.rotate(); squash(it); }
      else { it.rot = !it.rot; mark(it, it.id); sfx.bad(); it.shake = 0.3; }
    }
  } else if (drag.target) {
    const from = it.mesh.position.clone(); from.z = 0;
    it.cell = null; placeAt(it, drag.target[0], drag.target[1], from); gravityPass(); sfx.drop();
  } else {
    if (drag.wasCell) { it.cell = drag.wasCell; unplace(it); gravityPass(); } else { it.mesh.visible = false; }
    sfx.bad();
  }
  drag = null; renderTray(); updatePackHud();
});

// test helpers
game.debugPlace = (type, i, j, rot) => {
  const it = pack.items.find((x) => x.type === type && !x.cell); if (!it) return false;
  it.rot = !!rot; applyRot(it); if (!canPlace(it, i, j)) { it.rot = false; applyRot(it); return false; }
  placeAt(it, i, settleRow(it, i, j)); gravityPass(); renderTray(); updatePackHud(); return true;
};
game.screenCell = (i, j, w, h) => {
  const d = pack.truck.def, v = new THREE.Vector3(d.bedX0 + (i + w / 2) * S, d.floor + (j + h / 2) * S, 0.35).project(camera);
  return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
};
game.rideInfo = () => ride && ride.st && { x: +ride.st.x.toFixed(1), L: ride.L, v: +ride.st.v.toFixed(2), t: +ride.t.toFixed(1), done: ride.done };
game.foot = () => Object.fromEntries(Object.entries(ITEMS).map(([k, d]) => [k, [d.w, d.h, +d.size.x.toFixed(2), +d.size.y.toFixed(2)]]));

// ================================================================== RIDE
function startRide() {
  game.stage = 'ride';
  clearUI();
  const loaded = pack.items.filter((it) => it.cell).map((it) => ({ type: it.type, rot: it.rot, cell: it.cell, strap: it.strap, foam: it.foam }));
  const left = pack.items.filter((it) => !it.cell).map((it) => it.type);
  disposeStage();
  const route = game.route, H = routeHeight(route), L = ROUTES[route].len;
  ride = { group: new THREE.Group(), H, L, t: 0, done: false, finishT: 0, left, speedMul: 1, slow: 1, shards: [], dust: [] };
  scene.add(ride.group);
  const xs = []; for (let x = -30; x <= L + 40; x += 0.5) xs.push(x);
  buildGround(ride.group, xs, H, route === 'hwy' ? 0x5c5f73 : 0xc89f6b);
  scatterNature(ride.group, -28, L + 38, H, mulberry(route === 'hwy' ? 3 : 11), 1);
  for (let i = 0; i < 12; i++) addCloud(ride.group, -20 + i * 22, 13 + (i % 3) * 3, -40 - (i % 2) * 10, 2 + (i % 3));
  // distant hills
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x8fc97a, roughness: 1, flatShading: true });
  for (let i = 0; i < 16; i++) { const h = new THREE.Mesh(new THREE.IcosahedronGeometry(18 + (i % 4) * 5, 1), hillMat); h.scale.y = 0.45; h.position.set(-30 + i * 20, -6, -70 - (i % 3) * 12); ride.group.add(h); }
  // finish: a house + flags
  const house = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3.5), new THREE.MeshStandardMaterial({ color: 0xffe8d6 }));
  walls.position.y = 1.5; const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2, 4), new THREE.MeshStandardMaterial({ color: 0xd62828, flatShading: true }));
  roof.position.y = 4; roof.rotation.y = Math.PI / 4; house.add(walls, roof); house.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  house.position.set(L + 6, H(L + 6), -5); ride.group.add(house);
  const flagMat = [0xff9f1c, 0x3a86ff, 0x06d6a0, 0xef476f].map((c) => new THREE.MeshStandardMaterial({ color: c }));
  for (let i = 0; i < 10; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 3), flagMat[i % 4]); f.rotation.z = Math.PI; f.position.set(L - 6 + i * 0.7, H(L) + 3.6 - Math.sin(i / 9 * Math.PI) * 0.5, -1.7); ride.group.add(f); }
  [L - 6.3, L + 0.6].forEach((x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4), new THREE.MeshStandardMaterial({ color: 0xffffff })); p.position.set(x, H(x) + 2, -1.7); p.castShadow = true; ride.group.add(p); });

  // physics
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -G, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world); world.solver.iterations = 14; world.allowSleep = false;
  const mGround = new CANNON.Material('ground'), mItem = new CANNON.Material('item'), mBouncy = new CANNON.Material('bouncy');
  world.addContactMaterial(new CANNON.ContactMaterial(mGround, mItem, { friction: 0.5, restitution: 0.05 }));
  world.addContactMaterial(new CANNON.ContactMaterial(mItem, mItem, { friction: 0.45, restitution: 0.05 }));
  world.addContactMaterial(new CANNON.ContactMaterial(mGround, mBouncy, { friction: 0.4, restitution: 0.55 }));
  world.addContactMaterial(new CANNON.ContactMaterial(mItem, mBouncy, { friction: 0.4, restitution: 0.45 }));
  ride.world = world;
  // ground segments
  for (let x = -30; x < L + 40; x += 1) {
    const y1 = H(x), y2 = H(x + 1), a = Math.atan2(y2 - y1, 1), len = Math.hypot(1, y2 - y1);
    const b = new CANNON.Body({ mass: 0, material: mGround });
    b.addShape(new CANNON.Box(new CANNON.Vec3(len / 2 + 0.02, 0.5, 2)));
    b.position.set(x + 0.5 + Math.sin(a) * 0.5, (y1 + y2) / 2 - Math.cos(a) * 0.5, 0); b.quaternion.setFromEuler(0, 0, a);
    world.addBody(b);
  }
  // truck
  const truck = createTruck(game.truckKind); ride.truck = truck; scene.add(truck.root);
  const d = truck.def;
  const tb = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, material: mGround });
  const bedLen = d.cols * S;
  tb.addShape(new CANNON.Box(new CANNON.Vec3(bedLen / 2 + 0.3, 0.15, 1)), new CANNON.Vec3(d.bedX0 + bedLen / 2, d.floor - 0.15, 0));
  const frontH = (d.roof || d.floor + 1.6) - d.floor;
  tb.addShape(new CANNON.Box(new CANNON.Vec3(0.12, frontH / 2 + 0.2, 1)), new CANNON.Vec3(d.frontX + 0.12, d.floor + frontH / 2, 0));
  tb.addShape(new CANNON.Box(new CANNON.Vec3(0.1, d.rearWall / 2, 1)), new CANNON.Vec3(d.bedX0 - 0.1, d.floor + d.rearWall / 2, 0));
  if (d.roof) tb.addShape(new CANNON.Box(new CANNON.Vec3(bedLen / 2 + 0.3, 0.12, 1)), new CANNON.Vec3(d.bedX0 + bedLen / 2, d.roof + 0.12, 0));
  world.addBody(tb);
  const st = { x: 4, v: 0, y: 0, vy: 0, th: 0, w: 0, s0: G / (2 * d.k), air: false, contact: [true, true], wy: [0, 0] };
  st.y = H(st.x); ride.st = st; ride.tb = tb;
  setTruckPose();
  tb.position.set(st.x, st.y, 0);
  // cargo
  ride.items = loaded.map((L0) => {
    const it = createItem(L0.type); it.rot = L0.rot; applyRot(it); it.cell = L0.cell; it.strap = L0.strap; it.foam = L0.foam;
    it.foamMesh.visible = it.foam; it.strapMesh.visible = it.strap;
    ride.group.add(it.mesh);
    return it;
  });
  stackBases(ride.items);
  ride.items = ride.items.map((it) => {
    const lx = d.bedX0 + (it.cell[0] + fw(it) / 2) * S, ly = d.floor + it.base + ih(it) / 2 + 0.01;
    const sx = Math.min((it.rot ? it.size.y : it.size.x), fw(it) * S) / 2 - 0.01, sy = ih(it) / 2;
    const body = new CANNON.Body({ mass: it.def.mass, material: it.def.bouncy ? mBouncy : mItem, linearDamping: 0.02, angularDamping: 0.08 });
    body.addShape(new CANNON.Box(new CANNON.Vec3(Math.max(0.08, sx), Math.max(0.08, sy), 0.3)));
    body.position.set(st.x + lx, st.y + ly, 0);
    body.linearFactor.set(1, 1, 0); body.angularFactor.set(0, 0, 1);
    // the mesh's own rotation (rot) is visual; the body is created already rotated in shape dims, so keep body angle 0
    world.addBody(body); it.body = body; it.status = 'ok'; it.local = new THREE.Vector2(lx, ly);
    if (it.strap) {
      const c = new CANNON.LockConstraint(tb, body, { maxForce: 400 }); world.addConstraint(c); it.constraint = c;
    }
    body.addEventListener('collide', (e) => onCollide(it, e));
    return it;
  });
  ride.total = ride.items.reduce((s, i) => s + i.def.value, 0);
  // HUD
  const top = el(`<div class="top panel"><span class="val">${route === 'hwy' ? TX.hwy : TX.dirt}</span><div class="prog"><i id="rprog"></i></div>
      <span class="val" id="rval"></span><button class="btn" style="--c:var(--purple)" id="bSkip">${TX.skip}</button></div>`);
  ui.appendChild(top);
  top.querySelector('#bSkip').onclick = (e) => { ride.speedMul = ride.speedMul === 1 ? 3 : 1; e.target.classList.toggle('on', ride.speedMul > 1); };
  updateRideHud();
  camera.position.set(st.x - 3.4, st.y + 3.8, 10);
  engineStart(); sfx.horn();
}
function setTruckPose() {
  const st = ride.st, tr = ride.truck;
  tr.root.position.set(st.x, st.y, 0); tr.root.rotation.z = st.th; tr.root.updateMatrixWorld(true);
  updateTruckClip(tr);
}
function onCollide(it, e) {
  if (!ride || it.status !== 'ok' || ride.t < 0.6) return;
  const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
  if (v > 2.5) sfx.thud(v);
  if (!it.def.fragile) return;
  const other = e.body; let eff = v;
  if (other.mass >= 10) eff *= 1.6;
  const thr = it.def.fragile * (it.foam ? 2.1 : 1);
  if (eff > thr) {
    if (it.foam && !it.foamUsed) { it.foamUsed = true; it.foam = false; it.foamMesh.visible = false; floater('-foam', '#8d99ae', it.mesh.position); return; }
    ride.pendingBreak = ride.pendingBreak || []; ride.pendingBreak.push(it);
  }
}
function breakItem(it) {
  if (it.status !== 'ok') return;
  it.status = 'broken'; sfx.crash();
  floater(`-${money(it.def.value)}`, '#ef476f', it.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0)));
  // turn it into a grey wreck and spit shards
  it.mesh.traverse((o) => { if (o.isMesh && o.material && o !== it.foamMesh) { o.material = o.material.clone(); o.material.color && o.material.color.lerp(new THREE.Color(0x555566), 0.6); } });
  it.inner.scale.y *= 0.55; it.inner.rotation.z += 0.3;
  const colors = it.type === 'aqua' ? [0x9ad6ff, 0x2fa6de, 0xff7f11] : [0xffffff, 0xd0d0e0, 0x9a9cb0];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.06 + Math.random() * 0.06), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.3 }));
    m.position.copy(it.mesh.position); m.castShadow = true; ride.group.add(m);
    ride.shards.push({ m, v: new THREE.Vector3((Math.random() - 0.3) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 3), life: 1.6 });
  }
  updateRideHud();
}
function loseItem(it) {
  if (it.status === 'lost') return;
  const wasOk = it.status === 'ok';
  it.status = 'lost';
  if (wasOk) { floater(`-${money(it.def.value)}`, '#9a9cb0', it.mesh.position.clone().add(new THREE.Vector3(0, 0.6, 0))); sfx.thud(6); }
  updateRideHud();
}
function updateRideHud() {
  const v = ride.items.filter((i) => i.status === 'ok').reduce((s, i) => s + i.def.value, 0);
  const r = document.getElementById('rval'); if (r) r.textContent = `${TX.cargo}: ${money(v)} / ${money(ride.total)}`;
}

function rideStep(h) {
  const st = ride.st, d = ride.truck.def, H = ride.H;
  // throttle: cruise, then brake at the finish
  const target = st.x > ride.L - 6 ? 0 : d.vmax;
  st.v += Math.sign(target - st.v) * Math.min(Math.abs(target - st.v), (target > st.v ? 3.2 : 7) * h);
  // suspension (unit mass)
  const I = 0.32 * (d.wheels[1] - d.wheels[0]) ** 2 / 4 * 4;
  let fy = -G, tq = 0; let contacts = 0;
  d.wheels.forEach((wx, k) => {
    const c = Math.cos(st.th), s = Math.sin(st.th);
    const ax = st.x + wx * c - d.R * s, ay = st.y + wx * s + d.R * c; // attach point = wheel centre at rest
    const ground = H(ax) + d.R;
    const comp = ground - ay + st.s0;
    const vpt = st.vy + st.w * wx * c;
    let f = 0;
    if (comp > 0) { f = d.k * comp - d.d * vpt; if (f < 0) f = 0; contacts++; }
    if (comp > 0.45) { f += (comp - 0.45) * 2000; } // bump stop
    fy += f / 2 * 2; tq += f * wx * c;
    st.wy[k] = Math.max(ground, ay - 0.35) - ay; // wheel offset from rest for visuals
  });
  if (st.air && contacts > 0 && st.vy < -3) ride.shake = Math.min(0.35, -st.vy * 0.04);
  st.air = contacts === 0;
  st.vy += fy * h; st.w += (tq / I) * h; st.w *= st.air ? 0.999 : 0.995;
  st.y += st.vy * h; st.th += st.w * h; st.x += st.v * h;
  // drive the kinematic body towards the computed pose
  const tb = ride.tb;
  const tbAngle = 2 * Math.atan2(tb.quaternion.z, tb.quaternion.w);
  tb.velocity.set((st.x - tb.position.x) / h, (st.y - tb.position.y) / h, 0);
  tb.angularVelocity.set(0, 0, (st.th - tbAngle) / h);
  ride.world.step(h);
  ride.t += h;
}

function rideUpdate(dt) {
  const st = ride.st, d = ride.truck.def;
  ride.slow += ((st.air ? 0.45 : 1) - ride.slow) * Math.min(1, dt * 6);
  let sim = Math.min(dt, 1 / 30) * ride.slow * ride.speedMul;
  while (sim > 1e-6) { const h = Math.min(STEP, sim); rideStep(h); sim -= h; }
  if (ride.pendingBreak) { ride.pendingBreak.forEach(breakItem); ride.pendingBreak = null; }
  setTruckPose();
  // wheels
  for (const w of ride.truck.wheels) {
    w.node.rotation.x += st.v * dt * ride.slow * ride.speedMul / d.R;
    w.node.position.y = w.y0 + st.wy[w.back ? 0 : 1] / ride.truck.def.scale;
  }
  // items follow bodies
  const inv = new THREE.Matrix4().copy(ride.truck.root.matrixWorld).invert();
  for (const it of ride.items) {
    it.mesh.position.set(it.body.position.x, it.body.position.y, 0);
    const a = 2 * Math.atan2(it.body.quaternion.z, it.body.quaternion.w);
    it.mesh.rotation.z = a + (it.rot ? Math.PI / 2 : 0);
    if (it.status !== 'lost') {
      const lp = it.mesh.position.clone().applyMatrix4(inv);
      const top = d.roof || d.floor + d.rows * S + 1.6;
      if (lp.x < d.bedX0 - 0.35 || lp.x > d.bedX0 + d.cols * S + 0.4 || lp.y < d.floor - 0.4 || lp.y > top + 0.5) loseItem(it);
    }
    if (it.inner.userData.fish) it.inner.userData.fish.forEach((f, i) => { f.position.x = Math.sin(ride.t * 2 + i * 2) * 0.28; f.rotation.y = Math.cos(ride.t * 2 + i * 2) > 0 ? 0 : Math.PI; });
  }
  // shards & dust
  for (let i = ride.shards.length - 1; i >= 0; i--) {
    const s = ride.shards[i]; s.v.y -= (s.flutter ? 0.5 : G) * dt; if (s.flutter) s.v.x = Math.sin(s.life * 5 + i) * 1.2; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 8; s.life -= dt;
    const gy = ride.H(s.m.position.x); if (s.m.position.y < gy) { s.m.position.y = gy; s.v.multiplyScalar(0.3); s.v.y = Math.abs(s.v.y); }
    if (s.life < 0) { ride.group.remove(s.m); ride.shards.splice(i, 1); }
  }
  if (!st.air && st.v > 1 && Math.random() < 0.5 * ride.slow) spawnDust(st.x + d.wheels[0] - 0.4, ride.H(st.x + d.wheels[0]) + 0.1);
  for (let i = ride.dust.length - 1; i >= 0; i--) {
    const p = ride.dust[i]; p.life -= dt; p.m.position.x -= dt * 0.8; p.m.position.y += dt * 0.6; p.m.scale.setScalar(p.s * (2.2 - p.life) * 0.8);
    p.m.material.opacity = Math.max(0, p.life * 0.5);
    if (p.life <= 0) { ride.group.remove(p.m); ride.dust.splice(i, 1); }
  }
  // camera
  ride.ahead = (ride.ahead || 0) + (Math.min(3, st.v * 0.3) - (ride.ahead || 0)) * Math.min(1, dt * 1.2);
  const look = new THREE.Vector3(st.x + 0.6 + ride.ahead, st.y + 1.4, 0);
  const want = new THREE.Vector3(st.x - 3.4 + ride.ahead, st.y + 3.8 + (st.air ? 0.8 : 0), st.air ? 11.5 : 10);
  camera.position.lerp(want, Math.min(1, dt * 2.2));
  ride.look = (ride.look || look.clone()).lerp(look, Math.min(1, dt * 3.5));
  camera.lookAt(ride.look);
  if (ride.shake > 0) { ride.shake = Math.max(0, ride.shake - dt); camera.position.x += (Math.random() - 0.5) * ride.shake; camera.position.y += (Math.random() - 0.5) * ride.shake; }
  sunFollow(st.x, st.y);
  engineSet(st.v);
  const prog = document.getElementById('rprog'); if (prog) prog.style.width = `${Math.min(100, (st.x / ride.L) * 100)}%`;
  // finish
  if (!ride.done && st.x > ride.L - 6 && st.v < 0.05) { ride.finishT += dt; if (ride.finishT > 1.2) finishRide(); }
}
const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function spawnDust(x, y) {
  if (ride.dust.length > 60) return;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: game.route === 'hwy' ? 0xdddddd : 0xe9cf9f, transparent: true, opacity: 0.5, depthWrite: false }));
  m.position.set(x, y, 0.5 + Math.random() * 0.4); ride.group.add(m);
  ride.dust.push({ m, life: 1, s: 0.6 + Math.random() * 0.6 });
}

function finishRide() {
  ride.done = true; engineStop();
  const ok = ride.items.filter((i) => i.status === 'ok');
  const time = ride.t;
  const bonus = Math.max(0, Math.round((ROUTES[game.route].len / 6 + 20 - time) * 3));
  const value = ok.reduce((s, i) => s + i.def.value, 0);
  const maxValue = ORDER.reduce((s, t) => s + ITEMS[t].value, 0);
  const score = value + bonus;
  const ratio = value / maxValue;
  const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.35 ? 1 : 0;
  if (score > best) { best = score; try { localStorage.setItem('wobbly-best', String(best)); } catch (e) { /* ignore */ } }
  if (stars > 0) { sfx.win(); confetti(); } else sfx.crash();
  const name = (t) => ITEMS[t].name[lang];
  const lines = ride.items.map((i) => `<div class="${i.status === 'ok' ? 'ok' : 'ko'}"><span>${name(i.type)} · ${i.status === 'ok' ? TX.intact : i.status === 'broken' ? TX.broken : TX.lost}</span><span>${i.status === 'ok' ? '+' + money(i.def.value) : money(0)}</span></div>`).join('')
    + ride.left.map((t) => `<div class="miss"><span>${name(t)} · ${TX.left}</span><span>${money(0)}</span></div>`).join('');
  const r = el(`<div id="result"><div class="panel">
    <h1>${stars > 0 ? TX.delivered : TX.resTitle}</h1>
    <div class="stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? 'lit' : ''}" style="animation-delay:${0.2 + i * 0.25}s">★</span>`).join('')}</div>
    <div class="lines">${lines}<div><span>${TX.bonus} (${time.toFixed(1)} s)</span><span>+${bonus}</span></div></div>
    <div class="score">${TX.total}: ${score}</div><p class="sub">${TX.best}: ${best}</p>
    <div class="row" style="justify-content:center"><button class="btn" style="--c:#6c757d" id="rChange">${TX.change}</button><button class="btn" style="--c:var(--accent)" id="rRepack">${TX.repack}</button></div>
  </div></div>`);
  ui.appendChild(r);
  r.querySelector('#rRepack').onclick = () => { disposeStage(); buildShowroom(); startPack(); };
  r.querySelector('#rChange').onclick = () => { disposeStage(); buildShowroom(); showOrder(); };
  game.lastResult = { score, stars, value, bonus, time, statuses: ride.items.map((i) => i.status) };
}

function confetti() {
  const cols = [0xff9f1c, 0x3a86ff, 0x06d6a0, 0xef476f, 0xffd166, 0x8338ec];
  const st = ride.st;
  for (let i = 0; i < 90; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.22), new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }));
    m.position.set(st.x - 2 + Math.random() * 6, st.y + 7 + Math.random() * 3, -1 + Math.random() * 3); ride.group.add(m);
    ride.shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 2, -1 - Math.random() * 2, 0), life: 4, flutter: true });
  }
}
// ================================================================== loop
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  runTweens(dt);
  if (game.stage === 'ride' && ride && !ride.done) rideUpdate(dt);
  else if (game.stage === 'ride' && ride && ride.done) {
    for (let i = ride.shards.length - 1; i >= 0; i--) { const s = ride.shards[i]; s.v.y -= (s.flutter ? 0.5 : G) * dt; if (s.flutter) s.v.x = Math.sin(s.life * 5 + i) * 1.2; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 6; s.m.rotation.y += dt * 4; s.life -= dt; if (s.life < 0) { ride.group.remove(s.m); ride.shards.splice(i, 1); } }
  }
  if ((game.stage === 'pack' || game.stage === 'order') && pack) {
    const tgt = pack.camTarget; camera.position.lerp(tgt.pos, Math.min(1, dt * 4));
    const lk = (pack.curLook = (pack.curLook || tgt.look.clone()).lerp(tgt.look, Math.min(1, dt * 4))); camera.lookAt(lk);
    if (pack.items) for (const it of pack.items) {
      const s = it.squash || 0; if (s > 0) { it.squash = Math.max(0, s - dt); const k = Math.sin((s / 0.25) * Math.PI) * 0.15; it.inner.scale.set(1 + k, 1 - k, 1 + k); } else it.inner.scale.set(1, 1, 1);
      if (it.shake > 0) { it.shake -= dt; it.inner.position.x = Math.sin(it.shake * 60) * 0.04; } else it.inner.position.x = 0;
      if (drag && drag.it === it && drag.moved) it.inner.rotation.z = Math.sin(performance.now() / 120) * 0.05; else it.inner.rotation.z = 0;
      if (it.inner.userData.fish) it.inner.userData.fish.forEach((f, i) => { f.position.x = Math.sin(performance.now() / 600 + i * 2) * 0.28; });
    }
  }
  scene.userData.sky.position.copy(camera.position);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ================================================================== boot
function showError(msg) { const l = document.getElementById('loading') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'loading' })); l.style.fontSize = '16px'; l.style.padding = '24px'; l.textContent = 'Error: ' + msg; }
window.addEventListener('error', (e) => showError(e.message));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason && e.reason.message || e.reason)));
(async () => {
  try { await document.fonts.load('900 20px Nunito', 'Аa'); } catch (e) { /* ignore */ }
  await loadModels();
  computeFootprints();
  makeThumbs();
  document.getElementById('loading').remove();
  buildShowroom();
  // the empty truck parked in the yard behind the order card
  showOrder();
  requestAnimationFrame(frame);
})();
