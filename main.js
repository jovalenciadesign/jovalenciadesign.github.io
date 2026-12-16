import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

/* ---------- config ---------- */
// Blender is Z-up, three.js is Y-up: (x, y, z) -> (x, z, -y)
const B = (x, y, z) => new THREE.Vector3(x, z, -y);

const GROUPS = ['FLOOR', 'WALLS', 'CEILING', 'SLATPANEL', 'SLAT', 'DESK', 'MAKER', 'FEATURE', 'CHAIRS', 'LOUNGE', 'CLOCK', 'LIGHTS'];
const HI_RES = new Set(['FLOOR', 'WALLS', 'SLATPANEL', 'SLAT', 'DESK', 'MAKER']); // have a 4096 version
const LM_SCALE = 8;   // lightmaps were stored as irradiance / 8

const isSmall = matchMedia('(max-width: 760px)').matches;
const isCoarse = matchMedia('(pointer: coarse)').matches;
const lowTex = isSmall || isCoarse;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const HOME = '';
const AREAS = [
  { id: 'overview', chip: 'Whole studio', cam: isSmall ? B(0.2, -7.0, 2.35) : B(0.3, -6.4, 2.1), target: B(-0.6, 0.6, 1.1) },
  { id: 'about', chip: 'About Jo Valencia', num: 'Designer by day, Ninja at night', title: 'About Jo Valencia',
    text: 'Designer and digital fabricator with 15+ years across graphic design, product development, 3D printing, CNC and laser cutting. University Research Associate at LIKHA FabLab, Batangas State University, and guest lecturer at its College of Architecture, Fine Arts and Design.',
    anchor: B(-1.5, 3.7, 2.25), cam: B(-1.5, -0.6, 1.75), target: B(-1.5, 3.9, 1.7),
    links: [['Read my story', 'about.html', true], ["Let's talk", 'work.html#contact']] },
  { id: 'branding', chip: 'Branding', num: 'The Brand Desk', title: 'Branding & layout',
    text: 'Identity systems, packaging and 25+ editorial layouts for brands and MSME clients.',
    anchor: B(2.44, -2.3, 1.38), cam: B(1.2, -2.65, 1.4), target: B(2.45, -2.3, 1.08),
    links: [['See the layouts', HOME + 'branding.html', true]] },
  { id: 'art', chip: 'Art', num: 'The Easel', title: 'Conceptual art',
    text: 'Traditional and digital artworks — acrylic, watercolor and digital painting, from quick sketches to finished pieces.',
    anchor: B(2.44, -0.4, 1.38), cam: B(1.2, -0.75, 1.4), target: B(2.45, -0.4, 1.08),
    links: [['View the gallery', HOME + 'art.html', true]] },
  { id: 'motion', chip: 'Motion', num: 'The Edit Bay', title: 'Motion',
    text: 'Motion graphics, product animation and video, cut and animated at this desk.',
    anchor: B(2.44, 1.5, 1.38), cam: B(1.2, 1.15, 1.4), target: B(2.45, 1.5, 1.08),
    links: [['See the motion work', HOME + 'motion.html', true]] },
  { id: 'maker', chip: '3D & Fabrication', num: 'The Makerspace', title: '3D printing & fabrication',
    text: 'A Bambu Lab X1C with AMS and an A1 mini, filament on the cart. From CAD model to printed prototype, plus CNC and laser work.',
    anchor: B(-4.35, -4.1, 1.95), cam: B(-2.4, -4.0, 1.95), target: B(-4.4, -3.6, 1.3),
    links: [['See the 3D work', HOME + '3d.html', true], ['Presidential trophy case study', HOME + 'case-presidential-trophy.html']] },
  { id: 'code', chip: 'Vibe Coding', num: 'The Hive', title: 'Vibe coding',
    text: 'Games, web apps and tools built by prompting AI: this studio itself is one of them.',
    anchor: B(-5.8, -1.75, 2.42), cam: B(-3.4, -1.75, 2.05), target: B(-5.9, -1.75, 2.0),
    links: [['See the projects', HOME + 'code.html', true]] },
  { id: 'recognition', chip: 'Recognition', num: 'The display shelves', title: 'Recognition',
    text: 'WorldSkills Philippines Expert in Visual Merchandising, TESDA NC III in Visual Graphic Design, and coach to student teams in visual merchandising competitions.',
    anchor: B(-5.8, 0.45, 2.65), cam: B(-2.9, 0.25, 1.95), target: B(-5.9, 0.25, 1.75),
    links: [['Recognition', 'about.html#recognition', true]] },
  { id: 'toolkit', chip: 'Toolkit', num: 'The shelves', title: 'Toolkit',
    text: 'Photoshop to ZBrush, SolidWorks to Vectric Aspire: the tools behind every project, sharpened over 15 years and kept within reach.',
    anchor: B(1.75, 3.45, 2.2), cam: B(1.1, 1.0, 1.75), target: B(1.75, 3.6, 1.6),
    links: [['See the toolkit', 'work.html#toolkit', true]] },
  { id: 'contact', chip: "Let's talk", num: 'The lounge', title: "Let's talk",
    text: 'Pull up a bean bag. Got a brand, a product or a prototype in mind? Start a project.',
    anchor: B(-1.3, 0.75, 0.95), cam: B(-1.3, -2.3, 1.55), target: B(-1.3, 0.7, 0.45),
    links: [['Start a project', 'work.html#contact', true]] },
];

