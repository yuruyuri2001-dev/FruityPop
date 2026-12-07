import {
  CHAINS,
  GOLD_ORB_RADIUS,
  GOLD_ORB_DENSITY,
  BRONZE_ORB_RADIUS,
  BRONZE_ORB_DENSITY
} from './core.js';

export const WORLD = {
  width: 5.5,
  height: 7.5,
  overflowY: 1.25,
  spawnY: 0.45
};

const MAX_PARTICLES = 96;
const GRAVITY = 18;
const BOUNCE = 0.22;
const FRICTION = 0.14;
const SUBSTEPS = 4;
const MAX_DT = 0.1;
const OVERFLOW_GRACE_SECONDS = 2.0;
const OVERFLOW_MIN_ITEM_AGE = 0.65;
const MUTE_STORAGE_KEY = 'suika_orbs_muted';

export class ParticlePool {
  constructor(max = MAX_PARTICLES) {
    this.max = max;
    this.pool = new Array(max);
    for (let i = 0; i < max; i += 1) {
      this.pool[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, size: 0.08, life: 0, maxLife: 0.4, color: '#e58a2e' };
    }
    this._cursor = 0;
  }

  clear() {
    for (let i = 0; i < this.max; i += 1) this.pool[i].active = false;
  }

  spawn(x, y, color = '#e58a2e', count = 10) {
    for (let c = 0; c < count; c += 1) {
      let slot = null;
      for (let probe = 0; probe < this.max; probe += 1) {
        const idx = (this._cursor + probe) % this.max;
        if (!this.pool[idx].active) {
          slot = this.pool[idx];
          this._cursor = (idx + 1) % this.max;
          break;
        }
      }
      if (!slot) {
        slot = this.pool[this._cursor];
        this._cursor = (this._cursor + 1) % this.max;
      }
      const angle = (Math.PI * 2 * c) / count + (Math.random() - 0.5) * 0.5;
      const speed = 1.4 + Math.random() * 3.1;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed - 1.3;
      slot.size = 0.06 + Math.random() * 0.06;
      slot.maxLife = 0.32 + Math.random() * 0.25;
      slot.life = slot.maxLife;
      slot.color = color;
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += GRAVITY * 0.45 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx, toPxX, toPxY, scale) {
    ctx.save();
    for (let i = 0; i < this.max; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      const r = Math.max(1.5, p.size * scale * alpha);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(toPxX(p.x), toPxY(p.y), r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.isMuted = this._loadMute();
  }

  _loadMute() {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (AudioCtx) this.ctx = new AudioCtx();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_STORAGE_KEY, this.isMuted ? '1' : '0');
    } catch {}
    return this.isMuted;
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
    if (this.isMuted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDrop() { this._tone(310, 170, 0.085, 'triangle', 0.12); }
  playClick() { this._tone(520, 680, 0.055, 'sine', 0.09); }
  playCountdownTick(left) { this._tone(left <= 1 ? 820 : 620, left <= 1 ? 940 : 680, 0.06, 'triangle', 0.11); }

  playMerge(tier) {
    const base = 240 * Math.pow(1.075, Math.max(0, (tier || 1) - 1));
    this._tone(base, base * 1.38, 0.12, 'triangle', 0.14);
  }

  playGoldOrbSpawn() {
    this._tone(587, 880, 0.12, 'triangle', 0.14, 0);
    this._tone(880, 1318, 0.16, 'sine', 0.13, 0.07);
  }

  playGoldBurst() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone(f, f * 1.15, 0.24, 'triangle', 0.16, i * 0.055);
    });
  }

  playBronzeDrop() {
    this._tone(160, 72, 0.28, 'sawtooth', 0.16, 0);
    this._tone(110, 58, 0.34, 'triangle', 0.14, 0.08);
  }

  playUpgrade() {
    this._tone(440, 660, 0.1, 'triangle', 0.13, 0);
    this._tone(660, 880, 0.14, 'triangle', 0.14, 0.07);
  }

  playJackpot() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
      this._tone(f, f * 1.06, 0.22, 'triangle', 0.16, i * 0.06);
    });
  }

  playLose() {
    this._tone(300, 190, 0.2, 'sawtooth', 0.11, 0);
    this._tone(190, 110, 0.3, 'sawtooth', 0.11, 0.16);
  }
}

