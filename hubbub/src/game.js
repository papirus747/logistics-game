// Hubbub — playable prototype (Phaser 3). All art is generated in code (no external assets).
(() => {
'use strict';

const W = 960, H = 640;
const COLS = 12, ROWS = 8, CELL = 62;
const OX = Math.round((W - COLS * CELL) / 2), OY = 98;
const COLORS = [0xff9f1c, 0x3a86ff, 0x9b5de5, 0xf15bb5];
const CSS = ['#ff9f1c', '#3a86ff', '#9b5de5', '#f15bb5'];
const DARK = [0xc76d00, 0x1f56b3, 0x6a30b8, 0xb52a7f];
const BASE_SPEED = 1.5;     // cells per second
const SPACING = 1.5;        // cells between crates -> 1 crate/s
const BASE_CAP = 6;
const JAM_TIME = 6;         // seconds a full warehouse survives
const ACCEL = 0.6;          // production speeds up by 60% over the level
const FONT_FAMILY = 'Nunito, Trebuchet MS, Arial, sans-serif';
const D = { board: 0, water: 1, belts: 2, ghost: 3, deco: 4, build: 5, crates: 6, ui3: 7, fx: 8, clouds: 9, draft: 10, hud: 20, overlay: 30 };

// ---------- persistence ----------
const SAVE_KEY = 'hubbub-proto-v1';
let stored = {};
try { stored = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch (e) { stored = {}; }
const save = Object.assign({ stars: {}, coins: 0, up: {}, lang: null, plays: 0, mute: false }, stored);
save.up = Object.assign({ speed: 0, cap: 0, bridge: 0 }, save.up);
if (!save.lang) save.lang = (navigator.language || 'en').startsWith('ru') ? 'ru' : 'en';
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } };

const UPGRADES = [
  { id: 'speed', max: 3, cost: [30, 60, 100], label: { ru: 'Скорость лент +15%', en: 'Belt speed +15%' } },
  { id: 'cap', max: 2, cost: [40, 80], label: { ru: 'Склад +1 место', en: 'Warehouse +1 slot' } },
  { id: 'bridge', max: 2, cost: [50, 100], label: { ru: 'Мост +1 на старте', en: '+1 starting bridge' } },
];

const T = {
  ru: {
    subtitle: 'головоломка о грузах', play: 'Уровни', coins: 'Монеты', upgrades: 'Улучшения',
    delivered: 'Доставлено', cells: 'Клетки', bridges: 'Мосты', eraser: 'Ластик', pause: 'Пауза',
    resume: 'Дальше', menu: 'Меню', adBridges: '+2 моста ▶', win: 'Смена закрыта!', lose: 'Пробка на складе!',
    timeout: 'Время вышло', next: 'Следующий', retry: 'Заново', cont: 'Продолжить ▶', ad: 'Здесь будет реклама…',
    maxed: 'макс.', proto: 'Прототип · v0.2', reward: 'Награда', eraserHint: 'Нажми на ленту, чтобы убрать её (или правый клик)',
    tutorial: 'Тяни от склада к домику того же цвета', time: 'Время',
  },
  en: {
    subtitle: 'a cargo puzzle', play: 'Levels', coins: 'Coins', upgrades: 'Upgrades',
    delivered: 'Delivered', cells: 'Cells', bridges: 'Bridges', eraser: 'Eraser', pause: 'Pause',
    resume: 'Resume', menu: 'Menu', adBridges: '+2 bridges ▶', win: 'Shift complete!', lose: 'Warehouse jammed!',
    timeout: 'Time is up', next: 'Next', retry: 'Retry', cont: 'Continue ▶', ad: 'An ad would play here…',
    maxed: 'max', proto: 'Prototype · v0.2', reward: 'Reward', eraserHint: 'Tap a belt to remove it (or right-click)',
    tutorial: 'Drag from the warehouse to the house of the same colour', time: 'Time',
  },
};
const t = (k) => T[save.lang][k];
const L = (o) => (typeof o === 'string' ? o : o[save.lang]);

const txt = (scene, x, y, s, size, opts = {}) => scene.add.text(x, y, s, Object.assign({
  fontFamily: FONT_FAMILY, fontSize: size + 'px', color: '#ffffff', fontStyle: '700',
}, opts));
const titleTxt = (scene, x, y, s, size, color = '#ffffff') =>
  txt(scene, x, y, s, size, { fontStyle: '900', color, stroke: '#22223b', strokeThickness: Math.max(4, size / 7) });

// ---------- sound (tiny WebAudio synth) ----------
let actx = null;
function sfx(name, pitch = 1) {
  if (save.mute) return;
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const now = actx.currentTime;
    const tone = (f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0 * pitch, now + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * pitch), now + delay + dur);
      g.gain.setValueAtTime(0.0001, now + delay); g.gain.exponentialRampToValueAtTime(vol, now + delay + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g).connect(actx.destination); o.start(now + delay); o.stop(now + delay + dur + 0.02);
    };
    if (name === 'pop') tone(620, 980, 0.09, 'sine', 0.13);
    else if (name === 'tick') tone(900, 700, 0.03, 'square', 0.03);
    else if (name === 'place') { tone(330, 500, 0.08, 'triangle', 0.12); tone(500, 760, 0.1, 'triangle', 0.1, 0.07); }
    else if (name === 'remove') tone(400, 150, 0.15, 'triangle', 0.12);
    else if (name === 'bad') tone(180, 140, 0.08, 'square', 0.04);
    else if (name === 'warn') tone(280, 220, 0.14, 'triangle', 0.1);
    else if (name === 'spawn') { tone(260, 520, 0.12, 'sine', 0.12); tone(520, 780, 0.12, 'sine', 0.08, 0.1); }
    else if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.12, i * 0.11));
    else if (name === 'star') tone(880, 1320, 0.15, 'sine', 0.12);
    else if (name === 'lose') { tone(320, 90, 0.5, 'sawtooth', 0.08); tone(240, 70, 0.5, 'square', 0.04, 0.05); }
    else if (name === 'click') tone(700, 600, 0.04, 'square', 0.04);
  } catch (e) { /* audio not available */ }
}

// ---------- UI helpers ----------
function button(scene, x, y, w, h, label, cb, color = 0x4361ee, size = 20) {
  const g = scene.add.graphics();
  const draw = (hover, down) => {
    g.clear();
    const c = Phaser.Display.Color.ValueToColor(color);
    const top = hover ? c.clone().lighten(10).color : color;
    const shade = c.clone().darken(22).color;
    const dy = down ? 3 : 0;
    g.fillStyle(0x000000, 0.18); g.fillRoundedRect(x - w / 2, y - h / 2 + 6, w, h, 14);
    g.fillStyle(shade, 1); g.fillRoundedRect(x - w / 2, y - h / 2 + 4, w, h, 14);
    g.fillStyle(top, 1); g.fillRoundedRect(x - w / 2, y - h / 2 + dy, w, h - 2, 14);
    g.fillStyle(0xffffff, 0.18); g.fillRoundedRect(x - w / 2 + 6, y - h / 2 + dy + 4, w - 12, h * 0.32, 10);
  };
  draw(false, false);
  const tx = txt(scene, x, y - 1, label, size, { fontStyle: '900', align: 'center', stroke: '#00000033', strokeThickness: 3 }).setOrigin(0.5);
  const zone = scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
  let enabled = true, depth = 0;
  zone.on('pointerover', () => enabled && draw(true, false));
  zone.on('pointerout', () => { draw(false, false); tx.y = y - 1; });
  zone.on('pointerdown', () => { if (!enabled) return; draw(true, true); tx.y = y + 2; });
  zone.on('pointerup', () => {
    if (!enabled) return; draw(true, false); tx.y = y - 1; sfx('click'); cb();
  });
  const api = {
    g, tx, zone,
    setLabel(s) { tx.setText(s); return api; },
    setEnabled(v) { enabled = v; g.setAlpha(v ? 1 : 0.45); tx.setAlpha(v ? 1 : 0.6); return api; },
    setVisible(v) { g.setVisible(v); tx.setVisible(v); zone.setVisible(v); if (!v) zone.disableInteractive(); else zone.setInteractive({ useHandCursor: true }); return api; },
    setColor(c) { color = c; draw(false, false); return api; },
    setDepth(d) { depth = d; g.setDepth(d); tx.setDepth(d + 1); zone.setDepth(d + 2); return api; },
    destroy() { g.destroy(); tx.destroy(); zone.destroy(); },
  };
  return api;
}

