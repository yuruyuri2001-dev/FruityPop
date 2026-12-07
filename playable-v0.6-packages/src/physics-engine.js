import { CHAINS, computeTargetFloorY } from './core.js';

export const WORLD = {
  width: 5.5,
  height: 7.5,
  overflowY: 1.25,
  spawnY: 0.45,
  loadingRackHeight: 0.62
};

const MAX_PARTICLES = 76;
const GRAVITY = 18;
const BOUNCE = 0.22;
const FRICTION = 0.14;
const SUBSTEPS = 4;
const MAX_DT = 0.1;
const FLOOR_LIFT_SPEED = 2.0;
const OVERFLOW_GRACE_SECONDS = 2.0;
const OVERFLOW_MIN_ITEM_AGE = 0.65;
const MUTE_STORAGE_KEY = 'suika_rhythm_muted';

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
      const speed = 1.4 + Math.random() * 2.8;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed - 1.3;
      slot.size = 0.06 + Math.random() * 0.06;
      slot.maxLife = 0.3 + Math.random() * 0.24;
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
      if (typeof localStorage !== 'undefined') return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {}
    return false;
  }

  _saveMute() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_STORAGE_KEY, this.isMuted ? 'true' : 'false');
    } catch {}
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) this.ctx = new AudioCtx();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this._saveMute();
    return this.isMuted;
  }

  _playTone({ freq = 440, endFreq = null, type = 'sine', attack = 0.02, decay = 0.08, sustain = 0.2, release = 0.08, gain = 0.14, delay = 0 }) {
    if (this.isMuted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + attack + decay + release);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + attack);
    amp.gain.linearRampToValueAtTime(Math.max(0.0001, gain * sustain), now + attack + decay);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay + release);

    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + attack + decay + release + 0.02);
  }

  playDrop() {
    this._playTone({ freq: 260, endFreq: 160, type: 'triangle', attack: 0.02, decay: 0.05, sustain: 0.25, release: 0.07, gain: 0.12 });
  }

  playCountdownTick(dropsLeft = 3) {
    const freq = dropsLeft <= 1 ? 820 : (dropsLeft === 2 ? 680 : 560);
    this._playTone({ freq, endFreq: freq * 0.9, type: 'sine', attack: 0.01, decay: 0.03, sustain: 0.2, release: 0.04, gain: 0.09 });
  }

  playTruckArrive() {
    this._playTone({ freq: 523.25, type: 'triangle', attack: 0.015, decay: 0.06, sustain: 0.35, release: 0.1, gain: 0.14, delay: 0 });
    this._playTone({ freq: 659.25, type: 'triangle', attack: 0.015, decay: 0.06, sustain: 0.35, release: 0.1, gain: 0.14, delay: 0.07 });
    this._playTone({ freq: 783.99, type: 'triangle', attack: 0.015, decay: 0.08, sustain: 0.4, release: 0.14, gain: 0.16, delay: 0.14 });
  }

  playMerge(tier = 2) {
    const base = 260 + Math.min(9, Math.max(1, tier)) * 52;
    this._playTone({ freq: base, endFreq: base * 1.25, type: 'sine', attack: 0.02, decay: 0.07, sustain: 0.35, release: 0.11, gain: 0.16 });
  }

  playPack(rank = 'bronze', comboStep = 0) {
    const rankMult = rank === 'gold' ? 1.32 : (rank === 'silver' ? 1.15 : 1.0);
    const comboMult = Math.pow(1.09, Math.min(5, Math.max(0, comboStep)));
    const m = rankMult * comboMult;
    this._playTone({ freq: 392 * m, endFreq: 523.25 * m, type: 'triangle', attack: 0.015, decay: 0.05, sustain: 0.35, release: 0.09, gain: 0.14 });
    this._playTone({ freq: 587.33 * m, type: 'sine', attack: 0.015, decay: 0.06, sustain: 0.3, release: 0.11, gain: 0.13, delay: 0.05 });
  }

  playShelfLift() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this._playTone({ freq: n, type: 'triangle', attack: 0.02, decay: 0.07, sustain: 0.4, release: 0.16, gain: 0.15, delay: idx * 0.065 });
    });
  }

  playGoldShrink() {
    const notes = [523.25, 659.25, 987.77, 1318.51];
    notes.forEach((n, idx) => {
      this._playTone({ freq: n, type: 'sine', attack: 0.015, decay: 0.06, sustain: 0.35, release: 0.14, gain: 0.14, delay: idx * 0.045 });
    });
  }

  playInflatePenalty() {
    this._playTone({ freq: 195, endFreq: 265, type: 'sawtooth', attack: 0.02, decay: 0.09, sustain: 0.3, release: 0.16, gain: 0.09, delay: 0 });
    this._playTone({ freq: 155, endFreq: 215, type: 'triangle', attack: 0.02, decay: 0.1, sustain: 0.3, release: 0.18, gain: 0.12, delay: 0.07 });
  }

  playJackpot() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this._playTone({ freq: n, type: 'sine', attack: 0.015, decay: 0.09, sustain: 0.45, release: 0.22, gain: 0.16, delay: idx * 0.06 });
    });
  }

  playUpgrade() {
    this._playTone({ freq: 440, type: 'triangle', attack: 0.015, decay: 0.05, sustain: 0.35, release: 0.09, gain: 0.14, delay: 0 });
    this._playTone({ freq: 659.25, type: 'triangle', attack: 0.015, decay: 0.07, sustain: 0.4, release: 0.14, gain: 0.15, delay: 0.07 });
  }

  playLose() {
    this._playTone({ freq: 330, endFreq: 240, type: 'sawtooth', attack: 0.02, decay: 0.1, sustain: 0.3, release: 0.15, gain: 0.09, delay: 0 });
    this._playTone({ freq: 240, endFreq: 165, type: 'sawtooth', attack: 0.02, decay: 0.12, sustain: 0.25, release: 0.2, gain: 0.09, delay: 0.14 });
  }

  playClick() {
    this._playTone({ freq: 620, endFreq: 480, type: 'sine', attack: 0.015, decay: 0.02, sustain: 0.15, release: 0.03, gain: 0.08 });
  }
}

