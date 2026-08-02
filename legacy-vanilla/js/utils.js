export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function aabbOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

// Pushes a circular entity {x,y,r} out of rect {x,y,w,h}. Handles both the
// partial-overlap case (nearest point on the rect) and full containment
// (nearest edge), where a naive nearest-point approach degenerates to a
// zero-length vector and gets stuck.
export function pushOutOfRect(entity, rect) {
  const fullyInside = entity.x > rect.x && entity.x < rect.x + rect.w &&
    entity.y > rect.y && entity.y < rect.y + rect.h;

  if (fullyInside) {
    const distLeft = entity.x - rect.x;
    const distRight = rect.x + rect.w - entity.x;
    const distTop = entity.y - rect.y;
    const distBottom = rect.y + rect.h - entity.y;
    const min = Math.min(distLeft, distRight, distTop, distBottom);
    if (min === distLeft) entity.x = rect.x - entity.r;
    else if (min === distRight) entity.x = rect.x + rect.w + entity.r;
    else if (min === distTop) entity.y = rect.y - entity.r;
    else entity.y = rect.y + rect.h + entity.r;
    return true;
  }

  const cx = clamp(entity.x, rect.x, rect.x + rect.w);
  const cy = clamp(entity.y, rect.y, rect.y + rect.h);
  const d = dist(entity.x, entity.y, cx, cy);
  if (d < entity.r && d > 0) {
    const ang = Math.atan2(entity.y - cy, entity.x - cx);
    entity.x = cx + Math.cos(ang) * entity.r;
    entity.y = cy + Math.sin(ang) * entity.r;
    return true;
  }
  return false;
}

export function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// tiny synthesized SFX via WebAudio, no asset files needed
class Sfx {
  constructor() {
    this.ctx = null;
  }
  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  beep(freq = 440, dur = 0.12, type = 'square', vol = 0.06, delay = 0) {
    try {
      const ctx = this._ensure();
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* audio not available */ }
  }
  jingle(kind) {
    if (kind === 'success') {
      [523, 659, 784, 1046].forEach((f, i) => this.beep(f, 0.16, 'square', 0.07, i * 0.09));
    } else if (kind === 'fail') {
      [392, 349, 261].forEach((f, i) => this.beep(f, 0.22, 'sawtooth', 0.07, i * 0.13));
    } else if (kind === 'start') {
      this.beep(220, 0.08, 'square', 0.05);
      this.beep(440, 0.12, 'square', 0.06, 0.08);
    } else if (kind === 'blip') {
      this.beep(880, 0.05, 'square', 0.04);
    } else if (kind === 'star') {
      this.beep(150, 0.15, 'sawtooth', 0.06);
    } else if (kind === 'pickup') {
      this.beep(660, 0.06, 'triangle', 0.05);
      this.beep(990, 0.08, 'triangle', 0.05, 0.05);
    }
  }
}
export const sfx = new Sfx();