const cx = (x) => OX + x * CELL + CELL / 2;
const cy = (y) => OY + y * CELL + CELL / 2;
const key = (x, y) => x + ',' + y;

// ---------- procedural textures ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function makeTex(scene, k, w, h, fn) {
  if (scene.textures.exists(k)) return;
  const tex = scene.textures.createCanvas(k, w, h);
  fn(tex.getContext(), w, h); tex.refresh();
}

function buildTextures(scene) {
  CSS.forEach((col, i) => {
    // crate with a face (3 frames: normal, blink, worried)
    ['', 'B', 'S'].forEach((mode) => makeTex(scene, `crate${mode}${i}`, 40, 40, (c) => {
      rr(c, 4, 6, 32, 32, 7); c.fillStyle = shade(col, -0.25); c.fill();
      rr(c, 4, 3, 32, 31, 7); const gr = c.createLinearGradient(0, 3, 0, 34);
      gr.addColorStop(0, shade(col, 0.15)); gr.addColorStop(1, col); c.fillStyle = gr; c.fill();
      c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(17, 3, 6, 31);
      c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 2; c.strokeRect(8, 7, 24, 23);
      c.fillStyle = '#22223b';
      if (mode === 'B') { c.fillRect(10, 17, 7, 2.5); c.fillRect(23, 17, 7, 2.5); }
      else {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(13.5, 17, 4.5, 0, 7); c.arc(26.5, 17, 4.5, 0, 7); c.fill();
        c.fillStyle = '#22223b'; c.beginPath(); c.arc(14, mode === 'S' ? 16 : 18, 2.3, 0, 7); c.arc(27, mode === 'S' ? 16 : 18, 2.3, 0, 7); c.fill();
      }
      c.strokeStyle = '#22223b'; c.lineWidth = 2; c.beginPath();
      if (mode === 'S') { c.arc(20, 29, 3, Math.PI * 1.1, Math.PI * 1.9); } else { c.arc(20, 23.5, 3.5, 0.15 * Math.PI, 0.85 * Math.PI); }
      c.stroke();
      c.fillStyle = 'rgba(255,120,120,0.45)'; c.beginPath(); c.arc(9, 23, 2.5, 0, 7); c.arc(31, 23, 2.5, 0, 7); c.fill();
    }));
    // warehouse / depot
    makeTex(scene, `wh${i}`, 64, 64, (c) => {
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(32, 56, 28, 7, 0, 0, 7); c.fill();
      rr(c, 8, 24, 48, 32, 4); c.fillStyle = '#f6efe3'; c.fill();
      c.fillStyle = '#e3d6c0'; c.fillRect(8, 48, 48, 8);
      // roller door
      rr(c, 20, 32, 24, 24, 3); c.fillStyle = '#4a4e69'; c.fill();
      c.strokeStyle = '#6c7096'; c.lineWidth = 2;
      for (let y = 36; y < 56; y += 4) { c.beginPath(); c.moveTo(22, y); c.lineTo(42, y); c.stroke(); }
      // roof
      c.beginPath(); c.moveTo(3, 27); c.lineTo(12, 9); c.lineTo(52, 9); c.lineTo(61, 27); c.closePath();
      const gr = c.createLinearGradient(0, 9, 0, 27); gr.addColorStop(0, shade(col, 0.12)); gr.addColorStop(1, shade(col, -0.12));
      c.fillStyle = gr; c.fill();
      c.strokeStyle = shade(col, -0.3); c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)';
      for (let x = 16; x < 52; x += 8) { c.beginPath(); c.moveTo(x, 11); c.lineTo(x - 3, 25); c.stroke(); }
      // little crate sign
      rr(c, 26, 1, 12, 12, 2); c.fillStyle = '#fff'; c.fill(); c.fillStyle = col; c.fillRect(29, 4, 6, 6);
    });
    // receiver house
    makeTex(scene, `rc${i}`, 64, 64, (c) => {
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(32, 56, 24, 6, 0, 0, 7); c.fill();
      c.fillStyle = shade(col, 0.32); c.beginPath(); c.arc(32, 36, 24, 0, 7); c.fill();
      c.strokeStyle = col; c.lineWidth = 4; c.stroke();
      rr(c, 18, 30, 28, 22, 3); c.fillStyle = '#fffaf0'; c.fill();
      c.beginPath(); c.moveTo(12, 32); c.lineTo(32, 13); c.lineTo(52, 32); c.closePath();
      c.fillStyle = col; c.fill(); c.strokeStyle = shade(col, -0.3); c.lineWidth = 2; c.stroke();
      rr(c, 28, 39, 9, 13, 2); c.fillStyle = shade(col, -0.2); c.fill();
      c.fillStyle = '#8ecae6'; c.fillRect(20, 35, 6, 6);
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(32, 25, 3, 0, 7); c.fill();
    });
  });
  makeTex(scene, 'tree', 56, 60, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(28, 52, 18, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#7f5539'; c.fillRect(25, 36, 6, 16);
    [[28, 22, 15, '#2d6a4f'], [18, 30, 11, '#40916c'], [38, 30, 11, '#40916c'], [28, 18, 10, '#52b788']].forEach(([x, y, r, f]) => {
      c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    });
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(24, 14, 4, 0, 7); c.fill();
  });
  makeTex(scene, 'house', 56, 60, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(28, 53, 22, 5, 0, 0, 7); c.fill();
    rr(c, 10, 26, 36, 26, 3); c.fillStyle = '#ffe8d6'; c.fill();
    c.beginPath(); c.moveTo(5, 29); c.lineTo(28, 8); c.lineTo(51, 29); c.closePath(); c.fillStyle = '#d62828'; c.fill();
    c.fillStyle = '#9d0208'; c.fillRect(37, 10, 6, 12);
    c.fillStyle = '#8ecae6'; c.fillRect(15, 33, 9, 9); c.fillRect(32, 33, 9, 9);
    c.fillStyle = '#6f4518'; c.fillRect(24, 40, 8, 12);
  });
  makeTex(scene, 'dot', 12, 12, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(6, 6, 5, 0, 7); c.fill(); });
  makeTex(scene, 'puff', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 2, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  });
  makeTex(scene, 'confetti', 8, 12, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 8, 12); });
  makeTex(scene, 'star', 24, 24, (c) => {
    c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(12 + Math.cos(a) * r, 12 + Math.sin(a) * r); }
    c.closePath(); c.fill();
  });
  makeTex(scene, 'cloud', 180, 90, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.9)';
    [[50, 55, 32], [90, 42, 40], [132, 55, 30], [70, 65, 26], [112, 66, 26]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); });
  });
  makeTex(scene, 'bigstar', 64, 64, (c) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 30, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#ffd166'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#e09f3e'; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(25, 24, 5, 0, 7); c.fill();
  });
  makeTex(scene, 'bigstarOff', 64, 64, (c) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 30, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fill();
  });
  makeTex(scene, 'coin', 24, 24, (c) => {
    c.fillStyle = '#e09f3e'; c.beginPath(); c.arc(12, 13, 10, 0, 7); c.fill();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(12, 11, 10, 0, 7); c.fill();
    c.fillStyle = '#e09f3e'; c.fillRect(10, 6, 4, 10);
  });
}

