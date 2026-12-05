// Wobbly Cargo — playable prototype. three.js + cannon-es, CC0 models by Kenney (kenney.nl).
import * as CANNON from '../lib/cannon-es.js';
import { THREE, lang, renderer, scene, camera, sunFollow, setMood, audio, sfx, engineStart, engineSet, engineStop, loadModels, el, money, puffTex } from './core.js';
import { S, ITEMS, ORDER, computeFootprints, createItem, TRUCKS, createTruck, setTruckOpen, ROUTES, buildRoute, animateRoute, ROAD } from './world.js';

const G = 12, STEP = 1 / 120;
const TX = {
  ru: {
    title: 'Wobbly Cargo', order: 'Заказ №1', orderSub: 'Переезд в деревню. Довези как можно больше целым: всё не влезет, выбирай.',
    items: 'Что везём', truck: 'Машина', route: 'Дорога', load: 'К погрузке →', speed: 'Скорость', soft: 'Мягкость', space: 'Место',
    length: 'Длина', rough: 'Ухабы', fragile: 'хрупкое', heavy: 'тяжёлое',
    packHint: 'Перетащи вещь в кузов. Нажми на вещь в кузове, чтобы повернуть. Утащи за борт, чтобы выгрузить.',
    strap: 'Ремень', foam: 'Пена', back: '←', go: 'Поехали!', loaded: 'В кузове', nofit: 'не влезет',
    strapHint: 'Нажми на вещь, чтобы пристегнуть ремнём', foamHint: 'Нажми на хрупкую вещь, чтобы обернуть пеной',
    cargo: 'Груз', skip: 'Быстрее ▶▶', delivered: 'Доставлено!', resTitle: 'Итог доставки', intact: 'цел', broken: 'разбит', lost: 'выпал', left: 'не взяли',
    bonus: 'Бонус за время', total: 'Очки', repack: 'Перепаковать', change: 'Другая машина / дорога', best: 'Рекорд',
    flat: 'Бортовой', flatD: 'Быстрый, жёсткий, низкие борта', box: 'Фургон с сеткой', boxD: 'Стены и крыша, но медленный и качается',
    hwy: 'Шоссе', hwyD: 'Длинное, гладкое, много машин', dirt: 'Просёлок', dirtD: 'Короткий: кочки, трамплин и мост',
    first: 'Начни с тяжёлого: диван или холодильник на пол', cantLift: 'Сверху что-то лежит', tooHigh: 'Слишком высоко',
    closing: 'Закрываем кузов…',
  },
  en: {
    title: 'Wobbly Cargo', order: 'Order #1', orderSub: 'Moving to the village. Deliver as much as you can in one piece: not everything fits, so choose.',
    items: 'The load', truck: 'Truck', route: 'Road', load: 'Start loading →', speed: 'Speed', soft: 'Softness', space: 'Space',
    length: 'Length', rough: 'Bumps', fragile: 'fragile', heavy: 'heavy',
    packHint: 'Drag an item into the truck. Tap an item in the truck to turn it. Drag it out to unload.',
    strap: 'Strap', foam: 'Foam', back: '←', go: 'Drive!', loaded: 'Loaded', nofit: "won't fit",
    strapHint: 'Tap an item to strap it down', foamHint: 'Tap a fragile item to wrap it in foam',
    cargo: 'Cargo', skip: 'Faster ▶▶', delivered: 'Delivered!', resTitle: 'Delivery report', intact: 'intact', broken: 'broken', lost: 'fell out', left: 'left behind',
    bonus: 'Time bonus', total: 'Score', repack: 'Repack', change: 'Change truck / road', best: 'Best',
    flat: 'Flatbed', flatD: 'Fast and stiff, low rails', box: 'Net-side box truck', boxD: 'Walls and a roof, but slow and swaying',
    hwy: 'Highway', hwyD: 'Long, smooth, lots of traffic', dirt: 'Country road', dirtD: 'Short: bumps, a jump and a bridge',
    first: 'Start heavy: sofa or fridge on the floor', cantLift: 'Something is on top of it', tooHigh: 'Too high',
    closing: 'Closing up…',
  },
}[lang];

const ui = document.getElementById('ui');
const floaters = document.getElementById('floaters');
function floater(text, color, worldPos) {
  const v = worldPos.clone().project(camera);
  const f = el(`<div class="floater" style="color:${color};left:${(v.x * 0.5 + 0.5) * innerWidth}px;top:${(-v.y * 0.5 + 0.5) * innerHeight}px">${text}</div>`);
  floaters.appendChild(f); setTimeout(() => f.remove(), 1300);
}
function toast(text) { const t = el(`<div class="toast">${text}</div>`); floaters.appendChild(t); setTimeout(() => t.remove(), 1800); }
let best = 0; try { best = +localStorage.getItem('wobbly-best') || 0; } catch (e) { /* no storage */ }

// ------------------------------------------------------------------ state
const game = { stage: 'boot', truckKind: 'flat', route: 'dirt', layout: null, boosters: { strap: 2, foam: 2 }, mode: null };
window.__game = game;
let world = null;  // { group, route, H, L, anim, truck }
let pack = null;   // packing objects
let ride = null;   // ride objects
const camT = { pos: new THREE.Vector3(10, 6, 16), look: new THREE.Vector3(0, 1, 0), rate: 3 };
const camLook = new THREE.Vector3(0, 1, 0);
const START_X = 4;

// ------------------------------------------------------------------ thumbnails (rendered once)
const thumbs = {};
function makeThumbs() {
  let r; try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  r.setSize(160, 128); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(-2, 4, 5); sc.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 160 / 128, 0.05, 80);
  const shot = (obj, size, key) => {
    sc.add(obj); const rad = Math.max(size.x, size.y, size.z * 0.8) * 0.62 + 0.1;
    cam.position.set(rad * 1.3, rad * 1.1, rad * 3.0); cam.lookAt(0, 0, 0);
    r.render(sc, cam); thumbs[key] = r.domElement.toDataURL('image/png'); sc.remove(obj);
  };
  for (const k of Object.keys(ITEMS)) { const it = createItem(k); it.mesh.rotation.y = -0.5; shot(it.mesh, it.size, k); }
  for (const k of Object.keys(TRUCKS)) {
    const t = createTruck(k); const b = new THREE.Box3().setFromObject(t.root), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    t.root.position.sub(c); const g = new THREE.Group(); g.add(t.root); g.rotation.y = -0.6; shot(g, s, 'truck-' + k);
  }
  r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
}