/* ---------- renderer / scene ---------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSmall, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;      // same view transform as the Blender scene
renderer.toneMappingExposure = Math.pow(2, -0.4) * 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1916);

const camera = new THREE.PerspectiveCamera(isSmall ? 62 : 50, innerWidth / innerHeight, 0.05, 60);
camera.position.copy(AREAS[0].cam);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(AREAS[0].target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.rotateSpeed = isCoarse ? 0.55 : 0.45;
controls.zoomSpeed = 0.6;
controls.minDistance = 0.6;
controls.maxDistance = 9;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = Math.PI * 0.53;
controls.update();

// keep the camera inside the room (Blender: x -5.8..5.8, y -7..3.8, z 0.3..3.2)
const ROOM_MIN = new THREE.Vector3(-5.75, 0.25, -3.75), ROOM_MAX = new THREE.Vector3(5.75, 3.2, 7.2);

/* ---------- loading ---------- */
const manager = new THREE.LoadingManager();
const barFill = document.getElementById('bar-fill');
const loaderText = document.getElementById('loader-text');
manager.onProgress = (_url, loaded, total) => {
  const p = Math.round((loaded / total) * 100);
  barFill.style.width = p + '%';
  loaderText.textContent = `Loading the studio… ${p}%`;
};
manager.onError = (url) => console.warn('Could not load', url);

const texLoader = new THREE.TextureLoader(manager);
function tex(url, colorSpace = THREE.SRGBColorSpace) {
  const t = texLoader.load(url);
  t.flipY = false;                 // glTF UV convention
  t.colorSpace = colorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

const mats = {};
for (const g of GROUPS) {
  const k = g.toLowerCase();
  const colUrl = (!lowTex && HI_RES.has(g)) ? `tex/hi/col_${k}.jpg` : `tex/lo/col_${k}.jpg`;
  const map = tex(colUrl);
  const lightMap = tex(`tex/lm/lm_${k}.jpg`);
  lightMap.channel = 0;            // lightmap shares the bake UVs
  mats[g] = new THREE.MeshBasicMaterial({ map, lightMap, lightMapIntensity: Math.PI * LM_SCALE });
  // self-lit surfaces (screens, LED strips, bulbs): colour only, pushed bright
  const glow = new THREE.MeshBasicMaterial({ map });
  glow.color.setScalar(2.2);
  mats[g + '_GLOW'] = glow;
}
mats.GLASS = new THREE.MeshBasicMaterial({ color: 0xb8c4c8, transparent: true, opacity: 0.16, depthWrite: false });
mats.OUTSIDE = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.85, 0.45) });

const draco = new DRACOLoader(manager);
draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
const gltfLoader = new GLTFLoader(manager);
gltfLoader.setDRACOLoader(draco);