// ================= BOOT =================
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    buildTextures(this);
    const go = () => this.scene.start('menu');
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('900 20px Nunito', 'АБВabc'), document.fonts.load('700 20px Nunito', 'АБВabc')])
        .then(go, go);
      setTimeout(() => { if (this.scene.isActive('boot')) go(); }, 2500);
    } else go();
  }
}

// ---------- shared background ----------
function drawSky(scene) {
  const g = scene.add.graphics().setDepth(-10);
  g.fillGradientStyle(0x8fd3f4, 0x8fd3f4, 0xbde7f7, 0xbde7f7, 1); g.fillRect(0, 0, W, H);
  return g;
}
function addClouds(scene, count = 3, y0 = 40, y1 = H - 60) {
  const clouds = [];
  for (let i = 0; i < count; i++) {
    const y = Phaser.Math.Between(y0, y1), s = Phaser.Math.FloatBetween(0.6, 1.1);
    const sh = scene.add.image(0, y + 40, 'cloud').setTint(0x000000).setAlpha(0.06).setScale(s).setDepth(D.clouds);
    const cl = scene.add.image(0, y, 'cloud').setAlpha(scene.scene.key === 'game' ? 0.3 : 0.6).setScale(s).setDepth(D.clouds);
    const speed = Phaser.Math.FloatBetween(6, 14);
    const x0 = Phaser.Math.Between(-100, W + 100);
    clouds.push({ cl, sh, speed, x: x0 });
  }
  scene.events.on('update', (_, dt) => {
    for (const c of clouds) {
      c.x += c.speed * dt / 1000; if (c.x > W + 120) c.x = -120;
      c.cl.x = c.x; c.sh.x = c.x + 30;
    }
  });
}