// ------------------------------------------------------------------ world (route scenery + parked truck)
function ensureWorld() {
  if (world && world.route === game.route) return;
  if (world) { scene.remove(world.group); }
  const group = new THREE.Group(); scene.add(group);
  setMood(ROUTES[game.route].mood);
  const r = buildRoute(group, game.route);
  world = { group, route: game.route, ...r, truck: null };
  placeTruck();
}
function placeTruck() {
  if (world.truck && world.truck.kind === game.truckKind) return;
  if (world.truck) world.group.remove(world.truck.root);
  const t = createTruck(game.truckKind); world.truck = t;
  t.root.position.set(START_X, world.H(START_X), 0); world.group.add(t.root);
  setTruckOpen(t, true, 1);
}

// ================================================================== ORDER SCREEN
function clearUI() { ui.innerHTML = ''; }
function showOrder() {
  game.stage = 'order';
  ensureWorld(); placeTruck();
  if (pack) { disposePack(); }
  clearUI();
  const chips = ORDER.map((t) => { const d = ITEMS[t]; return `<div class="ochip" title="${d.name[lang]}">${thumbs[t] ? `<img src="${thumbs[t]}" alt="">` : ''}<b>${money(d.value)}</b>${d.fragile ? '<i class="f">!</i>' : d.heavy ? '<i class="h">kg</i>' : ''}</div>`; }).join('');
  const total = ORDER.reduce((s, t) => s + ITEMS[t].value, 0);
  const bars = (labels, vals) => labels.map((l, i) => `<div class="stat"><span>${l}</span><div class="bar"><i style="width:${vals[i] * 100}%"></i></div></div>`).join('');
  const truckCard = (k) => `<button class="card ${game.truckKind === k ? 'sel' : ''}" data-truck="${k}">${thumbs['truck-' + k] ? `<img src="${thumbs['truck-' + k]}" alt="">` : ''}<div><div class="t">${TX[k]}</div><div class="d">${TX[k + 'D']}</div>${bars([TX.speed, TX.soft, TX.space], TRUCKS[k].stats)}</div></button>`;
  const routeCard = (k) => `<button class="card ${game.route === k ? 'sel' : ''}" data-route="${k}"><div class="ricon ${k}"></div><div><div class="t">${TX[k]}</div><div class="d">${TX[k + 'D']}</div>${bars([TX.length, TX.rough], ROUTES[k].stats)}</div></button>`;
  const o = el(`<div id="order" class="panel">
    <h1>${TX.title}</h1>
    <div class="otitle"><b>${TX.order}</b> · ${money(total)}</div><p class="sub">${TX.orderSub}</p>
    <h2>${TX.items}</h2><div class="ochips">${chips}</div>
    <h2>${TX.truck}</h2><div class="cards">${truckCard('flat')}${truckCard('box')}</div>
    <h2>${TX.route}</h2><div class="cards">${routeCard('dirt')}${routeCard('hwy')}</div>
    <div class="row">${best ? `<span class="sub">${TX.best}: ${best}</span>` : ''}<button class="btn big" style="--c:var(--accent)" id="toPack">${TX.load}</button></div>
  </div>`);
  ui.appendChild(o);
  o.querySelectorAll('[data-truck]').forEach((b) => b.onclick = () => { audio(); if (game.truckKind !== b.dataset.truck) { game.truckKind = b.dataset.truck; game.layout = null; } sfx.click(); showOrder(); });
  o.querySelectorAll('[data-route]').forEach((b) => b.onclick = () => { audio(); game.route = b.dataset.route; sfx.click(); showOrder(); });
  o.querySelector('#toPack').onclick = () => { audio(); startPack(); };
  // camera: the parked truck in front of the old house, to the right of the panel
  const t = world.truck, c = new THREE.Vector3(START_X - 0.8, world.H(START_X) + 1.4, -1.5);
  const wide = innerWidth > 820;
  camT.pos.set(c.x + 7.5, c.y + 4.2, c.z + 13.5); camT.look.copy(c);
  if (wide) camT.look.x -= 3.6; else { camT.pos.set(c.x + 4, c.y + 5, c.z + 17); camT.look.y -= 3.2; }
  camT.rate = 2.5; t.root.rotation.y = 0;
}

