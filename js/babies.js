// Lingcam Babies: original fuzzy baby animals, blind bags and noses, all drawn in code
// Every picture is made once into a canvas and reused.

const TAU = Math.PI * 2;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------- the packs ----------
// animal: ear shape and colours; out: what they wear; prop: what they hold
export const PACKS = [
  {
    id: 'burger', name: 'Kedai Burger', sub: 'Lingcam Babies · Siri 1', foil: ['#ffd1dc', '#ff9fb8', '#fff1c9'], ink: '#b5304f',
    babies: [
      { id: 'b1', name: 'Bun Panda', ear: 'round', fur: '#f7f3ee', patch: '#3b3236', out: { type: 'cap', c: '#e8453c' }, prop: 'burger' },
      { id: 'b2', name: 'Kentang Otter', ear: 'tiny', fur: '#a8754f', belly: '#eed8bf', out: { type: 'box', c: '#e8453c' }, prop: 'fries' },
      { id: 'b3', name: 'Shake Hamster', ear: 'round', fur: '#f1b979', belly: '#fff1dd', out: { type: 'cup', c: '#ffc2d6' }, prop: 'none' },
      { id: 'b4', name: 'Chef Koala', ear: 'fluff', fur: '#a9a7ad', belly: '#e9e6ea', out: { type: 'apron', c: '#ffd34d' }, prop: 'spatula' },
      { id: 'b5', name: 'Roti Landak', ear: 'tiny', fur: '#d9b38f', spikes: '#7b5a45', out: { type: 'leaf', c: '#7ccf6b' }, prop: 'none' },
      { id: 'b6', name: 'Sos Penguin', ear: 'none', fur: '#33363f', belly: '#fbfbf7', beak: '#ffb347', out: { type: 'none' }, prop: 'ketchup', secret: true },
    ],
  },
  {
    id: 'camp', name: 'Camping', kind: 'box', sub: 'Lingcam Babies · Siri 2', foil: ['#cdeccf', '#8fd3a0', '#fff6d0'], ink: '#2f6b43',
    babies: [
      { id: 'c1', name: 'Bag Tidur Musang', ear: 'pointy', fur: '#e8834a', belly: '#fff3e6', out: { type: 'bag', c: '#4f9a6a' }, prop: 'none' },
      { id: 'c2', name: 'Marshmallow Rakun', ear: 'pointy', fur: '#9a9aa3', mask: '#3d3a40', belly: '#ecebee', out: { type: 'none' }, prop: 'stick' },
      { id: 'c3', name: 'Pengembara Tikus', ear: 'big', fur: '#b49a87', belly: '#f2e4d8', out: { type: 'pack', c: '#d9633b' }, prop: 'none' },
      { id: 'c4', name: 'Koko Biri', ear: 'sheep', fur: '#fffaf2', face: '#f1dcc8', out: { type: 'scarf', c: '#ffb23e' }, prop: 'mug' },
      { id: 'c5', name: 'Pelita Bajau', ear: 'round', fur: '#7d6d64', stripe: '#f7f1ea', out: { type: 'none' }, prop: 'lantern' },
      { id: 'c6', name: 'Burung Hantu Khemah', ear: 'tuft', fur: '#b7865c', belly: '#f2dcc0', out: { type: 'tent', c: '#ef6f5e' }, prop: 'none', secret: true },
    ],
  },
  {
    id: 'garden', name: 'Taman Bunga', sub: 'Lingcam Babies · Siri 3', foil: ['#e6d7ff', '#c3a8f5', '#ffe2f1'], ink: '#6a3fa6',
    babies: [
      { id: 'g1', name: 'Arnab Daisy', ear: 'long', fur: '#fbf7f2', inner: '#ffc6d4', out: { type: 'crown', c: '#ffffff' }, prop: 'can' },
      { id: 'g2', name: 'Itik Tulip', ear: 'none', fur: '#ffe066', beak: '#ff9f43', out: { type: 'tulip', c: '#ff6f91' }, prop: 'none' },
      { id: 'g3', name: 'Kucing Kelopak', ear: 'pointy', fur: '#f3c995', belly: '#fff6ea', out: { type: 'skirt', c: '#ffa6c1' }, prop: 'sunflower' },
      { id: 'g4', name: 'Tupai Strawberi', ear: 'pointy', fur: '#c77b4a', belly: '#f8e2cc', out: { type: 'none' }, prop: 'strawberry' },
      { id: 'g5', name: 'Rusa Kumbang', ear: 'deer', fur: '#d29a6a', spots: '#fff4e4', out: { type: 'coat', c: '#e8453c' }, prop: 'none' },
      { id: 'g6', name: 'Tikus Cendawan', ear: 'big', fur: '#d8d2cf', belly: '#f6f1ee', out: { type: 'shroom', c: '#e8453c' }, prop: 'none', secret: true },
    ],
  },
];

