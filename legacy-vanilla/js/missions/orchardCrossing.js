import { Player } from '../entities.js';
import { dist, clamp, rand, sfx } from '../utils.js';

const VIEW = { w: 960, h: 540 };

function makeBlob(x, y) {
  return {
    x, y, r: 16 + Math.random() * 8,
    vx: rand(-1, 1), vy: rand(-1, 1),
    speed: rand(14, 26),
    t: Math.random() * 10,
    still: false,
  };
}

export function createOrchardCrossingMission() {
  const player = new Player(VIEW.w / 2, VIEW.h - 40);
  player.speed = 150;

  const blobs = [];
  for (let i = 0; i < 9; i++) {
    blobs.push(makeBlob(rand(80, VIEW.w - 80), rand(90, VIEW.h - 90)));
  }
  // a few planted photo-takers that never move
  for (let i = 0; i < 4; i++) {
    const b = makeBlob(rand(100, VIEW.w - 100), rand(120, VIEW.h - 120));
    b.still = true;
    b.r = 14;
    blobs.push(b);
  }

  const goal = { x: VIEW.w / 2 - 120, y: 20, w: 240, h: 30 };

  return {
    id: 'orchardCrossing',
    title: "JAYWALKER'S GAMBIT",
    subtitle: 'the light is green. the tourists have not noticed.',
    status: 'playing',
    time: 11,
    player, blobs, goal,
    caption: '', captionT: 0,
    trappedTimer: 0,

    update(dt, axis) {
      if (this.status !== 'playing') return;
      this.time -= dt;
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });

      let nearCount = 0;
      for (const b of this.blobs) {
        if (!b.still) {
          b.t += dt;
          b.x += Math.sin(b.t * 0.6) * b.speed * dt + b.vx * 6 * dt;
          b.y += Math.cos(b.t * 0.5) * b.speed * dt * 0.5;
          b.x = clamp(b.x, 60, VIEW.w - 60);
          b.y = clamp(b.y, 70, VIEW.h - 70);
        }
        const d = dist(this.player.x, this.player.y, b.x, b.y);
        if (d < b.r + this.player.r) {
          const ang = Math.atan2(this.player.y - b.y, this.player.x - b.x) || 0;
          const push = (b.r + this.player.r - d);
          this.player.x += Math.cos(ang) * push;
          this.player.y += Math.sin(ang) * push;
          if (this.player.bumpFlash <= 0) {
            this.player.bumpFlash = 0.25;
            sfx.beep(220, 0.05, 'triangle', 0.03);
          }
        }
        if (d < b.r + this.player.r + 20) nearCount++;
      }

      if (nearCount >= 3 && !this.player.moving) {
        this.trappedTimer += dt;
        if (this.trappedTimer > 0.6) {
          this.setCaption('TRAPPED BEHIND TOURISTS!!');
          this.time -= dt * 1.5;
        }
      } else {
        this.trappedTimer = 0;
      }

      if (this.captionT > 0) this.captionT -= dt;

      if (this.player.y - this.player.r < this.goal.y + this.goal.h &&
          this.player.x > this.goal.x && this.player.x < this.goal.x + this.goal.w) {
        this.status = 'success';
        sfx.jingle('success');
      } else if (this.time <= 0) {
        this.status = 'fail';
        sfx.jingle('fail');
      }

      this.objectiveText = `Cross before the light changes! ${Math.max(0, Math.ceil(this.time))}s`;
    },

    setCaption(text) { this.caption = text; this.captionT = 0.5; },

    draw(ctx) {
      ctx.fillStyle = '#2b2b2f';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 10;
      for (let x = 50; x < VIEW.w - 50; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 20);
        ctx.lineTo(x, VIEW.h - 20);
        ctx.stroke();
      }
      ctx.fillStyle = '#1c6b2e';
      ctx.fillRect(0, 0, VIEW.w, 20);
      ctx.fillRect(0, VIEW.h - 20, VIEW.w, 20);

      ctx.fillStyle = this.time < 3 ? 'rgba(255,60,60,0.5)' : 'rgba(120,255,150,0.35)';
      ctx.fillRect(this.goal.x, this.goal.y, this.goal.w, this.goal.h);
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('SAFE SIDE', this.goal.x + this.goal.w / 2, this.goal.y + 20);

      for (const b of this.blobs) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(0, b.r + 3, b.r * 0.8, b.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = b.still ? '#c2933b' : '#c23bd6';
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
        if (b.still) {
          ctx.fillStyle = '#333';
          ctx.fillRect(-6, -4, 12, 8);
        }
        ctx.restore();
      }

      this.player.draw(ctx);

      if (this.captionT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(this.captionT * 2, 0, 1);
        ctx.font = 'italic 900 16px Arial';
        ctx.fillStyle = '#ff5b5b';
        ctx.textAlign = 'center';
        ctx.fillText(this.caption, this.player.x, this.player.y - 26);
        ctx.restore();
      }

      ctx.save();
      ctx.font = '900 34px Arial';
      ctx.fillStyle = this.time < 3 ? '#ff4b4b' : '#fff';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 4;
      const txt = String(Math.max(0, Math.ceil(this.time)));
      ctx.strokeText(txt, VIEW.w / 2, VIEW.h / 2);
      ctx.fillText(txt, VIEW.w / 2, VIEW.h / 2);
      ctx.restore();
    },

    resultLines() {
      if (this.status === 'success') {
        return [`Crossed with ${Math.max(0, Math.ceil(this.time))}s to spare.`, 'Kiasu Points: +110', '"A masterclass in pedestrian warfare."'];
      }
      return ['The little red man wins again.', '"You have been added to 47 tourist photos."'];
    },

    reward: 110,
  };
}
