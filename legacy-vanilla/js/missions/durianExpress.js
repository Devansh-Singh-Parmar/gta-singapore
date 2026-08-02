import { Player, NPC } from '../entities.js';
import { dist, clamp, sfx, pushOutOfRect } from '../utils.js';

const VIEW = { w: 960, h: 540 };

export function createDurianExpressMission() {
  const player = new Player(70, VIEW.h / 2);
  player.speed = 140;
  player.carrying = 'durian';

  const stalls = [
    { x: 220, y: 40, w: 50, h: 120 },
    { x: 220, y: 380, w: 50, h: 120 },
    { x: 470, y: 100, w: 50, h: 100 },
    { x: 470, y: 340, w: 50, h: 100 },
    { x: 700, y: 50, w: 50, h: 130 },
    { x: 700, y: 360, w: 50, h: 130 },
  ];

  const npcs = [];
  for (let i = 0; i < 10; i++) {
    npcs.push(new NPC(180 + Math.random() * 620, 60 + Math.random() * (VIEW.h - 120), {
      bounds: { x0: 140, x1: 860, y0: 50, y1: VIEW.h - 50 },
      behavior: 'flee',
      speed: 55 + Math.random() * 25,
      color: ['#ff9f5b', '#5b8cff', '#ff5b9f', '#5bffb0'][i % 4],
    }));
  }

  const goal = { x: 880, y: VIEW.h / 2 - 60, w: 40, h: 120 };

  return {
    id: 'durianExpress',
    title: 'DURIAN EXPRESS',
    subtitle: 'the king of fruits demands a royal escort. everyone else demands you leave.',
    status: 'playing',
    freshness: 100,
    player, npcs, stalls, goal,
    caption: '', captionT: 0,
    shakeT: 0,

    update(dt, axis) {
      if (this.status !== 'playing') return;
      this.freshness -= dt * 3.6;
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });

      for (const s of this.stalls) {
        if (pushOutOfRect(this.player, s)) {
          this.freshness -= 8 * dt;
        }
      }

      for (const n of this.npcs) {
        n.update(dt, this.player);
        const d = dist(this.player.x, this.player.y, n.x, n.y);
        if (d < this.player.r + n.r) {
          const ang = Math.atan2(this.player.y - n.y, this.player.x - n.x) || 0;
          const push = (this.player.r + n.r - d);
          this.player.x += Math.cos(ang) * push * 0.5;
          this.player.y += Math.sin(ang) * push * 0.5;
          if (this.player.bumpFlash <= 0) {
            this.player.bumpFlash = 0.35;
            this.freshness -= 10;
            this.setCaption('"THE SMELL! THE SMELL!"');
            this.shakeT = 0.2;
            sfx.beep(160, 0.08, 'sawtooth', 0.05);
          }
        }
      }

      if (this.captionT > 0) this.captionT -= dt;
      if (this.shakeT > 0) this.shakeT -= dt;

      if (this.player.x + this.player.r > this.goal.x && this.player.y > this.goal.y && this.player.y < this.goal.y + this.goal.h) {
        this.status = 'success';
        sfx.jingle('success');
      } else if (this.freshness <= 0) {
        this.status = 'fail';
        sfx.jingle('fail');
      }

      this.objectiveText = `Deliver the durian intact! Freshness ${Math.max(0, Math.round(this.freshness))}%`;
    },

    setCaption(text) { this.caption = text; this.captionT = 1; },

    draw(ctx) {
      const shake = this.shakeT > 0 ? (Math.random() - 0.5) * 6 : 0;
      ctx.save();
      ctx.translate(shake, shake);

      ctx.fillStyle = '#151a12';
      ctx.fillRect(-10, -10, VIEW.w + 20, VIEW.h + 20);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let x = 0; x < VIEW.w; x += 34) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.h); ctx.stroke(); }

      for (const s of this.stalls) {
        ctx.fillStyle = '#3a5233';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#5b7a4f';
        ctx.strokeRect(s.x, s.y, s.w, s.h);
      }

      ctx.fillStyle = '#0a0d12';
      ctx.fillRect(this.goal.x, this.goal.y - 10, this.goal.w + 20, this.goal.h + 20);
      ctx.fillStyle = '#78ff96';
      ctx.fillRect(this.goal.x, this.goal.y, this.goal.w, this.goal.h);
      ctx.fillStyle = '#052';
      ctx.font = '900 10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('DELIVERY', this.goal.x + this.goal.w / 2, this.goal.y - 16);

      for (const n of this.npcs) n.draw(ctx);
      this.player.draw(ctx);

      // stink lines for comedy
      ctx.save();
      ctx.strokeStyle = 'rgba(150,200,80,0.4)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const t = performance.now() / 300 + i;
        ctx.beginPath();
        ctx.moveTo(this.player.x - 14 + i * 14, this.player.y - 22 + Math.sin(t) * 3);
        ctx.lineTo(this.player.x - 14 + i * 14, this.player.y - 34 + Math.sin(t + 1) * 3);
        ctx.stroke();
      }
      ctx.restore();

      if (this.captionT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(this.captionT, 0, 1);
        ctx.font = 'italic 900 15px Arial';
        ctx.fillStyle = '#ffd23f';
        ctx.textAlign = 'center';
        ctx.fillText(this.caption, this.player.x, this.player.y - 28);
        ctx.restore();
      }

      // freshness bar
      ctx.save();
      ctx.translate(VIEW.w / 2 - 100, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, 200, 14);
      const pct = clamp(this.freshness, 0, 100) / 100;
      ctx.fillStyle = pct > 0.4 ? '#8a9b2e' : '#c94b4b';
      ctx.fillRect(2, 2, 196 * pct, 10);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(0, 0, 200, 14);
      ctx.restore();

      ctx.restore();
    },

    resultLines() {
      if (this.status === 'success') {
        return [`Delivered at ${Math.max(0, Math.round(this.freshness))}% freshness.`, 'Kiasu Points: +140', '"Fragrant. Majestic. Banned from three buses."'];
      }
      return ['The durian could take no more.', '"It has... opened. Everyone knows now."'];
    },

    reward: 140,
  };
}