gltfLoader.load('studio.glb', (gltf) => {
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    // node names look like G_DESK, G_DESK_GLOW, G_GLASS, G_OUTSIDE (mesh may sit under the named node)
    const name = (o.name.startsWith('G_') ? o.name : o.parent?.name || '').replace(/^G_/, '').replace(/[._]\d+$/, '');
    const m = mats[name];
    if (m) o.material = m;
    else console.warn('No material for', o.name);
    o.matrixAutoUpdate = false; o.updateMatrix();
    if (name === 'GLASS') o.renderOrder = 2;
  });
  scene.add(gltf.scene);
});

manager.onLoad = () => {
  document.getElementById('loader').classList.add('done');
  renderer.compile(scene, camera);
  setTimeout(() => document.getElementById('hint').classList.add('gone'), 6000);
};

/* ---------- monitor screens: one per discipline ---------- */
const SCREENS = [
  { y: -2.3, title: 'Branding', draw: (g, w, h) => {          // layout grid + colour swatches
      const cols = ['#e08a2c', '#141210', '#f6c56f', '#c9c2b8', '#6d665e'];
      g.fillStyle = '#f4f1ec'; g.fillRect(40, 120, 260, 300);
      g.fillStyle = '#141210'; g.fillRect(64, 150, 150, 18); g.fillRect(64, 180, 210, 10); g.fillRect(64, 198, 180, 10);
      g.fillStyle = '#e08a2c'; g.fillRect(64, 230, 212, 160);
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(340 + (i % 3) * 120, 140 + Math.floor(i / 3) * 130, 100, 100); });
    } },
  { y: -0.4, title: 'Art', draw: (g) => {                       // brush strokes + sketch circle
      const strokes = [['#e08a2c', 120, 330, 300, 200], ['#6b8f71', 260, 380, 520, 230], ['#f6c56f', 420, 340, 700, 260]];
      g.lineCap = 'round';
      for (const [c, x1, y1, x2, y2] of strokes) { g.strokeStyle = c; g.lineWidth = 46; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, y1 - 160, x2, y2); g.stroke(); }
      g.strokeStyle = '#f4f1ec'; g.lineWidth = 5; g.beginPath(); g.arc(640, 210, 70, 0, Math.PI * 2); g.stroke();
    } },
  { y: 1.5, title: 'Motion', draw: (g, w) => {                  // timeline + play button
      g.fillStyle = '#f4f1ec'; g.beginPath(); g.moveTo(370, 150); g.lineTo(370, 300); g.lineTo(490, 225); g.closePath(); g.fill();
      const tracks = [['#e08a2c', 80, 380], ['#f6c56f', 220, 300], ['#6b8f71', 140, 460]];
      tracks.forEach(([c, x, len], i) => { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(60, 360 + i * 34, w - 120, 22); g.fillStyle = c; g.fillRect(x, 360 + i * 34, len, 22); });
      g.fillStyle = '#ffffff'; g.fillRect(520, 345, 4, 110);
    } },
];
function makeScreen(sc) {
  const w = 880, h = 516, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#1d1b19'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, w, 64);
  g.fillStyle = '#f4f1ec'; g.font = '600 34px Poppins, sans-serif'; g.fillText(sc.title, 40, 44);
  g.fillStyle = '#e08a2c'; g.beginPath(); g.arc(w - 44, 32, 10, 0, Math.PI * 2); g.fill();
  sc.draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(1.5);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.575, 0.337), m);
  mesh.position.copy(B(2.441, sc.y, 1.12)); mesh.rotation.y = -Math.PI / 2;   // faces the chair side of the desk
  scene.add(mesh);
}
document.fonts.load('600 34px Poppins').catch(() => {}).finally(() => SCREENS.forEach(makeScreen));

/* ---------- hotspots + chips ---------- */
const hsLayer = document.getElementById('hotspots');
const chips = document.getElementById('chips');
const hotspots = [];
for (const a of AREAS) {
  const chip = document.createElement('button');
  chip.textContent = a.chip; chip.dataset.id = a.id;
  chip.addEventListener('click', () => goTo(a.id));
  chips.appendChild(chip);
  if (!a.anchor) continue;
  const b = document.createElement('button');
  b.className = 'hotspot';
  b.setAttribute('aria-label', `${a.title}: open this area`);
  b.innerHTML = `<span class="dot"></span><span class="label">${a.chip}</span>`;
  b.addEventListener('click', () => goTo(a.id));
  hsLayer.appendChild(b);
  hotspots.push({ area: a, el: b });
}

