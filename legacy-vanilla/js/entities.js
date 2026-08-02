import { clamp, dist, rand } from './utils.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.r = 10;
    this.speed = 130;
    this.facing = 'down';
    this.moving = false;
    this.bumpFlash = 0;
    this.carrying = null; // e.g. durian
    this.animT = 0;
  }

  update(dt, ax, ay, bounds) {
    const len = Math.hypot(ax, ay) || 1;
    const nx = ax / len, ny = ay / len;
    this.moving = ax !== 0 || ay !== 0;
    if (this.moving) {
      this.x += nx * this.speed * dt;
      this.y += ny * this.speed * dt;
      if (Math.abs(ax) > Math.abs(ay)) this.facing = ax > 0 ? 'right' : 'left';
      else if (ay !== 0) this.facing = ay > 0 ? 'down' : 'up';
      this.animT += dt;
    }
    if (bounds) {
      this.x = clamp(this.x, bounds.x0 + this.r, bounds.x1 - this.r);
      this.y = clamp(this.y, bounds.y0 + this.r, bounds.y1 - this.r);
    }
    if (this.bumpFlash > 0) this.bumpFlash -= dt;
  }

  draw(ctx) {
    const { x, y } = this;
    const bob = this.moving ? Math.sin(this.animT * 12) * 1.5 : 0;
    ctx.save();
    ctx.translate(x, y + bob);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, this.r + 4, this.r * 0.9, this.r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    // body
    ctx.fillStyle = this.bumpFlash > 0 ? '#ff5b5b' : '#ff3b3b';
    ctx.beginPath();
    ctx.arc(0, 0, this.r, 0, Math.PI * 2);
    ctx.fill();
    // little cap for flavor
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(0, -4, this.r * 0.75, Math.PI, 0);
    ctx.fill();
    // direction indicator (nose)
    ctx.fillStyle = '#fff';
    const dx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
    const dy = this.facing === 'up' ? -1 : this.facing === 'down' ? 1 : 0;
    ctx.beginPath();
    ctx.arc(dx * this.r * 0.7, dy * this.r * 0.7, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (this.carrying === 'durian') {
      ctx.save();
      ctx.translate(x, y - this.r - 10 + bob);
      ctx.fillStyle = '#8a9b2e';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5f6e1a';
      for (let i = -6; i <= 6; i += 4) {
        ctx.beginPath();
        ctx.moveTo(i, -6);
        ctx.lineTo(i + 2, -9);
        ctx.lineTo(i + 4, -6);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

// Every NPC belongs to a personality type. Defaults here are just starting
// points — anything passed in opts always wins, so mission-scene NPCs that
// pass explicit speed/color/r keep working unchanged.
export const PERSONALITY_DEFAULTS = {
  local:       { speedRange: [30, 55],  r: 9,  color: '#5b8cff', mass: 1 },
  office:      { speedRange: [95, 140], r: 8,  color: '#3a5f8a', mass: 1 },
  tourist:     { speedRange: [25, 40],  r: 10, color: '#ffb545', mass: 1 },
  student:     { speedRange: [55, 80],  r: 8,  color: '#7ee0c9', mass: 0.8 },
  phoneZombie: { speedRange: [18, 28],  r: 9,  color: '#8a8fae', mass: 1 },
  auntie:      { speedRange: [16, 26],  r: 10, color: '#c26bb0', mass: 3 },
  rider:       { speedRange: [150, 190], r: 9, color: '#e0393b', mass: 2.4 },
  influencer:  { speedRange: [35, 50],  r: 9,  color: '#ff5bd0', mass: 1 },
  cleaner:     { speedRange: [22, 32],  r: 9,  color: '#79c86a', mass: 2 },
  police:      { speedRange: [45, 65],  r: 9,  color: '#3d5bdb', mass: 1.5 },
};

export class NPC {
  constructor(x, y, opts = {}) {
    this.x = x;
    this.y = y;
    this.personality = opts.personality ?? 'local';
    const def = PERSONALITY_DEFAULTS[this.personality] ?? PERSONALITY_DEFAULTS.local;
    this.r = opts.r ?? def.r;
    this.speed = opts.speed ?? rand(def.speedRange[0], def.speedRange[1]);
    this.color = opts.color ?? def.color;
    this.mass = opts.mass ?? def.mass;
    // cleaners drag a cart with them — a wider footprint than their body
    this.collisionR = opts.collisionR ?? (this.personality === 'cleaner' ? this.r + 8 : this.r);
    this.behavior = opts.behavior ?? 'wander'; // wander | flee | path | still
    this.wanderTarget = { x: this.x, y: this.y };
    this.wanderTimer = 0;
    this.bounds = opts.bounds ?? null;
    this.path = opts.path ?? null;
    this.pathIndex = 0;
    this.label = opts.label ?? null;
    this.phoneZombie = opts.phoneZombie ?? false;
    this.groupAnchor = opts.groupAnchor ?? null;
    this.vx = 0; this.vy = 0;
    this.frozen = false;
    this.investigating = false;

    // personality-specific timers, lazily seeded on first tick
    this._t1 = null; this._t2 = null;
  }

  isPhoneZombie() {
    return this.phoneZombie || this.personality === 'phoneZombie';
  }

  // dt: seconds. ctxArg is either a player object (legacy call sites) or
  // {player, chaos, weather} for the richer hub simulation.
  update(dt, ctxArg) {
    const player = ctxArg && ctxArg.player !== undefined ? ctxArg.player : ctxArg;
    const chaos = ctxArg && ctxArg.chaos !== undefined ? ctxArg.chaos : 0;
    const weather = ctxArg && ctxArg.weather;

    this.idleT = (this.idleT ?? 0) + dt;
    this._frameSpeedMult = 1;
    this._tickPersonality(dt, player, chaos, weather);
    if (this.frozen) return;
    this._locomote(dt, player);
  }

  _locomote(dt, player) {
    if (this.behavior === 'still') return;

    if (this.behavior === 'wander') {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = rand(1, 3);
        const b = this.bounds;
        this.wanderTarget = b
          ? { x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) }
          : { x: this.x + rand(-60, 60), y: this.y + rand(-60, 60) };
      }
      this._moveToward(this.wanderTarget.x, this.wanderTarget.y, dt, this.isPhoneZombie() ? 0.35 : 1);
    } else if (this.behavior === 'flee' && player) {
      const d = dist(this.x, this.y, player.x, player.y);
      if (d < 70) {
        const ang = Math.atan2(this.y - player.y, this.x - player.x);
        this._moveToward(this.x + Math.cos(ang) * 40, this.y + Math.sin(ang) * 40, dt, 1.6);
      } else {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = rand(1, 2.5);
          const b = this.bounds;
          this.wanderTarget = b ? { x: rand(b.x0, b.x1), y: rand(b.y0, b.y1) } : this.wanderTarget;
        }
        this._moveToward(this.wanderTarget.x, this.wanderTarget.y, dt, 0.5);
      }
    } else if (this.behavior === 'path' && this.path) {
      const target = this.path[this.pathIndex];
      const d = dist(this.x, this.y, target.x, target.y);
      if (d < 6) {
        this.pathIndex = (this.pathIndex + 1) % this.path.length;
      } else {
        this._moveToward(target.x, target.y, dt, 1);
      }
    }
  }

  _moveToward(tx, ty, dt, mult = 1) {
    const d = dist(this.x, this.y, tx, ty) || 1;
    const nx = (tx - this.x) / d, ny = (ty - this.y) / d;
    const finalMult = mult * (this._frameSpeedMult ?? 1);
    this.vx = nx * this.speed * finalMult;
    this.vy = ny * this.speed * finalMult;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  _tickPersonality(dt, player, chaos, weather) {
    switch (this.personality) {
      case 'tourist': this._tickTourist(dt, weather); break;
      case 'student': this._tickStudent(dt); break;
      case 'influencer': this._tickInfluencer(dt); break;
      case 'police': this._tickPolice(dt, player, chaos, weather); break;
      default: this.frozen = false; break;
    }
  }

  // Stops to look around, or to take a selfie that briefly blocks the
  // walkway — unless it's raining, in which case nobody's risking their
  // phone for a photo, so they just huddle under the umbrella and look.
  _tickTourist(dt, weather) {
    this.frozen = false;
    if (this._t1 === null) this._t1 = rand(2.5, 5);
    if (this.touristState && this.touristState !== 'walk') {
      this._t2 -= dt;
      this.frozen = true;
      this.faceWobble = (this.faceWobble ?? 0) + dt * 1.4;
      if (this._t2 <= 0) this.touristState = 'walk';
      return;
    }
    this._t1 -= dt;
    if (this._t1 <= 0) {
      this._t1 = rand(4, 8);
      const raining = weather && weather.raining;
      if (!raining && Math.random() < 0.55) {
        this.touristState = 'selfie'; this._t2 = rand(1.2, 2.2); this.frozen = true; this.selfieFlash = 0.2;
      } else {
        this.touristState = 'look'; this._t2 = rand(1.5, 3); this.frozen = true;
      }
    }
  }

  // Sprints unpredictably; drifts loosely around a shared group anchor
  // (set on the anchor object by whoever spawned the group), so friends
  // wander together instead of scattering independently.
  _tickStudent(dt) {
    this.frozen = false;
    if (this._t1 === null) this._t1 = rand(4, 9);
    if (this._t2 > 0) {
      this._t2 -= dt;
      this._frameSpeedMult = 2.3;
      if (this._t2 <= 0) this._t2 = 0;
    } else {
      this._t1 -= dt;
      if (this._t1 <= 0) {
        this._t1 = rand(6, 13);
        this._t2 = rand(0.8, 1.6);
      }
    }
  }

  // Periodically plants a tripod and "goes live," freezing in place and
  // physically blocking the spot until the stream wraps up.
  _tickInfluencer(dt) {
    this.frozen = false;
    if (this._t1 === null) this._t1 = rand(6, 14);
    if (this.streaming) {
      this._t2 -= dt;
      this.frozen = true;
      if (this._t2 <= 0) { this.streaming = false; this.tripod = false; }
      return;
    }
    this._t1 -= dt;
    if (this._t1 <= 0) {
      this._t1 = rand(16, 30);
      this.streaming = true;
      this.tripod = true;
      this._t2 = rand(5, 9);
      this.frozen = true;
    }
  }

  // Patrols normally; only breaks pattern to head toward the player once
  // the city's "disapproval" level gets suspicious — and rain cuts their
  // effective range, same as everyone else's umbrella-blocked sightlines.
  _tickPolice(dt, player, chaos, weather) {
    this.frozen = false;
    const radius = (weather && weather.raining) ? 130 : 220;
    if (player && chaos >= 3) {
      const d = dist(this.x, this.y, player.x, player.y);
      if (d < radius) {
        this.investigating = true;
        this.wanderTarget = { x: player.x, y: player.y };
        this.wanderTimer = 0.4;
        return;
      }
    }
    this.investigating = false;
  }

  draw(ctx) {
    const speed = Math.hypot(this.vx, this.vy);
    const idleBob = speed < 5 ? Math.sin((this.idleT ?? 0) * 3) * 1.1 : 0;
    ctx.save();
    ctx.translate(this.x, this.y + idleBob);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, this.r + 3, this.r * 0.8, this.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // cleaner's cart trails behind their direction of travel
    if (this.personality === 'cleaner') {
      const spd = Math.hypot(this.vx, this.vy) || 1;
      const bx = -(this.vx / spd) * 16, by = -(this.vy / spd) * 16;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = '#5a9c50';
      ctx.fillRect(-9, -7, 18, 14);
      ctx.strokeStyle = '#2f5a2a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-9, -7, 18, 14);
      ctx.restore();
    }

    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(0, 0, this.r, 0, Math.PI * 2);
    ctx.fill();

    if (this.isPhoneZombie()) {
      ctx.fillStyle = '#111';
      ctx.fillRect(-3, -this.r - 6, 6, 8);
      ctx.fillStyle = '#3af';
      ctx.fillRect(-2, -this.r - 5, 4, 6);
    }

    if (this.personality === 'office') {
      ctx.fillStyle = '#dfe6f2';
      ctx.fillRect(-2, -2, 4, this.r);
    }

    if (this.personality === 'tourist') {
      ctx.fillStyle = '#f2d27a';
      ctx.beginPath();
      ctx.ellipse(0, -this.r - 1, this.r + 3, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (this.touristState === 'selfie') {
        ctx.fillStyle = '#222';
        ctx.fillRect(-3, -this.r - 14, 6, 10);
        if (this.selfieFlash > 0) {
          ctx.fillStyle = `rgba(255,255,255,${this.selfieFlash})`;
          ctx.beginPath();
          ctx.arc(0, -this.r - 12, 12, 0, Math.PI * 2);
          ctx.fill();
          this.selfieFlash -= 0.02;
        }
      } else if (this.touristState === 'look') {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(Math.sin(this.faceWobble ?? 0) * 10, -2);
        ctx.stroke();
      }
    }

    if (this.personality === 'student') {
      ctx.fillStyle = '#3f7d6c';
      ctx.fillRect(-this.r - 2, -4, 5, 9);
    }

    if (this.personality === 'auntie') {
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.r, 2);
      ctx.lineTo(this.r + 6, this.r + 6);
      ctx.stroke();
    }

    if (this.personality === 'rider') {
      ctx.fillStyle = '#222';
      ctx.fillRect(-5, -this.r - 5, 10, 6);
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > 20) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        const bx = -(this.vx / spd) * 14, by = -(this.vy / spd) * 14;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }

    if (this.personality === 'influencer' && this.tripod) {
      ctx.strokeStyle = '#ccc';
      ctx.lineWidth = 1.5;
      [-8, 0, 8].forEach(ox => {
        ctx.beginPath();
        ctx.moveTo(0, this.r);
        ctx.lineTo(ox, this.r + 14);
        ctx.stroke();
      });
      ctx.fillStyle = '#222';
      ctx.fillRect(-5, this.r + 10, 10, 6);
      ctx.fillStyle = '#e21b3c';
      ctx.beginPath();
      ctx.arc(0, -this.r - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.personality === 'police') {
      ctx.fillStyle = '#1c2b6b';
      ctx.fillRect(-this.r, -this.r - 4, this.r * 2, 5);
      if (this.investigating) {
        ctx.fillStyle = '#ffd23f';
        ctx.font = '900 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, -this.r - 10);
      }
    }

    ctx.restore();
    if (this.label) {
      ctx.save();
      ctx.font = '9px Arial';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.textAlign = 'center';
      ctx.fillText(this.label, this.x, this.y - this.r - 6);
      ctx.restore();
    }
  }
}

// A handful of students that loosely wander together, sharing one drifting
// anchor point instead of each picking fully independent destinations.
export function createStudentGroup(x, y, count = 4, opts = {}) {
  const anchor = { x, y };
  const members = [];
  for (let i = 0; i < count; i++) {
    const n = new NPC(x + rand(-20, 20), y + rand(-20, 20), {
      personality: 'student',
      bounds: { x0: x - 70, x1: x + 70, y0: y - 70, y1: y + 70 },
      ...opts,
    });
    n.groupAnchor = anchor;
    members.push(n);
  }
  return members;
}