export class PhysicsWorld {
  constructor(onMerge) {
    this.onMerge = typeof onMerge === 'function' ? onMerge : null;
    this.idPrefix = 'orb';
    this.bounce = BOUNCE;
    this.friction = FRICTION;
    this.floorY = WORLD.height;
    this.reset();
  }

  reset() {
    this.items = [];
    this.particles = new ParticlePool(MAX_PARTICLES);
    this._nextId = 1;
    this._nextSpawnSeq = 1;
    this.floorY = WORLD.height;
    this.overflowElapsed = 0;
    this.currentOverflowGrace = OVERFLOW_GRACE_SECONDS;
    this.suppressTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this._shakeTime = 0;
  }

  spawnFruit({ tier, x, y, hasEnteredBucket = false }) {
    const chain = CHAINS.fruit;
    const tierInfo = chain.tiers[tier - 1] || chain.tiers[0];
    const radius = tierInfo.radius;
    const clampedX = Math.max(radius, Math.min(WORLD.width - radius, x));
    const maxY = this.floorY - radius;
    const clampedY = hasEnteredBucket ? Math.min(y, maxY) : y;
    const item = {
      id: `${this.idPrefix}-${this._nextId++}`,
      kind: 'fruit',
      chainId: 'fruit',
      tier: tierInfo.tier,
      radius,
      density: chain.density,
      friction: chain.friction,
      x: clampedX,
      y: clampedY,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVel: 0,
      spawnSeq: this._nextSpawnSeq++,
      hasEnteredBucket,
      hasSettledCollision: Boolean(hasEnteredBucket),
      age: hasEnteredBucket ? OVERFLOW_MIN_ITEM_AGE : 0,
      isMerging: false,
      highlightColor: null,
      isOverflowingItem: false,
      scaleX: hasEnteredBucket ? 1.18 : 1,
      scaleY: hasEnteredBucket ? 0.84 : 1,
      flashTimer: hasEnteredBucket ? 0.16 : 0
    };
    this.items.push(item);
    return item;
  }

  spawnGoldOrb({ x, y, orderIndex = 1 }) {
    const radius = GOLD_ORB_RADIUS;
    const clampedX = Math.max(radius, Math.min(WORLD.width - radius, x));
    const clampedY = Math.max(WORLD.overflowY + radius, Math.min(this.floorY - radius, y));
    const item = {
      id: `gold-${this._nextId++}`,
      kind: 'gold_orb',
      chainId: 'gold_orb',
      tier: 0,
      orderIndex,
      radius,
      density: GOLD_ORB_DENSITY,
      friction: 0.06,
      x: clampedX,
      y: clampedY,
      vx: (Math.random() - 0.5) * 0.6,
      vy: -0.9,
      angle: 0,
      angularVel: (Math.random() - 0.5) * 3.0,
      spawnSeq: this._nextSpawnSeq++,
      hasEnteredBucket: true,
      hasSettledCollision: true,
      age: 0,
      isMerging: false,
      highlightColor: null,
      isOverflowingItem: false,
      scaleX: 1.32,
      scaleY: 0.72,
      flashTimer: 0.28
    };
    this.items.push(item);
    return item;
  }

  spawnBronzeOrb({ x = WORLD.width * 0.5, y = WORLD.spawnY, orderIndex = 1 }) {
    const radius = BRONZE_ORB_RADIUS;
    const clampedX = Math.max(radius + 0.1, Math.min(WORLD.width - radius - 0.1, x));
    const item = {
      id: `bronze-${this._nextId++}`,
      kind: 'bronze_orb',
      chainId: 'bronze_orb',
      tier: 0,
      orderIndex,
      radius,
      density: BRONZE_ORB_DENSITY,
      friction: 0.28,
      x: clampedX,
      y,
      vx: 0,
      vy: 1.4,
      angle: 0,
      angularVel: (Math.random() - 0.5) * 1.2,
      spawnSeq: this._nextSpawnSeq++,
      hasEnteredBucket: false,
      hasSettledCollision: false,
      age: 0,
      isMerging: false,
      highlightColor: null,
      isOverflowingItem: false,
      scaleX: 1.15,
      scaleY: 0.88,
      flashTimer: 0.32
    };
    this.items.push(item);
    this.suppressOverflowFor(0.85);
    this.addTrauma(0.35);
    return item;
  }