export class PhysicsWorld {
  constructor(onMerge, options = {}) {
    this.onMerge = onMerge;
    this.idPrefix = options.idPrefix || 'item';
    this.bounce = options.bounce ?? BOUNCE;
    this.friction = options.friction ?? FRICTION;
    this.items = [];
    this.particles = new ParticlePool(MAX_PARTICLES);
    this._nextId = 1;
    this._nextSpawnSeq = 1;
    this.floorY = WORLD.height;
    this.targetFloorY = WORLD.height;
    this.fruitScale = 1.0;
    this.targetFruitScale = 1.0;
    this.overflowElapsed = 0;
    this.currentOverflowGrace = OVERFLOW_GRACE_SECONDS;
    this.suppressTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this._shakeTime = 0;
  }

  reset() {
    this.items = [];
    this.particles.clear();
    this._nextId = 1;
    this._nextSpawnSeq = 1;
    this.floorY = WORLD.height;
    this.targetFloorY = WORLD.height;
    this.fruitScale = 1.0;
    this.targetFruitScale = 1.0;
    this.overflowElapsed = 0;
    this.currentOverflowGrace = OVERFLOW_GRACE_SECONDS;
    this.suppressTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this._shakeTime = 0;
  }

  setCompletedShelfRows(activeFloorRows) {
    const nextFloorY = computeTargetFloorY(activeFloorRows, WORLD.height, WORLD.overflowY);
    if (nextFloorY < this.targetFloorY - 0.001) {
      this.targetFloorY = nextFloorY;
      for (const item of this.items) {
        if (item.isMerging || !item.hasEnteredBucket) continue;
        item.vy = Math.min(item.vy, -1.65);
      }
      this.suppressOverflowFor(0.95);
      this.addTrauma(0.45);
    } else if (nextFloorY > this.targetFloorY + 0.001) {
      // Smooth floor relief when Lv11 Watermelon lowers physical floor by 1 row
      this.targetFloorY = nextFloorY;
      for (const item of this.items) {
        if (item.isMerging || !item.hasEnteredBucket) continue;
        item.vy = Math.max(item.vy, 0.25);
      }
      this.suppressOverflowFor(0.5);
      this.addTrauma(0.28);
    } else {
      this.targetFloorY = nextFloorY;
    }
  }

  setFruitScale(newScale) {
    const clamped = Math.max(0.5, Math.min(1.25, Number(newScale) || 1.0));
    const isInflating = clamped > this.targetFruitScale + 0.001;
    this.targetFruitScale = clamped;
    for (const item of this.items) {
      if (item.isMerging) continue;
      const baseR = item.baseRadius ?? item.radius;
      item.targetRadius = Math.round(baseR * clamped * 1000) / 1000;
      item.flashTimer = Math.max(item.flashTimer || 0, 0.24);
      if (isInflating) {
        item.scaleX = 1.14;
        item.scaleY = 1.14;
      } else {
        item.scaleX = 0.88;
        item.scaleY = 0.88;
      }
    }
    if (isInflating) {
      // Prevent unfair instant-death from sudden expansion bounce while letting the stack visibly rise
      this.suppressOverflowFor(0.85);
      this.addTrauma(0.32);
    }
  }

