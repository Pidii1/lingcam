// Blind Bag: the camera finds your face and hands (on this device, no internet).
// Point at a pack and hold to choose it, carry it on your open palm, pinch the top and pull
// to tear the bag (or lift the box lid). A Lingcam Baby pops out, rides your palm,
// then floats around your face.
import { babyArt, bagArt, boxArt, packThumb, noseArt, noseFor, pickBaby, PACKS } from './babies.js';
import { MyPacks } from './store.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const back = (t) => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const DWELL = 850; // ms to hold a point on a pack

// ---------- trackers (loaded once, the first time Blind Bag is used) ----------
let trackP = null;
export function loadTrackers() {
  if (trackP) return trackP;
  trackP = (async () => {
    const base = new URL('../vendor/mp/', import.meta.url).href;
    const V = await import('../vendor/mp/vision_bundle.js');
    const files = await V.FilesetResolver.forVisionTasks(base.replace(/\/$/, ''));
    const make = async (Kind, model, extra) => {
      for (const delegate of ['GPU', 'CPU']) {
        try { return await Kind.createFromOptions(files, { baseOptions: { modelAssetPath: base + model, delegate }, runningMode: 'VIDEO', ...extra }); } catch (e) { if (delegate === 'CPU') throw e; }
      }
    };
    const face = await make(V.FaceLandmarker, 'face_landmarker.task', { numFaces: 1 });
    const hand = await make(V.HandLandmarker, 'hand_landmarker.task', { numHands: 2 });
    return { face, hand };
  })();
  trackP.catch(() => { trackP = null; });
  return trackP;
}

// ---------- settings that stay between visits ----------
const ADJ_DEF = { size: 100, h: 0, x: 0, side: 1, count: 1, orbit: 1, nose: 'auto', noseSize: 100, noseH: 0 };
export const Adj = {
  get() { try { return { ...ADJ_DEF, ...JSON.parse(localStorage.getItem('lc_bbadj') || '{}') }; } catch (e) { return { ...ADJ_DEF }; } },
  set(p) { const v = { ...this.get(), ...p }; try { localStorage.setItem('lc_bbadj', JSON.stringify(v)); } catch (e) {} return v; },
  reset() { try { localStorage.removeItem('lc_bbadj'); } catch (e) {} return { ...ADJ_DEF }; },
};
export const Got = {
  all() { try { return JSON.parse(localStorage.getItem('lc_babies') || '[]'); } catch (e) { return []; } },
  add(id) { const a = this.all(); const fresh = !a.includes(id); if (fresh) { a.push(id); try { localStorage.setItem('lc_babies', JSON.stringify(a)); } catch (e) {} } return fresh; },
};

// ---------- packs: the built-in ones plus the person's own ----------
function loadImg(src) { return new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; }); }
export async function allPacks() {
  let mine = [];
  try { mine = await MyPacks.list(); } catch (e) {}
  const own = await Promise.all(mine.map(async (m) => ({
    id: m.id, name: m.name, sub: 'Pack sendiri', mine: true, foil: ['#fde2ec', '#f7b6cc', '#fff4d6'], ink: '#b5304f',
    bagImg: m.bag ? await loadImg(m.bag).catch(() => null) : null,
    babies: await Promise.all((m.babies || []).map(async (b, i) => ({ id: m.id + '_' + i, name: b.name || 'Baby ' + (i + 1), img: await loadImg(b.img).catch(() => null), fur: '#f7e8ee', ear: 'round' }))).then((a) => a.filter((b) => b.img)),
  })));
  return [...PACKS, ...own.filter((p) => p.babies.length)];
}