// ================= MENU =================
class MenuScene extends Phaser.Scene {
  constructor() { super('menu'); }
  create() {
    drawSky(this);
    this.decorBelt();
    const title = titleTxt(this, W / 2, 72, 'HUBBUB', 84, '#ffd166').setOrigin(0.5).setDepth(5);
    this.tweens.add({ targets: title, y: 66, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: title, angle: { from: -2, to: 2 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    titleTxt(this, W / 2, 128, t('subtitle'), 24).setOrigin(0.5).setDepth(5);
    button(this, W - 56, 34, 76, 40, save.lang === 'ru' ? 'EN' : 'RU', () => {
      save.lang = save.lang === 'ru' ? 'en' : 'ru'; persist(); this.scene.restart();
    }, 0x4a4e69, 18).setDepth(6);
    button(this, W - 142, 34, 76, 40, save.mute ? '♪ ✕' : '♪', () => { save.mute = !save.mute; persist(); this.scene.restart(); }, 0x4a4e69, 18).setDepth(6);

    // panels
    const pg = this.add.graphics().setDepth(4);
    const panel = (x, y, w, h) => { pg.fillStyle(0x22223b, 0.18); pg.fillRoundedRect(x, y + 6, w, h, 22); pg.fillStyle(0xffffff, 0.92); pg.fillRoundedRect(x, y, w, h, 22); };
    panel(120, 168, 420, 390); panel(580, 168, 280, 390);

    txt(this, 150, 182, t('play'), 28, { fontStyle: '900', color: '#22223b' }).setDepth(5);
    const levels = window.HUBBUB_LEVELS;
    levels.forEach((lv, i) => {
      const unlocked = i === 0 || (save.stars[i - 1] || 0) > 0;
      const y = 252 + i * 62;
      const stars = save.stars[i] || 0;
      const b = button(this, 290, y, 300, 50, `${i + 1}. ${L(lv.name)}`, () => this.scene.start('game', { level: i }),
        unlocked ? COLORS[i % 4] : 0x9a9cb0, 21).setDepth(5);
      if (!unlocked) b.setEnabled(false);
      for (let s = 0; s < 3; s++) {
        this.add.image(468 + s * 28, y, s < stars ? 'bigstar' : 'bigstarOff').setScale(0.42).setDepth(5);
      }
    });

    txt(this, 606, 182, t('upgrades'), 28, { fontStyle: '900', color: '#22223b' }).setDepth(5);
    this.add.image(620, 238, 'coin').setDepth(5);
    this.coinText = txt(this, 638, 225, '', 24, { fontStyle: '900', color: '#e09f3e' }).setDepth(5);
    this.upButtons = UPGRADES.map((u, i) => {
      const y = 310 + i * 78;
      return button(this, 720, y, 240, 62, '', () => {
        const lvl = save.up[u.id];
        if (lvl >= u.max || save.coins < u.cost[lvl]) return;
        save.coins -= u.cost[lvl]; save.up[u.id]++; persist(); sfx('win'); this.refresh();
      }, 0x2a9d8f, 17).setDepth(5);
    });
    this.refresh();
    txt(this, 16, 12, t('proto'), 15, { color: '#22223b' }).setAlpha(0.55).setDepth(5);
    addClouds(this, 3, 20, 160);
  }
  refresh() {
    this.coinText.setText(`${save.coins}`);
    UPGRADES.forEach((u, i) => {
      const lvl = save.up[u.id], b = this.upButtons[i];
      const price = lvl >= u.max ? t('maxed') : `${u.cost[lvl]} ●`;
      b.setLabel(`${L(u.label)}\n${'■'.repeat(lvl)}${'□'.repeat(u.max - lvl)}  ${price}`);
      b.setEnabled(lvl < u.max && save.coins >= u.cost[lvl]);
    });
  }
  decorBelt() {
    // a conveyor running along the bottom with hopping crates
    const g = this.add.graphics().setDepth(1);
    const y = 590;
    g.fillStyle(0x6ab04c, 1); g.fillRect(0, 560, W, 80);
    g.fillStyle(0x3d405b, 1); g.fillRect(0, y - 17, W, 34);
    g.fillStyle(0x5c6080, 1); g.fillRect(0, y - 12, W, 24);
    const rollers = this.add.graphics().setDepth(2);
    const crates = [];
    for (let i = 0; i < 8; i++) crates.push(this.add.image(i * 130, y - 6, `crate${i % 4}`).setDepth(3));
    let ph = 0;
    this.events.on('update', (_, dt) => {
      ph += dt / 1000;
      rollers.clear(); rollers.lineStyle(3, 0x8d91b3, 1);
      for (let x = (ph * 60) % 16; x < W; x += 16) rollers.lineBetween(x, y - 11, x, y + 11);
      crates.forEach((c, i) => {
        c.x = ((i * 130 + ph * 60) % (W + 80)) - 40;
        c.y = y - 8 - Math.abs(Math.sin(ph * 6 + i)) * 6;
        c.setTexture(Math.sin(ph * 1.3 + i * 7) > 0.97 ? `crateB${i % 4}` : `crate${i % 4}`);
      });
    });
  }
}

// ================= GAME =================
class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  init(data) { this.levelIndex = data.level || 0; }

  create() {
    this.lv = window.HUBBUB_LEVELS[this.levelIndex];
    drawSky(this);
    this.input.mouse && this.input.mouse.disableContextMenu();
    save.plays++; persist();

    this.speed = BASE_SPEED * (1 + 0.15 * save.up.speed);
    this.cap = BASE_CAP + save.up.cap;
    this.elapsed = 0; this.delivered = 0; this.combo = 0; this.comboT = 0;
    this.budgetLeft = this.lv.budget;
    this.bridgesLeft = this.lv.bridges + save.up.bridge;
    this.state = 'play'; // play | pause | over
    this.eraser = false; this.usedContinue = false;
    this.belts = []; this.nextBeltId = 1;
    this.occ = new Map(); this.bridgeAt = new Map(); this.blocked = new Map();
    this.buildings = new Map(); this.pending = []; this.draft = null; this.deco = [];

    this.lv.map.forEach((row, y) => {
      if (row.length !== COLS) console.warn('bad row', y, row);
      [...row].forEach((ch, x) => {
        if (ch === '#' || ch === '~') this.blocked.set(key(x, y), ch);
        else if (/[A-D]/.test(ch)) this.addBuilding('W', ch.charCodeAt(0) - 65, x, y, this.lv.interval, true);
        else if (/[a-d]/.test(ch)) this.addBuilding('R', ch.charCodeAt(0) - 97, x, y, 0, true);
      });
    });
    this.lv.spawns.forEach((s) => { this.pending.push(Object.assign({}, s)); this.blocked.set(key(s.x, s.y), 'res'); });

    this.gBoard = this.add.graphics().setDepth(D.board);
    this.gWater = this.add.graphics().setDepth(D.water);
    this.gBelts = this.add.graphics().setDepth(D.belts);
    this.gBridges = this.add.graphics().setDepth(D.crates + 0.5);
    this.gGhost = this.add.graphics().setDepth(D.ghost);
    this.gUI = this.add.graphics().setDepth(D.ui3);
    this.gDraft = this.add.graphics().setDepth(D.draft);
    this.ghostTexts = new Map();
    this.drawBoard();

    // particles
    this.fxDot = this.add.particles(0, 0, 'dot', {
      speed: { min: 80, max: 220 }, lifespan: 550, scale: { start: 0.9, end: 0 }, gravityY: 300, emitting: false,
    }).setDepth(D.fx);
    this.fxStar = this.add.particles(0, 0, 'star', {
      speed: { min: 60, max: 160 }, lifespan: 700, scale: { start: 0.7, end: 0 }, rotate: { min: 0, max: 360 }, emitting: false,
    }).setDepth(D.fx);
    this.fxPuff = this.add.particles(0, 0, 'puff', {
      speed: { min: 20, max: 70 }, lifespan: 600, scale: { start: 0.6, end: 1.6 }, alpha: { start: 0.8, end: 0 }, emitting: false,
    }).setDepth(D.fx);
    this.fxSmoke = this.add.particles(0, 0, 'puff', {
      speedY: { min: -40, max: -20 }, speedX: { min: -8, max: 8 }, lifespan: 1400, scale: { start: 0.3, end: 1 },
      alpha: { start: 0.5, end: 0 }, tint: 0x666666, emitting: false,
    }).setDepth(D.fx);

    this.buildHud();
    this.setupInput();
    addClouds(this, 3, OY, OY + ROWS * CELL);

    if (this.levelIndex === 0) this.showTutorialHand();
    this.cameras.main.fadeIn(300, 143, 211, 244);
  }

  addBuilding(kind, color, x, y, interval, initial) {
    const b = { kind, color, x, y, interval: interval || this.lv.interval, stock: 0, prodT: 0, jam: 0, rr: 0, warnT: 0 };
    b.spr = this.add.image(cx(x), cy(y) - 4, (kind === 'W' ? 'wh' : 'rc') + color).setDepth(D.build + y * 0.01);
    if (!initial) {
      b.spr.y -= 120; b.spr.setScale(0.6);
      this.tweens.add({ targets: b.spr, y: cy(y) - 4, duration: 500, ease: 'Bounce.out' });
      this.tweens.add({ targets: b.spr, scale: 1, duration: 500, ease: 'Back.out' });
      this.time.delayedCall(380, () => {
        this.fxPuff.explode(10, cx(x), cy(y) + 20); this.cameras.main.shake(120, 0.004); sfx('spawn');
      });
    }
    this.buildings.set(key(x, y), b);
    return b;
  }

  bounce(spr, s = 1.2, dur = 110) {
    this.tweens.killTweensOf(spr);
    spr.setScale(1);
    this.tweens.add({ targets: spr, scaleX: s, scaleY: 2 - s, duration: dur, yoyo: true, ease: 'Quad.out' });
  }

  // ---------- drawing ----------
  drawBoard() {
    const g = this.gBoard; g.clear();
    const bw = COLS * CELL, bh = ROWS * CELL;
    g.fillStyle(0x22223b, 0.15); g.fillRoundedRect(OX - 14, OY - 8, bw + 28, bh + 28, 22);
    g.fillStyle(0xe9c46a, 1); g.fillRoundedRect(OX - 14, OY - 14, bw + 28, bh + 28, 22);
    g.fillStyle(0x6ab04c, 1); g.fillRoundedRect(OX - 6, OY - 6, bw + 12, bh + 12, 16);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const px = OX + x * CELL, py = OY + y * CELL;
      g.fillStyle((x + y) % 2 ? 0x8fcf63 : 0x86c75a, 1); g.fillRect(px, py, CELL, CELL);
      // grass tufts
      const h = (x * 73 + y * 151) % 7;
      if (h < 2) { g.fillStyle(0x6ab04c, 1); g.fillTriangle(px + 12 + h * 20, py + 40, px + 15 + h * 20, py + 30, px + 18 + h * 20, py + 40); }
      const b = this.blocked.get(key(x, y));
      if (b === '#') {
        const tex = (x * 7 + y * 3) % 3 === 0 ? 'house' : 'tree';
        const im = this.add.image(px + CELL / 2, py + CELL / 2 - 4, tex).setDepth(D.deco + y * 0.01);
        if (tex === 'tree') this.tweens.add({ targets: im, angle: { from: -2.5, to: 2.5 }, duration: 1600 + (x * 97) % 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        else this.deco.push({ smoke: [px + CELL / 2 + 12, py + 8], t: Math.random() * 2 });
      }
    }
  }

  drawWater() {
    const g = this.gWater; g.clear();
    for (const [k, v] of this.blocked) {
      if (v !== '~') continue;
      const [x, y] = k.split(',').map(Number);
      const px = OX + x * CELL, py = OY + y * CELL;
      g.fillStyle(0x48b5e0, 1); g.fillRect(px, py, CELL, CELL);
      g.lineStyle(3, 0xbde7f7, 0.8);
      for (let r = 0; r < 2; r++) {
        const yy = py + 18 + r * 26, off = Math.sin(this.elapsed * 2 + x + r) * 6;
        g.beginPath(); g.moveTo(px + 10 + off, yy); g.lineTo(px + 20 + off, yy - 5); g.lineTo(px + 30 + off, yy); g.lineTo(px + 40 + off, yy - 5); g.strokePath();
      }
    }
  }

  beltPoint(belt, d) {
    const n = belt.path.length - 1;
    d = Math.max(0, Math.min(n, d));
    const i = Math.min(Math.floor(d), n - 1), f = d - i;
    const a = belt.path[i], b = belt.path[i + 1];
    return [cx(a[0]) + (cx(b[0]) - cx(a[0])) * f, cy(a[1]) + (cy(b[1]) - cy(a[1])) * f];
  }

  strokePath(g, path, width, color, alpha = 1, from = 0, to = path.length - 1) {
    g.lineStyle(width, color, alpha);
    g.beginPath(); g.moveTo(cx(path[from][0]), cy(path[from][1]));
    for (let i = from + 1; i <= to; i++) g.lineTo(cx(path[i][0]), cy(path[i][1]));
    g.strokePath();
    g.fillStyle(color, alpha);
    for (let i = from; i <= to; i++) g.fillCircle(cx(path[i][0]), cy(path[i][1]), width / 2);
  }

  drawBelts() {
    const g = this.gBelts; g.clear();
    const gb = this.gBridges; gb.clear();
    const moveRollers = (gr, belt, from, to) => {
      const phase = (this.elapsed * this.speed * 4) % 1;
      gr.lineStyle(3, 0x9fa3c7, 1);
      for (let d = from + phase / 4; d < to; d += 0.25) {
        if (d < 0.5 || d > belt.path.length - 1.5) continue;
        const [x, y] = this.beltPoint(belt, d), [x2, y2] = this.beltPoint(belt, d + 0.02);
        const ang = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
        const ox = Math.cos(ang) * 11, oy = Math.sin(ang) * 11;
        gr.lineBetween(x - ox, y - oy, x + ox, y + oy);
      }
    };
    for (const belt of this.belts) {
      const p = belt.path;
      const app = belt.appear; // 0..1 build animation
      const to = Math.max(1, Math.ceil((p.length - 1) * app));
      this.strokePath(g, p, 38, 0x000000, 0.12, 0, to);
      this.strokePath(g, p, 34, this.eraser ? 0xa4161a : 0x3d405b, 1, 0, to);
      this.strokePath(g, p, 24, 0x5c6080, 1, 0, to);
      if (app >= 1) moveRollers(g, belt, 0, p.length - 1);
      g.lineStyle(4, COLORS[belt.color], 0.9);
      g.beginPath(); g.moveTo(cx(p[0][0]), cy(p[0][1])); for (let i = 1; i <= to; i++) g.lineTo(cx(p[i][0]), cy(p[i][1])); g.strokePath();
    }
    // bridges are drawn above crates of the belt below
    for (const [k, id] of this.bridgeAt) {
      const belt = this.belts.find((b) => b.id === id); if (!belt || belt.appear < 1) continue;
      const i = belt.path.findIndex((p) => key(p[0], p[1]) === k);
      const a = belt.path[i - 1], m = belt.path[i], c = belt.path[i + 1];
      const x1 = (cx(a[0]) + cx(m[0])) / 2, y1 = (cy(a[1]) + cy(m[1])) / 2;
      const x2 = (cx(c[0]) + cx(m[0])) / 2, y2 = (cy(c[1]) + cy(m[1])) / 2;
      gb.lineStyle(46, 0x000000, 0.2); gb.lineBetween(x1 + 4, y1 + 6, x2 + 4, y2 + 6);
      gb.lineStyle(44, 0x9c6644, 1); gb.lineBetween(x1, y1, x2, y2);
      gb.lineStyle(36, 0xddb892, 1); gb.lineBetween(x1, y1, x2, y2);
      gb.lineStyle(24, 0x5c6080, 1); gb.lineBetween(x1, y1, x2, y2);
      gb.lineStyle(4, COLORS[belt.color], 0.9); gb.lineBetween(x1, y1, x2, y2);
    }
  }

  drawCrates() {
    for (const belt of this.belts) for (const it of belt.items) {
      const [x, y] = this.beltPoint(belt, it.d);
      const hop = Math.abs(Math.sin(it.d * Math.PI * 2)) * 5;
      const onBridge = this.bridgeAt.get(this.cellKeyAt(belt, it.d)) === belt.id;
      it.spr.setPosition(x, y - 6 - hop).setDepth(onBridge ? D.crates + 0.6 : D.crates);
      it.blink -= this.game.loop.delta / 1000;
      if (it.blink < 0) it.blink = Phaser.Math.FloatBetween(1.5, 4);
      it.spr.setTexture((it.blink < 0.12 ? 'crateB' : 'crate') + belt.color);
    }
  }

  cellKeyAt(belt, d) {
    const i = Math.round(Math.max(0, Math.min(belt.path.length - 1, d)));
    return key(belt.path[i][0], belt.path[i][1]);
  }

  drawOverlayUI() {
    const g = this.gUI; g.clear();
    for (const b of this.buildings.values()) {
      if (b.kind !== 'W') continue;
      const px = cx(b.x), py = cy(b.y);
      const full = b.stock >= this.cap;
      // stock pips as little crates over the roof
      const n = this.cap, w = 9, gap = 2, tw = n * w + (n - 1) * gap;
      g.fillStyle(0x22223b, 0.55); g.fillRoundedRect(px - tw / 2 - 4, py + 26, tw + 8, 13, 6);
      for (let i = 0; i < n; i++) {
        const filled = i < b.stock;
        g.fillStyle(filled ? (full ? 0xff4d4d : COLORS[b.color]) : 0xffffff, filled ? 1 : 0.25);
        g.fillRect(px - tw / 2 + i * (w + gap), py + 28, w, 9);
      }
      if (b.jam > 0) {
        const frac = Math.min(1, b.jam / JAM_TIME);
        g.lineStyle(6, 0xffffff, 0.6); g.strokeCircle(px, py, 38);
        g.lineStyle(6, 0xff3b3b, 1);
        g.beginPath(); g.arc(px, py, 38, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false); g.strokePath();
      }
    }
    // ghosts of upcoming buildings
    const gg = this.gGhost; gg.clear();
    for (const s of this.pending) {
      const px = cx(s.x), py = cy(s.y), left = s.t - this.elapsed;
      const a = left < 10 ? 0.55 + 0.45 * Math.sin(this.elapsed * 10) : 0.5;
      gg.fillStyle(COLORS[s.color], 0.18); gg.fillRoundedRect(px - 26, py - 26, 52, 52, s.kind === 'W' ? 8 : 26);
      gg.lineStyle(3, COLORS[s.color], a); gg.strokeRoundedRect(px - 26, py - 26, 52, 52, s.kind === 'W' ? 8 : 26);
      let tx = this.ghostTexts.get(s);
      if (!tx) { tx = titleTxt(this, px, py, '', 20).setOrigin(0.5).setDepth(D.ghost + 0.1); this.ghostTexts.set(s, tx); }
      tx.setText(Math.ceil(left) <= 15 ? String(Math.ceil(left)) : '?');
    }
  }

  drawDraft() {
    const g = this.gDraft; g.clear();
    if (!this.draft) return;
    const d = this.draft;
    const pulse = 0.5 + 0.15 * Math.sin(this.elapsed * 10 + this.time.now / 100);
    this.strokePath(g, d.path, 34, 0xffffff, 0.5, 0, d.path.length - 1);
    this.strokePath(g, d.path, 26, COLORS[d.color], pulse + 0.2, 0, d.path.length - 1);
    for (const k of d.bridges) {
      const [x, y] = k.split(',').map(Number);
      g.lineStyle(4, 0xddb892, 1); g.strokeRoundedRect(cx(x) - 22, cy(y) - 22, 44, 44, 8);
    }
    // target receivers glow
    for (const b of this.buildings.values()) {
      if (b.kind === 'R' && b.color === d.color) {
        g.lineStyle(5, 0xffffff, 0.4 + 0.4 * Math.sin(this.time.now / 120)); g.strokeCircle(cx(b.x), cy(b.y) - 2, 32);
      }
    }
    if (d.bad) {
      const [x, y] = d.bad; const px = cx(x), py = cy(y);
      g.lineStyle(6, 0xff3b3b, 0.9); g.lineBetween(px - 14, py - 14, px + 14, py + 14); g.lineBetween(px + 14, py - 14, px - 14, py + 14);
    }
  }

  // ---------- HUD ----------
  buildHud() {
    const g = this.add.graphics().setDepth(D.hud);
    g.fillStyle(0x22223b, 0.2); g.fillRoundedRect(12, 12, W - 24, 70, 18);
    g.fillStyle(0xffffff, 0.94); g.fillRoundedRect(12, 8, W - 24, 70, 18);
    txt(this, 32, 14, `${this.levelIndex + 1}. ${L(this.lv.name)}`, 20, { fontStyle: '900', color: '#22223b' }).setDepth(D.hud);
    // progress bar
    this.barG = this.add.graphics().setDepth(D.hud);
    this.goalText = txt(this, 32, 44, '', 17, { color: '#4a4e69' }).setDepth(D.hud);
    this.timeText = txt(this, 380, 30, '', 22, { fontStyle: '900', color: '#22223b' }).setDepth(D.hud);
    this.resText = txt(this, 470, 20, '', 16, { color: '#4a4e69', lineSpacing: 2 }).setDepth(D.hud);
    this.barShown = 0;
    this.btnEraser = button(this, W - 318, 42, 112, 44, t('eraser'), () => this.toggleEraser(), 0x4a4e69, 17).setDepth(D.hud);
    this.btnAd = button(this, W - 186, 42, 136, 44, t('adBridges'), () => this.watchAd(() => {
      this.bridgesLeft += 2; this.btnAd.setEnabled(false); this.updateHud();
    }), 0x9b5de5, 16).setDepth(D.hud);
    this.btnPause = button(this, W - 72, 42, 76, 44, 'II', () => this.togglePause(), 0x4a4e69, 20).setDepth(D.hud);
    if (this.lv.bridges === 0 && save.up.bridge === 0) this.btnAd.setVisible(false);
    this.updateHud();
  }

  updateHud() {
    this.goalText.setText(`${t('delivered')}: ${this.delivered}/${this.lv.goal}`);
    const target = Math.min(1, this.delivered / this.lv.goal);
    this.barShown += (target - this.barShown) * 0.2;
    const g = this.barG; g.clear();
    const bx = 196, by = 50, bw = 160, bh = 14;
    g.fillStyle(0xe5e5ef, 1); g.fillRoundedRect(bx, by, bw, bh, 7);
    if (this.barShown > 0.01) { g.fillStyle(0x06d6a0, 1); g.fillRoundedRect(bx, by, Math.max(14, bw * this.barShown), bh, 7);
      g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(bx + 3, by + 2, Math.max(8, bw * this.barShown - 6), 4, 2); }
    const left = Math.max(0, this.lv.time - this.elapsed);
    this.timeText.setText(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`);
    this.timeText.setColor(left < 20 ? '#e63946' : '#22223b');
    const used = this.draft ? Math.max(0, this.draft.path.length - 2) : 0;
    const br = this.draft ? this.draft.bridges.length : 0;
    this.resText.setText(`${t('cells')}: ${this.budgetLeft - used}/${this.lv.budget}\n${t('bridges')}: ${this.bridgesLeft - br}`);
  }

  toggleEraser() {
    this.eraser = !this.eraser;
    this.btnEraser.setColor(this.eraser ? 0xe63946 : 0x4a4e69);
    this.toast(this.eraser ? t('eraserHint') : '');
  }

  toast(s) {
    if (this.toastText) { this.toastText.destroy(); this.toastText = null; }
    if (!s) return;
    this.toastText = titleTxt(this, W / 2, OY + ROWS * CELL + 22, s, 19).setOrigin(0.5).setDepth(D.hud);
  }

  togglePause() {
    if (this.state !== 'play') return;
    this.state = 'pause';
    const objs = [];
    objs.push(this.add.rectangle(W / 2, H / 2, W, H, 0x22223b, 0.6).setInteractive().setDepth(D.overlay));
    objs.push(titleTxt(this, W / 2, H / 2 - 100, t('pause'), 48).setOrigin(0.5).setDepth(D.overlay));
    const close = () => objs.forEach((o) => o.destroy());
    objs.push(button(this, W / 2, H / 2 - 10, 240, 56, t('resume'), () => { close(); this.state = 'play'; }, 0x06d6a0, 22).setDepth(D.overlay));
    objs.push(button(this, W / 2, H / 2 + 60, 240, 56, t('retry'), () => this.scene.restart({ level: this.levelIndex }), 0x4361ee, 22).setDepth(D.overlay));
    objs.push(button(this, W / 2, H / 2 + 130, 240, 56, t('menu'), () => this.scene.start('menu'), 0x4a4e69, 22).setDepth(D.overlay));
  }

  watchAd(onDone) {
    const prev = this.state; this.state = 'pause';
    const bg = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.85).setInteractive().setDepth(D.overlay + 10);
    const tx = titleTxt(this, W / 2, H / 2, t('ad'), 30).setOrigin(0.5).setDepth(D.overlay + 10);
    this.time.delayedCall(1500, () => { bg.destroy(); tx.destroy(); this.state = prev; onDone(); });
  }

  showTutorialHand() {
    const w = [...this.buildings.values()].find((b) => b.kind === 'W');
    const r = [...this.buildings.values()].find((b) => b.kind === 'R' && b.color === w.color);
    const hand = titleTxt(this, cx(w.x), cy(w.y), '👆', 40).setOrigin(0.3, 0).setDepth(D.hud);
    this.toast(t('tutorial'));
    this.tutorial = this.tweens.add({
      targets: hand, x: cx(r.x), duration: 1400, delay: 300, repeat: -1, repeatDelay: 500, ease: 'Sine.inOut',
      onRepeat: () => hand.setAlpha(1),
    });
    this.tutorialHand = hand;
  }
  hideTutorial() {
    if (!this.tutorialHand) return;
    this.tutorial.stop(); this.tutorialHand.destroy(); this.tutorialHand = null; this.toast('');
  }

  // ---------- input ----------
  cellAt(p) {
    const x = Math.floor((p.x - OX) / CELL), y = Math.floor((p.y - OY) / CELL);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? [x, y] : null;
  }

  setupInput() {
    this.input.on('pointerdown', (p, over) => {
      if (this.state !== 'play' || over.length) return;
      const c = this.cellAt(p); if (!c) return;
      const k = key(c[0], c[1]);
      if (p.rightButtonDown() || this.eraser) {
        const id = this.bridgeAt.get(k) || this.occ.get(k);
        if (id) this.removeBelt(id);
        return;
      }
      const b = this.buildings.get(k);
      if (b && b.kind === 'W') {
        this.draft = { color: b.color, path: [c], bridges: [], from: b, bad: null };
        this.bounce(b.spr, 1.12); sfx('tick');
      }
    });
    this.input.on('pointermove', (p) => {
      if (!this.draft || !p.isDown || this.state !== 'play') return;
      const c = this.cellAt(p); if (!c) return;
      for (let guard = 0; guard < 24 && this.draft; guard++) {
        const last = this.draft.path[this.draft.path.length - 1];
        const dx = c[0] - last[0], dy = c[1] - last[1];
        if (!dx && !dy) break;
        const step = Math.abs(dx) >= Math.abs(dy) ? [last[0] + Math.sign(dx), last[1]] : [last[0], last[1] + Math.sign(dy)];
        if (!this.tryStep(step)) {
          const alt = Math.abs(dx) >= Math.abs(dy) ? (dy ? [last[0], last[1] + Math.sign(dy)] : null) : (dx ? [last[0] + Math.sign(dx), last[1]] : null);
          if (!alt || !this.tryStep(alt)) break;
        }
      }
      this.updateHud();
    });
    const end = () => { if (this.draft) { this.draft = null; this.updateHud(); } };
    this.input.on('pointerup', end);
    this.input.on('pointerupoutside', end);
  }

  tryStep(c) {
    const d = this.draft, path = d.path;
    const k = key(c[0], c[1]);
    if (path.length >= 2 && path[path.length - 2][0] === c[0] && path[path.length - 2][1] === c[1]) {
      const lk = key(...path[path.length - 1]);
      d.bridges = d.bridges.filter((b) => b !== lk);
      path.pop(); d.bad = null; sfx('tick', 0.8); return true;
    }
    const last = path[path.length - 1];
    const dir = [c[0] - last[0], c[1] - last[1]];
    const lastK = key(last[0], last[1]);
    if (d.bridges.includes(lastK)) {
      const prev = path[path.length - 2];
      if (last[0] - prev[0] !== dir[0] || last[1] - prev[1] !== dir[1]) return this.bad(c);
    }
    if (path.some((p) => p[0] === c[0] && p[1] === c[1])) return this.bad(c);
    const b = this.buildings.get(k);
    if (b) {
      if (b.kind === 'R' && b.color === d.color) { path.push(c); this.commitDraft(); return false; }
      return this.bad(c);
    }
    if (this.blocked.has(k)) return this.bad(c);
    if (path.length > this.budgetLeft) return this.bad(c); // path.length-1 cells used + 1 new
    const base = this.occ.get(k);
    if (base) {
      if (this.bridgeAt.has(k) || d.bridges.length >= this.bridgesLeft) return this.bad(c);
      const belt = this.belts.find((x) => x.id === base);
      const i = belt.path.findIndex((p) => key(p[0], p[1]) === k);
      const a = belt.path[i - 1], n = belt.path[i + 1];
      const horiz = a[1] === n[1], vert = a[0] === n[0];
      if (!((horiz && dir[0] === 0) || (vert && dir[1] === 0))) return this.bad(c);
      d.bridges.push(k);
    }
    path.push(c); d.bad = null; sfx('tick', 1 + path.length * 0.03);
    return true;
  }

  bad(c) {
    const d = this.draft;
    if (!d.bad || d.bad[0] !== c[0] || d.bad[1] !== c[1]) sfx('bad');
    d.bad = c; return false;
  }

  commitDraft() {
    const d = this.draft; this.draft = null;
    this.hideTutorial();
    const belt = { id: this.nextBeltId++, color: d.color, path: d.path, items: [], from: d.from, len: d.path.length - 1, cells: d.path.length - 2, appear: 0 };
    this.belts.push(belt);
    for (let i = 1; i < d.path.length - 1; i++) {
      const k = key(d.path[i][0], d.path[i][1]);
      if (d.bridges.includes(k)) this.bridgeAt.set(k, belt.id); else this.occ.set(k, belt.id);
    }
    this.budgetLeft -= belt.cells;
    this.bridgesLeft -= d.bridges.length;
    belt.bridgeCount = d.bridges.length;
    // build animation: belt "unrolls" with sparkles
    this.tweens.add({ targets: belt, appear: 1, duration: 60 * belt.len + 100 });
    d.path.forEach((p, i) => this.time.delayedCall(i * 60, () => {
      this.fxStar.setParticleTint(COLORS[belt.color]);
      this.fxStar.explode(3, cx(p[0]), cy(p[1])); sfx('tick', 1 + i * 0.05);
    }));
    const r = this.buildings.get(key(...d.path[d.path.length - 1]));
    this.time.delayedCall(60 * belt.len, () => { this.bounce(r.spr, 1.25, 140); sfx('place'); });
    this.updateHud();
  }

  removeBelt(id) {
    const belt = this.belts.find((b) => b.id === id); if (!belt) return;
    this.belts = this.belts.filter((b) => b.id !== id);
    for (let i = 1; i < belt.path.length - 1; i++) {
      const k = key(belt.path[i][0], belt.path[i][1]);
      this.fxPuff.explode(2, cx(belt.path[i][0]), cy(belt.path[i][1]));
      if (this.bridgeAt.get(k) === id) { this.bridgeAt.delete(k); continue; }
      if (this.occ.get(k) === id) {
        this.occ.delete(k);
        const over = this.bridgeAt.get(k);
        if (over) {
          this.bridgeAt.delete(k); this.occ.set(k, over);
          const ob = this.belts.find((b) => b.id === over); if (ob) ob.bridgeCount--;
          this.bridgesLeft++;
        }
      }
    }
    for (const it of belt.items) {
      const spr = it.spr;
      this.tweens.add({ targets: spr, y: spr.y - 30, alpha: 0, angle: Phaser.Math.Between(-90, 90), duration: 400, onComplete: () => spr.destroy() });
    }
    this.budgetLeft += belt.cells;
    this.bridgesLeft += belt.bridgeCount;
    sfx('remove');
    this.updateHud();
  }

  // ---------- simulation ----------
  update(time, delta) {
    if (this.state === 'play') this.step(Math.min(delta / 1000, 0.05));
    this.drawWater(); this.drawBelts(); this.drawCrates(); this.drawOverlayUI(); this.drawDraft();
    // jam shake + chimney smoke
    for (const b of this.buildings.values()) {
      if (b.kind !== 'W') continue;
      const full = b.stock >= this.cap && this.state === 'play';
      const amp = full ? 1 + 3 * (b.jam / JAM_TIME) : 0;
      b.spr.x = cx(b.x) + (amp ? Phaser.Math.FloatBetween(-amp, amp) : 0);
      if (full) b.spr.setTint(Math.sin(time / 80) > 0 ? 0xffb3b3 : 0xffffff); else b.spr.clearTint();
    }
    for (const dco of this.deco) {
      dco.t -= delta / 1000;
      if (dco.t < 0) { dco.t = 0.9; this.fxSmoke.emitParticleAt(dco.smoke[0], dco.smoke[1]); }
    }
    if (Math.abs(this.barShown - this.delivered / this.lv.goal) > 0.001) this.updateHud();
  }

  step(dt) {
    this.elapsed += dt;
    this.comboT -= dt; if (this.comboT < 0) this.combo = 0;
    for (const s of [...this.pending]) if (this.elapsed >= s.t) {
      this.pending = this.pending.filter((p) => p !== s);
      const tx = this.ghostTexts.get(s); if (tx) tx.destroy();
      this.blocked.delete(key(s.x, s.y));
      this.addBuilding(s.kind, s.color, s.x, s.y, s.interval, false);
    }
    const mult = 1 + ACCEL * Math.min(1, this.elapsed / this.lv.time);
    for (const b of this.buildings.values()) {
      if (b.kind !== 'W') continue;
      b.prodT += dt * mult;
      if (b.prodT >= b.interval) {
        b.prodT -= b.interval;
        if (b.stock < this.cap) { b.stock++; this.bounce(b.spr, 1.1, 90); }
      }
      const out = this.belts.filter((x) => x.from === b && x.appear >= 1);
      if (out.length && b.stock > 0) {
        for (let n = 0; n < out.length; n++) {
          const belt = out[(b.rr + n) % out.length];
          const lastItem = belt.items[belt.items.length - 1];
          if (!lastItem || lastItem.d >= SPACING) {
            const spr = this.add.image(cx(b.x), cy(b.y), 'crate' + belt.color).setDepth(D.crates).setScale(0.2);
            this.tweens.add({ targets: spr, scale: 1, duration: 260, ease: 'Back.out' });
            belt.items.push({ d: 0, spr, blink: Phaser.Math.FloatBetween(0.5, 3) });
            b.stock--; b.rr = (b.rr + n + 1) % out.length; break;
          }
        }
      }
      if (b.stock >= this.cap) {
        b.jam += dt; b.warnT -= dt;
        if (b.warnT <= 0) { b.warnT = 1; sfx('warn', 1 + b.jam / JAM_TIME); }
      } else { b.jam = Math.max(0, b.jam - dt * 0.5); b.warnT = 0; }
      if (b.jam >= JAM_TIME) return this.finish('jam', b);
    }
    for (const belt of this.belts) {
      for (const it of belt.items) it.d += this.speed * dt;
      while (belt.items.length && belt.items[0].d >= belt.len) this.deliver(belt, belt.items.shift());
    }
    if (this.delivered >= this.lv.goal) return this.finish('win');
    if (this.elapsed >= this.lv.time) return this.finish('timeout');
    this.updateHud();
  }

  deliver(belt, it) {
    this.delivered++;
    const end = belt.path[belt.path.length - 1];
    const r = this.buildings.get(key(end[0], end[1]));
    const x = cx(end[0]), y = cy(end[1]);
    this.tweens.add({ targets: it.spr, scale: 0, y: y - 10, duration: 160, ease: 'Back.in', onComplete: () => it.spr.destroy() });
    this.bounce(r.spr, 1.22, 100);
    this.fxDot.setParticleTint(COLORS[belt.color]);
    this.fxDot.explode(8, x, y - 8);
    this.combo = Math.min(this.combo + 1, 12); this.comboT = 1.2;
    sfx('pop', 1 + this.combo * 0.04);
    const plus = titleTxt(this, x, y - 30, '+1', 22, CSS[belt.color]).setOrigin(0.5).setDepth(D.fx);
    this.tweens.add({ targets: plus, y: y - 70, alpha: 0, duration: 800, ease: 'Cubic.out', onComplete: () => plus.destroy() });
  }

  // ---------- end of level ----------
  finish(result, jammed) {
    this.state = 'over'; this.draft = null; this.updateHud();
    if (jammed) this.jammedColor = jammed.color;
    const win = result === 'win';
    if (win) {
      sfx('win');
      const conf = this.add.particles(0, 0, 'confetti', {
        x: { min: 0, max: W }, y: -20, speedY: { min: 150, max: 320 }, speedX: { min: -60, max: 60 },
        rotate: { min: 0, max: 360 }, lifespan: 3000, quantity: 3, frequency: 30,
        tint: COLORS.concat([0x06d6a0, 0xffd166]), scale: { min: 0.7, max: 1.2 },
      }).setDepth(D.overlay + 5);
      this.time.delayedCall(1200, () => conf.stop());
    } else {
      sfx('lose');
      this.cameras.main.shake(400, 0.012);
      this.cameras.main.flash(250, 255, 60, 60);
      if (jammed) {
        this.fxPuff.explode(20, cx(jammed.x), cy(jammed.y));
        for (let i = 0; i < 6; i++) {
          const c = this.add.image(cx(jammed.x), cy(jammed.y), 'crateS' + jammed.color).setDepth(D.fx);
          this.tweens.add({ targets: c, x: c.x + Phaser.Math.Between(-90, 90), y: c.y + Phaser.Math.Between(-80, 40), angle: Phaser.Math.Between(-180, 180), duration: 600, ease: 'Cubic.out' });
          this.tweens.add({ targets: c, alpha: 0, delay: 1800, duration: 400, onComplete: () => c.destroy() });
        }
      }
    }
    this.time.delayedCall(win ? 500 : 700, () => this.showResult(result));
  }

  showResult(result) {
    const win = result === 'win';
    const objs = [];
    const close = () => objs.forEach((o) => o.destroy());
    const OD = D.overlay;
    objs.push(this.add.rectangle(W / 2, H / 2, W, H, 0x22223b, 0.55).setInteractive().setDepth(OD));
    const panel = this.add.graphics().setDepth(OD);
    panel.fillStyle(0x000000, 0.2); panel.fillRoundedRect(W / 2 - 240, H / 2 - 190, 480, 390, 28);
    panel.fillStyle(0xffffff, 1); panel.fillRoundedRect(W / 2 - 240, H / 2 - 198, 480, 390, 28);
    objs.push(panel);
    panel.setScale(0.8); panel.setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 1, duration: 200 });
    this.tweens.add({ targets: panel, scale: 1, duration: 300, ease: 'Back.out', x: { from: W / 2 * 0.2, to: 0 }, y: { from: H / 2 * 0.2, to: 0 } });
    const head = titleTxt(this, W / 2, H / 2 - 160, win ? t('win') : result === 'jam' ? t('lose') : t('timeout'), 36,
      win ? '#06d6a0' : '#ff6b6b').setOrigin(0.5).setDepth(OD + 1);
    objs.push(head);
    if (win) {
      const share = this.budgetLeft / this.lv.budget;
      const stars = 1 + (share >= 0.25 ? 1 : 0) + (share >= 0.5 ? 1 : 0);
      const coins = stars * 10 + Math.floor(this.delivered / 5);
      save.stars[this.levelIndex] = Math.max(save.stars[this.levelIndex] || 0, stars);
      save.coins += coins; persist();
      for (let i = 0; i < 3; i++) {
        objs.push(this.add.image(W / 2 + (i - 1) * 78, H / 2 - 88 + (i === 1 ? -10 : 0), 'bigstarOff').setDepth(OD + 1));
        if (i < stars) {
          const s = this.add.image(W / 2 + (i - 1) * 78, H / 2 - 88 + (i === 1 ? -10 : 0), 'bigstar').setDepth(OD + 2).setScale(0);
          objs.push(s);
          this.tweens.add({ targets: s, scale: 1.1, duration: 350, delay: 350 + i * 300, ease: 'Back.out',
            onStart: () => { sfx('star', 1 + i * 0.15); this.fxStar.setParticleTint(0xffd166); this.fxStar.setDepth(OD + 3); this.fxStar.explode(10, s.x, s.y); } });
        }
      }
      objs.push(txt(this, W / 2, H / 2 - 22, `${t('cells')}: ${this.budgetLeft}/${this.lv.budget}`, 18, { color: '#4a4e69' }).setOrigin(0.5).setDepth(OD + 1));
      objs.push(this.add.image(W / 2 - 50, H / 2 + 12, 'coin').setDepth(OD + 1));
      const coinTx = txt(this, W / 2 - 32, H / 2 + 12, `+${coins}`, 26, { fontStyle: '900', color: '#e09f3e' }).setOrigin(0, 0.5).setDepth(OD + 1);
      objs.push(coinTx);
      const dbl = button(this, W / 2, H / 2 + 62, 250, 48, `×2  ▶`, () => this.watchAd(() => {
        save.coins += coins; persist(); dbl.setEnabled(false); coinTx.setText(`+${coins * 2}`); this.bounce(coinTx, 1.3); this.state = 'over';
      }), 0x9b5de5, 20).setDepth(OD + 1);
      objs.push(dbl);
      const hasNext = this.levelIndex + 1 < window.HUBBUB_LEVELS.length;
      if (hasNext) objs.push(button(this, W / 2, H / 2 + 120, 250, 50, t('next'), () => this.scene.start('game', { level: this.levelIndex + 1 }), 0x06d6a0, 22).setDepth(OD + 1));
      objs.push(button(this, W / 2 - 66, H / 2 + 172, 120, 40, t('retry'), () => this.scene.restart({ level: this.levelIndex }), 0x4361ee, 17).setDepth(OD + 1));
      objs.push(button(this, W / 2 + 66, H / 2 + 172, 120, 40, t('menu'), () => this.scene.start('menu'), 0x4a4e69, 17).setDepth(OD + 1));
    } else {
      objs.push(this.add.image(W / 2, H / 2 - 85, 'crateS' + (this.jammedColor !== undefined ? this.jammedColor : 0)).setScale(1.8).setDepth(OD + 1));
      objs.push(txt(this, W / 2, H / 2 - 30, `${t('delivered')}: ${this.delivered}/${this.lv.goal}`, 20, { color: '#4a4e69' }).setOrigin(0.5).setDepth(OD + 1));
      if (result === 'jam' && !this.usedContinue) {
        objs.push(button(this, W / 2, H / 2 + 30, 270, 52, t('cont'), () => this.watchAd(() => {
          close(); this.usedContinue = true;
          for (const b of this.buildings.values()) if (b.kind === 'W') { b.stock = 0; b.jam = 0; }
          this.state = 'play';
        }), 0x9b5de5, 21).setDepth(OD + 1));
      }
      objs.push(button(this, W / 2, H / 2 + 96, 270, 52, t('retry'), () => this.scene.restart({ level: this.levelIndex }), 0x06d6a0, 21).setDepth(OD + 1));
      objs.push(button(this, W / 2, H / 2 + 160, 270, 46, t('menu'), () => this.scene.start('menu'), 0x4a4e69, 19).setDepth(OD + 1));
    }
  }
}

window.hubbubGame = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W, height: H,
  backgroundColor: '#8fd3f4',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 1 },
  render: { antialias: true },
  scene: [BootScene, MenuScene, GameScene],
});
})();
