import { CHAINS } from './core.js';

export const WORLD = {
  width: 5.5,
  height: 7.5,
  overflowY: 1.25,
  spawnY: 0.45
};

const MAX_PARTICLES = 60;
const GRAVITY = 18;
const BOUNCE = 0.22;
const FRICTION = 0.14;
const SUBSTEPS = 4;
const MAX_DT = 0.1;
const OVERFLOW_GRACE_SECONDS = 2.0;
const OVERFLOW_MIN_ITEM_AGE = 0.65;
const MUTE_STORAGE_KEY = 'suika_delivery_muted';

/**
 * Pre-allocated particle pool (0 GC during gameplay).
 */
export class ParticlePool {
  constructor(max = MAX_PARTICLES) {
    this.max = max;
    this.pool = new Array(max);
    for (let i = 0; i < max; i += 1) {
      this.pool[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 0.08,
        life: 0,
        maxLife: 0.4,
        color: '#e58a2e'
      };
    }
    this._cursor = 0;
  }

  clear() {
    for (let i = 0; i < this.max; i += 1) {
      this.pool[i].active = false;
    }
  }

  spawn(x, y, color = '#e58a2e', count = 8) {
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
      const speed = 1.4 + Math.random() * 2.6;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = Math.sin(angle) * speed - 1.2;
      slot.size = 0.06 + Math.random() * 0.06;
      slot.maxLife = 0.28 + Math.random() * 0.22;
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

/**
 * Web Audio API procedural sound effects with ADSR envelope (0.02s ramp)
 * and localStorage-persisted mute state.
 */
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.isMuted = this._loadMute();
  }

  _loadMute() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      }
    } catch {
      // Ignore storage access errors
    }
    return false;
  }

  _saveMute() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_STORAGE_KEY, this.isMuted ? 'true' : 'false');
      }
    } catch {
      // Ignore storage access errors
    }
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();
    }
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
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + attack + decay + release);
    }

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

  playMerge(tier = 2) {
    const base = 260 + Math.min(8, Math.max(1, tier)) * 55;
    this._playTone({ freq: base, endFreq: base * 1.25, type: 'sine', attack: 0.02, decay: 0.07, sustain: 0.35, release: 0.11, gain: 0.16 });
  }

  playDeliver(comboStep = 0) {
    const pitch = Math.pow(1.06, Math.min(8, Math.max(0, comboStep)));
    this._playTone({ freq: 440 * pitch, type: 'triangle', attack: 0.02, decay: 0.06, sustain: 0.4, release: 0.1, gain: 0.14, delay: 0 });
    this._playTone({ freq: 554.37 * pitch, type: 'triangle', attack: 0.02, decay: 0.06, sustain: 0.4, release: 0.12, gain: 0.14, delay: 0.06 });
    this._playTone({ freq: 659.25 * pitch, type: 'triangle', attack: 0.02, decay: 0.08, sustain: 0.4, release: 0.16, gain: 0.15, delay: 0.12 });
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._playTone({ freq: n, type: 'triangle', attack: 0.02, decay: 0.08, sustain: 0.4, release: 0.18, gain: 0.15, delay: idx * 0.09 });
    });
  }

  playLose() {
    this._playTone({ freq: 330, endFreq: 240, type: 'sawtooth', attack: 0.02, decay: 0.1, sustain: 0.3, release: 0.15, gain: 0.09, delay: 0 });
    this._playTone({ freq: 240, endFreq: 165, type: 'sawtooth', attack: 0.02, decay: 0.12, sustain: 0.25, release: 0.2, gain: 0.09, delay: 0.14 });
  }

  playClick() {
    this._playTone({ freq: 620, endFreq: 480, type: 'sine', attack: 0.02, decay: 0.02, sustain: 0.15, release: 0.03, gain: 0.08 });
  }
}

/**
 * 2D circle-bucket physics world with 4x substepping, merge callbacks,
 * squash/stretch, hitstop, trauma^2 shake, and 1.8s overflow grace timer.
 */
export class PhysicsWorld {
  constructor(onMerge, options = {}) {
    this.onMerge = onMerge;
    this.isLiquid = Boolean(options.isLiquid);
    this.idPrefix = options.idPrefix || 'item';
    this.bounce = options.bounce ?? (this.isLiquid ? 0.34 : BOUNCE);
    this.friction = options.friction ?? (this.isLiquid ? 0.018 : FRICTION);
    this.items = [];
    this.particles = new ParticlePool(MAX_PARTICLES);
    this._nextId = 1;
    this._nextSpawnSeq = 1;
    this.overflowElapsed = 0;
    this.currentOverflowGrace = OVERFLOW_GRACE_SECONDS;
    this.suppressTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this._shakeTime = 0;
    this.sloshWaveTime = 0;
  }

