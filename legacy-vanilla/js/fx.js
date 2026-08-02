import { rand, clamp } from './utils.js';

// Shared game-feel toolkit: camera shake, particle bursts, floating text/
// emoji popups, and screen flashes. One singleton instance is used by both
// the hub and every mission scene, so effects read consistently everywhere.
class FX {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.shakeT = 0;
    this.shakeMag = 0;
    this.flashT = 0;
    this.flashDur = 0.001;
    this.flashColor = '#fff';
    this.flashAlpha = 0.5;
  }

  shake(mag = 6, dur = 0.25) {
    this.shakeMag = Math.max(this.shakeMag * (this.shakeT > 0 ? this.shakeT / this._shakeDur : 0), mag);
    this.shakeT = dur;
    this._shakeDur = dur;
  }

  flash(color = '#ffffff', dur = 0.15, alpha = 0.5) {
    this.flashT = dur;
    this.flashDur = dur;
    this.flashColor = color;
    this.flashAlpha = alpha;
  }

  burst(x, y, opts = {}) {
    const count = opts.count ?? 10;
    const colors = opts.colors ?? ['#ffd23f', '#ff9f5b', '#ff5b5b'];
    const speed = opts.speed ?? 140;
    const life = opts.life ?? 0.5;
    const size = opts.size ?? 3;
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life, maxLife: life,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: rand(size * 0.6, size * 1.4),
        gravity: opts.gravity ?? 220,
      });
    }
  }

  // A short floating label — an emoji, "+$500", "COMBO x2", etc. Drifts up
  // and fades. worldSpace=true means x/y are world coords the caller must
  // translate for (hub); false means already-translated screen/local coords
  // (mission scenes, which don't scroll).
  floatText(x, y, text, opts = {}) {
    this.floaters.push({
      x, y,
      text,
      vy: opts.vy ?? -38,
      life: opts.life ?? 1.1,
      maxLife: opts.life ?? 1.1,
      color: opts.color ?? '#fff',
      size: opts.size ?? 14,
      bounce: opts.bounce ?? true,
      wobble: rand(0, Math.PI * 2),
    });
  }

  update(dt) {
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { this.floaters.splice(i, 1); continue; }
      f.y += f.vy * dt;
      f.vy *= (1 - Math.min(1, dt * 1.5));
    }
  }

  getShakeOffset() {
    if (this.shakeT <= 0) return { x: 0, y: 0 };
    const t = this.shakeT / (this._shakeDur || 1);
    const m = this.shakeMag * t;
    return { x: rand(-m, m), y: rand(-m, m) };
  }

  // Draws particles + floating text. Call while already translated into
  // whatever coordinate space x/y were given in.
  draw(ctx) {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = clamp(t, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const f of this.floaters) {
      const t = f.life / f.maxLife;
      const bob = f.bounce ? Math.sin(f.wobble + (1 - t) * 10) * 2 : 0;
      ctx.save();
      ctx.globalAlpha = clamp(t * 1.4, 0, 1);
      ctx.font = `900 ${f.size}px Arial`;
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(f.text, f.x + bob, f.y);
      ctx.fillText(f.text, f.x + bob, f.y);
      ctx.restore();
    }
  }

  // Screen-space flash overlay — call last, without any camera translation.
  drawFlash(ctx, w, h) {
    if (this.flashT <= 0) return;
    const t = this.flashT / this.flashDur;
    ctx.save();
    ctx.globalAlpha = this.flashAlpha * t;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export const fx = new FX();