export const NOSES = [
  { id: 'pink', name: 'Arnab', c: '#ff9fb4' },
  { id: 'black', name: 'Beruang', c: '#3a2f33' },
  { id: 'brown', name: 'Rusa', c: '#8a5a3c' },
  { id: 'peach', name: 'Tikus', c: '#ffb9a0' },
  { id: 'none', name: 'Tiada', c: null },
];
export const noseFor = (b) => (!b ? 'pink' : b.beak ? 'none' : ['round', 'fluff'].includes(b.ear) || b.patch ? 'black' : b.ear === 'deer' ? 'brown' : b.ear === 'big' ? 'peach' : 'pink');

// ---------- little helpers ----------
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
function blob(x, cx, cy, rx, ry, col, light = 0.22) {
  const g = x.createRadialGradient(cx - rx * 0.35, cy - ry * 0.45, 1, cx, cy, Math.max(rx, ry) * 1.15);
  g.addColorStop(0, shade(col, light)); g.addColorStop(0.65, col); g.addColorStop(1, shade(col, -0.22));
  x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, TAU); x.fill();
}
// soft velvet fuzz: tiny hairs on the edge and grain inside, only where something is drawn
function flock(cv) {
  const x = cv.getContext('2d'), w = cv.width, h = cv.height;
  const src = x.getImageData(0, 0, w, h), d = src.data;
  const out = x.createImageData(w, h), o = out.data;
  seed = 99;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const k = (y * w + i) * 4; let a = d[k + 3];
    o[k] = d[k]; o[k + 1] = d[k + 1]; o[k + 2] = d[k + 2]; o[k + 3] = a;
    if (!a) continue;
    const n = (rnd() - 0.5) * 22; o[k] = d[k] + n; o[k + 1] = d[k + 1] + n; o[k + 2] = d[k + 2] + n;
  }
  // hairs on the outline
  for (let y = 1; y < h - 1; y++) for (let i = 1; i < w - 1; i++) {
    const k = (y * w + i) * 4; if (d[k + 3] < 200) continue;
    const edge = d[k + 3 - 4] < 40 || d[k + 3 + 4] < 40 || d[k + 3 - w * 4] < 40 || d[k + 3 + w * 4] < 40;
    if (!edge || rnd() > 0.55) continue;
    const ang = rnd() * TAU, len = 1 + rnd() * 2.6;
    for (let s = 1; s <= len; s++) {
      const xx = Math.round(i + Math.cos(ang) * s), yy = Math.round(y + Math.sin(ang) * s); if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const q = (yy * w + xx) * 4; if (o[q + 3] > 120) continue;
      o[q] = d[k]; o[q + 1] = d[k + 1]; o[q + 2] = d[k + 2]; o[q + 3] = 150 - s * 35;
    }
  }
  x.putImageData(out, 0, 0);
  return cv;
}