// take away a plain background (flood fill from the edges) and trim
export function cutOut(img, max = 600, tol = 38) {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  let clear = 0; for (let i = 3; i < d.length; i += 16) if (d[i] < 20) clear++;
  if (clear > d.length / 16 * 0.05) return trimCv(cv);
  const seen = new Uint8Array(w * h), st = [];
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  const ref = corners.map(([i, j]) => { const k = (j * w + i) * 4; return [d[k], d[k + 1], d[k + 2]]; });
  const near = (k) => ref.some((r) => Math.abs(d[k] - r[0]) + Math.abs(d[k + 1] - r[1]) + Math.abs(d[k + 2] - r[2]) < tol * 3);
  for (let i = 0; i < w; i++) st.push(i, (h - 1) * w + i); for (let j = 0; j < h; j++) st.push(j * w, j * w + w - 1);
  while (st.length) { const p = st.pop(); if (seen[p]) continue; seen[p] = 1; if (!near(p * 4)) continue; d[p * 4 + 3] = 0; const i = p % w, j = (p / w) | 0; if (i > 0) st.push(p - 1); if (i < w - 1) st.push(p + 1); if (j > 0) st.push(p - w); if (j < h - 1) st.push(p + w); }
  for (let p = 0; p < w * h; p++) { if (!d[p * 4 + 3]) continue; const i = p % w, j = (p / w) | 0; let n = 0; if (i > 0 && !d[(p - 1) * 4 + 3]) n++; if (i < w - 1 && !d[(p + 1) * 4 + 3]) n++; if (j > 0 && !d[(p - w) * 4 + 3]) n++; if (j < h - 1 && !d[(p + w) * 4 + 3]) n++; if (n) d[p * 4 + 3] = 255 - n * 50; }
  x.putImageData(id, 0, 0);
  return trimCv(cv);
}
function trimCv(cv) {
  const x = cv.getContext('2d'), { width: w, height: h } = cv, d = x.getImageData(0, 0, w, h).data;
  let a = w, b = h, c = 0, e = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 16) { if (i < a) a = i; if (i > c) c = i; if (j < b) b = j; if (j > e) e = j; }
  if (c <= a || e <= b) return cv;
  const o = document.createElement('canvas'); o.width = c - a + 1; o.height = e - b + 1; o.getContext('2d').drawImage(cv, -a, -b); return o;
}

// ---------- hand shapes ----------
function handShape(lm, map) {
  const P = (i) => map(lm[i]);
  const wr = P(0), size = Math.hypot(P(9).x - wr.x, P(9).y - wr.y) || 1;
  const far = (tip, pip) => Math.hypot(P(tip).x - wr.x, P(tip).y - wr.y) > Math.hypot(P(pip).x - wr.x, P(pip).y - wr.y) * 1.12;
  const idx = far(8, 6), mid = far(12, 10), ring = far(16, 14), pin = far(20, 18);
  const t = P(4), i = P(8);
  const pinch = Math.hypot(t.x - i.x, t.y - i.y) < size * 0.42;
  const open = idx && mid && ring && pin && !pinch;
  const point = idx && !mid && !ring && !pin && !pinch;
  const palm = [0, 5, 9, 13, 17].map(P).reduce((a, p) => ({ x: a.x + p.x / 5, y: a.y + p.y / 5 }), { x: 0, y: 0 });
  return { pinch, open, point, size, tip: i, pin: { x: (t.x + i.x) / 2, y: (t.y + i.y) / 2 }, palm };
}