  reset() {
    this.items = [];
    this.particles.clear();
    this._nextId = 1;
    this._nextSpawnSeq = 1;
    this.overflowElapsed = 0;
    this.currentOverflowGrace = OVERFLOW_GRACE_SECONDS;
    this.suppressTimer = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this._shakeTime = 0;
    this.sloshWaveTime = 0;
  }

  spawnItem({ chainId, tier, x, y, hasEnteredBucket = false }) {
    const chain = CHAINS[chainId];
    if (!chain) {
      throw new Error(`Unknown chainId: ${chainId}`);
    }
    const tierInfo = chain.tiers[tier - 1] || chain.tiers[0];
    const radius = tierInfo.radius;
    const clampedX = Math.max(radius, Math.min(WORLD.width - radius, x));
    const item = {
      id: `${this.idPrefix}-${this._nextId++}`,
      chainId,
      tier: tierInfo.tier,
      radius,
      x: clampedX,
      y,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVel: 0,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: hasEnteredBucket ? 0.14 : (this.isLiquid ? 0.05 : 0),
      spawnSeq: this._nextSpawnSeq++,
      hasEnteredBucket,
      hasSettledCollision: Boolean(hasEnteredBucket),
      age: hasEnteredBucket ? OVERFLOW_MIN_ITEM_AGE : 0,
      isMerging: false,
      isHighlighted: false,
      isOverflowingItem: false,
      scaleX: hasEnteredBucket ? (this.isLiquid ? 1.24 : 1.18) : 1,
      scaleY: hasEnteredBucket ? (this.isLiquid ? 0.78 : 0.84) : 1,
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

  shakeBucket(impulse = 3.8) {
    for (const item of this.items) {
      if (item.isMerging) continue;
      item.vy -= impulse * (0.65 + Math.random() * 0.45);
      item.vx += (Math.random() - 0.5) * impulse * 1.4;
      item.angularVel += (Math.random() - 0.5) * 3.0;
    }
    this.addTrauma(0.55);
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
    if (this.trauma <= 0.001) {
      return { x: 0, y: 0 };
    }
    const shake = this.trauma * this.trauma;
    const maxOffset = 0.14;
    return {
      x: Math.sin(this._shakeTime * 67.3) * maxOffset * shake,
      y: Math.cos(this._shakeTime * 53.7) * maxOffset * shake
    };
  }

  findItemAt(wx, wy) {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      if (item.isMerging) continue;
      const dx = item.x - wx;
      const dy = item.y - wy;
      if (dx * dx + dy * dy <= item.radius * item.radius) {
        return item;
      }
    }
    return null;
  }

  step(dt, canCheckOverflow = true, overflowGraceSeconds = OVERFLOW_GRACE_SECONDS) {
    const clampedDt = Math.min(Math.max(dt || 0, 0), MAX_DT);
    const graceLimit = Math.max(0.5, overflowGraceSeconds || OVERFLOW_GRACE_SECONDS);
    this.currentOverflowGrace = graceLimit;
    this._shakeTime += clampedDt;
    this.sloshWaveTime += clampedDt;
    // Decay trauma linearly so even max trauma (1.0) finishes <= 0.18s
    this.trauma = Math.max(0, this.trauma - 6.0 * clampedDt);
    this.particles.update(clampedDt);

    if (this.suppressTimer > 0) {
      this.suppressTimer = Math.max(0, this.suppressTimer - clampedDt);
    }

    const recovery = Math.min(1, 14 * clampedDt);
    for (const item of this.items) {
      item.age = (item.age || 0) + clampedDt;
      item.isOverflowingItem = false;
      item.scaleX += (1 - item.scaleX) * recovery;
      item.scaleY += (1 - item.scaleY) * recovery;
      item.wobblePhase = (item.wobblePhase || 0) + clampedDt * (this.isLiquid ? 5.6 : 2.0);
      if (this.isLiquid) {
        const targetAmp = Math.min(0.16, 0.032 + Math.hypot(item.vx, item.vy) * 0.03);
        item.wobbleAmp = (item.wobbleAmp || 0) + (targetAmp - (item.wobbleAmp || 0)) * recovery;
      }
      if (item.flashTimer > 0) {
        item.flashTimer = Math.max(0, item.flashTimer - clampedDt);
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      return {
        overflowElapsed: this.overflowElapsed,
        overflowTriggered: false,
        allSettled: false
      };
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
        if (qualifies) {
          isOverflowing = true;
        }
      }
    }

    if (isOverflowing) {
      this.overflowElapsed += clampedDt;
    } else {
      this.overflowElapsed = 0;
    }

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

  _applyLiquidSlosh(sourceX, sourceY, strength = 0.45, ignoreId = '') {
    if (!this.isLiquid) return;
    const maxRange = 2.0;
    for (const other of this.items) {
      if (!other || other.isMerging || other.id === ignoreId || !other.hasEnteredBucket) continue;
      const dx = other.x - sourceX;
      const dy = other.y - sourceY;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.05 && dist < maxRange) {
        const falloff = 1 - dist / maxRange;
        const dir = dx >= 0 ? 1 : -1;
        other.vx += dir * strength * falloff * 0.65;
        other.vy -= strength * falloff * 0.28;
        other.wobbleAmp = Math.min(0.22, (other.wobbleAmp || 0) + 0.08 * falloff);
      }
    }
  }

  _substep(subDt) {
    const items = this.items;
    const n = items.length;
    const bounce = this.bounce;
    const friction = this.friction;

    for (let i = 0; i < n; i += 1) {
      const item = items[i];
      if (item.isMerging) continue;

      item.vy += GRAVITY * subDt;
      if (this.isLiquid && item.hasEnteredBucket) {
        // Subtle fluid sway makes liquid stacks shift and harder to pin in place
        item.vx += Math.sin(this.sloshWaveTime * 3.1 + item.spawnSeq * 0.9) * 0.16 * subDt;
      }
      item.x += item.vx * subDt;
      item.y += item.vy * subDt;
      item.angle += item.angularVel * subDt;
      item.angularVel *= Math.max(0, 1 - Math.min(0.25, friction * subDt * 3.0));

      // Left wall (do NOT mark hasSettledCollision so wall-grazing while falling never causes false overflow)
      if (item.x - item.radius < 0) {
        item.x = item.radius;
        if (item.vx < 0) item.vx = -item.vx * bounce;
        item.vy *= Math.max(0, 1 - friction * 0.08);
      }
      // Right wall
      if (item.x + item.radius > WORLD.width) {
        item.x = WORLD.width - item.radius;
        if (item.vx > 0) item.vx = -item.vx * bounce;
        item.vy *= Math.max(0, 1 - friction * 0.08);
      }
      // Floor
      if (item.y + item.radius > WORLD.height) {
        item.y = WORLD.height - item.radius;
        if (item.vy > 1.2) {
          item.scaleX = this.isLiquid ? 1.22 : 1.12;
          item.scaleY = this.isLiquid ? 0.78 : 0.88;
          if (this.isLiquid && item.vy > 2.2) {
            this._applyLiquidSlosh(item.x, item.y, 0.35, item.id);
          }
        }
        if (item.vy > 0) item.vy = -item.vy * bounce;
        const floorDrag = this.isLiquid ? 0.22 : 1.35;
        item.vx *= Math.max(0, 1 - Math.min(0.25, floorDrag * subDt));
        const targetSpin = item.vx / Math.max(0.2, item.radius);
        item.angularVel += (targetSpin - item.angularVel) * Math.min(1, 18 * subDt);
        item.hasEnteredBucket = true;
        item.hasSettledCollision = true;
      }
    }

    // Pairwise circle collisions
    for (let i = 0; i < n; i += 1) {
      const a = items[i];
      if (a.isMerging) continue;
      for (let j = i + 1; j < n; j += 1) {
        const b = items[j];
        if (b.isMerging) continue;

        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        let distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist) continue;

        a.hasEnteredBucket = true;
        b.hasEnteredBucket = true;
        if (a.hasSettledCollision || b.hasSettledCollision) {
          a.hasSettledCollision = true;
          b.hasSettledCollision = true;
        }

        // Check merge eligibility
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

          if (this.isLiquid && velAlongNormal < -1.5) {
            a.scaleX = 1.14;
            a.scaleY = 0.86;
            b.scaleX = 1.14;
            b.scaleY = 0.86;
            a.wobbleAmp = Math.min(0.22, (a.wobbleAmp || 0) + 0.07);
            b.wobbleAmp = Math.min(0.22, (b.wobbleAmp || 0) + 0.07);
          }

          // Prevent dead-center vertical stacks from freezing symmetrically; roll naturally
          const minRollNx = this.isLiquid ? 0.09 : 0.035;
          if (Math.abs(nx) < minRollNx && Math.abs(ny) > 0.8) {
            const rollDir = nx !== 0 ? Math.sign(nx) : ((a.spawnSeq + b.spawnSeq) % 2 === 0 ? 1 : -1);
            const nudge = rollDir * (this.isLiquid ? 0.42 : 0.22);
            a.vx -= nudge * (invMassA / invMassSum);
            b.vx += nudge * (invMassB / invMassSum);
          }

          // Tangential friction + rolling angular momentum transfer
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