// ================================================================== PACKING
function disposePack() {
  if (!pack) return;
  for (const it of pack.items) if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
  if (pack.helpers) pack.helpers.parent.remove(pack.helpers);
  pack = null;
}
function startPack() {
  game.stage = 'pack';
  ensureWorld(); placeTruck();
  clearUI();
  disposePack();
  const t = world.truck, def = t.def;
  setTruckOpen(t, true, 1);
  game.boosters = { strap: 2, foam: 2 }; game.mode = null;
  pack = { t, def, items: ORDER.map(createItem), cols: def.cols, rows: def.rows };
  pack.items.forEach((it) => { it.mesh.visible = false; t.root.add(it.mesh); });
  // helpers: invisible pick floor, footprint ghost, height-limit frame
  const hg = new THREE.Group(); t.root.add(hg); pack.helpers = hg;
  const x0 = def.x0, W = t.W, L = t.L;
  pack.floor = new THREE.Mesh(new THREE.BoxGeometry(L + 2.4, 0.02, W + 2.4), new THREE.MeshBasicMaterial({ visible: false }));
  pack.floor.position.set(x0 + L / 2, def.floor, 0); hg.add(pack.floor);
  pack.ghost = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x06d6a0, transparent: true, opacity: 0.45, depthWrite: false }));
  pack.ghost.rotation.x = -Math.PI / 2; pack.ghost.visible = false; hg.add(pack.ghost);
  pack.dropLine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); pack.dropLine.visible = false; hg.add(pack.dropLine);
  { // dashed outline of the load volume
    const pts = []; const y0 = def.floor, y1 = def.floor + def.limit, z0 = -W / 2, z1 = W / 2, xa = x0, xb = x0 + L;
    const e = [[xa, y1, z0, xb, y1, z0], [xa, y1, z1, xb, y1, z1], [xa, y1, z0, xa, y1, z1], [xb, y1, z0, xb, y1, z1], [xa, y0, z1, xa, y1, z1], [xa, y0, z0, xa, y1, z0], [xb, y0, z1, xb, y1, z1]];
    e.forEach((s) => pts.push(...s));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const ln = new THREE.LineSegments(g, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.75 })); ln.computeLineDistances(); hg.add(ln);
    // cell grid on the floor
    const gp = []; for (let i = 0; i <= def.cols; i++) gp.push(x0 + i * S, def.floor + 0.012, z0, x0 + i * S, def.floor + 0.012, z1);
    for (let j = 0; j <= def.rows; j++) gp.push(x0, def.floor + 0.012, z0 + j * S, xb, def.floor + 0.012, z0 + j * S);
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    hg.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 })));
  }
  // restore the previous layout (same truck)
  if (game.layout) game.layout.forEach((p, i) => { const it = pack.items[i]; if (!p || !p.cell) return; it.rot = p.rot; it.mesh.rotation.y = it.rot ? Math.PI / 2 : 0;
    const b = baseAt(it, p.cell[0], p.cell[1]); if (fits(it, p.cell[0], p.cell[1], b)) { place(it, p.cell[0], p.cell[1], b); if (p.strap && useBooster('strap')) it.strap = true; if (p.foam && useBooster('foam')) it.foam = true; } });
  refreshDecor();
  const top = el(`<div class="top panel">
      <button class="btn sq" style="--c:#6c757d" id="bBack" title="Back">${TX.back}</button>
      <div class="grow"><div id="phint">${TX.packHint}</div><div class="meter"><i id="pbar"></i><span id="pval"></span></div></div>
      <button class="btn" style="--c:#ff4d6d" id="bStrap"></button>
      <button class="btn" style="--c:#8d99ae" id="bFoam"></button>
      <button class="btn big" style="--c:var(--good)" id="bGo">${TX.go}</button></div>`);
  ui.appendChild(top);
  ui.appendChild(el('<div id="tray" class="panel"></div>'));
  top.querySelector('#bStrap').onclick = () => { audio(); setMode(game.mode === 'strap' ? null : 'strap'); };
  top.querySelector('#bFoam').onclick = () => { audio(); setMode(game.mode === 'foam' ? null : 'foam'); };
  top.querySelector('#bBack').onclick = () => { saveLayout(); showOrder(); };
  top.querySelector('#bGo').onclick = () => { audio(); saveLayout(); startRide(); };
  setMode(null); renderTray(); updatePackHud();
  frameBed();
  if (!game.layout) setTimeout(() => game.stage === 'pack' && !pack.items.some((i) => i.cell) && toast(TX.first), 900);
}
const fw = (it) => (it.rot ? it.def.d : it.def.w);
const fd = (it) => (it.rot ? it.def.w : it.def.d);
function baseAt(it, i, k, ignore = it) {
  let b = 0;
  for (const o of pack.items) {
    if (o === ignore || o === it || !o.cell) continue;
    const [i2, k2] = o.cell;
    if (i2 < i + fw(it) && i < i2 + fw(o) && k2 < k + fd(it) && k < k2 + fd(o)) b = Math.max(b, o.base + o.size.y);
  }
  return b;
}
function inBounds(it, i, k) { return i >= 0 && k >= 0 && i + fw(it) <= pack.cols && k + fd(it) <= pack.rows; }
function fits(it, i, k, base) { return inBounds(it, i, k) && base + it.size.y <= pack.def.limit + 0.02; }
function onTop(it) { // items resting on it
  return pack.items.filter((o) => o !== it && o.cell && Math.abs(o.base - (it.base + it.size.y)) < 0.02
    && o.cell[0] < it.cell[0] + fw(it) && it.cell[0] < o.cell[0] + fw(o) && o.cell[1] < it.cell[1] + fd(it) && it.cell[1] < o.cell[1] + fd(o));
}
function localPos(it, i, k, base) { const d = pack.def; return new THREE.Vector3(d.x0 + (i + fw(it) / 2) * S, d.floor + base + it.size.y / 2 + 0.003, -pack.t.W / 2 + (k + fd(it) / 2) * S); }
function place(it, i, k, base, from) {
  it.cell = [i, k]; it.base = base; it.mesh.visible = true;
  const p = localPos(it, i, k, base);
  if (from) { it.mesh.position.copy(from); it.drop = { to: p, v: 0 }; } else it.mesh.position.copy(p);
}
function unplace(it) {
  it.cell = null; it.mesh.visible = false;
  if (it.strap) { it.strap = false; game.boosters.strap++; } if (it.foam) { it.foam = false; game.boosters.foam++; }
  refreshDecor(); setMode(game.mode);
}
function anyFit(it) {
  const r0 = it.rot;
  for (const r of [false, true]) { it.rot = r; for (let i = 0; i + fw(it) <= pack.cols; i++) for (let k = 0; k + fd(it) <= pack.rows; k++) if (fits(it, i, k, baseAt(it, i, k))) { it.rot = r0; return true; } }
  it.rot = r0; return false;
}
function useBooster(k) { if (game.boosters[k] > 0) { game.boosters[k]--; return true; } return false; }
function setMode(m) {
  game.mode = m;
  const bs = document.getElementById('bStrap'), bf = document.getElementById('bFoam'); if (!bs) return;
  bs.innerHTML = `${TX.strap} <b>×${game.boosters.strap}</b>`; bf.innerHTML = `${TX.foam} <b>×${game.boosters.foam}</b>`;
  bs.classList.toggle('on', m === 'strap'); bf.classList.toggle('on', m === 'foam');
  bs.disabled = game.boosters.strap === 0 && m !== 'strap'; bf.disabled = game.boosters.foam === 0 && m !== 'foam';
  document.getElementById('phint').textContent = m === 'strap' ? TX.strapHint : m === 'foam' ? TX.foamHint : TX.packHint;
}
function saveLayout() { if (pack) game.layout = pack.items.map((it) => ({ cell: it.cell, rot: it.rot, strap: it.strap, foam: it.foam })); }
function updatePackHud() {
  const v = pack.items.filter((i) => i.cell).reduce((s, i) => s + i.def.value, 0), all = pack.items.reduce((s, i) => s + i.def.value, 0);
  document.getElementById('pval').textContent = `${TX.loaded}: ${money(v)} / ${money(all)}`;
  document.getElementById('pbar').style.width = `${(v / all) * 100}%`;
  document.getElementById('bGo').disabled = v === 0;
}
function refreshDecor() { pack.items.forEach((it) => { it.foamMesh.visible = it.foam; it.strapMesh.visible = it.strap; }); }
function renderTray() {
  const tray = document.getElementById('tray'); if (!tray) return;
  const free = pack.items.filter((it) => !it.cell);
  tray.innerHTML = free.length ? '' : '<div class="empty">✓</div>';
  free.forEach((it, n) => {
    const d = it.def, ok = anyFit(it);
    const c = el(`<div class="icard ${ok ? '' : 'nofit'} ${n === 0 && !pack.items.some((x) => x.cell) ? 'pulse' : ''}">${thumbs[it.type] ? `<img src="${thumbs[it.type]}" alt="">` : ''}
      <div class="nm">${d.name[lang]}</div><div class="pr">${money(d.value)}${d.fragile ? `<span class="tag">${TX.fragile}</span>` : ''}${d.heavy ? `<span class="tag heavy">${TX.heavy}</span>` : ''}</div>${ok ? '' : `<div class="nf">${TX.nofit}</div>`}</div>`);
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault(); audio(); if (game.mode) setMode(null);
      it.mesh.visible = true; it.mesh.scale.setScalar(1);
      drag = { it, fromTray: true, moved: true, card: c, sx: e.clientX, sy: e.clientY };
      c.classList.add('lifted'); sfx.pick(); dragMove(e);
    });
    tray.appendChild(c);
  });
}
// camera: frame the bed between the top bar and the tray, from above-behind, 3/4
function frameBed() {
  const t = pack.t, d = t.def, root = t.root.position;
  const xa = d.x0 - 0.1, xb = d.x0 + t.L + 0.1, za = -t.W / 2 - 0.15, zb = t.W / 2 + 0.15, ya = d.floor - 0.1, yb = d.floor + d.limit;
  const corners = []; for (const x of [xa, xb]) for (const y of [ya, yb]) for (const z of [za, zb]) corners.push(new THREE.Vector3(x, y, z).add(root));
  const topEl = document.querySelector('.top'), trayEl = document.getElementById('tray');
  const yTop = (topEl ? topEl.getBoundingClientRect().bottom : 80) + 10, yBot = (trayEl ? trayEl.getBoundingClientRect().top : innerHeight - 150) - 8;
  const H = innerHeight, Wd = innerWidth;
  const dir = new THREE.Vector3(-0.62, 0.95, 0.85).normalize();
  const look = new THREE.Vector3((xa + xb) / 2, (ya + yb) / 2, 0).add(root);
  const cam = camera.clone(); let dist = 8;
  for (let n = 0; n < 50; n++) {
    cam.position.copy(look).addScaledVector(dir, dist); cam.lookAt(look); cam.updateMatrixWorld(true);
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (const c of corners) { const v = c.clone().project(cam); const sx = (v.x + 1) / 2 * Wd, sy = (1 - v.y) / 2 * H; mnx = Math.min(mnx, sx); mxx = Math.max(mxx, sx); mny = Math.min(mny, sy); mxy = Math.max(mxy, sy); }
    const fit = Math.max((mxx - mnx) / (Wd * 0.86), (mxy - mny) / Math.max(140, yBot - yTop) / 0.96);
    dist *= 1 + (fit - 1) * 0.6;
    const wpp = 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / H;
    look.y -= ((mny + mxy) / 2 - (yTop + yBot) / 2) * wpp * 0.7; look.x += ((mnx + mxx) / 2 - Wd / 2) * wpp * 0.7;
  }
  camT.pos.copy(look).addScaledVector(dir, dist); camT.look.copy(look); camT.rate = 3.5;
}
window.addEventListener('resize', () => { if (game.stage === 'pack' && pack) frameBed(); if (game.stage === 'order') showOrder(); });