// ---------- the effect ----------
export function createBagFx({ vf, video, mirror, onState, onNew, onPick }) {
  const cv = document.createElement('canvas'); cv.className = 'bb-cv'; vf.appendChild(cv);
  const ctx = cv.getContext('2d');
  const S = {
    packs: [], page: 0, hover: null, dwell: 0, dwellAt: 0,
    pack: null, phase: 'pick', tear: 0, tearTo: 0, grab: null, babies: [], bits: [], t0: 0,
    sm: null, lost: 0, hands: [], lastT: -1, raf: 0, tr: null, adj: Adj.get(), dpr: 1,
    bag: { x: 0.5, y: 0.74, s: 1 }, carry: false, palm: null, palmSeen: 0,
  };
  const W = () => cv.width / S.dpr, H = () => cv.height / S.dpr;
  function fit() { const r = vf.getBoundingClientRect(); S.dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(1, Math.round(r.width * S.dpr)); cv.height = Math.max(1, Math.round(r.height * S.dpr)); }
  fit(); const ro = new ResizeObserver(fit); ro.observe(vf);

  // video frame point (0..1) → overlay point (CSS px), same as object-fit: cover
  function map(p) {
    const vw = video.videoWidth || 1, vh = video.videoHeight || 1, w = W(), h = H();
    const s = Math.max(w / vw, h / vh), dx = (w - vw * s) / 2, dy = (h - vh * s) / 2;
    let X = p.x * vw * s + dx; const Y = p.y * vh * s + dy; if (mirror()) X = w - X; return { x: X, y: Y };
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function faceGeom(lm) {
    const L = map(lm[234]), R = map(lm[454]), top = map(lm[10]), chin = map(lm[152]), nose = map(lm[4]), eL = map(lm[33]), eR = map(lm[263]);
    let ang = Math.atan2(eR.y - eL.y, eR.x - eL.x); if (Math.abs(ang) > Math.PI / 2) ang += ang > 0 ? -Math.PI : Math.PI;
    return { w: dist(L, R), h: dist(top, chin), top, chin, nose, ang, cx: (L.x + R.x) / 2, cy: (top.y + chin.y) / 2 };
  }
  function smooth(g) {
    if (!S.sm) { S.sm = { ...g }; return; }
    const k = 0.45, o = S.sm;
    for (const key of ['w', 'h', 'ang', 'cx', 'cy']) o[key] = lerp(o[key], g[key], k);
    for (const key of ['top', 'chin', 'nose']) o[key] = { x: lerp(o[key].x, g[key].x, k), y: lerp(o[key].y, g[key].y, k) };
  }

  // ---------------- picking a pack: a fan of packs inside the camera ----------------
  const perPage = () => (W() < 520 ? 5 : 9);
  const pages = () => Math.max(1, Math.ceil(S.packs.length / perPage()));
  function fanItems() {
    const n = perPage(), list = S.packs.slice(S.page * n, S.page * n + n), w = W(), h = H();
    const iw = Math.min(w / (list.length + 1.4), h * 0.22), cx = w / 2, cy = h * 1.25, R = h * 0.6;
    const span = Math.min(1.25, 0.2 * list.length);
    const items = list.map((p, i) => { const t = list.length > 1 ? i / (list.length - 1) - 0.5 : 0; const a = -Math.PI / 2 + t * span; return { p, x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, w: iw, h: iw * 4 / 3, rot: a + Math.PI / 2 }; });
    const nav = [];
    if (pages() > 1) { const r = Math.min(30, w * 0.07); nav.push({ nav: -1, x: r + 12, y: h * 0.62, r }, { nav: 1, x: w - r - 12, y: h * 0.62, r }); }
    return { items, nav };
  }
  function hitFan(x, y) {
    const { items, nav } = fanItems();
    for (const n of nav) if (Math.hypot(x - n.x, y - n.y) < n.r * 1.3) return n;
    for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (Math.abs(x - it.x) < it.w * 0.6 && Math.abs(y - it.y) < it.h * 0.6) return it; }
    return null;
  }
  function choose(t) {
    if (!t) return;
    if (t.nav) { S.page = (S.page + t.nav + pages()) % pages(); S.hover = null; return; }
    S.pack = t.p; S.phase = 'bag'; S.tear = 0; S.tearTo = 0; S.grab = null; S.bits = [];
    S.bag = { x: t.x / W(), y: t.y / H(), s: 0.6, fromFan: performance.now() };
    onPick && onPick(t.p); onState && onState();
  }
  function hoverAt(pt, now) {
    const t = pt ? hitFan(pt.x, pt.y) : null;
    const same = t && S.hover && (t.nav ? S.hover.nav === t.nav : S.hover.p === t.p);
    if (!same) { S.hover = t; S.dwellAt = now; }
    S.dwell = S.hover ? clamp((now - S.dwellAt) / DWELL, 0, 1) : 0;
    if (S.hover && S.dwell >= 1) { const h = S.hover; S.hover = null; S.dwell = 0; choose(h); }
  }

  // ---------------- the chosen pack ----------------
  function packBox() {
    const w = W(), h = H(), base = Math.min(w * 0.34, h * 0.28);
    let k = 1; if (S.bag.fromFan) { k = ease((performance.now() - S.bag.fromFan) / 600); if (k >= 1) S.bag.fromFan = 0; }
    const bw = base * lerp(0.6, 1, k), bh = bw * (S.pack && S.pack.kind === 'box' ? 1.2 : 4 / 3);
    const sway = S.carry ? 0 : Math.sin(performance.now() / 600) * 4;
    return { x: S.bag.x * w - bw / 2 + sway, y: S.bag.y * h - bh / 2, w: bw, h: bh };
  }
  // pinch at the top and pull. Letting go too early cancels the tear.
  function pull(pt, pressed) {
    if (S.phase !== 'bag' && S.phase !== 'tear') return;
    const b = packBox(), seam = b.y + b.h * (S.pack.kind === 'box' ? 0.12 : 0.17);
    if (!pressed) { if (S.grab) { S.grab = null; if (S.tear < 0.97) { S.tearTo = 0; S.phase = 'bag'; onState && onState(); } } return; }
    const inX = pt.x > b.x - b.w * 0.25 && pt.x < b.x + b.w * 1.25, inY = Math.abs(pt.y - seam) < b.h * 0.25;
    if (!S.grab && inX && inY) { S.grab = { x: pt.x, y: pt.y }; S.phase = 'tear'; onState && onState(); }
    if (S.grab) {
      const d = Math.max(Math.abs(pt.x - S.grab.x), (S.grab.y - pt.y) * 1.2);
      S.tearTo = clamp(d / (b.w * 0.85), 0, 1);
      if (S.tearTo >= 0.97) open();
    }
  }
  function open() {
    if (S.phase === 'out') return;
    const baby = pickBaby(S.pack), b = packBox();
    S.phase = 'out'; S.tear = S.tearTo = 1; S.grab = null; S.t0 = performance.now();
    const from = { x: b.x + b.w / 2, y: b.y + b.h * 0.3 };
    S.babies.push({ b: baby, t0: S.t0, from, x: from.x, y: from.y, sz: 0, slot: 0 });
    while (S.babies.length > S.adj.count) S.babies.shift();
    S.babies.forEach((q, i) => (q.slot = i));
    for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, v = 2 + Math.random() * 7; S.bits.push({ x: from.x, y: from.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: 3 + Math.random() * 5, c: ['#ffd34d', '#ff8fb1', '#fff', '#9fd8ff', '#b8f0a8'][i % 5], s: Math.random() < 0.5, life: 1 }); }
    onNew && onNew(baby, Got.add(baby.id)); onState && onState();
  }

  // mouse or finger on the screen also works (when no hand is seen)
  let ptr = null;
  const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => {
    const p = local(e);
    if (S.phase === 'pick') { choose(hitFan(p.x, p.y)); return; }
    if (S.phase !== 'bag' && S.phase !== 'tear') return;
    ptr = p; cv.setPointerCapture(e.pointerId); pull(p, true);
  });
  cv.addEventListener('pointermove', (e) => { if (!ptr) return; ptr = local(e); pull(ptr, true); });
  const up = () => { if (ptr) { ptr = null; pull(null, false); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // ---------------- drawing ----------------
  function star(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * 0.35 : r; const a = k * Math.PI / 4; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.fill(); }
  function ring(x, y, r, k) { ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#ff6f9c'; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); }
  function drawFan(now) {
    const { items, nav } = fanItems();
    ctx.save(); const g = ctx.createLinearGradient(0, H() * 0.45, 0, H()); g.addColorStop(0, 'rgba(42,26,36,0)'); g.addColorStop(1, 'rgba(42,26,36,.45)'); ctx.fillStyle = g; ctx.fillRect(0, H() * 0.45, W(), H() * 0.55); ctx.restore();
    items.forEach((it, i) => {
      const hov = S.hover && S.hover.p === it.p, k = hov ? 1.25 : 1, bob = Math.sin(now / 700 + i) * 4;
      ctx.save(); ctx.translate(it.x, it.y + bob - (hov ? it.h * 0.12 : 0)); ctx.rotate(it.rot); ctx.scale(k, k);
      ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
      ctx.drawImage(packThumb(it.p, 150), -it.w / 2, -it.h / 2, it.w, it.h); ctx.restore();
    });
    nav.forEach((n) => { const hov = S.hover && S.hover.nav === n.nav; ctx.fillStyle = hov ? '#ff6f9c' : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, TAU); ctx.fill(); ctx.strokeStyle = hov ? '#fff' : '#3d2433'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(n.x - n.nav * n.r * 0.15, n.y - n.r * 0.35); ctx.lineTo(n.x + n.nav * n.r * 0.2, n.y); ctx.lineTo(n.x - n.nav * n.r * 0.15, n.y + n.r * 0.35); ctx.stroke(); });
    if (pages() > 1) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '700 12px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${S.page + 1} / ${pages()}`, W() / 2, H() - 10); }
  }
  function drawPack(now, forPhoto) {
    const b = packBox(), p = S.pack, isBox = p.kind === 'box';
    const leave = S.phase === 'out' ? clamp((now - S.t0) / 900, 0, 1) : 0;
    if (leave >= 1) return;
    ctx.save(); ctx.globalAlpha = 1 - ease(leave); ctx.translate(b.x, b.y + ease(leave) * H() * 0.5);
    if (isBox) {
      const art = boxArt(p), sx = b.w / art.base.width, sy = b.h / art.base.height;
      ctx.drawImage(art.base, 0, 0, b.w, b.h);
      const lift = S.phase === 'out' ? 1 : S.tear;
      ctx.save(); ctx.translate(b.w / 2 + lift * b.w * 0.25, art.lidY * sy - lift * b.h * 0.45); ctx.rotate(lift * 0.6); ctx.drawImage(art.lid, -b.w / 2, 0, b.w, art.lid.height * sy); ctx.restore();
      if (S.tear > 0.05) { const gl = ctx.createRadialGradient(b.w / 2, b.h * 0.15, 0, b.w / 2, b.h * 0.15, b.w * 0.6); gl.addColorStop(0, `rgba(255,236,160,${0.7 * S.tear})`); gl.addColorStop(1, 'rgba(255,236,160,0)'); ctx.fillStyle = gl; ctx.fillRect(-b.w * 0.2, -b.h * 0.4, b.w * 1.4, b.h); }
    } else {
      const art = bagArt(p), lineY = b.h * 0.17;
      ctx.save(); ctx.beginPath(); ctx.rect(-20, lineY, b.w + 40, b.h); ctx.clip(); ctx.drawImage(art, 0, 0, b.w, b.h); ctx.restore();
      const tx = b.w * (S.phase === 'out' ? 1 : S.tear);
      ctx.save(); ctx.beginPath(); ctx.rect(tx, -20, b.w - tx + 20, lineY + 20); ctx.clip(); ctx.drawImage(art, 0, 0, b.w, b.h); ctx.restore();
      if (tx > 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(-20, -40, tx + 20, lineY + 40); ctx.clip();
        const lift = S.phase === 'out' ? ease((now - S.t0) / 500) : S.tear;
        ctx.translate(tx, lineY); ctx.rotate(-lift * 0.5); ctx.translate(-tx, -lineY - lift * 10);
        ctx.drawImage(art, 0, 0, b.w, b.h); ctx.restore();
      }
      if (S.tear > 0 && S.phase === 'tear') { ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.2; ctx.beginPath(); for (let i = 0; i <= 24; i++) ctx.lineTo((i / 24) * tx, lineY + (i % 2 ? 3 : -3)); ctx.stroke(); }
    }
    ctx.restore();
    if (S.phase === 'bag' && !forPhoto && !S.carry) {
      const t = (now / 900) % 1; ctx.save(); ctx.globalAlpha = 0.9 * (1 - t); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(61,36,51,.35)'; ctx.lineWidth = 2;
      const ax = isBox ? b.x + b.w / 2 : b.x + b.w * (0.1 + t * 0.7), ay = isBox ? b.y + b.h * 0.1 - t * b.h * 0.3 : b.y + b.h * 0.17;
      ctx.beginPath(); ctx.arc(ax, ay, 9, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  // where a baby wants to be: on your open palm, or floating around your face
  function target(q, i, n, now) {
    const a = S.adj, g = S.sm, sz0 = g ? g.w * 1.05 * (a.size / 100) : Math.min(W(), H()) * 0.3 * (a.size / 100);
    const sz = n > 1 ? sz0 * 0.82 : sz0;
    if (S.palm && now - S.palm.at < 400 && q.slot === n - 1) return { x: S.palm.x, y: S.palm.y - sz * 0.55, sz, rot: 0 };
    if (!g) { const xs = [0.78, 0.22, 0.5][i] || 0.5; return { x: W() * xs, y: H() * 0.28, sz, rot: 0 }; }
    const cx = g.cx + a.x / 100 * g.w, cy = g.cy - g.h * 0.15 - a.h / 100 * g.h, rx = g.w * 0.95, ry = g.h * 0.7;
    if (a.orbit) {
      const ang = now / 2600 + (i / n) * TAU, depth = Math.sin(ang);
      return { x: cx + Math.cos(ang) * rx * (a.side || 1), y: cy - Math.abs(Math.sin(ang)) * ry * 0.45 + Math.sin(now / 500 + i) * sz * 0.05, sz: sz * (0.88 + 0.12 * depth), rot: Math.cos(ang) * 0.12 };
    }
    const slots = n === 1 ? [a.side || 1] : n === 2 ? [1, -1] : [1, -1, 0];
    const s = slots[i] ?? 0;
    return { x: cx + s * rx, y: g.top.y + g.h * (s === 0 ? -0.35 : 0.2) - a.h / 100 * g.h + Math.sin(now / 450 + i) * sz * 0.05, sz, rot: Math.sin(now / 700 + i) * 0.08 + g.ang * 0.6 };
  }
  function drawBabies(now) {
    const n = S.babies.length;
    S.babies.forEach((q, i) => {
      const art = babyArt(q.b), t = (now - q.t0) / 1000, T = target(q, i, n, now);
      let x, y, sz, rot;
      if (t < 0.7) { const k = back(t / 0.7); x = q.from.x; y = q.from.y - k * H() * 0.12; sz = T.sz * (0.3 + 0.8 * k); rot = Math.sin(t * 20) * 0.1; q.x = x; q.y = y; q.sz = sz; }
      else { const k = t < 1.5 ? 0.12 : 0.22; q.x = lerp(q.x, T.x, k); q.y = lerp(q.y, T.y, k); q.sz = lerp(q.sz, T.sz, 0.2); x = q.x; y = q.y; sz = q.sz; rot = T.rot + (t < 1.5 ? (1 - ease((t - 0.7) / 0.8)) * TAU : 0); }
      if (t < 1.8) { const gl = ctx.createRadialGradient(x, y, 0, x, y, sz * 0.8); gl.addColorStop(0, `rgba(255,240,180,${0.6 * (1 - t / 1.8)})`); gl.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = gl; ctx.fillRect(x - sz, y - sz, sz * 2, sz * 2); }
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.shadowColor = 'rgba(40,20,30,.28)'; ctx.shadowBlur = sz * 0.08; ctx.shadowOffsetY = sz * 0.04;
      const ar = art.width / art.height, dw = ar >= 1 ? sz : sz * ar, dh = ar >= 1 ? sz / ar : sz;
      ctx.drawImage(art, -dw / 2, -dh / 2, dw, dh); ctx.restore();
      if (i === n - 1) for (let k = 0; k < 3; k++) { const a2 = t * 1.3 + k * 2.1, r = sz * 0.62; star(x + Math.cos(a2) * r, y + Math.sin(a2) * r * 0.7, 4 + 3 * Math.sin(t * 5 + k), k % 2 ? '#fff' : '#ffe27a'); }
    });
  }
  function drawNose() {
    const g = S.sm, a = S.adj; if (!g) return;
    const last = S.babies[S.babies.length - 1];
    let id = a.nose === 'auto' ? noseFor(last ? last.b : S.pack && S.pack.babies[0]) : a.nose;
    if (a.nose === 'auto' && (!S.pack || S.pack.mine)) id = 'pink';
    const art = noseArt(id); if (!art) return;
    const sz = g.w * 0.3 * (a.noseSize / 100);
    ctx.save(); ctx.translate(g.nose.x, g.nose.y - a.noseH / 100 * g.h * 0.2); ctx.rotate(g.ang); ctx.drawImage(art, -sz / 2, -sz * 0.45, sz, sz); ctx.restore();
  }
  function drawBits() {
    S.bits = S.bits.filter((b) => b.life > 0);
    for (const b of S.bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.25; b.life -= 0.018; ctx.globalAlpha = clamp(b.life, 0, 1); if (b.s) star(b.x, b.y, b.r, b.c); else { ctx.fillStyle = b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.6, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1;
  }
  function drawHands() {
    for (const h of S.hands) {
      const p = h.point ? h.tip : h.pinch ? h.pin : h.open ? h.palm : h.tip;
      ctx.fillStyle = h.pinch ? 'rgba(255,143,177,.95)' : 'rgba(255,255,255,.85)'; ctx.strokeStyle = 'rgba(61,36,51,.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, h.pinch ? 11 : 8, 0, TAU); ctx.fill(); ctx.stroke();
      if (S.phase === 'pick' && h.point && S.hover) ring(p.x, p.y, 22, S.dwell);
    }
  }

  // ---------------- the loop ----------------
  function frame() {
    S.raf = requestAnimationFrame(frame);
    const now = performance.now();
    if (S.tr && video.readyState >= 2 && video.videoWidth) {
      const ts = Math.max(S.lastT + 1, Math.round(now)); S.lastT = ts;
      try {
        const f = S.tr.face.detectForVideo(video, ts);
        if (f && f.faceLandmarks && f.faceLandmarks[0]) { smooth(faceGeom(f.faceLandmarks[0])); S.lost = 0; } else if (++S.lost > 15) S.sm = null;
        const hr = S.tr.hand.detectForVideo(video, ts);
        S.hands = (hr && hr.landmarks || []).map((lm) => handShape(lm, map));
      } catch (e) { S.hands = []; }
    }
    const pointer = S.hands.find((h) => h.point), pinch = S.hands.find((h) => h.pinch), open = S.hands.find((h) => h.open);
    if (S.phase === 'pick') hoverAt(pointer ? pointer.tip : null, now);
    if ((S.phase === 'bag' || S.phase === 'tear') && !ptr) {
      if (pinch) pull(pinch.pin, true); else if (S.grab) pull(null, false);
      // carry the pack on an open palm
      S.carry = !!open && !S.grab;
      if (S.carry) { S.bag.x = lerp(S.bag.x, open.palm.x / W(), 0.35); S.bag.y = lerp(S.bag.y, (open.palm.y - packBox().h * 0.55) / H(), 0.35); }
    } else S.carry = false;
    S.palm = open ? { x: open.palm.x, y: open.palm.y, at: now } : S.palm;
    // the tear eases toward where your fingers are, and springs back if you let go early
    S.tear = lerp(S.tear, S.tearTo, S.tearTo < S.tear ? 0.2 : 0.5);
    render(now, false);
  }
  function render(now, forPhoto) {
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, W(), H());
    if (S.phase === 'pick') { if (!forPhoto) { drawFan(now); drawHands(); } drawNose(); drawBabies(now); return; }
    if (!S.pack) return;
    drawNose(); drawPack(now, forPhoto); drawBabies(now); if (!forPhoto) { drawBits(); drawHands(); }
  }
  S.raf = requestAnimationFrame(frame);

  return {
    canvas: cv,
    get phase() { return S.phase; }, get baby() { const q = S.babies[S.babies.length - 1]; return q && q.b; }, get pack() { return S.pack; }, get tracking() { return !!S.tr; },
    async start() { S.tr = await loadTrackers(); },
    setPacks(list) { S.packs = list; S.page = 0; },
    showPicker() { S.phase = 'pick'; S.pack = null; S.hover = null; onState && onState(); },
    setPack(p) { S.pack = p; S.phase = 'bag'; S.tear = S.tearTo = 0; S.grab = null; S.bag = { x: 0.5, y: 0.74, s: 1 }; onState && onState(); },
    newBag() { if (!S.pack) return this.showPicker(); S.phase = 'bag'; S.tear = S.tearTo = 0; S.grab = null; S.bits = []; S.bag = { x: 0.5, y: 0.74, s: 1 }; onState && onState(); },
    tearNow() { if (S.phase === 'bag' || S.phase === 'tear') open(); },
    clearBabies() { S.babies = []; },
    setAdj(p) { S.adj = Adj.set(p); while (S.babies.length > S.adj.count) S.babies.shift(); }, resetAdj() { S.adj = Adj.reset(); },
    // what goes into the photo: no pack picker, hand dots or arrows
    paintInto(x, w, h) { render(performance.now(), true); x.drawImage(cv, 0, 0, w, h); },
    destroy() { cancelAnimationFrame(S.raf); ro.disconnect(); cv.remove(); },
  };
}
