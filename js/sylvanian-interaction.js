// Shared geometry and gesture state. Inputs are normalised, unmirrored model landmarks.
import { clamp } from './sylvanian-math.js';
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function fingerExtended(hand, tip, pip) {
  const palm = distance(hand[0], hand[9]);
  return palm > .015 && distance(hand[tip], hand[0]) > distance(hand[pip], hand[0]) + palm * .18;
}
export function pointing(hand) {
  return fingerExtended(hand, 8, 6) && !fingerExtended(hand, 12, 10) && !fingerExtended(hand, 16, 14);
}
export function openPalm(hand) {
  return [[8,6],[12,10],[16,14],[20,18]].filter(([tip,pip]) => fingerExtended(hand,tip,pip)).length >= 3;
}
export function palmPoint(hand) {
  const ids = [0, 5, 9, 13, 17];
  return { x: ids.reduce((sum,i)=>sum+hand[i].x,0)/ids.length, y: ids.reduce((sum,i)=>sum+hand[i].y,0)/ids.length };
}
export function fanLayout(page, total, pageSize, aspect, ratios = []) {
  const start = page * pageSize, count = Math.min(pageSize, total - start);
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0 : i / (count - 1) * 2 - 1;
    const index = start + i, ratio = ratios[index] || .68;
    const h = Math.min(.205, (.86 / count) * aspect / ratio * 1.12);
    return { index, x: .5 + t * .385, y: .82 - .085 * t * t, w: h * ratio / aspect, h, angle: -.10 * t };
  });
}
export function hitFan(point, items, aspect) {
  let best = null, nearest = Infinity;
  for (const item of items) {
    const dx = (point.x - item.x) * aspect, dy = point.y - item.y;
    const x = dx * Math.cos(item.angle) + dy * Math.sin(item.angle);
    const y = -dx * Math.sin(item.angle) + dy * Math.cos(item.angle);
    if (Math.abs(x) < item.w * aspect * .6 && Math.abs(y) < item.h * .62) {
      const d = Math.hypot(dx,dy); if (d < nearest) { nearest=d;best=item.index; }
    }
  }
  return best;
}
export class DwellSelection {
  constructor(duration = 850) { this.duration = duration; this.reset(); }
  reset() { this.target = null; this.start = 0; this.last = 0; this.locked = null; this.missingSince=null; }
  update(target, time) {
    // Bridge a brief missed detection without crediting an absent hand toward selection.
    if (target == null && this.target != null && time-this.last < 450) {
      this.missingSince ??= time;
      return {progress:clamp((this.last-this.start)/this.duration,0,1),fired:null};
    }
    if (target == null) { this.target=null;this.locked=null;this.missingSince=null;this.start=time;this.last=time;return { progress:0, fired:null }; }
    if(target!==this.locked)this.locked=null;
    if (target === this.locked) { this.last=time;return {progress:1,fired:null}; }
    if (target !== this.target || time - this.last > 1000) { this.target=target;this.start=time; }
    if(this.missingSince!=null&&target===this.target)this.start+=time-this.missingSince;
    this.missingSince=null; this.last=time;
    const progress=clamp((time-this.start)/this.duration,0,1);
    if(progress===1) { this.locked=target;return {progress,fired:target}; }
    return {progress,fired:null};
  }
}