// ---------------- pointer input
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let drag = null;
function setRay(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function itemOf(o) { while (o && !o.userData.item) o = o.parent; return o ? o.userData.item : null; }
function pickPlaced(e) {
  setRay(e);
  const hits = ray.intersectObjects(pack.items.filter((i) => i.cell).map((i) => i.mesh), true);
  for (const h of hits) { if (h.object === undefined || !h.object.visible) continue; const it = itemOf(h.object); if (it) return it; }
  return null;
}
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (game.stage !== 'pack' || !pack) return;
  audio();
  const it = pickPlaced(e); if (!it) return;
  if (game.mode) {
    const k = game.mode;
    if (it[k]) { it[k] = false; game.boosters[k]++; } else if (game.boosters[k] > 0) { it[k] = true; game.boosters[k]--; sfx.strap(); it.squash = 0.3; } else sfx.bad();
    refreshDecor(); setMode(game.boosters[k] > 0 ? k : null); return;
  }
  drag = { it, fromTray: false, moved: false, sx: e.clientX, sy: e.clientY, was: { cell: it.cell, base: it.base, rot: it.rot } };
});
function dragMove(e) {
  if (!drag || game.stage !== 'pack') return;
  const it = drag.it;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;
    if (onTop(it).length) { toast(TX.cantLift); sfx.bad(); it.shake = 0.35; drag = null; return; }
    drag.moved = true; it.cell = null; sfx.pick();
  }
  setRay(e);
  const targets = [pack.floor, ...pack.items.filter((i) => i.cell && i !== it).map((i) => i.mesh)];
  const hit = ray.intersectObjects(targets, true)[0];
  const inv = new THREE.Matrix4().copy(pack.t.root.matrixWorld).invert();
  const d = pack.def;
  drag.target = null;
  if (hit) {
    const lp = hit.point.clone().applyMatrix4(inv);
    const i = Math.round((lp.x - d.x0) / S - fw(it) / 2), k = Math.round((lp.z + pack.t.W / 2) / S - fd(it) / 2);
    const ci = Math.max(0, Math.min(pack.cols - fw(it), i)), ck = Math.max(0, Math.min(pack.rows - fd(it), k));
    const out = Math.abs(ci - i) > 2 || Math.abs(ck - k) > 2;
    if (!out) {
      const base = baseAt(it, ci, ck), ok = fits(it, ci, ck, base);
      const p = localPos(it, ci, ck, base); p.y += 0.35;
      it.mesh.position.lerp(p, 0.6);
      pack.ghost.visible = true; pack.ghost.scale.set(fw(it) * S, fd(it) * S, 1);
      pack.ghost.position.set(p.x, d.floor + base + 0.02, p.z); pack.ghost.material.color.set(ok ? 0x06d6a0 : 0xef476f);
      pack.dropLine.visible = true; pack.dropLine.scale.y = 0.35; pack.dropLine.position.set(p.x, d.floor + base + 0.18, p.z);
      if (ok) drag.target = [ci, ck, base]; else drag.reason = TX.tooHigh;
      return;
    }
  }
  // free-floating over the yard
  pack.ghost.visible = false; pack.dropLine.visible = false;
  const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(pack.t.root.position.y + d.floor + 0.6)); const wp = new THREE.Vector3();
  if (ray.ray.intersectPlane(pl, wp)) it.mesh.position.lerp(wp.applyMatrix4(inv), 0.6);
}
window.addEventListener('pointermove', dragMove);
window.addEventListener('pointerup', () => {
  if (!drag || game.stage !== 'pack') { drag = null; return; }
  const it = drag.it; pack.ghost.visible = false; pack.dropLine.visible = false;
  if (!drag.moved && !drag.fromTray) { // tap: turn it 90°
    if (it.def.w !== it.def.d) {
      if (onTop(it).length) { toast(TX.cantLift); sfx.bad(); it.shake = 0.35; }
      else {
        const [i, k] = it.cell; const prev = it.rot; it.rot = !it.rot; it.cell = null;
        const ci = Math.min(i, pack.cols - fw(it)), ck = Math.min(k, pack.rows - fd(it)); const b = baseAt(it, ci, ck);
        if (ci >= 0 && ck >= 0 && fits(it, ci, ck, b)) { place(it, ci, ck, b, it.mesh.position.clone().add(new THREE.Vector3(0, 0.15, 0))); sfx.rotate(); it.squash = 0.25; }
        else { it.rot = prev; it.cell = [i, k]; sfx.bad(); it.shake = 0.35; toast(TX.tooHigh); }
        it.spin = { from: it.mesh.rotation.y, to: it.rot ? Math.PI / 2 : 0, t: 0 };
      }
    }
  } else if (drag.target) {
    const [i, k, b] = drag.target; place(it, i, k, b, it.mesh.position.clone()); sfx.drop();
  } else {
    if (!drag.fromTray && drag.was && drag.reason && drag.was.cell) { // invalid spot inside the truck: put it back
      it.rot = drag.was.rot; place(it, drag.was.cell[0], drag.was.cell[1], drag.was.base, it.mesh.position.clone());
    } else { unplace(it); }
    if (drag.reason) toast(drag.reason);
    sfx.bad();
  }
  drag = null; renderTray(); updatePackHud();
});
window.addEventListener('keydown', (e) => { if (drag && (e.key === 'r' || e.key === 'R' || e.key === ' ')) { drag.it.rot = !drag.it.rot; drag.it.spin = { from: drag.it.mesh.rotation.y, to: drag.it.rot ? Math.PI / 2 : 0, t: 0 }; sfx.rotate(); } });
// right-click / second finger while dragging turns the item too
renderer.domElement.addEventListener('contextmenu', (e) => { e.preventDefault(); if (drag) { drag.it.rot = !drag.it.rot; drag.it.spin = { from: drag.it.mesh.rotation.y, to: drag.it.rot ? Math.PI / 2 : 0, t: 0 }; sfx.rotate(); } });

