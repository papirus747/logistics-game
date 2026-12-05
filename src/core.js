// Wobbly Cargo: renderer, scene, sky, lights, sound, models, small helpers.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/addons/loaders/GLTFLoader.js';

export { THREE };
export const lang = (navigator.language || 'en').toLowerCase().startsWith('ru') || /[?&]ru\b/.test(location.search) ? 'ru' : 'en';

// ------------------------------------------------------------------ renderer & scene
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 500);
scene.fog = new THREE.Fog(0xcfe9f7, 60, 190);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x5fb6ea) }, bottom: { value: new THREE.Color(0xe6f6ff) }, sunDir: { value: new THREE.Vector3(-0.4, 0.5, 0.6).normalize() }, sunCol: { value: new THREE.Color(0xfff3d6) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
    void main(){ vec3 d = normalize(vP - cameraPosition); float h = d.y; vec3 c = mix(bottom, top, smoothstep(-0.05, 0.5, h));
      float s = max(dot(d, sunDir), 0.); c += sunCol * (pow(s, 600.) * 2.0 + pow(s, 12.) * 0.25); gl_FragColor = vec4(c, 1.); }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat); sky.frustumCulled = false; scene.add(sky);
export const hemi = new THREE.HemisphereLight(0xdff2ff, 0x7a9a55, 1.5); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff2dd, 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 80 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun, sun.target);
const sunOff = new THREE.Vector3(-10, 22, 16);
export function sunFollow(x, y, z = 0) { sun.position.set(x + sunOff.x, y + sunOff.y, z + sunOff.z); sun.target.position.set(x, y, z); sky.position.copy(camera.position); }
// mood presets per route
export function setMood(m) {
  const P = {
    day: { top: 0x5fb6ea, bottom: 0xe6f6ff, fog: 0xcfe9f7, sun: 0xfff2dd, sunI: 2.5, hemiS: 0xdff2ff, hemiG: 0x7a9a55, hemiI: 1.5, off: [-10, 22, 16], exp: 1.05 },
    golden: { top: 0x6aa9e0, bottom: 0xffe0b5, fog: 0xf3dcc0, sun: 0xffc98a, sunI: 2.7, hemiS: 0xffe7c9, hemiG: 0x6f8a4a, hemiI: 1.25, off: [-16, 13, 14], exp: 1.1 },
  }[m];
  skyMat.uniforms.top.value.set(P.top); skyMat.uniforms.bottom.value.set(P.bottom); scene.fog.color.set(P.fog);
  sun.color.set(P.sun); sun.intensity = P.sunI; hemi.color.set(P.hemiS); hemi.groundColor.set(P.hemiG); hemi.intensity = P.hemiI;
  sunOff.set(...P.off); skyMat.uniforms.sunDir.value.copy(sunOff).normalize(); skyMat.uniforms.sunCol.value.set(P.sun);
  renderer.toneMappingExposure = P.exp;
}
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
});