// ---------- drawing a baby ----------
function ears(x, b, cx, hy, hr) {
  const f = b.fur, inner = b.inner || shade(f, 0.35);
  const pair = (fn) => { fn(-1); fn(1); };
  if (b.ear === 'long') pair((s) => { x.save(); x.translate(cx + s * hr * 0.42, hy - hr * 0.78); x.rotate(s * 0.18); blob(x, 0, -hr * 0.55, hr * 0.24, hr * 0.62, f); x.fillStyle = inner; x.beginPath(); x.ellipse(0, -hr * 0.5, hr * 0.12, hr * 0.46, 0, 0, TAU); x.fill(); x.restore(); });
  if (b.ear === 'round' || b.ear === 'fluff') pair((s) => { const ex = cx + s * hr * 0.72, ey = hy - hr * 0.7, r = hr * (b.ear === 'fluff' ? 0.36 : 0.27); blob(x, ex, ey, r, r, b.patch || f); x.fillStyle = b.patch ? shade(b.patch, 0.2) : inner; x.beginPath(); x.arc(ex, ey + r * 0.1, r * 0.55, 0, TAU); x.fill(); });
  if (b.ear === 'big') pair((s) => { const ex = cx + s * hr * 0.78, ey = hy - hr * 0.62, r = hr * 0.38; blob(x, ex, ey, r, r, f); x.fillStyle = '#ffc9cf'; x.beginPath(); x.arc(ex, ey + r * 0.08, r * 0.62, 0, TAU); x.fill(); });
  if (b.ear === 'pointy' || b.ear === 'deer') pair((s) => {
    x.save(); x.translate(cx + s * hr * 0.6, hy - hr * 0.68); x.rotate(s * (b.ear === 'deer' ? 0.9 : 0.35));
    x.fillStyle = f; x.beginPath(); x.moveTo(-hr * 0.26, hr * 0.15); x.quadraticCurveTo(0, -hr * 0.75, hr * 0.26, hr * 0.15); x.closePath(); x.fill();
    x.fillStyle = b.ear === 'pointy' && b.mask ? '#2e2b31' : inner; x.beginPath(); x.moveTo(-hr * 0.13, hr * 0.1); x.quadraticCurveTo(0, -hr * 0.48, hr * 0.13, hr * 0.1); x.closePath(); x.fill(); x.restore();
  });
  if (b.ear === 'tiny') pair((s) => blob(x, cx + s * hr * 0.66, hy - hr * 0.66, hr * 0.15, hr * 0.13, b.spikes || f));
  if (b.ear === 'sheep') { for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; blob(x, cx + Math.cos(a) * hr * 0.9, hy + Math.sin(a) * hr * 0.88, hr * 0.26, hr * 0.26, f, 0.1); } pair((s) => blob(x, cx + s * hr * 1.02, hy - hr * 0.05, hr * 0.26, hr * 0.14, '#e9cfb6')); }
  if (b.ear === 'tuft') pair((s) => { x.fillStyle = shade(f, -0.15); x.beginPath(); x.moveTo(cx + s * hr * 0.35, hy - hr * 0.85); x.lineTo(cx + s * hr * 0.8, hy - hr * 1.2); x.lineTo(cx + s * hr * 0.75, hy - hr * 0.55); x.closePath(); x.fill(); });
}
function face(x, b, cx, cy, hr) {
  if (b.face) blob(x, cx, cy + hr * 0.12, hr * 0.7, hr * 0.62, b.face, 0.15);
  if (b.patch) { [-1, 1].forEach((s) => { x.fillStyle = b.patch; x.beginPath(); x.ellipse(cx + s * hr * 0.33, cy + hr * 0.02, hr * 0.2, hr * 0.25, s * -0.5, 0, TAU); x.fill(); }); }
  if (b.mask) { x.fillStyle = b.mask; x.beginPath(); x.ellipse(cx, cy + hr * 0.02, hr * 0.62, hr * 0.2, 0, 0, TAU); x.fill(); }
  if (b.belly && !b.face) { x.fillStyle = b.belly; x.beginPath(); x.ellipse(cx, cy + hr * 0.3, hr * 0.48, hr * 0.38, 0, 0, TAU); x.fill(); }
  // eyes: big dark beads with two shines
  [-1, 1].forEach((s) => {
    const ex = cx + s * hr * 0.33, ey = cy + hr * 0.02, er = hr * 0.13;
    x.fillStyle = '#1c1418'; x.beginPath(); x.arc(ex, ey, er, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - er * 0.35, ey - er * 0.4, er * 0.36, 0, TAU); x.fill();
    x.beginPath(); x.arc(ex + er * 0.35, ey + er * 0.35, er * 0.15, 0, TAU); x.fill();
  });
  // blush
  [-1, 1].forEach((s) => { const g = x.createRadialGradient(cx + s * hr * 0.55, cy + hr * 0.28, 0, cx + s * hr * 0.55, cy + hr * 0.28, hr * 0.2); g.addColorStop(0, 'rgba(255,120,150,.55)'); g.addColorStop(1, 'rgba(255,120,150,0)'); x.fillStyle = g; x.fillRect(cx + s * hr * 0.55 - hr * 0.2, cy + hr * 0.08, hr * 0.4, hr * 0.4); });
  if (b.beak) { x.fillStyle = b.beak; x.beginPath(); x.ellipse(cx, cy + hr * 0.3, hr * 0.2, hr * 0.11, 0, 0, TAU); x.fill(); return; }
  // nose and stitched smile
  const nc = { black: '#3a2f33', brown: '#8a5a3c', peach: '#e58a78', pink: '#ff8aa5' }[noseFor(b)];
  x.fillStyle = nc; x.beginPath(); x.ellipse(cx, cy + hr * 0.24, hr * 0.09, hr * 0.065, 0, 0, TAU); x.fill();
  x.strokeStyle = shade(nc, -0.2); x.lineWidth = hr * 0.035; x.lineCap = 'round';
  x.beginPath(); x.moveTo(cx, cy + hr * 0.29); x.lineTo(cx, cy + hr * 0.36); x.moveTo(cx - hr * 0.1, cy + hr * 0.38); x.quadraticCurveTo(cx - hr * 0.05, cy + hr * 0.43, cx, cy + hr * 0.36); x.quadraticCurveTo(cx + hr * 0.05, cy + hr * 0.43, cx + hr * 0.1, cy + hr * 0.38); x.stroke();
}
function outfit(x, b, cx, hy, hr, by, br) {
  const o = b.out || { type: 'none' }, c = o.c;
  if (o.type === 'cap') { blob(x, cx, hy - hr * 0.72, hr * 0.62, hr * 0.32, c); x.fillStyle = shade(c, -0.1); x.beginPath(); x.ellipse(cx + hr * 0.42, hy - hr * 0.55, hr * 0.42, hr * 0.1, -0.15, 0, TAU); x.fill(); }
  if (o.type === 'crown') { for (let i = 0; i < 7; i++) { const a = Math.PI * 1.15 + (i / 6) * Math.PI * 0.7, px = cx + Math.cos(a) * hr * 0.95, py = hy + Math.sin(a) * hr * 0.95; for (let k = 0; k < 6; k++) { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(px + Math.cos(k) * hr * 0.09, py + Math.sin(k) * hr * 0.09, hr * 0.07, hr * 0.05, k, 0, TAU); x.fill(); } x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(px, py, hr * 0.06, 0, TAU); x.fill(); } }
  if (o.type === 'scarf') { x.fillStyle = c; x.beginPath(); x.ellipse(cx, by - br * 0.72, br * 0.75, br * 0.2, 0, 0, TAU); x.fill(); x.fillRect(cx + br * 0.25, by - br * 0.75, br * 0.2, br * 0.55); }
  if (o.type === 'apron') { x.fillStyle = c; x.beginPath(); x.roundRect(cx - br * 0.5, by - br * 0.55, br, br * 1.05, br * 0.18); x.fill(); x.fillStyle = shade(c, -0.15); x.fillRect(cx - br * 0.25, by - br * 0.15, br * 0.5, br * 0.25); }
  if (o.type === 'skirt' || o.type === 'coat') { x.fillStyle = c; x.beginPath(); x.moveTo(cx - br * 0.7, by - br * 0.3); x.lineTo(cx + br * 0.7, by - br * 0.3); x.lineTo(cx + br * 0.95, by + br * 0.55); x.lineTo(cx - br * 0.95, by + br * 0.55); x.closePath(); x.fill(); if (o.type === 'coat') { x.fillStyle = '#1c1418'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(cx + (rnd() - 0.5) * br * 1.3, by + rnd() * br * 0.7 - br * 0.15, br * 0.08, 0, TAU); x.fill(); } } }
  if (o.type === 'leaf') { x.fillStyle = c; x.beginPath(); x.ellipse(cx - hr * 0.3, hy - hr * 0.85, hr * 0.5, hr * 0.2, -0.5, 0, TAU); x.fill(); }
  if (o.type === 'pack') { x.fillStyle = c; x.beginPath(); x.roundRect(cx + br * 0.55, by - br * 0.6, br * 0.55, br * 0.8, br * 0.12); x.fill(); }
  if (o.type === 'scarf' || o.type === 'none') {}
}
// things they sit in (drawn in front of the body)
function holder(x, b, cx, by, br) {
  const o = b.out || {}, c = o.c;
  if (o.type === 'box') { x.fillStyle = c; x.beginPath(); x.moveTo(cx - br * 0.95, by - br * 0.05); x.lineTo(cx + br * 0.95, by - br * 0.05); x.lineTo(cx + br * 0.75, by + br * 0.95); x.lineTo(cx - br * 0.75, by + br * 0.95); x.closePath(); x.fill(); x.fillStyle = '#ffd34d'; for (let i = -3; i <= 3; i++) { x.save(); x.translate(cx + i * br * 0.26, by - br * 0.05); x.rotate(i * 0.08); x.fillRect(-br * 0.07, -br * 0.55, br * 0.14, br * 0.6); x.restore(); } x.fillStyle = c; x.fillRect(cx - br * 0.95, by - br * 0.05, br * 1.9, br * 0.18); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, by + br * 0.45, br * 0.22, 0, TAU); x.fill(); }
  if (o.type === 'cup') { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx - br * 0.85, by - br * 0.1); x.lineTo(cx + br * 0.85, by - br * 0.1); x.lineTo(cx + br * 0.65, by + br * 1); x.lineTo(cx - br * 0.65, by + br * 1); x.closePath(); x.fill(); x.fillStyle = c; for (let i = 0; i < 4; i++) x.fillRect(cx - br * 0.8 + i * br * 0.45, by - br * 0.1, br * 0.2, br * 1.1); x.fillStyle = shade(c, -0.2); x.fillRect(cx - br * 0.9, by - br * 0.2, br * 1.8, br * 0.16); }
  if (o.type === 'bag') { blob(x, cx, by + br * 0.25, br * 1.05, br * 0.85, c, 0.15); x.strokeStyle = shade(c, -0.25); x.lineWidth = br * 0.05; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(cx - br * 0.9, by - br * 0.2 + i * br * 0.28); x.quadraticCurveTo(cx, by + i * br * 0.28, cx + br * 0.9, by - br * 0.2 + i * br * 0.28); x.stroke(); } }
  if (o.type === 'tent') { x.fillStyle = c; x.beginPath(); x.moveTo(cx, by - br * 2.3); x.lineTo(cx + br * 1.5, by + br * 0.95); x.lineTo(cx - br * 1.5, by + br * 0.95); x.closePath(); x.fill(); x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx - br * 1.5 + i * br, by + br * 0.95); x.lineTo(cx - br * 1.5 + (i + 0.5) * br, by + br * 0.95); x.lineTo(cx, by - br * 2.3); x.closePath(); x.globalAlpha = 0.35; x.fill(); x.globalAlpha = 1; } x.fillStyle = '#5a2d27'; x.beginPath(); x.moveTo(cx, by - br * 1.3); x.lineTo(cx + br * 0.75, by + br * 0.95); x.lineTo(cx - br * 0.75, by + br * 0.95); x.closePath(); x.fill(); }
  if (o.type === 'tulip') { x.fillStyle = c; x.beginPath(); x.moveTo(cx - br * 1.05, by - br * 0.6); x.lineTo(cx - br * 0.5, by - br * 0.15); x.lineTo(cx, by - br * 0.65); x.lineTo(cx + br * 0.5, by - br * 0.15); x.lineTo(cx + br * 1.05, by - br * 0.6); x.quadraticCurveTo(cx + br * 1.05, by + br * 1, cx, by + br * 1); x.quadraticCurveTo(cx - br * 1.05, by + br * 1, cx - br * 1.05, by - br * 0.6); x.fill(); x.fillStyle = '#58b368'; x.fillRect(cx - br * 0.06, by + br * 0.95, br * 0.12, br * 0.5); }
  if (o.type === 'shroom') { blob(x, cx, by + br * 0.75, br * 0.55, br * 0.35, '#f4ebe1', 0.1); }
}
function prop(x, b, cx, by, br) {
  const p = b.prop, px = cx, py = by + br * 0.15;
  if (p === 'burger') { blob(x, px, py - br * 0.25, br * 0.72, br * 0.36, '#e9a04f'); x.fillStyle = '#5c3423'; x.beginPath(); x.ellipse(px, py + br * 0.05, br * 0.75, br * 0.13, 0, 0, TAU); x.fill(); x.fillStyle = '#7bc962'; x.beginPath(); x.ellipse(px, py - br * 0.07, br * 0.8, br * 0.08, 0, 0, TAU); x.fill(); x.fillStyle = '#ffd34d'; x.fillRect(px - br * 0.6, py - br * 0.12, br * 1.2, br * 0.07); blob(x, px, py + br * 0.22, br * 0.7, br * 0.17, '#e9a04f'); x.fillStyle = '#fff5dc'; for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse(px + (rnd() - 0.5) * br, py - br * 0.38 + (rnd() - 0.5) * br * 0.2, br * 0.05, br * 0.025, rnd(), 0, TAU); x.fill(); } }
  if (p === 'fries') { x.fillStyle = '#ffd34d'; for (let i = -1; i <= 1; i++) { x.save(); x.translate(px + i * br * 0.2, py); x.rotate(i * 0.25); x.fillRect(-br * 0.06, -br * 0.6, br * 0.12, br * 0.6); x.restore(); } }
  if (p === 'spatula') { x.fillStyle = '#8b5a3c'; x.fillRect(px + br * 0.45, py - br * 0.85, br * 0.08, br * 0.9); x.fillStyle = '#c9ced6'; x.beginPath(); x.roundRect(px + br * 0.32, py - br * 1.15, br * 0.34, br * 0.34, br * 0.06); x.fill(); }
  if (p === 'ketchup') { x.fillStyle = '#e8352d'; x.beginPath(); x.roundRect(px + br * 0.2, py - br * 0.95, br * 0.5, br * 1.05, br * 0.2); x.fill(); x.fillStyle = '#fff'; x.fillRect(px + br * 0.26, py - br * 0.6, br * 0.38, br * 0.25); x.fillStyle = '#e8352d'; x.beginPath(); x.arc(px - br * 0.2, py + br * 0.1, br * 0.1, 0, TAU); x.fill(); }
  if (p === 'stick') { x.strokeStyle = '#8b5a3c'; x.lineWidth = br * 0.07; x.beginPath(); x.moveTo(px + br * 0.2, py); x.lineTo(px + br * 1.0, py - br * 1.2); x.stroke(); blob(x, px + br * 1.05, py - br * 1.3, br * 0.2, br * 0.22, '#f6e5d0', 0.2); x.fillStyle = 'rgba(160,100,50,.6)'; x.beginPath(); x.arc(px + br * 1.05, py - br * 1.2, br * 0.12, 0, Math.PI); x.fill(); }
  if (p === 'mug') { x.fillStyle = '#5b8fd6'; x.beginPath(); x.roundRect(px - br * 0.3, py - br * 0.35, br * 0.6, br * 0.55, br * 0.08); x.fill(); x.strokeStyle = '#5b8fd6'; x.lineWidth = br * 0.08; x.beginPath(); x.arc(px + br * 0.35, py - br * 0.08, br * 0.14, -1.4, 1.4); x.stroke(); x.fillStyle = '#7a4a2c'; x.fillRect(px - br * 0.24, py - br * 0.32, br * 0.48, br * 0.1); }
  if (p === 'lantern') { const g = x.createRadialGradient(px + br * 0.6, py - br * 0.3, 0, px + br * 0.6, py - br * 0.3, br * 0.8); g.addColorStop(0, 'rgba(255,220,120,.7)'); g.addColorStop(1, 'rgba(255,220,120,0)'); x.fillStyle = g; x.fillRect(px - br * 0.3, py - br * 1.2, br * 1.8, br * 1.8); x.fillStyle = '#4b4b52'; x.fillRect(px + br * 0.4, py - br * 0.65, br * 0.4, br * 0.08); x.fillStyle = '#ffd46b'; x.beginPath(); x.roundRect(px + br * 0.43, py - br * 0.57, br * 0.34, br * 0.45, br * 0.06); x.fill(); x.fillStyle = '#4b4b52'; x.fillRect(px + br * 0.4, py - br * 0.14, br * 0.4, br * 0.08); }
  if (p === 'can') { x.fillStyle = '#66b6e8'; x.beginPath(); x.roundRect(px + br * 0.15, py - br * 0.45, br * 0.6, br * 0.5, br * 0.1); x.fill(); x.strokeStyle = '#66b6e8'; x.lineWidth = br * 0.08; x.beginPath(); x.moveTo(px + br * 0.7, py - br * 0.35); x.lineTo(px + br * 1.05, py - br * 0.7); x.stroke(); }
  if (p === 'sunflower') { x.strokeStyle = '#58b368'; x.lineWidth = br * 0.08; x.beginPath(); x.moveTo(px + br * 0.5, py + br * 0.2); x.lineTo(px + br * 0.75, py - br * 1.0); x.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.fillStyle = '#ffcd3c'; x.beginPath(); x.ellipse(px + br * 0.75 + Math.cos(a) * br * 0.22, py - br * 1.1 + Math.sin(a) * br * 0.22, br * 0.13, br * 0.06, a, 0, TAU); x.fill(); } x.fillStyle = '#6b3f22'; x.beginPath(); x.arc(px + br * 0.75, py - br * 1.1, br * 0.14, 0, TAU); x.fill(); }
  if (p === 'strawberry') { x.fillStyle = '#ec3b4f'; x.beginPath(); x.moveTo(px - br * 0.55, py - br * 0.3); x.quadraticCurveTo(px, py - br * 0.6, px + br * 0.55, py - br * 0.3); x.quadraticCurveTo(px + br * 0.45, py + br * 0.55, px, py + br * 0.75); x.quadraticCurveTo(px - br * 0.45, py + br * 0.55, px - br * 0.55, py - br * 0.3); x.fill(); x.fillStyle = '#ffe9a6'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(px + (rnd() - 0.5) * br * 0.7, py + (rnd() - 0.2) * br * 0.7, br * 0.03, br * 0.05, 0, 0, TAU); x.fill(); } x.fillStyle = '#58b368'; x.beginPath(); x.ellipse(px, py - br * 0.42, br * 0.4, br * 0.1, 0, 0, TAU); x.fill(); }
}
const BABY = new Map();
export function babyArt(b, size = 360) {
  const key = b.id + size; if (BABY.has(key)) return BABY.get(key);
  if (b.img) { BABY.set(key, b.img); return b.img; }
  const cv = mk(size, size), x = cv.getContext('2d'); seed = b.id.charCodeAt(0) * 31 + b.id.charCodeAt(1);
  const cx = size / 2, hr = size * 0.27, hy = size * 0.4, br = size * 0.2, by = size * 0.74;
  const o = (b.out || {}).type;
  if (o === 'tent') holder(x, b, cx, by, br);
  // body, feet and arms
  blob(x, cx - br * 0.42, by + br * 0.78, br * 0.3, br * 0.18, shade(b.fur, -0.05));
  blob(x, cx + br * 0.42, by + br * 0.78, br * 0.3, br * 0.18, shade(b.fur, -0.05));
  if (b.spikes) { x.fillStyle = b.spikes; for (let i = 0; i < 26; i++) { const a = Math.PI * 0.85 + (i / 25) * Math.PI * 1.3; x.beginPath(); x.moveTo(cx + Math.cos(a) * hr * 0.8, hy + Math.sin(a) * hr * 0.8 + hr * 0.4); x.lineTo(cx + Math.cos(a) * hr * 1.25, hy + Math.sin(a) * hr * 1.2 + hr * 0.4); x.lineTo(cx + Math.cos(a + 0.12) * hr * 0.8, hy + Math.sin(a + 0.12) * hr * 0.8 + hr * 0.4); x.fill(); } }
  blob(x, cx, by, br, br * 0.95, b.fur);
  if (b.belly) { x.fillStyle = b.belly; x.beginPath(); x.ellipse(cx, by + br * 0.12, br * 0.62, br * 0.66, 0, 0, TAU); x.fill(); }
  if (b.spots) { x.fillStyle = b.spots; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(cx + (rnd() - 0.5) * br * 1.3, by + (rnd() - 0.6) * br, br * 0.07, 0, TAU); x.fill(); } }
  if (b.stripe) { x.fillStyle = b.stripe; x.fillRect(cx - br * 0.12, by - br * 0.95, br * 0.24, br * 1.7); }
  outfit(x, b, cx, hy, hr, by, br);
  ears(x, b, cx, hy, hr);
  blob(x, cx, hy, hr, hr * 0.92, b.fur);
  if (b.stripe) { x.fillStyle = b.stripe; x.beginPath(); x.ellipse(cx, hy - hr * 0.45, hr * 0.12, hr * 0.45, 0, 0, TAU); x.fill(); }
  face(x, b, cx, hy, hr);
  if (o === 'cap' || o === 'crown' || o === 'leaf') outfit(x, b, cx, hy, hr, by, br);
  if (o === 'shroom') { blob(x, cx, hy - hr * 0.78, hr * 1.05, hr * 0.48, '#e8453c'); x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(cx + (i - 2) * hr * 0.38, hy - hr * (0.92 - Math.abs(i - 2) * 0.1), hr * 0.1, 0, TAU); x.fill(); } }
  if (o !== 'tent') holder(x, b, cx, by, br);
  // arms in front
  [-1, 1].forEach((s) => blob(x, cx + s * br * 0.72, by + br * 0.05, br * 0.2, br * 0.28, b.fur));
  prop(x, b, cx, by, br);
  flock(cv);
  BABY.set(key, cv); return cv;
}