const panel = document.getElementById('panel');
function showPanel(a) {
  if (!a.title) { panel.hidden = true; return; }
  document.getElementById('panel-num').textContent = a.num;
  document.getElementById('panel-title').textContent = a.title;
  document.getElementById('panel-text').textContent = a.text;
  const links = document.getElementById('panel-links');
  links.innerHTML = '';
  for (const [label, href, primary] of a.links) {
    const l = document.createElement('a');
    l.href = href; l.textContent = label + ' →';
    if (primary) l.className = 'primary';
    links.appendChild(l);
  }
  panel.hidden = false;
  panel.style.animation = 'none'; panel.offsetHeight; panel.style.animation = '';
}
document.getElementById('panel-close').addEventListener('click', () => goTo('overview'));
addEventListener('keydown', (e) => { if (e.key === 'Escape') goTo('overview'); });

/* ---------- camera tween ---------- */
let tween = null, current = 'overview';
// shift the picture so the subject isn't hidden behind the info card
const shift = { x: 0, y: 0 }, shiftTo = { x: 0, y: 0 };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function goTo(id) {
  const a = AREAS.find((x) => x.id === id);
  if (!a) return;
  current = id;
  for (const c of chips.children) c.setAttribute('aria-current', c.dataset.id === id ? 'true' : 'false');
  // on phones, step the camera back a little so the bottom sheet doesn't cover the subject
  let cam = a.cam.clone();
  if (isSmall && a.title) cam.add(cam.clone().sub(a.target).multiplyScalar(0.25));
  tween = {
    fromPos: camera.position.clone(), toPos: cam,
    fromTgt: controls.target.clone(), toTgt: a.target.clone(),
    t: 0, dur: reduceMotion ? 0.01 : 1.4,
  };
  controls.enabled = false;
  showPanel(a);
  shiftTo.x = (!isSmall && a.title) ? Math.min(230, innerWidth * 0.17) : 0;
  shiftTo.y = (isSmall && a.title) ? innerHeight * 0.2 : 0;
  const chip = [...chips.children].find((c) => c.dataset.id === id);
  chip?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  document.getElementById('hint').classList.add('gone');
  history.replaceState(null, '', id === 'overview' ? location.pathname : '#' + id);
}

/* ---------- loop ---------- */
const clock = new THREE.Clock();
const v = new THREE.Vector3();
function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / tween.dur);
    const k = ease(tween.t);
    camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
    controls.target.lerpVectors(tween.fromTgt, tween.toTgt, k);
    if (tween.t >= 1) { tween = null; controls.enabled = true; }
  }
  controls.update();
  camera.position.clamp(ROOM_MIN, ROOM_MAX);
  const ks = reduceMotion ? 1 : Math.min(1, dt * 4);
  shift.x += (shiftTo.x - shift.x) * ks; shift.y += (shiftTo.y - shift.y) * ks;
  if (Math.abs(shift.x) > 0.5 || Math.abs(shift.y) > 0.5) camera.setViewOffset(innerWidth, innerHeight, shift.x, shift.y, innerWidth, innerHeight);
  else if (camera.view) camera.clearViewOffset();

  // project hotspots to screen
  const w = innerWidth, h = innerHeight;
  for (const hs of hotspots) {
    v.copy(hs.area.anchor).project(camera);
    const behind = v.z > 1;
    const dist = camera.position.distanceTo(hs.area.anchor);
    const hide = behind || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 || current === hs.area.id || dist < 0.5;
    hs.el.classList.toggle('hidden', hide);
    hs.el.tabIndex = hide ? -1 : 0;
    hs.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// deep link support: /studio3d/#maker
const start = location.hash.slice(1);
if (!isSmall) document.body.classList.add('show-labels');
tick();
if (start && AREAS.some((a) => a.id === start)) manager.onLoad = ((orig) => () => { orig(); goTo(start); })(manager.onLoad);
chips.firstChild.setAttribute('aria-current', 'true');