function packUpdate(dt) {
  for (const it of pack.items) {
    if (it.drop) { it.drop.v += 18 * dt; const p = it.mesh.position; p.lerp(new THREE.Vector3(it.drop.to.x, p.y, it.drop.to.z), Math.min(1, dt * 18)); p.y -= it.drop.v * dt;
      if (p.y <= it.drop.to.y) { p.copy(it.drop.to); it.drop = null; it.squash = 0.28; } }
    if (it.spin) { it.spin.t = Math.min(1, it.spin.t + dt * 7); it.mesh.rotation.y = it.spin.from + (it.spin.to - it.spin.from) * (1 - (1 - it.spin.t) ** 3); if (it.spin.t >= 1) it.spin = null; }
    else it.mesh.rotation.y = it.rot ? Math.PI / 2 : 0;
    const s = it.squash || 0; if (s > 0) { it.squash = Math.max(0, s - dt); const k = Math.sin((s / 0.3) * Math.PI) * 0.12; it.inner.scale.set(1 + k, 1 - k, 1 + k); } else it.inner.scale.set(1, 1, 1);
    if (it.shake > 0) { it.shake -= dt; it.inner.position.x = Math.sin(it.shake * 60) * 0.04; } else it.inner.position.x = 0;
    if (drag && drag.it === it && drag.moved) it.inner.rotation.z = Math.sin(performance.now() / 140) * 0.04; else it.inner.rotation.z = 0;
    if (it.inner.userData.fish) it.inner.userData.fish.forEach((f, i) => { f.position.x = Math.sin(performance.now() / 600 + i * 2) * 0.3; });
  }
}

