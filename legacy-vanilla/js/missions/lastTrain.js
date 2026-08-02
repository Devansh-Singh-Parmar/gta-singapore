import { Player, NPC } from '../entities.js';
import { dist, clamp, sfx, pushOutOfRect } from '../utils.js';

const VIEW = { w: 960, h: 540 };

export function createLastTrainMission() {
  const player = new Player(60, VIEW.h / 2);
  player.speed = 150;

  const pillars = [
    { x: 300, y: 120, w: 40, h: 140 },
    { x: 300, y: 340, w: 40, h: 140 },
    { x: 560, y: 60, w: 40, h: 180 },
    { x: 560, y: 320, w: 40, h: 180 },
  ];

  const npcs = [];
  for (let i = 0; i < 7; i++) {
    npcs.push(new NPC(200 + Math.random() * 600, 60 + Math.random() * (VIEW.h - 120), {
      bounds: { x0: 150, x1: 850, y0: 50, y1: VIEW.h - 50 },
      behavior: 'wander',
      speed: 20 + Math.random() * 25,
      color: ['#5b8cff', '#ff9f5b', '#5bffb0'][i % 3],
      phoneZombie: Math.random() < 0.5,
    }));
  }

  const goal = { x: 880, y: VIEW.h / 2 - 70, w: 50, h: 140 };
  const DURATION = 9;

  return {
    id: 'lastTrain',
    title: 'LAST TRAIN HOME',
    subtitle: 'the doors are closing. so is your patience.',
    status: 'playing',
    caption: '',
    captionT: 0,
    time: DURATION,
    duration: DURATION,
    player, npcs, pillars, goal,
    bumpStars: 0,

    update(dt, axis) {
      if (this.status !== 'playing') return;
      this.time -= dt;
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });

      for (const p of this.pillars) {
        pushOutOfRect(this.player, p);
      }

      for (const n of this.npcs) {
        n.update(dt);
        const d = dist(this.player.x, this.player.y, n.x, n.y);
        if (d < this.player.r + n.r) {
          const ang = Math.atan2(this.player.y - n.y, this.player.x - n.x) || 0;
          const push = (this.player.r + n.r - d);
          this.player.x += Math.cos(ang) * push;
          this.player.y += Math.sin(ang) * push;
          if (this.player.bumpFlash <= 0) {
            this.player.bumpFlash = 0.3;
            this.time -= 0.25;
            this.setCaption(n.phoneZombie ? 'EXCUSE ME... EYES UP...' : 'SO SORRY SO SORRY');
            sfx.beep(200, 0.06, 'triangle', 0.04);
          }
        }
      }

      if (this.captionT > 0) this.captionT -= dt;

      const closeStart = 3.2;
      this.doorCloseT = this.time < closeStart ? 1 - clamp(this.time / closeStart, 0, 1) : 0;

      if (this.player.x + this.player.r > this.goal.x && this.player.y > this.goal.y && this.player.y < this.goal.y + this.goal.h) {
        if (this.doorCloseT < 0.92) {
          this.status = 'success';
          sfx.jingle('success');
        } else {
          this.status = 'fail';
          this.failReason = 'doors';
          sfx.jingle('fail');
        }
      } else if (this.time <= 0) {
        this.status = 'fail';
        this.failReason = 'time';
        sfx.jingle('fail');
      }

      this.objectiveText = `Reach the platform before the doors shut! ${Math.max(0, this.time).toFixed(1)}s`;
    },

    setCaption(text) {
      this.caption = text;
      this.captionT = 1.1;
    },

    draw(ctx) {
      ctx.fillStyle = '#12161c';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      // platform floor tiles
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      for (let x = 0; x < VIEW.w; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.h); ctx.stroke();
      }
      // hazard strip near goal
      ctx.fillStyle = '#f2c200';
      ctx.fillRect(this.goal.x - 10, 40, 6, VIEW.h - 80);

      for (const p of this.pillars) {
        ctx.fillStyle = '#2b3646';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = '#465873';
        ctx.strokeRect(p.x, p.y, p.w, p.h);
      }

      // door frame + sliding doors
      ctx.fillStyle = '#0a0d12';
      ctx.fillRect(this.goal.x, this.goal.y - 10, this.goal.w + 20, this.goal.h + 20);
      const closeAmt = this.doorCloseT ?? 0;
      const doorW = (this.goal.w / 2 + 10) * closeAmt;
      ctx.fillStyle = '#c94b4b';
      ctx.fillRect(this.goal.x, this.goal.y, doorW, this.goal.h);
      ctx.fillRect(this.goal.x + this.goal.w - doorW, this.goal.y, doorW, this.goal.h);
      ctx.fillStyle = 'rgba(180,255,255,0.25)';
      if (this.goal.w - doorW * 2 > 2) {
        ctx.fillRect(this.goal.x + doorW, this.goal.y, this.goal.w - doorW * 2, this.goal.h);
      }
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('PLATFORM', this.goal.x + this.goal.w / 2, this.goal.y - 16);

      for (const n of this.npcs) n.draw(ctx);
      this.player.draw(ctx);

      // big countdown
      ctx.save();
      ctx.font = '900 40px Arial';
      ctx.fillStyle = this.time < 3 ? '#ff4b4b' : '#fff';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 4;
      const txt = Math.max(0, this.time).toFixed(1);
      ctx.strokeText(txt, VIEW.w / 2, 60);
      ctx.fillText(txt, VIEW.w / 2, 60);
      ctx.restore();

      if (this.captionT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(this.captionT, 0, 1);
        ctx.font = 'italic 900 16px Arial';
        ctx.fillStyle = '#ffd23f';
        ctx.textAlign = 'center';
        ctx.fillText(this.caption, this.player.x, this.player.y - 26);
        ctx.restore();
      }
    },

    resultLines() {
      if (this.status === 'success') {
        return [
          `Time to spare: ${Math.max(0, this.time).toFixed(1)}s`,
          'Kiasu Points: +120',
          '"Wah, you very fast leh."',
        ];
      }
      const line = this.failReason === 'doors'
        ? '"Doors closing. Please mind the gap... in your schedule."'
        : '"The MRT waits for no one. Especially not you."';
      return ['Next train: 3 minutes (feels like 3 years)', line];
    },

    reward: 120,
  };
}
