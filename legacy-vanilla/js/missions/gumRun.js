import { Player, NPC } from '../entities.js';
import { dist, clamp, rand, sfx, pushOutOfRect } from '../utils.js';
import { fx } from '../fx.js';

const VIEW = { w: 960, h: 540 };

// A four-beat story mission: an errand that quietly escalates into a full
// city-spanning operation. Told through one continuously-reused scene whose
// props/goal swap out at each stage boundary, rather than four separate
// mini-games — cheaper to build, and it keeps the "same city, one errand"
// throughline intact.
export function createGumRunMission() {
  const player = new Player(70, VIEW.h / 2);
  player.speed = 150;

  const mission = {
    id: 'gumRun',
    title: 'OPERATION BUBBLE GUM',
    subtitle: 'a simple errand. nothing simple stays simple in this city.',
    dialogue: {
      name: 'UNCLE LIM',
      portrait: '\u{1F474}',
      lines: [
        "I've got a job.",
        'Meet me outside the convenience store.',
      ],
    },
    status: 'playing',
    stage: 0,
    stageT: 0,
    player,
    caption: '', captionT: 0,
    shakeCooldown: 0,
    objectiveHeadline: 'Buy chewing gum',
    objectiveText: 'Walk up to the counter and press SPACE.',
    failReason: null,
    reward: { cash: 500, respect: 15 },

    counter: { x: 860, y: VIEW.h / 2 - 60, w: 60, h: 120 },

    officer: null,
    checkpointGoal: { x: 880, y: VIEW.h / 2 - 70, w: 40, h: 140 },
    spotAlpha: 0,

    bayGoal: { x: 880, y: VIEW.h / 2 - 90, w: 40, h: 180 },
    bayTime: 11, bayDuration: 11,

    limSpot: { x: 860, y: VIEW.h / 2 },

    setCaption(text) { this.caption = text; this.captionT = 1.1; },

    enterStage(n) {
      this.stage = n;
      this.stageT = 0;
      this.player.x = 70;
      this.player.y = VIEW.h / 2;
      if (n === 1) {
        this.objectiveHeadline = 'Avoid the checkpoint';
        this.objectiveText = "Stay out of the officer's line of sight. 14.0s";
        this.checkpointTime = 14;
        this.checkpointDuration = 14;
        this.officer = new NPC(VIEW.w / 2, VIEW.h / 2, {
          personality: 'police', behavior: 'path', speed: 55,
          path: [{ x: VIEW.w / 2 - 120, y: 140 }, { x: VIEW.w / 2 + 60, y: 140 },
                 { x: VIEW.w / 2 + 60, y: 400 }, { x: VIEW.w / 2 - 120, y: 400 }],
        });
        this.officer.facing = 0;
        this.spotAlpha = 0;
      } else if (n === 2) {
        this.objectiveHeadline = 'Reach Marina Bay';
        this.bayTime = this.bayDuration;
        this.objectiveText = `Sprint for the bay! ${this.bayTime.toFixed(1)}s`;
      } else if (n === 3) {
        this.objectiveHeadline = 'Deliver package';
        this.objectiveText = 'Bring it back to Uncle Lim. Press SPACE when close.';
        this.player.carrying = 'durian'; // reuse the parcel-on-head silhouette
      }
      fx.floatText(this.player.x, this.player.y - 30, '\u{2B50}', { size: 20, life: 0.9 });
      sfx.jingle('blip');
    },

    update(dt, axis) {
      if (this.status !== 'playing') return;
      if (this.captionT > 0) this.captionT -= dt;
      this.stageT += dt;

      if (this.stage === 0) this.updateBuyGum(dt, axis);
      else if (this.stage === 1) this.updateCheckpoint(dt, axis);
      else if (this.stage === 2) this.updateBayDash(dt, axis);
      else if (this.stage === 3) this.updateDeliver(dt, axis);
    },

    updateBuyGum(dt, axis) {
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });
      pushOutOfRect(this.player, this.counter);
      this.nearCounter = dist(this.player.x, this.player.y, this.counter.x, this.counter.y + this.counter.h / 2) < 70;
    },

    handleAction() {
      if (this.status !== 'playing') return;
      if (this.stage === 0 && this.nearCounter) {
        sfx.jingle('pickup');
        fx.burst(this.player.x, this.player.y - 20, { count: 10, colors: ['#ffd23f', '#fff'], life: 0.5 });
        fx.floatText(this.player.x, this.player.y - 20, 'GUM ACQUIRED', { size: 12, color: '#ffd23f' });
        this.enterStage(1);
      } else if (this.stage === 3 && this.nearLim) {
        this.status = 'success';
        sfx.jingle('success');
      }
    },

    updateCheckpoint(dt, axis) {
      this.checkpointTime -= dt;
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });

      this.officer.update(dt);
      const spd = Math.hypot(this.officer.vx, this.officer.vy);
      if (spd > 5) this.officer.facing = Math.atan2(this.officer.vy, this.officer.vx);

      const toPlayer = Math.atan2(this.player.y - this.officer.y, this.player.x - this.officer.x);
      const d = dist(this.player.x, this.player.y, this.officer.x, this.officer.y);
      let diff = Math.atan2(Math.sin(toPlayer - this.officer.facing), Math.cos(toPlayer - this.officer.facing));
      const inCone = d < 190 && Math.abs(diff) < 0.45;
      this.inCone = inCone;

      if (inCone) {
        this.spotAlpha = clamp(this.spotAlpha + dt * 1.6, 0, 1);
        if (this.spotAlpha >= 1 && this.shakeCooldown <= 0) {
          this.shakeCooldown = 1.2;
          this.setCaption('SPOTTED!');
          fx.shake(6, 0.25);
          fx.flash('#ff3b3b', 0.15, 0.3);
          sfx.beep(180, 0.15, 'sawtooth', 0.06);
          this.player.x = clamp(this.player.x - 90, 40, VIEW.w - 40);
          this.checkpointTime -= 1.5;
          this.spotAlpha = 0.3;
        }
      } else {
        this.spotAlpha = clamp(this.spotAlpha - dt * 1.2, 0, 1);
      }
      if (this.shakeCooldown > 0) this.shakeCooldown -= dt;

      this.objectiveText = `Stay out of the officer's line of sight. ${Math.max(0, this.checkpointTime).toFixed(1)}s`;

      if (this.player.x > this.checkpointGoal.x + this.checkpointGoal.w / 2) {
        this.enterStage(2);
      } else if (this.checkpointTime <= 0) {
        this.status = 'fail';
        this.failReason = 'checkpoint';
        sfx.jingle('fail');
      }
    },

    updateBayDash(dt, axis) {
      this.bayTime -= dt;
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });
      this.objectiveText = `Sprint for the bay! ${Math.max(0, this.bayTime).toFixed(1)}s`;
      if (this.player.x + this.player.r > this.bayGoal.x) {
        fx.burst(this.player.x, this.player.y, { count: 20, colors: ['#8fd3ff', '#fff', '#ffd23f'], speed: 180, life: 0.6 });
        fx.shake(3, 0.15);
        this.enterStage(3);
      } else if (this.bayTime <= 0) {
        this.status = 'fail';
        this.failReason = 'bay';
        sfx.jingle('fail');
      }
    },

    updateDeliver(dt, axis) {
      this.player.update(dt, axis.x, axis.y, { x0: 20, y0: 20, x1: VIEW.w - 20, y1: VIEW.h - 20 });
      this.nearLim = dist(this.player.x, this.player.y, this.limSpot.x, this.limSpot.y) < 60;
      this.objectiveText = this.nearLim ? 'Press SPACE to hand it over.' : 'Bring it back to Uncle Lim.';
    },

    draw(ctx) {
      if (this.stage === 0) this.drawBuyGum(ctx);
      else if (this.stage === 1) this.drawCheckpoint(ctx);
      else if (this.stage === 2) this.drawBayDash(ctx);
      else this.drawDeliver(ctx);

      if (this.captionT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(this.captionT, 0, 1);
        ctx.font = 'italic 900 18px Arial';
        ctx.fillStyle = '#ff5b5b';
        ctx.textAlign = 'center';
        ctx.fillText(this.caption, this.player.x, this.player.y - 30);
        ctx.restore();
      }
    },

    drawBuyGum(ctx) {
      ctx.fillStyle = '#1a1d16';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.fillStyle = '#c94b4b';
      ctx.fillRect(this.counter.x, this.counter.y, this.counter.w, this.counter.h);
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('MINI MART', this.counter.x + this.counter.w / 2, this.counter.y - 14);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#ffd23f' : '#8fd3ff';
        ctx.fillRect(this.counter.x + 8, this.counter.y + 10 + i * 16, 20, 10);
      }
      this.player.draw(ctx);
      if (this.nearCounter) {
        ctx.save();
        ctx.font = '900 14px Arial';
        ctx.fillStyle = '#ffd23f';
        ctx.textAlign = 'center';
        ctx.fillText('SPACE: BUY GUM', this.player.x, this.player.y - 26);
        ctx.restore();
      }
      fx.draw(ctx);
    },

    drawCheckpoint(ctx) {
      ctx.fillStyle = '#14161c';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.fillStyle = '#0a0d12';
      ctx.fillRect(this.checkpointGoal.x, this.checkpointGoal.y - 10, this.checkpointGoal.w + 20, this.checkpointGoal.h + 20);
      ctx.fillStyle = '#78ff96';
      ctx.fillRect(this.checkpointGoal.x, this.checkpointGoal.y, this.checkpointGoal.w, this.checkpointGoal.h);

      // vision cone
      const o = this.officer;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.facing || 0);
      ctx.fillStyle = this.inCone ? `rgba(255,60,60,${0.15 + this.spotAlpha * 0.35})` : 'rgba(255,210,63,0.14)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 190, -0.45, 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      o.draw(ctx);
      this.player.draw(ctx);

      if (this.spotAlpha > 0.15) {
        ctx.save();
        ctx.globalAlpha = this.spotAlpha;
        ctx.font = '900 12px Arial';
        ctx.fillStyle = '#ff3b3b';
        ctx.textAlign = 'center';
        ctx.fillText('!', o.x, o.y - o.r - 14);
        ctx.restore();
      }

      ctx.save();
      ctx.font = '900 28px Arial';
      ctx.fillStyle = this.checkpointTime < 3 ? '#ff4b4b' : '#fff';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      const txt = Math.max(0, this.checkpointTime).toFixed(1);
      ctx.strokeText(txt, VIEW.w / 2, 36);
      ctx.fillText(txt, VIEW.w / 2, 36);
      ctx.restore();

      fx.draw(ctx);
    },

    drawBayDash(ctx) {
      ctx.fillStyle = '#0d1826';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.fillStyle = '#13293e';
      for (let i = 0; i < 6; i++) {
        const bw = 30 + (i % 3) * 14;
        ctx.fillRect(700 + i * 44, 540 - 120 - (i % 4) * 30, bw, 400);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(700 + Math.random() * 260, 200 + Math.random() * 250, 1.5, 1.5);
      }
      ctx.fillStyle = '#0a0d12';
      ctx.fillRect(this.bayGoal.x, this.bayGoal.y - 10, this.bayGoal.w + 20, this.bayGoal.h + 20);
      ctx.fillStyle = '#8fd3ff';
      ctx.fillRect(this.bayGoal.x, this.bayGoal.y, this.bayGoal.w, this.bayGoal.h);
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('MARINA BAY', this.bayGoal.x + this.bayGoal.w / 2, this.bayGoal.y - 16);

      this.player.draw(ctx);

      ctx.save();
      ctx.font = '900 30px Arial';
      ctx.fillStyle = this.bayTime < 3 ? '#ff4b4b' : '#fff';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      const txt = Math.max(0, this.bayTime).toFixed(1);
      ctx.strokeText(txt, VIEW.w / 2, 40);
      ctx.fillText(txt, VIEW.w / 2, 40);
      ctx.restore();

      fx.draw(ctx);
    },

    drawDeliver(ctx) {
      ctx.fillStyle = '#1a1d16';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.save();
      ctx.translate(this.limSpot.x, this.limSpot.y);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 13, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e08b1d';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#333';
      ctx.fillRect(-9, -20, 18, 8);
      ctx.restore();
      ctx.font = '9px Arial';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.textAlign = 'center';
      ctx.fillText('UNCLE LIM', this.limSpot.x, this.limSpot.y - 26);

      this.player.draw(ctx);
      if (this.nearLim) {
        ctx.save();
        ctx.font = '900 14px Arial';
        ctx.fillStyle = '#ffd23f';
        ctx.textAlign = 'center';
        ctx.fillText('SPACE: DELIVER', this.player.x, this.player.y - 26);
        ctx.restore();
      }
      fx.draw(ctx);
    },

    resultLines() {
      if (this.status === 'success') {
        return [
          'Uncle Lim nods approvingly.',
          '"Not bad. Not bad. You\'ll go far... eventually."',
          'Kiasu Points: +500',
          'Respect +15',
        ];
      }
      if (this.failReason === 'checkpoint') {
        return ['The officer got a good look at your face.', '"Operation compromised. Uncle Lim is disappointed."'];
      }
      return ['You never made it to the water.', '"The bay waits for no delivery boy."'];
    },
  };

  return mission;
}