// ------------------------------------------------------------------ sound (synthesised, no files)
let actx = null;
export function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (actx.state === 'suspended') actx.resume(); return actx; }
function tone(f0, f1, dur, type = 'sine', vol = 0.1, delay = 0) {
  const a = audio(); if (!a) return; const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol = 0.2, freq = 1200, delay = 0) {
  const a = audio(); if (!a) return;
  const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; src.buffer = b; src.connect(f).connect(g).connect(a.destination); src.start(a.currentTime + delay);
}
export const sfx = {
  pick: () => tone(500, 750, 0.07, 'triangle', 0.08),
  drop: () => { tone(220, 120, 0.14, 'sine', 0.16); noise(0.07, 0.1, 380); },
  bad: () => tone(170, 120, 0.12, 'square', 0.04),
  rotate: () => tone(600, 900, 0.06, 'sine', 0.07),
  strap: () => { noise(0.18, 0.12, 2500); tone(300, 500, 0.1, 'triangle', 0.06, 0.12); },
  thud: (v) => { tone(120, 60, 0.12, 'sine', Math.min(0.25, 0.04 * v)); },
  crash: () => { noise(0.45, 0.35, 3000); noise(0.3, 0.25, 6000); tone(900, 300, 0.2, 'triangle', 0.06); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.1, i * 0.12)),
  horn: () => { tone(330, 330, 0.25, 'square', 0.045); tone(415, 415, 0.25, 'square', 0.035); },
  door: () => { noise(0.25, 0.12, 700); tone(140, 90, 0.2, 'sine', 0.08, 0.15); },
  passBy: () => { const a = audio(); if (!a) return; noise(0.9, 0.05, 500); },
  bird: () => { const f = 2200 + Math.random() * 800; tone(f, f * 1.3, 0.08, 'sine', 0.025); tone(f * 1.1, f * 0.9, 0.09, 'sine', 0.02, 0.11); },
  click: () => tone(900, 700, 0.04, 'triangle', 0.05),
};
let engine = null;
export function engineStart() {
  const a = audio(); if (!a || engine) return;
  const o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 45; o2.frequency.value = 22.5; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0.03;
  o.connect(f); o2.connect(f); f.connect(g).connect(a.destination); o.start(); o2.start(); engine = { o, o2, g };
}
export function engineSet(v) { if (engine) { engine.o.frequency.value = 40 + v * 5; engine.o2.frequency.value = 20 + v * 2.5; } }
export function engineStop() { if (engine) { engine.g.gain.value = 0.0001; engine.o.stop(); engine.o2.stop(); engine = null; } }

// ------------------------------------------------------------------ models (one JSON bundle; textures as png next to it)
export const models = {};
export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const res = await fetch('models/bundle.json');
  if (!res.ok) throw new Error('models/bundle.json: HTTP ' + res.status);
  const bundle = await res.json();
  const toGLB = (entry) => {
    const enc = new TextEncoder();
    const js = enc.encode(JSON.stringify(entry.gltf)); const jpad = (4 - (js.length % 4)) % 4;
    const bin = Uint8Array.from(atob(entry.bin), (c) => c.charCodeAt(0)); const bpad = (4 - (bin.length % 4)) % 4;
    const total = 12 + 8 + js.length + jpad + 8 + bin.length + bpad;
    const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, js.length + jpad, true); dv.setUint32(16, 0x4e4f534a, true); u8.set(js, 20); u8.fill(0x20, 20 + js.length, 20 + js.length + jpad);
    const o = 20 + js.length + jpad; dv.setUint32(o, bin.length + bpad, true); dv.setUint32(o + 4, 0x004e4942, true); u8.set(bin, o + 8);
    return out;
  };
  const names = Object.keys(bundle); let done = 0;
  await Promise.all(names.map(async (n) => {
    const g = await loader.parseAsync(toGLB(bundle[n]), 'models/');
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n] = g.scene; done++; if (onProgress) onProgress(done / names.length);
  }));
}
export const clone = (n) => { if (!models[n]) throw new Error('model missing: ' + n); return models[n].clone(true); };

// ------------------------------------------------------------------ helpers
export function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
export const money = (v) => `$${v}`;
export const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
export function textTexture(lines, { w = 512, h = 256, bg = '#ffffff', fg = '#22223b', font = '900 64px Nunito, sans-serif', stripe = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (stripe) { g.fillStyle = stripe; g.fillRect(0, h * 0.72, w, h * 0.12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
  lines.forEach((l, i) => g.fillText(l, w / 2, h * (lines.length === 1 ? 0.42 : 0.3 + i * 0.3)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// a model wrapped and uniformly scaled; bounding box centred on the origin
export function fitted(name, k) {
  const m = clone(name);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  m.position.set(-c.x * k, -c.y * k, -c.z * k); m.scale.setScalar(k);
  const g = new THREE.Group(); g.add(m);
  g.userData.size = new THREE.Vector3(size.x * k, size.y * k, size.z * k);
  return g;
}
