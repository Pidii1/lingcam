// Geometry shared by preview, gestures and exports. Coordinates are in the visible, cropped view.
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function cropRect(vw, vh, aspect) {
  let w = vw, h = vw / aspect;
  if (h > vh) { h = vh; w = vh * aspect; }
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}
export function viewPoint(p, vw, vh, aspect, mirror) {
  const c = cropRect(vw, vh, aspect);
  const x = (p.x * vw - c.x) / c.w;
  return { x: mirror ? 1 - x : x, y: (p.y * vh - c.y) / c.h };
}
export function isPinched(hand) {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const palm = d(hand[0], hand[9]);
  return palm > 0.01 && d(hand[4], hand[8]) / palm < 0.38;
}
export function chooseCharacter(characters, random = Math.random) {
  // Uniform draw across available figures; not a claim about physical blind-bag odds.
  return characters[Math.min(characters.length - 1, Math.floor(random() * characters.length))];
}
