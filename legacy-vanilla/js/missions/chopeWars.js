import { Player } from '../entities.js';
import { dist, clamp, rand, sfx } from '../utils.js';

const VIEW = { w: 960, h: 540 };

function makeTable(x, y, occupied) {
  return { x, y, r: 26, occupied, claimedBy: null };
}

export function createChopeWarsMission() {
  const player = new Player(VIEW.w / 2, VIEW.h - 60);
  player.speed = 145;

  const tables = [
    makeTable(140, 150, true),
    makeTable(300, 100, true),
    makeTable(480, 130, true),
    makeTable(660, 100, true),
    makeTable(820, 160, true),
    makeTable(120, 380, true),
    makeTable(320, 420, true),
    makeTable(620, 400, true),
    makeTable(840, 400, true),
  ];
  const lastTable = makeTable(480, 300, false);
  tables.push(lastTable);

  const starts = [
    { x: 60, y: 60 }, { x: 900, y: 60 }, { x: 60, y: 480 },
  ];
  const racers = starts.map((s, i) => ({
    x: s.x, y: s.y, r: 11,
    speed: rand(95, 128),
    color: ['#ff9f5b', '#5bffb0', '#ffe15b'][i],
    label: ['Auntie Tan', 'Uncle Lim', 'Auntie Bee'][i],
    claimed: false,
    wobbleSeed: Math.random() * 10,
  }));

  return {
    id: 'chopeWars',
    title: 'THE CHOPE WARS',
    subtitle: 'a tissue packet is not just a tissue packet. it is a flag of conquest.',
    status: 'playing',
    time: 12,
    player, tables, lastTable, racers,
    winner: null,
    caption: '', captionT: 0,

    update(dt, axis) {
      if (this.status !== 'playing') return;
      this.time -= dt;
      this.player.update(dt, axis.x, axis.y, { x0: 16, y0: 16, x1: VIEW.w - 16, y1: VIEW.h - 16 });

      for (const t of this.tables) {
        if (t === this.lastTable && this.lastTable.claimedBy) continue;
        const d = dist(this.player.x, this.player.y, t.x, t.y);
        if (d < t.r + this.player.r) {
          const ang = Math.atan2(this.player.y - t.y, this.player.x - t.x) || 0;
          this.player.x = t.x + Math.cos(ang) * (t.r + this.player.r);
          this.player.y = t.y + Math.sin(ang) * (t.r + this.player.r);
        }
      }

      for (const r of this.racers) {
        if (r.claimed || this.lastTable.claimedBy) continue;
        const d = dist(r.x, r.y, this.lastTable.x, this.lastTable.y) || 1;
        const nx = (this.lastTable.x - r.x) / d, ny = (this.lastTable.y - r.y) / d;
        const wob = Math.sin(performance.now() / 260 + r.wobbleSeed) * 0.4;
        r.x += (nx + -ny * wob * 0.3) * r.speed * dt;
        r.y += (ny + nx * wob * 0.3) * r.speed * dt;
        if (d < this.lastTable.r + r.r) {
          this.lastTable.claimedBy = 'npc';
          r.claimed = true;
          this.winner = r.label;
        }
      }

      const dPlayer = dist(this.player.x, this.player.y, this.lastTable.x, this.lastTable.y);
      this.nearTable = dPlayer < this.lastTable.r + this.player.r + 14;

      if (!this.lastTable.claimedBy && this.nearTable) {
        this.setCaption('SPACE TO CHOPE!');
      }

      if (this.lastTable.claimedBy === 'npc') {
        this.status = 'fail';
        sfx.jingle('fail');
      } else if (this.time <= 0) {
        this.status = 'fail';
        this.winner = 'nobody (table stayed empty, everyone lost)';
        sfx.jingle('fail');
      }

      if (this.captionT > 0) this.captionT -= dt;
      this.objectiveText = this.lastTable.claimedBy
        ? ''
        : `Beat the aunties to the last table! ${Math.max(0, this.time).toFixed(1)}s`;
    },

    handleAction() {
      if (this.status !== 'playing') return;
      if (this.nearTable && !this.lastTable.claimedBy) {
        this.lastTable.claimedBy = 'player';
        this.status = 'success';
        sfx.jingle('success');
      }
    },

    setCaption(text) {
      this.caption = text;
      this.captionT = 0.4;
    },

    draw(ctx) {
      ctx.fillStyle = '#241a12';
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      for (let x = 0; x < VIEW.w; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.h); ctx.stroke(); }

      for (const t of this.tables) {
        if (t === this.lastTable) continue;
        ctx.fillStyle = '#6b4a2f';
        ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#4a3120';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '9px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('occupied', t.x, t.y + 3);
      }

      // last table glow
      const lt = this.lastTable;
      const pulse = 1 + Math.sin(performance.now() / 200) * 0.08;
      ctx.save();
      ctx.beginPath();
      ctx.arc(lt.x, lt.y, (lt.r + 16) * pulse, 0, Math.PI * 2);
      ctx.fillStyle = lt.claimedBy === 'player' ? 'rgba(120,255,150,0.25)'
        : lt.claimedBy === 'npc' ? 'rgba(255,80,80,0.25)' : 'rgba(255,210,63,0.25)';
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = lt.claimedBy ? '#8a6a3f' : '#ffd23f';
      ctx.beginPath(); ctx.arc(lt.x, lt.y, lt.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a37a1a'; ctx.lineWidth = 3; ctx.stroke();
      if (lt.claimedBy === 'player') {
        ctx.fillStyle = '#fff';
        ctx.font = '900 10px Arial';
        ctx.fillText('TISSUE PACKET', lt.x, lt.y + 3);
      }

      for (const r of this.racers) {
        if (r.claimed && this.lastTable.claimedBy === 'npc' && r.label === this.winner) continue;
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(0, r.r + 3, r.r * 0.8, r.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = r.color;
        ctx.beginPath(); ctx.arc(0, 0, r.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#fff';
        ctx.font = '9px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(r.label, r.x, r.y - r.r - 5);
      }

      this.player.draw(ctx);

      if (this.nearTable && !this.lastTable.claimedBy) {
        ctx.save();
        ctx.font = '900 14px Arial';
        ctx.fillStyle = '#ffd23f';
        ctx.textAlign = 'center';
        ctx.fillText('SPACE: CHOPE!', this.player.x, this.player.y - 30);
        ctx.restore();
      }

      ctx.save();
      ctx.font = '900 30px Arial';
      ctx.fillStyle = this.time < 3 ? '#ff4b4b' : '#fff';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      const txt = Math.max(0, this.time).toFixed(1);
      ctx.strokeText(txt, VIEW.w / 2, 40);
      ctx.fillText(txt, VIEW.w / 2, 40);
      ctx.restore();
    },

    resultLines() {
      if (this.status === 'success') {
        return ['Table secured with a single tissue packet.', 'Kiasu Points: +150', '"Impressive. Truly kiasu."'];
      }
      return [`${this.winner} got there first.`, '"Better luck at the next void deck."'];
    },

    reward: 150,
  };
}