  removeItemsByIds(ids) {
    if (!ids || ids.length === 0) return;
    const idSet = ids instanceof Set ? ids : new Set(ids);
    this.items = this.items.filter((item) => !idSet.has(item.id));
  }

  shakeBucket(impulse = 4.2) {
    for (const item of this.items) {
      if (item.isMerging) continue;
      const weightFactor = item.kind === 'bronze_orb' ? 0.55 : 1.0;
      item.vy -= impulse * weightFactor * (0.65 + Math.random() * 0.45);
      item.vx += (Math.random() - 0.5) * impulse * weightFactor * 1.45;
      item.angularVel += (Math.random() - 0.5) * 3.2;
    }
    this.addTrauma(0.6);
  }

  suppressOverflowFor(seconds) {
    this.suppressTimer = Math.max(this.suppressTimer, seconds);
    this.overflowElapsed = 0;
  }

  triggerHitstop(seconds) {
    this.hitstopTimer = Math.max(this.hitstopTimer, seconds);
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  getShakeOffset(maxOffset = 7) {
    if (this.trauma <= 0.001) return { x: 0, y: 0 };
    const shake = this.trauma * this.trauma;
    return {
      x: Math.sin(this._shakeTime * 61.3) * maxOffset * shake,
      y: Math.cos(this._shakeTime * 53.7) * maxOffset * shake
    };
  }

  findFruitAt(wx, wy) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      if (item.isMerging) continue;
      const dx = item.x - wx;
      const dy = item.y - wy;
      if (dx * dx + dy * dy <= item.radius * item.radius * 1.15) return item;
    }
    return null;
  }

  step(dt, canCheckOverflow = true, overflowGraceSeconds = OVERFLOW_GRACE_SECONDS) {
    const clampedDt = Math.min(Math.max(dt || 0, 0), MAX_DT);
    const graceLimit = Math.max(0.5, overflowGraceSeconds || OVERFLOW_GRACE_SECONDS);
    this.currentOverflowGrace = graceLimit;
    this._shakeTime += clampedDt;
    this.trauma = Math.max(0, this.trauma - 6.0 * clampedDt);
    this.particles.update(clampedDt);

    if (this.suppressTimer > 0) this.suppressTimer = Math.max(0, this.suppressTimer - clampedDt);

    const recovery = Math.min(1, 14 * clampedDt);
    for (const item of this.items) {
      item.age = (item.age || 0) + clampedDt;
      item.isOverflowingItem = false;
      item.scaleX += (1 - item.scaleX) * recovery;
      item.scaleY += (1 - item.scaleY) * recovery;
      if (item.flashTimer > 0) item.flashTimer = Math.max(0, item.flashTimer - clampedDt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      return { overflowElapsed: this.overflowElapsed, overflowTriggered: false, allSettled: false };
    }

    const subDt = clampedDt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      this._substep(subDt);
    }

    let isOverflowing = false;
    if (canCheckOverflow && this.suppressTimer <= 0) {
      for (const item of this.items) {
        const qualifies =
          item.hasEnteredBucket &&
          item.hasSettledCollision &&
          !item.isMerging &&
          (item.age || 0) >= OVERFLOW_MIN_ITEM_AGE &&
          (item.y - item.radius) < WORLD.overflowY &&
          item.vy <= 1.2;
        item.isOverflowingItem = qualifies;
        if (qualifies) isOverflowing = true;
      }
    }

    if (isOverflowing) this.overflowElapsed += clampedDt;
    else this.overflowElapsed = 0;

    let allSettled = true;
    for (const item of this.items) {
      if (item.isMerging) continue;
      if (Math.abs(item.vx) >= 0.08 || Math.abs(item.vy) >= 0.08) {
        allSettled = false;
        break;
      }
    }

    return {
      overflowElapsed: this.overflowElapsed,
      overflowTriggered: this.overflowElapsed >= graceLimit,
      allSettled
    };
  }

  _substep(subDt) {
    const items = this.items;
    const n = items.length;
    const bounce = this.bounce;
    const floorY = this.floorY;

    for (let i = 0; i < n; i += 1) {
      const it = items[i];
      if (it.isMerging) continue;
      it.vy += GRAVITY * subDt;
      it.x += it.vx * subDt;
      it.y += it.vy * subDt;
      it.angle += it.angularVel * subDt;
      it.angularVel *= 0.992;

      if (!it.hasEnteredBucket && it.y >= WORLD.overflowY) it.hasEnteredBucket = true;

      if (it.x - it.radius < 0) {
        it.x = it.radius;
        it.vx = Math.abs(it.vx) * bounce;
      } else if (it.x + it.radius > WORLD.width) {
        it.x = WORLD.width - it.radius;
        it.vx = -Math.abs(it.vx) * bounce;
      }

      if (it.y + it.radius > floorY) {
        it.y = floorY - it.radius;
        if (it.vy > 0.8) {
          it.scaleX = 1.1;
          it.scaleY = 0.9;
        }
        it.vy = -Math.abs(it.vy) * bounce;
        if (Math.abs(it.vy) < 0.14) it.vy = 0;
        const floorFric = it.friction ?? this.friction;
        it.vx *= (1 - floorFric * 0.65);
        it.angularVel = it.vx / Math.max(0.2, it.radius);
        it.hasEnteredBucket = true;
        it.hasSettledCollision = true;
      }
    }

    for (let i = 0; i < n; i += 1) {
      const a = items[i];
      if (a.isMerging) continue;
      for (let j = i + 1; j < n; j += 1) {
        const b = items[j];
        if (b.isMerging) continue;

        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        a.hasEnteredBucket = true;
        b.hasEnteredBucket = true;
        if (a.hasSettledCollision || b.hasSettledCollision) {
          a.hasSettledCollision = true;
          b.hasSettledCollision = true;
        }

        // Only fruit + fruit of equal tier can merge; Gold & Bronze Orbs NEVER merge
        if (
          a.kind === 'fruit' &&
          b.kind === 'fruit' &&
          a.tier === b.tier &&
          a.hasEnteredBucket &&
          b.hasEnteredBucket &&
          !a.isMerging &&
          !b.isMerging
        ) {
          const maxTier = CHAINS.fruit.maxTier;
          const canMerge = a.tier < maxTier || Boolean(CHAINS.fruit.popAtMaxTier);
          if (canMerge) {
            a.isMerging = true;
            b.isMerging = true;
            if (typeof this.onMerge === 'function') {
              this.onMerge(a, b, a.tier + 1, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
            }
            continue;
          }
        }

        let dist = Math.sqrt(distSq);
        if (dist < 1e-6) {
          dx = 0.001;
          dy = 0;
          dist = 0.001;
        }

        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;

        const massA = a.radius * a.radius * (a.density || 1.0);
        const massB = b.radius * b.radius * (b.density || 1.0);
        const invMassA = 1 / massA;
        const invMassB = 1 / massB;
        const invMassSum = invMassA + invMassB;

        const corr = overlap * 0.85;
        a.x -= nx * corr * (invMassA / invMassSum);
        a.y -= ny * corr * (invMassA / invMassSum);
        b.x += nx * corr * (invMassB / invMassSum);
        b.y += ny * corr * (invMassB / invMassSum);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal < 0) {
          const impulse = (-(1 + bounce) * velAlongNormal) / invMassSum;
          a.vx -= impulse * invMassA * nx;
          a.vy -= impulse * invMassA * ny;
          b.vx += impulse * invMassB * nx;
          b.vy += impulse * invMassB * ny;

          if (Math.abs(nx) < 0.035 && Math.abs(ny) > 0.8) {
            const rollDir = nx !== 0 ? Math.sign(nx) : ((a.spawnSeq + b.spawnSeq) % 2 === 0 ? 1 : -1);
            const nudge = rollDir * 0.22;
            a.vx -= nudge * (invMassA / invMassSum);
            b.vx += nudge * (invMassB / invMassSum);
          }

          const tx = -ny;
          const ty = nx;
          const velAlongTangent = rvx * tx + rvy * ty;
          const pairFriction = Math.min(a.friction ?? this.friction, b.friction ?? this.friction);
          const frictionImpulse = (-velAlongTangent * pairFriction * 0.45) / invMassSum;
          a.vx -= frictionImpulse * invMassA * tx;
          a.vy -= frictionImpulse * invMassA * ty;
          b.vx += frictionImpulse * invMassB * tx;
          b.vy += frictionImpulse * invMassB * ty;

          a.angularVel -= (frictionImpulse * invMassA) / Math.max(0.2, a.radius) * 0.65;
          b.angularVel += (frictionImpulse * invMassB) / Math.max(0.2, b.radius) * 0.65;
        }
      }
    }
  }
}