// test helpers
game.debugPlace = (type, i, k, rot) => {
  const it = pack.items.find((x) => x.type === type && !x.cell); if (!it) return false;
  it.rot = !!rot; const b = baseAt(it, i, k); if (!fits(it, i, k, b)) { it.rot = false; return false; }
  place(it, i, k, b); renderTray(); updatePackHud(); return true;
};
game.autoPack = () => { // greedy: biggest first, lowest spot
  const order = pack.items.filter((i) => !i.cell).sort((a, b) => b.size.x * b.size.z - a.size.x * a.size.z);
  for (const it of order) { let bestP = null;
    for (const r of [false, true]) { it.rot = r; for (let i = 0; i + fw(it) <= pack.cols; i++) for (let k = 0; k + fd(it) <= pack.rows; k++) { const b = baseAt(it, i, k); if (fits(it, i, k, b) && (!bestP || b < bestP[3] - 1e-6)) bestP = [r, i, k, b]; } }
    if (bestP) { it.rot = bestP[0]; place(it, bestP[1], bestP[2], bestP[3]); } else it.rot = false; }
  renderTray(); updatePackHud(); return pack.items.filter((i) => i.cell).length;
};
game.screenOfCell = (i, k) => { const d = pack.def; const v = new THREE.Vector3(d.x0 + (i + 0.5) * S, d.floor, -pack.t.W / 2 + (k + 0.5) * S).applyMatrix4(pack.t.root.matrixWorld).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
game.rideInfo = () => ride && ride.st && { x: +ride.st.x.toFixed(1), L: ride.L, v: +ride.st.v.toFixed(2), t: +ride.time.toFixed(1), done: ride.done, ok: ride.items.filter((i) => i.status === 'ok').length };

// ================================================================== RIDE
function startRide() {
  game.stage = 'ride';
  clearUI();
  const t = world.truck, d = t.def;
  const loaded = pack.items.filter((it) => it.cell);
  const left = pack.items.filter((it) => !it.cell).map((it) => it.type);
  ride = { t, H: world.H, L: world.L, time: 0, t0: 0, done: false, finishT: 0, left, speedMul: 1, slow: 1, shards: [], dust: [], closing: d.roof ? 1.0 : 0.3, items: loaded };
  pack.helpers.parent.remove(pack.helpers);
  pack.items.filter((it) => !it.cell).forEach((it) => t.root.remove(it.mesh));
  // physics world
  const w = new CANNON.World({ gravity: new CANNON.Vec3(0, -G, 0) });
  w.allowSleep = false; w.solver.iterations = 14; w.defaultContactMaterial.friction = 0.45; w.defaultContactMaterial.restitution = 0.05;
  const mGround = new CANNON.Material('ground'), mItem = new CANNON.Material('item'), mBouncy = new CANNON.Material('bouncy');
  w.addContactMaterial(new CANNON.ContactMaterial(mGround, mItem, { friction: 0.5, restitution: 0.05 }));
  w.addContactMaterial(new CANNON.ContactMaterial(mItem, mItem, { friction: 0.45, restitution: 0.05 }));
  w.addContactMaterial(new CANNON.ContactMaterial(mGround, mBouncy, { friction: 0.4, restitution: 0.5 }));
  w.addContactMaterial(new CANNON.ContactMaterial(mItem, mBouncy, { friction: 0.4, restitution: 0.4 }));
  ride.world = w;
  const H = world.H;
  for (let x = -30; x < world.L + 45; x += 1) {
    const y1 = H(x), y2 = H(x + 1), a = Math.atan2(y2 - y1, 1), len = Math.hypot(1, y2 - y1);
    const b = new CANNON.Body({ mass: 0, material: mGround });
    b.addShape(new CANNON.Box(new CANNON.Vec3(len / 2 + 0.02, 0.5, 7)));
    b.position.set(x + 0.5 + Math.sin(a) * 0.5, (y1 + y2) / 2 - Math.cos(a) * 0.5, -1.5); b.quaternion.setFromEuler(0, 0, a);
    w.addBody(b);
  }
  // kinematic truck: floor + walls
  const tb = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, material: mGround });
  const L = t.L, W = t.W, x0 = d.x0, xc = x0 + L / 2;
  const shape = (hx, hy, hz, x, y, z) => tb.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz)), new CANNON.Vec3(x, y, z));
  shape(L / 2 + 0.1, 0.15, W / 2 + 0.1, xc, d.floor - 0.15, 0);
  if (d.roof) {
    const Hh = d.limit;
    shape(L / 2 + 0.1, 0.1, W / 2 + 0.1, xc, d.floor + Hh + 0.1, 0);
    shape(L / 2 + 0.1, Hh / 2, 0.08, xc, d.floor + Hh / 2, -W / 2 - 0.08); shape(L / 2 + 0.1, Hh / 2, 0.08, xc, d.floor + Hh / 2, W / 2 + 0.08);
    shape(0.1, Hh / 2, W / 2 + 0.1, x0 - 0.1, d.floor + Hh / 2, 0); shape(0.1, Hh / 2, W / 2 + 0.1, x0 + L + 0.1, d.floor + Hh / 2, 0);
  } else {
    shape(L / 2 + 0.1, d.rail / 2, 0.06, xc, d.floor + d.rail / 2, -W / 2 - 0.06); shape(L / 2 + 0.1, d.rail / 2, 0.06, xc, d.floor + d.rail / 2, W / 2 + 0.06);
    shape(0.06, d.rail / 2, W / 2 + 0.1, x0 - 0.06, d.floor + d.rail / 2, 0); shape(0.08, d.head / 2, W / 2 + 0.1, x0 + L + 0.08, d.floor + d.head / 2, 0);
  }
  w.addBody(tb); ride.tb = tb;
  const st = { x: START_X, v: 0, y: H(START_X), vy: 0, th: 0, w: 0, s0: G / (2 * d.k), air: false, wy: [0, 0] };
  ride.st = st;
  setTruckPose(); tb.position.copy(t.root.position); tb.quaternion.set(0, 0, 0, 1);
  // cargo: move meshes into the world group; bodies at their packed spots
  t.root.updateMatrixWorld(true);
  for (const it of loaded) {
    const lp = localPos(it, it.cell[0], it.cell[1], it.base); lp.y += 0.004;
    const wp = lp.clone().applyMatrix4(t.root.matrixWorld);
    t.root.remove(it.mesh); world.group.add(it.mesh); it.mesh.position.copy(wp); it.mesh.rotation.set(0, it.rot ? Math.PI / 2 : 0, 0); it.inner.scale.set(1, 1, 1);
    const hx = Math.min(it.size.x, it.def.w * S) / 2 - 0.004, hz = Math.min(it.size.z, it.def.d * S) / 2 - 0.004;
    const body = new CANNON.Body({ mass: it.def.mass, material: it.def.bouncy ? mBouncy : mItem, linearDamping: 0.03, angularDamping: 0.1 });
    body.addShape(new CANNON.Box(new CANNON.Vec3(hx, it.size.y / 2, hz)));
    body.position.set(wp.x, wp.y, wp.z); body.quaternion.setFromEuler(0, it.rot ? Math.PI / 2 : 0, 0);
    w.addBody(body); it.body = body; it.status = 'ok';
    if (it.strap) { const c = new CANNON.LockConstraint(tb, body, { maxForce: 500 }); w.addConstraint(c); it.constraint = c; }
    body.addEventListener('collide', (e) => onCollide(it, e));
  }
  ride.total = loaded.reduce((s, i) => s + i.def.value, 0);
  // HUD
  const pips = loaded.map((it) => `<div class="pip" id="pip${it.id}">${thumbs[it.type] ? `<img src="${thumbs[it.type]}" alt="">` : ''}</div>`).join('');
  const top = el(`<div class="top panel ride"><span class="val">${TX[game.route]}</span><div class="prog"><i id="rprog"></i><b id="rtruck">🚚</b><em>🏁</em></div>
      <span class="val" id="rval"></span><button class="btn" style="--c:var(--purple)" id="bSkip">${TX.skip}</button></div>`);
  ui.appendChild(top); ui.appendChild(el(`<div id="pips" class="panel">${pips}</div>`));
  top.querySelector('#bSkip').onclick = (e) => { ride.speedMul = ride.speedMul === 1 ? 3 : 1; e.currentTarget.classList.toggle('on', ride.speedMul > 1); };
  updateRideHud();
  if (d.roof) { toast(TX.closing); sfx.door(); }
  camT.rate = 2;
}
function setTruckPose() {
  const st = ride.st, t = ride.t;
  t.root.position.set(st.x, st.y, 0); t.root.rotation.set(0, 0, st.th); t.root.updateMatrixWorld(true);
}
function onCollide(it, e) {
  if (!ride || it.status !== 'ok' || ride.time < 0.6) return;
  const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
  if (v > 2.5) sfx.thud(v);
  if (!it.def.fragile) return;
  let eff = v; if (e.body.mass >= 10) eff *= 1.6;
  const thr = it.def.fragile * (it.foam ? 2.1 : 1);
  if (eff > thr) {
    if (it.foam && !it.foamUsed) { it.foamUsed = true; it.foam = false; it.foamMesh.visible = false; floater(lang === 'ru' ? 'пена спасла!' : 'foam saved it!', '#8d99ae', it.mesh.position); return; }
    (ride.pendingBreak = ride.pendingBreak || []).push(it);
  }
}
function breakItem(it) {
  if (it.status !== 'ok') return;
  it.status = 'broken'; sfx.crash(); ride.shake = 0.25;
  floater(`${it.def.name[lang]} −${money(it.def.value)}`, '#ef476f', it.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
  it.mesh.traverse((o) => { if (o.isMesh && o.material && o !== it.foamMesh && !Array.isArray(o.material)) { o.material = o.material.clone(); o.material.color && o.material.color.lerp(new THREE.Color(0x555566), 0.6); } });
  it.inner.scale.y *= 0.6; it.inner.rotation.z += 0.3;
  const colors = it.type === 'aqua' ? [0x9ad6ff, 0x2fa6de, 0xff7f11] : [0xffffff, 0xd0d0e0, 0x9a9cb0];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.05 + Math.random() * 0.06), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.3 }));
    m.position.copy(it.mesh.position); m.castShadow = true; world.group.add(m);
    ride.shards.push({ m, v: new THREE.Vector3((Math.random() - 0.3) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 4), life: 1.6 });
  }
  updateRideHud();
}
function loseItem(it) {
  if (it.status === 'lost') return;
  const wasOk = it.status === 'ok'; it.status = 'lost';
  if (it.constraint) { ride.world.removeConstraint(it.constraint); it.constraint = null; }
  if (wasOk) { floater(`${it.def.name[lang]} −${money(it.def.value)}`, '#6c757d', it.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0))); sfx.thud(6); }
  updateRideHud();
}
function updateRideHud() {
  const v = ride.items.filter((i) => i.status === 'ok').reduce((s, i) => s + i.def.value, 0);
  const r = document.getElementById('rval'); if (r) r.textContent = `${TX.cargo}: ${money(v)}`;
  for (const it of ride.items) { const p = document.getElementById('pip' + it.id); if (p) p.className = 'pip ' + it.status; }
}
function rideStep(h) {
  const st = ride.st, t = ride.t, d = t.def, H = ride.H;
  const moving = ride.time > ride.closing;
  const target = !moving ? 0 : st.x > ride.L - 6 ? 0 : d.vmax;
  st.v += Math.sign(target - st.v) * Math.min(Math.abs(target - st.v), (target > st.v ? 3.2 : 7) * h);
  const wx = t.wx, R = t.R;
  const I = 0.32 * (wx[1] - wx[0]) ** 2;
  let fy = -G, tq = 0, contacts = 0;
  wx.forEach((x, k) => {
    const c = Math.cos(st.th), s = Math.sin(st.th);
    const ax = st.x + x * c - R * s, ay = st.y + x * s + R * c;
    const ground = H(ax) + R, comp = ground - ay + st.s0, vpt = st.vy + st.w * x * c;
    let f = 0;
    if (comp > 0) { f = d.k * comp - d.d * vpt; if (f < 0) f = 0; contacts++; }
    if (comp > 0.45) f += (comp - 0.45) * 2000;
    fy += f; tq += f * x * c;
    st.wy[k] = Math.max(ground, ay - 0.35) - ay;
  });
  if (st.air && contacts > 0 && st.vy < -3) ride.shake = Math.min(0.35, -st.vy * 0.04);
  st.air = contacts === 0;
  st.vy += fy * h; st.w += (tq / I) * h; st.w *= st.air ? 0.999 : 0.995;
  st.y += st.vy * h; st.th += st.w * h; st.x += st.v * h;
  const tb = ride.tb, tbAngle = 2 * Math.atan2(tb.quaternion.z, tb.quaternion.w);
  tb.velocity.set((st.x - tb.position.x) / h, (st.y - tb.position.y) / h, 0);
  tb.angularVelocity.set(0, 0, (st.th - tbAngle) / h);
  ride.world.step(h);
  ride.time += h;
}
function rideUpdate(dt) {
  const st = ride.st, t = ride.t, d = t.def;
  if (d.roof) setTruckOpen(t, true, Math.max(0, 1 - ride.time / ride.closing));
  if (ride.time > ride.closing && !ride.started) { ride.started = true; engineStart(); sfx.horn(); }
  ride.slow += ((st.air ? 0.45 : 1) - ride.slow) * Math.min(1, dt * 6);
  let sim = Math.min(dt, 1 / 30) * ride.slow * ride.speedMul;
  while (sim > 1e-6) { const h = Math.min(STEP, sim); rideStep(h); sim -= h; }
  if (ride.pendingBreak) { ride.pendingBreak.forEach(breakItem); ride.pendingBreak = null; }
  setTruckPose();
  for (const w of t.wheels) {
    w.node.rotation.x += st.v * dt * ride.slow * ride.speedMul / t.R;
    w.node.position.y = w.y0 + st.wy[w.front ? 1 : 0] / 2.1;
  }
  const inv = new THREE.Matrix4().copy(t.root.matrixWorld).invert();
  for (const it of ride.items) {
    it.mesh.position.copy(it.body.position); it.mesh.quaternion.copy(it.body.quaternion);
    if (it.status !== 'lost') {
      const lp = it.mesh.position.clone().applyMatrix4(inv);
      if (lp.x < d.x0 - 0.5 || lp.x > d.x0 + t.L + 0.6 || Math.abs(lp.z) > t.W / 2 + 0.5 || lp.y < d.floor - 0.5) loseItem(it);
    }
    if (it.inner.userData.fish) it.inner.userData.fish.forEach((f, i) => { f.position.x = Math.sin(ride.time * 2 + i * 2) * 0.3; });
  }
  for (let i = ride.shards.length - 1; i >= 0; i--) {
    const s = ride.shards[i]; s.v.y -= (s.flutter ? 0.5 : G) * dt; if (s.flutter) s.v.x = Math.sin(s.life * 5 + i) * 1.2; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 8; s.life -= dt;
    const gy = ride.H(s.m.position.x); if (!s.flutter && s.m.position.y < gy) { s.m.position.y = gy; s.v.multiplyScalar(0.3); s.v.y = Math.abs(s.v.y); }
    if (s.life < 0) { world.group.remove(s.m); ride.shards.splice(i, 1); }
  }
  if (!st.air && st.v > 1 && Math.random() < 0.6 * ride.slow) spawnDust(st.x + t.wx[0] - 0.5, ride.H(st.x + t.wx[0]) + 0.15);
  for (let i = ride.dust.length - 1; i >= 0; i--) {
    const p = ride.dust[i]; p.life -= dt; p.m.position.x -= dt * 0.8; p.m.position.y += dt * 0.6; p.m.scale.setScalar(p.s * (2.2 - p.life));
    p.m.material.opacity = Math.max(0, p.life * 0.45); if (p.life <= 0) { world.group.remove(p.m); ride.dust.splice(i, 1); }
  }
  // camera: 3/4 from the near side, slightly behind, looking ahead
  ride.ahead = (ride.ahead || 0) + (Math.min(3.5, st.v * 0.35) - (ride.ahead || 0)) * Math.min(1, dt * 1.2);
  const cx = st.x + (t.wx[0] + t.wx[1]) / 2;
  camT.look.set(cx + ride.ahead, st.y + 1.6, -0.6);
  const zoom = Math.min(2.1, Math.max(1, 1.25 / camera.aspect));
  camT.pos.set(cx - 5.5 * zoom + ride.ahead, st.y + 1.6 + (4.8 + (st.air ? 0.8 : 0)) * zoom, -0.6 + 14.1 * zoom);
  engineSet(st.v);
  const prog = Math.min(1, Math.max(0, (st.x - START_X) / (ride.L - 6 - START_X)));
  const pr = document.getElementById('rprog'); if (pr) pr.style.width = `${prog * 100}%`;
  const tr = document.getElementById('rtruck'); if (tr) tr.style.left = `calc(${prog * 100}% - 12px)`;
  if (!ride.done && st.x > ride.L - 7 && st.v < 0.05) { ride.finishT += dt; if (ride.finishT > 1.0) finishRide(); }
}
function spawnDust(x, y) {
  if (ride.dust.length > 70) return;
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: game.route === 'hwy' ? 0xdddddd : 0xe9cf9f, transparent: true, opacity: 0.5, depthWrite: false }));
  m.position.set(x, y, (Math.random() - 0.3) * 2.4); world.group.add(m);
  ride.dust.push({ m, life: 1, s: 0.7 + Math.random() * 0.7 });
}
function finishRide() {
  ride.done = true; engineStop();
  const ok = ride.items.filter((i) => i.status === 'ok');
  const time = ride.time - ride.closing;
  const bonus = Math.max(0, Math.round((ROUTES[game.route].len / 6 + 18 - time) * 3));
  const value = ok.reduce((s, i) => s + i.def.value, 0);
  const maxValue = ORDER.reduce((s, t) => s + ITEMS[t].value, 0);
  const score = value + bonus, ratio = value / maxValue;
  const stars = ratio >= 0.8 ? 3 : ratio >= 0.55 ? 2 : ratio >= 0.3 ? 1 : 0;
  const isBest = score > best; if (isBest) { best = score; try { localStorage.setItem('wobbly-best', String(best)); } catch (e) { /* ignore */ } }
  if (stars > 0) { sfx.win(); confetti(); } else sfx.crash();
  const row = (type, cls, label, val) => `<div class="${cls}">${thumbs[type] ? `<img src="${thumbs[type]}" alt="">` : ''}<span>${ITEMS[type].name[lang]}<small>${label}</small></span><b>${val}</b></div>`;
  const lines = ride.items.map((i) => row(i.type, i.status === 'ok' ? 'ok' : 'ko', i.status === 'ok' ? TX.intact : i.status === 'broken' ? TX.broken : TX.lost, i.status === 'ok' ? '+' + money(i.def.value) : money(0))).join('')
    + ride.left.map((t) => row(t, 'miss', TX.left, '—')).join('');
  const r = el(`<div id="result"><div class="panel">
    <h1>${stars > 0 ? TX.delivered : TX.resTitle}</h1>
    <div class="stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? 'lit' : ''}" style="animation-delay:${0.2 + i * 0.25}s">★</span>`).join('')}</div>
    <div class="lines">${lines}</div>
    <div class="sumline"><span>${TX.bonus} · ${time.toFixed(1)} s</span><b>+${bonus}</b></div>
    <div class="score">${TX.total}: ${score}${isBest ? ' 🏆' : ''}</div><p class="sub">${TX.best}: ${best}</p>
    <div class="row center"><button class="btn" style="--c:#6c757d" id="rChange">${TX.change}</button><button class="btn big" style="--c:var(--accent)" id="rRepack">${TX.repack}</button></div>
  </div></div>`);
  ui.appendChild(r);
  const reset = () => { if (world) { scene.remove(world.group); world = null; } pack = null; ride = null; };
  r.querySelector('#rRepack').onclick = () => { reset(); startPack(); };
  r.querySelector('#rChange').onclick = () => { reset(); showOrder(); };
  game.lastResult = { score, stars, value, bonus, time, statuses: ride.items.map((i) => i.status) };
}
function confetti() {
  const cols = [0xff9f1c, 0x3a86ff, 0x06d6a0, 0xef476f, 0xffd166, 0x8338ec];
  const st = ride.st;
  for (let i = 0; i < 100; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.22), new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }));
    m.position.set(st.x - 3 + Math.random() * 7, st.y + 7 + Math.random() * 3, -2 + Math.random() * 4); world.group.add(m);
    ride.shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 2, -1 - Math.random() * 2, 0), life: 4.5, flutter: true });
  }
}

// ================================================================== loop
const clock = new THREE.Clock();
let shake = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), now = clock.elapsedTime;
  if (game.stage === 'pack' && pack) packUpdate(dt);
  if (game.stage === 'ride' && ride) {
    if (!ride.done) rideUpdate(dt);
    else for (let i = ride.shards.length - 1; i >= 0; i--) { const s = ride.shards[i]; s.v.y -= (s.flutter ? 0.5 : G) * dt; if (s.flutter) s.v.x = Math.sin(s.life * 5 + i) * 1.2; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 6; s.m.rotation.y += dt * 4; s.life -= dt; if (s.life < 0) { world.group.remove(s.m); ride.shards.splice(i, 1); } }
  }
  if (world) {
    const cx = ride ? ride.st.x : START_X;
    animateRoute(world.anim, now, dt, cx, game.stage === 'ride' || game.stage === 'order');
    sunFollow(cx, world.H(cx));
  }
  const k = Math.min(1, dt * camT.rate);
  camera.position.lerp(camT.pos, k); camLook.lerp(camT.look, Math.min(1, dt * camT.rate * 1.3)); camera.lookAt(camLook);
  if (ride && ride.shake > 0) { ride.shake = Math.max(0, ride.shake - dt); camera.position.x += (Math.random() - 0.5) * ride.shake; camera.position.y += (Math.random() - 0.5) * ride.shake; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ================================================================== boot
function showError(msg) { const l = document.getElementById('loading') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'loading' })); l.style.fontSize = '16px'; l.style.padding = '24px'; l.textContent = 'Error: ' + msg; }
window.addEventListener('error', (e) => showError(e.message));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason && e.reason.message || e.reason)));
(async () => {
  try { await document.fonts.load('900 20px Nunito', 'Аa'); } catch (e) { /* ignore */ }
  const bar = document.querySelector('#loading i');
  await loadModels((p) => { if (bar) bar.style.width = `${Math.round(p * 100)}%`; });
  computeFootprints();
  makeThumbs();
  ensureWorld();
  camera.position.set(START_X + 20, 10, 28); camLook.set(START_X, 1, 0);
  showOrder();
  document.getElementById('loading').remove();
  requestAnimationFrame(frame);
})();