  spawnItem({ chainId = 'fruit', tier, x, y, hasEnteredBucket = false }) {
    const chain = CHAINS[chainId];
    if (!chain) throw new Error(`Unknown chainId: ${chainId}`);
    const tierInfo = chain.tiers[tier - 1] || chain.tiers[0];
    const baseRadius = tierInfo.radius;
    const radius = Math.round(baseRadius * this.targetFruitScale * 1000) / 1000;
    const clampedX = Math.max(radius, Math.min(WORLD.width - radius, x));
    const maxY = this.floorY - radius;
    const clampedY = hasEnteredBucket ? Math.min(y, maxY) : y;
    const item = {
      id: `${this.idPrefix}-${this._nextId++}`,
      chainId,
      tier: tierInfo.tier,
      baseRadius,
      radius,
      targetRadius: radius,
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

  removeItemsByIds(ids) {
    if (!ids || ids.length === 0) return;
    const idSet = ids instanceof Set ? ids : new Set(ids);
    this.items = this.items.filter((item) => !idSet.has(item.id));
  }

  shakeBucket(impulse = 4.2) {
    for (const item of this.items) {
      if (item.isMerging) continue;
      item.vy -= impulse * (0.65 + Math.random() * 0.45);
      item.vx += (Math.random() - 0.5) * impulse * 1.45;
      item.angularVel += (Math.random() - 0.5) * 3.4;
    }
    this.addTrauma(0.6);
  }

  suppressOverflowFor(seconds) {
    this.suppressTimer = Math.max(this.suppressTimer, seconds);
    this.overflowElapsed = 0;
  }

  triggerHitstop(sec = 0.035) {
    this.hitstopTimer = Math.max(this.hitstopTimer, sec);
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  getShakeOffset() {
    if (this.trauma <= 0.001) return { x: 0, y: 0 };
    const shake = this.trauma * this.trauma;
    const maxOffset = 0.14;
    return {
      x: Math.sin(this._shakeTime * 67.3) * maxOffset * shake,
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
    const shrinkRate = Math.min(1, 10 * clampedDt);
    this.fruitScale += (this.targetFruitScale - this.fruitScale) * shrinkRate;
    if (Math.abs(this.targetFruitScale - this.fruitScale) < 0.001) this.fruitScale = this.targetFruitScale;

    for (const item of this.items) {
      item.age = (item.age || 0) + clampedDt;
      item.isOverflowingItem = false;
      item.scaleX += (1 - item.scaleX) * recovery;
      item.scaleY += (1 - item.scaleY) * recovery;
      if (typeof item.targetRadius === 'number' && Math.abs(item.radius - item.targetRadius) > 0.0005) {
        item.radius += (item.targetRadius - item.radius) * shrinkRate;
        if (Math.abs(item.radius - item.targetRadius) <= 0.001) item.radius = item.targetRadius;
      }
      if (item.flashTimer > 0) item.flashTimer = Math.max(0, item.flashTimer - clampedDt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      return { overflowElapsed: this.overflowElapsed, overflowTriggered: false, allSettled: false };
    }

    const subDt = clampedDt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s += 1) {
      if (this.floorY > this.targetFloorY) {
        this.floorY = Math.max(this.targetFloorY, this.floorY - FLOOR_LIFT_SPEED * subDt);
      } else if (this.floorY < this.targetFloorY) {
        this.floorY = Math.min(this.targetFloorY, this.floorY + FLOOR_LIFT_SPEED * subDt);
      }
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
    const friction = this.friction;
    const floorY = this.floorY;

    for (let i = 0; i < n; i += 1) {
      const item = items[i];
      if (item.isMerging) continue;

      item.vy += GRAVITY * subDt;
      item.x += item.vx * subDt;
      item.y += item.vy * subDt;
      item.angle += item.angularVel * subDt;
      item.angularVel *= Math.max(0, 1 - Math.min(0.25, friction * subDt * 3.0));

      if (item.x - item.radius < 0) {
        item.x = item.radius;
        if (item.vx < 0) item.vx = -item.vx * bounce;
        item.vy *= Math.max(0, 1 - friction * 0.08);
      }
      if (item.x + item.radius > WORLD.width) {
        item.x = WORLD.width - item.radius;
        if (item.vx > 0) item.vx = -item.vx * bounce;
        item.vy *= Math.max(0, 1 - friction * 0.08);
      }
      if (item.y + item.radius > floorY) {
        item.y = floorY - item.radius;
        if (item.vy > 1.2) {
          item.scaleX = 1.12;
          item.scaleY = 0.88;
        }
        if (item.vy > 0) item.vy = -item.vy * bounce;
        item.vx *= Math.max(0, 1 - Math.min(0.25, 1.35 * subDt));
        const targetSpin = item.vx / Math.max(0.2, item.radius);
        item.angularVel += (targetSpin - item.angularVel) * Math.min(1, 18 * subDt);
        item.hasEnteredBucket = true;
        item.hasSettledCollision = true;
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

        const chainA = CHAINS[a.chainId];
        const maxTier = chainA?.maxTier ?? 11;
        const canMergeAtTier = a.tier < maxTier || Boolean(chainA?.popAtMaxTier);
        if (
          a.chainId === b.chainId &&
          a.tier === b.tier &&
          canMergeAtTier &&
          a.hasEnteredBucket &&
          b.hasEnteredBucket &&
          !a.isMerging &&
          !b.isMerging
        ) {
          a.isMerging = true;
          b.isMerging = true;
          if (typeof this.onMerge === 'function') {
            this.onMerge(a, b, a.tier + 1, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
          }
          continue;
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

        const massA = a.radius * a.radius;
        const massB = b.radius * b.radius;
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
          const frictionImpulse = (-velAlongTangent * friction * 0.45) / invMassSum;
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