// ---------- the blind bag ----------
const BAGS = new Map();
export function bagArt(pack, w = 300, h = 400) {
  const key = pack.id + w; if (BAGS.has(key)) return BAGS.get(key);
  if (pack.bagImg) { BAGS.set(key, pack.bagImg); return pack.bagImg; }
  const cv = mk(w, h), x = cv.getContext('2d'); seed = 42;
  const [a, b, c] = pack.foil;
  // body with soft wrinkles
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, c); g.addColorStop(0.35, a); g.addColorStop(0.7, b); g.addColorStop(1, a);
  x.fillStyle = g; x.beginPath(); x.roundRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88, w * 0.06); x.fill();
  for (let i = 0; i < 9; i++) { const yy = h * (0.15 + rnd() * 0.7); const sh = x.createLinearGradient(0, yy - 10, 0, yy + 10); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, `rgba(255,255,255,${0.15 + rnd() * 0.3})`); sh.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = sh; x.save(); x.translate(w / 2, yy); x.rotate((rnd() - 0.5) * 0.5); x.fillRect(-w / 2, -10, w, 20); x.restore(); }
  // crimped ends
  [h * 0.06, h * 0.86].forEach((yy) => { x.fillStyle = shade(b, -0.08); x.fillRect(w * 0.04, yy, w * 0.92, h * 0.08); x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 2; for (let i = 0; i < 26; i++) { const xx = w * 0.06 + i * w * 0.034; x.beginPath(); x.moveTo(xx, yy + 3); x.lineTo(xx, yy + h * 0.08 - 3); x.stroke(); } });
  // zigzag edges
  x.globalCompositeOperation = 'destination-out';
  [h * 0.06, h * 0.94].forEach((yy, k) => { x.beginPath(); for (let i = 0; i <= 30; i++) { const xx = w * 0.04 + i * w * 0.92 / 30; x.lineTo(xx, yy + (k ? 1 : -1) * (i % 2 ? 0 : 7)); } x.lineTo(w, k ? h : 0); x.lineTo(0, k ? h : 0); x.closePath(); x.fill(); });
  x.globalCompositeOperation = 'source-over';
  // tear notch
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.moveTo(w * 0.04, h * 0.16); x.lineTo(w * 0.1, h * 0.17); x.lineTo(w * 0.04, h * 0.18); x.fill();
  // label
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(w * 0.12, h * 0.2, w * 0.76, h * 0.13, h * 0.065); x.fill();
  x.fillStyle = pack.ink; x.font = `700 ${Math.round(w * 0.075)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Lingcam Babies', w / 2, h * 0.265);
  // mystery circle with a question mark
  x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(w / 2, h * 0.54, w * 0.23, 0, TAU); x.fill();
  x.fillStyle = pack.ink; x.font = `700 ${Math.round(w * 0.3)}px Fredoka, sans-serif`; x.fillText('?', w / 2, h * 0.555);
  [[-0.32, 0.47], [0.33, 0.6], [-0.28, 0.68], [0.3, 0.42]].forEach(([dx, dy], i) => { x.save(); x.translate(w / 2 + dx * w, h * dy); x.rotate(i); x.fillStyle = i % 2 ? '#fff' : pack.ink; x.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 5 : 12; const an = k * Math.PI / 5; x.lineTo(Math.cos(an) * r, Math.sin(an) * r); } x.fill(); x.restore(); });
  x.fillStyle = pack.ink; x.font = `700 ${Math.round(w * 0.085)}px Fredoka, sans-serif`; x.fillText(pack.name, w / 2, h * 0.78);
  BAGS.set(key, cv); return cv;
}

// a fuzzy nose stuck on your nose
const NOSE = new Map();
export function noseArt(id, size = 160) {
  const n = NOSES.find((q) => q.id === id); if (!n || !n.c) return null;
  const key = id + size; if (NOSE.has(key)) return NOSE.get(key);
  const cv = mk(size, size), x = cv.getContext('2d'), c = size / 2;
  x.fillStyle = n.c; x.beginPath(); x.moveTo(c - size * 0.36, c - size * 0.16); x.bezierCurveTo(c - size * 0.38, c - size * 0.36, c + size * 0.38, c - size * 0.36, c + size * 0.36, c - size * 0.16); x.bezierCurveTo(c + size * 0.3, c + size * 0.16, c + size * 0.08, c + size * 0.28, c, c + size * 0.28); x.bezierCurveTo(c - size * 0.08, c + size * 0.28, c - size * 0.3, c + size * 0.16, c - size * 0.36, c - size * 0.16); x.fill();
  const g = x.createRadialGradient(c - size * 0.12, c - size * 0.16, 0, c - size * 0.12, c - size * 0.16, size * 0.2); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, size, size);
  flock(cv); NOSE.set(key, cv); return cv;
}

// pick a baby: secrets are rare (1 in 12)
export function pickBaby(pack) {
  const list = pack.babies; const sec = list.filter((b) => b.secret), norm = list.filter((b) => !b.secret);
  if (sec.length && Math.random() < 1 / 12) return sec[Math.floor(Math.random() * sec.length)];
  return (norm.length ? norm : list)[Math.floor(Math.random() * (norm.length ? norm.length : list.length))];
}

// ---------- the surprise box (lid lifts off) ----------
const BOXES = new Map();
export function boxArt(pack, w = 300, h = 360) {
  const key = pack.id + w; if (BOXES.has(key)) return BOXES.get(key);
  const [a, b, c] = pack.foil, lidH = h * 0.26;
  const base = mk(w, h), x = base.getContext('2d');
  // base: a box with a round window
  const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, shade(b, -0.12)); g.addColorStop(0.5, a); g.addColorStop(1, shade(b, -0.12));
  x.fillStyle = g; x.beginPath(); x.roundRect(w * 0.06, lidH * 0.7, w * 0.88, h - lidH * 0.7 - 4, 14); x.fill();
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(w * 0.06, h * 0.86, w * 0.88, h * 0.03);
  x.fillStyle = '#fff'; x.beginPath(); x.ellipse(w / 2, h * 0.55, w * 0.25, h * 0.17, 0, 0, TAU); x.fill();
  x.fillStyle = pack.ink; x.font = `700 ${Math.round(w * 0.24)}px Fredoka, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', w / 2, h * 0.56);
  x.font = `700 ${Math.round(w * 0.08)}px Fredoka, sans-serif`; x.fillText(pack.name, w / 2, h * 0.8);
  // lid: wider, with a ribbon and bow
  const lid = mk(w, Math.round(lidH * 1.6)), y = lid.getContext('2d'), lh = lidH;
  const lg = y.createLinearGradient(0, 0, 0, lh); lg.addColorStop(0, c); lg.addColorStop(1, b);
  y.fillStyle = lg; y.beginPath(); y.roundRect(w * 0.02, lh * 0.55, w * 0.96, lh * 0.8, 12); y.fill();
  y.fillStyle = pack.ink; y.fillRect(w * 0.45, lh * 0.55, w * 0.1, lh * 0.8);
  y.fillStyle = '#fff'; y.font = `700 ${Math.round(w * 0.07)}px Fredoka, sans-serif`; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText('Lingcam Babies', w * 0.26, lh * 0.95); y.fillText('Lingcam Babies', w * 0.74, lh * 0.95);
  [-1, 1].forEach((sd) => { y.fillStyle = pack.ink; y.beginPath(); y.ellipse(w / 2 + sd * w * 0.09, lh * 0.38, w * 0.1, lh * 0.2, sd * 0.5, 0, TAU); y.fill(); });
  y.beginPath(); y.arc(w / 2, lh * 0.5, w * 0.04, 0, TAU); y.fill();
  const out = { base, lid, lidH: lh, lidY: -lh * 0.1 };
  BOXES.set(key, out); return out;
}
// a small picture of a pack for the picker
export function packThumb(pack, w = 150) {
  const h = Math.round(w * 4 / 3);
  if (pack.kind === 'box') { const bx = boxArt(pack, w, h); const c = mk(w, h), x = c.getContext('2d'); x.drawImage(bx.base, 0, 0); x.drawImage(bx.lid, 0, bx.lidY); return c; }
  return bagArt(pack, w, h);
}
