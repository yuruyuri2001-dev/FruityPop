/**
 * Suika Quán Ăn v0.5.3 — Main Loop: Endless High-Skill (Sliding Spawn · Safe Floor Cap · Lv11 Floor Drop · Overtime Rush)
 */

import {
  CHAINS,
  DROPS_PER_TRIP,
  SHELF_COLS,
  SHELF_ROW_HEIGHT,
  MAX_PHYSICAL_SHELF_ROWS,
  ORDER_COLUMN_MAP,
  SHOP_UPGRADES,
  WATERMELON_JACKPOT_STARS,
  MIN_FRUIT_SCALE,
  MAX_FRUIT_SCALE,
  GOLD_MAX_CLEANUP_COUNT,
  createDefaultMeta,
  sanitizeMeta,
  getShopDerivedStats,
  getShopCompletionPercent,
  getUpgradeNextCost,
  buyShopUpgrade,
  getTierVisual,
  getOverflowGraceSeconds,
  getDropsPerTrip,
  getSpawnWindow,
  getShelfCoinMultiplier,
  computeTripRewardCoins,
  previewTripScaleDelta,
  applyTripScaleOutcome,
  applyWatermelonFloorDrop,
  selectSmallestFruitIds,
  rollSpawnTier,
  computeWatermelonJackpotCoins,
  evaluateTripTargets,
  recordPackedBoxOnShelf,
  startNextCookingTrip,
  createDayRunState
} from './core.js?v=rhythm5';

import {
  WORLD,
  SoundFX,
  PhysicsWorld
} from './physics-engine.js?v=rhythm5';

const META_STORAGE_KEY = 'suika_rhythm_meta_v5';
const UI_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MAX_DELTA = 0.1;
const DROP_COOLDOWN = 0.28;
const SETTLING_DURATION_SEC = 0.65;
const SWEEP_CELEBRATION_SEC = 0.85;
const TOTAL_WORLD_VISUAL_H = WORLD.height + WORLD.loadingRackHeight;

// DOM Elements
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const canvasWrapper = document.getElementById('canvas-wrapper');
const calloutLayer = document.getElementById('callout-layer');

const shopDayLabel = document.getElementById('shop-day-label');
const statDayStars = document.getElementById('stat-day-stars');
const statShelfMult = document.getElementById('stat-shelf-mult');
const statDayCoins = document.getElementById('stat-day-coins');
const statTotalCoins = document.getElementById('stat-total-coins');
const btnOpenShopHud = document.getElementById('btn-open-shop-hud');
const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const orderBar = document.getElementById('order-bar');
const forecastBronze = document.getElementById('forecast-bronze');
const forecastSilver = document.getElementById('forecast-silver');
const forecastGold = document.getElementById('forecast-gold');
const vipTripTag = document.getElementById('vip-trip-tag');
const orderTargetsEl = document.getElementById('order-targets');

const rhythmBar = document.getElementById('rhythm-bar');
const rhythmTitle = document.getElementById('rhythm-title');
const fruitScaleBadge = document.getElementById('fruit-scale-badge');
const rhythmPips = document.getElementById('rhythm-pips');

const themeWatermark = document.getElementById('theme-watermark');
const statusToast = document.getElementById('status-toast');
const toolBanner = document.getElementById('tool-banner');
const btnCancelTool = document.getElementById('btn-cancel-tool');

const btnToolShake = document.getElementById('btn-tool-shake');
const badgeToolShake = document.getElementById('badge-tool-shake');
const btnToolRemove = document.getElementById('btn-tool-remove');
const badgeToolRemove = document.getElementById('badge-tool-remove');

const rackProgressCard = document.getElementById('rack-progress-card');
const rackProgressSub = document.getElementById('rack-progress-sub');
const rackProgressTitle = document.getElementById('rack-progress-title');
const rackProgressFill = document.getElementById('rack-progress-fill');

const nextPreviewShape = document.getElementById('next-preview-shape');
const nextPreviewName = document.getElementById('next-preview-name');

// Hub Elements
const shopOverlay = document.getElementById('shop-overlay');
const hubThemeBadge = document.getElementById('hub-theme-badge');
const hubTitle = document.getElementById('hub-title');
const hubCoins = document.getElementById('hub-coins');
const shopAwning = document.getElementById('shop-awning');
const shopNeonSign = document.getElementById('shop-neon-sign');
const propBlender = document.getElementById('prop-blender');
const shopCounter = document.getElementById('shop-counter');
const shopCounterLabel = document.getElementById('shop-counter-label');
const propBin = document.getElementById('prop-bin');
const shopCompletionText = document.getElementById('shop-completion-text');
const shopBestText = document.getElementById('shop-best-text');
const shopCompletionFill = document.getElementById('shop-completion-fill');
const upgradesList = document.getElementById('upgrades-list');
const btnStartDay = document.getElementById('btn-start-day');
const btnResetMeta = document.getElementById('btn-reset-meta');

// End-of-Day Elements
const dayEndOverlay = document.getElementById('day-end-overlay');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const endCntBronze = document.getElementById('end-cnt-bronze');
const endCntSilver = document.getElementById('end-cnt-silver');
const endCntGold = document.getElementById('end-cnt-gold');
const endStatStars = document.getElementById('end-stat-stars');
const endStatCoins = document.getElementById('end-stat-coins');
const endStatTotal = document.getElementById('end-stat-total');
const endUpgradeHint = document.getElementById('end-upgrade-hint');
const btnGoShop = document.getElementById('btn-go-shop');
const btnNextDayDirect = document.getElementById('btn-next-day-direct');

// Runtime State
const sound = new SoundFX();
let meta = loadMeta();
let shopStats = getShopDerivedStats(meta);
let physics = null;
let state = null;

let aimX = WORLD.width * 0.5;
let dropCooldownTimer = 0;
let settlingTimer = 0;
let sweepTimer = 0;
let isPointerDown = false;
let activePointerId = null;
let lastTime = performance.now();
let elapsedTimeSec = 0;
let toastClearAtSec = -1;
let shockwaveRings = [];
let lastDashboardKey = '';

let viewScale = 1;
let viewOriginX = 0;
let viewOriginY = 0;

function toPxX(wx) { return viewOriginX + wx * viewScale; }
function toPxY(wy) { return viewOriginY + wy * viewScale; }
function toWorldX(px) { return (px - viewOriginX) / viewScale; }
function toWorldY(py) { return (py - viewOriginY) / viewScale; }

function loadMeta() {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return createDefaultMeta();
    return sanitizeMeta(JSON.parse(raw));
  } catch {
    return createDefaultMeta();
  }
}

function saveMeta() {
  try { localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta)); } catch {}
}

function showToast(msg, durationSec = 2.6) {
  statusToast.textContent = msg;
  statusToast.classList.remove('hidden');
  toastClearAtSec = elapsedTimeSec + durationSec;
}

function spawnShockwaveRing(wx, wy, color = '#fde047', maxRadius = 2.2) {
  shockwaveRings.push({ x: wx, y: wy, r: 0.2, maxR: maxRadius, alpha: 0.9, color });
}

function spawnCallout({ variant = 'callout-bronze', badge = '', main = '', sub = '' }) {
  const el = document.createElement('div');
  el.className = `juice-callout ${variant}`;
  if (badge) {
    const b = document.createElement('span');
    b.className = 'juice-callout-badge';
    b.textContent = badge;
    el.appendChild(b);
  }
  const m = document.createElement('span');
  m.className = 'juice-callout-main';
  m.textContent = main;
  el.appendChild(m);
  if (sub) {
    const s = document.createElement('span');
    s.className = 'juice-callout-sub tabular';
    s.textContent = sub;
    el.appendChild(s);
  }
  calloutLayer.appendChild(el);
  setTimeout(() => el.remove(), 1060);
}

function spawnFlyingBoxToRack(startWorldX, startWorldY, slotIndex, colId, labelText) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0) return;
  const col = ORDER_COLUMN_MAP[colId];
  const slotW = WORLD.width / SHELF_COLS;
  const targetWorldX = (slotIndex + 0.5) * slotW;
  const targetWorldY = WORLD.height + WORLD.loadingRackHeight * 0.5;

  const sx = rect.left + toPxX(startWorldX);
  const sy = rect.top + toPxY(startWorldY);
  const ex = rect.left + toPxX(targetWorldX);
  const ey = rect.top + toPxY(targetWorldY);

  const orb = document.createElement('div');
  orb.className = 'flying-box-orb tabular';
  orb.style.width = '28px';
  orb.style.height = '28px';
  orb.style.left = '-14px';
  orb.style.top = '-14px';
  orb.style.backgroundColor = col.boxFill;
  orb.style.borderColor = col.boxBorder;
  orb.textContent = labelText;
  document.body.appendChild(orb);

  const t0 = performance.now();
  const duration = 420;
  function tick(now) {
    const raw = Math.min(1, (now - t0) / duration);
    const ease = raw * raw;
    const x = sx + (ex - sx) * raw;
    const y = sy + (ey - sy) * ease;
    orb.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(1.2 - 0.25 * raw).toFixed(2)})`;
    orb.style.opacity = String(raw < 0.82 ? 1 : Math.max(0, 1 - (raw - 0.82) / 0.18));
    if (raw < 1) requestAnimationFrame(tick);
    else orb.remove();
  }
  requestAnimationFrame(tick);
}

function updateSoundIcons() {
  iconSoundOn.classList.toggle('hidden', sound.isMuted);
  iconSoundOff.classList.toggle('hidden', !sound.isMuted);
}

/* ==========================================================================
   Restaurant Hub
   ========================================================================== */

function getAffordableUpgradeCount() {
  let count = 0;
  for (const up of SHOP_UPGRADES) {
    const cost = getUpgradeNextCost(meta, up.id);
    if (cost !== null && meta.coins >= cost) count += 1;
  }
  return count;
}

function renderRestaurantHub() {
  shopStats = getShopDerivedStats(meta);
  const theme = shopStats.theme;
  const pct = getShopCompletionPercent(meta);

  hubThemeBadge.textContent = theme.name.toUpperCase();
  hubThemeBadge.style.borderColor = theme.badgeColor;
  hubTitle.textContent = `Sảnh Quán • Ngày ${meta.dayNumber}`;
  hubCoins.textContent = meta.coins.toLocaleString('vi-VN');

  shopAwning.style.background = `repeating-linear-gradient(90deg, ${theme.awningPrimary} 0 18px, ${theme.awningSecondary} 18px 36px)`;
  if (meta.upgrades.neon >= 1) {
    shopNeonSign.classList.add('lit');
    shopNeonSign.textContent = `VIP NEON Lv.${meta.upgrades.neon}`;
  } else {
    shopNeonSign.classList.remove('lit');
    shopNeonSign.textContent = 'BIỂN CHƯA LẮP';
  }

  shopCounterLabel.textContent = `Quầy Pha Chế Lv.${meta.upgrades.counter}`;
  shopCounter.classList.toggle('upgraded', meta.upgrades.counter >= 1);
  propBlender.classList.toggle('unlocked', meta.upgrades.blender >= 1);
  propBin.classList.toggle('unlocked', meta.upgrades.bin >= 1);

  shopCompletionText.textContent = `Hoàn thiện quán: ${pct}%`;
  shopBestText.textContent = `Kỷ lục: ${meta.bestDayStars}★ (${meta.bestDayOrders} kiện)`;
  shopCompletionFill.style.width = `${pct}%`;

  upgradesList.innerHTML = '';
  for (const up of SHOP_UPGRADES) {
    const lvl = meta.upgrades[up.id] || 0;
    const nextCost = getUpgradeNextCost(meta, up.id);
    const isMax = nextCost === null;
    const canAfford = !isMax && meta.coins >= nextCost;

    const row = document.createElement('div');
    row.className = 'upgrade-row';

    const info = document.createElement('div');
    info.className = 'upgrade-info';

    const header = document.createElement('div');
    header.className = 'upgrade-header-line';
    const nameEl = document.createElement('span');
    nameEl.className = 'upgrade-name';
    nameEl.textContent = up.name;
    header.appendChild(nameEl);

    const pips = document.createElement('span');
    pips.className = 'upgrade-pips';
    for (let i = 0; i < up.maxLevel; i += 1) {
      const pip = document.createElement('span');
      pip.className = `upgrade-pip${i < lvl ? ' filled' : ''}`;
      pips.appendChild(pip);
    }
    header.appendChild(pips);
    info.appendChild(header);

    const descEl = document.createElement('span');
    descEl.className = 'upgrade-desc';
    descEl.textContent = isMax ? `Đã tối đa: ${up.descByLevel[up.maxLevel - 1]}` : up.descByLevel[lvl];
    info.appendChild(descEl);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `upgrade-buy-btn tabular${isMax ? ' maxed' : (canAfford ? ' affordable' : '')}`;
    btn.textContent = isMax ? 'TỐI ĐA' : `${nextCost.toLocaleString('vi-VN')} Xu`;
    btn.disabled = !canAfford;
    btn.addEventListener('click', () => {
      sound.init();
      const res = buyShopUpgrade(meta, up.id);
      if (!res.ok) return;
      meta = res.meta;
      saveMeta();
      sound.playUpgrade();
      renderRestaurantHub();
    });

    row.appendChild(info);
    row.appendChild(btn);
    upgradesList.appendChild(row);
  }

  btnStartDay.textContent = `Mở Quán — Ngày ${meta.dayNumber}`;
}

function openShopHub() {
  dayEndOverlay.classList.add('hidden');
  renderRestaurantHub();
  shopOverlay.classList.remove('hidden');
}

/* ==========================================================================
   Auto-Sweep 12-Drop Trip Lifecycle
   ========================================================================== */

function startNewDay() {
  sound.init();
  sound.playClick();
  shopStats = getShopDerivedStats(meta);
  state = createDayRunState(meta, Math.random);
  physics = new PhysicsWorld(handleMerge);
  aimX = WORLD.width * 0.5;
  dropCooldownTimer = 0;
  settlingTimer = 0;
  sweepTimer = 0;
  isPointerDown = false;
  activePointerId = null;
  shockwaveRings = [];
  lastDashboardKey = '';

  shopOverlay.classList.add('hidden');
  dayEndOverlay.classList.add('hidden');
  toolBanner.classList.add('hidden');

  renderHUD();
  renderRhythmBar();
  renderOrderDashboard(true);
  renderToolsAndBottomBar();
  showToast(`Chuyến #1: Gom đủ 3 mục tiêu trong ${state.tripTotalDrops} lượt để ăn VÀNG (-4→8% bóng)!`, 3.0);
}

function executeAutoSweep() {
  if (!state || !physics || state.phase !== 'PLAYING') return;

  const evalRes = evaluateTripTargets(state.targetTiers, physics.items);

  // Case 0/3: Empty trip — truck leaves empty, all 12 dropped fruits stay AND balls inflate!
  if (evalRes.matchedCount === 0 || !evalRes.rankSpec) {
    const missedTrip = state.tripNumber;
    const scaleRes = applyTripScaleOutcome(state, 0);
    const pctDelta = Math.round(scaleRes.requestedDelta * 100);
    const scalePct = Math.round(scaleRes.newFruitScale * 100);

    physics.setFruitScale(scaleRes.newFruitScale);
    sound.playInflatePenalty();
    spawnShockwaveRing(WORLD.width * 0.5, physics.floorY * 0.58, '#ef4444', 3.4);
    spawnCallout({
      variant: 'callout-miss',
      badge: `CHUYẾN #${missedTrip} • TRẮNG TAY (PHẠT ×${scaleRes.penaltyStreak})`,
      main: `PHÌNH +${pctDelta}%!`,
      sub: `Cỡ bóng lên ${scalePct}% • 12 quả giữ nguyên`
    });
    startNextCookingTrip(state, shopStats, Math.random);
    showToast(`Trắng tay! Bóng phình lên ${scalePct}% — hãy ăn Bạc (0%) hoặc Vàng để xì hơi!`, 2.8);
    renderHUD();
    renderRhythmBar();
    renderOrderDashboard(true);
    renderToolsAndBottomBar();
    return;
  }

  // Case 1/3 Bronze, 2/3 Silver, 3/3 Gold -> Auto-sweep matched fruits into 1 Crate!
  state.tripPhase = 'SWEEPING';
  sweepTimer = SWEEP_CELEBRATION_SEC;
  state.activeTool = null;
  toolBanner.classList.add('hidden');

  const rankSpec = evalRes.rankSpec;
  const peakBefore = state.peakShelfRows ?? state.completedRows.length;
  const rewardCoins = computeTripRewardCoins(evalRes.matchedCount, peakBefore, shopStats, state.isVipTrip);
  const targetRackSlot = state.activeRow.length;

  const matchedSet = new Set(evalRes.matchedIds);
  let sumX = 0;
  let sumY = 0;
  let hitCount = 0;
  for (const it of physics.items) {
    if (matchedSet.has(it.id)) {
      sumX += it.x;
      sumY += it.y;
      hitCount += 1;
      const vis = getTierVisual(it.tier, meta.upgrades.decor);
      physics.particles.spawn(it.x, it.y, vis.color, 16);
      spawnShockwaveRing(it.x, it.y, rankSpec.accentColor, 1.6);
    }
  }
  const cx = hitCount > 0 ? sumX / hitCount : WORLD.width * 0.5;
  const cy = hitCount > 0 ? sumY / hitCount : physics.floorY - 1.2;

  physics.removeItemsByIds(evalRes.matchedIds);
  physics.suppressOverflowFor(1.1);
  spawnFlyingBoxToRack(cx, cy, targetRackSlot, rankSpec.id, `${evalRes.matchedCount}/3`);

  const boxRecord = {
    colId: rankSpec.id,
    matchCount: evalRes.matchedCount,
    stars: rankSpec.stars,
    coinReward: rewardCoins,
    isVip: state.isVipTrip
  };
  const shelfRes = recordPackedBoxOnShelf(state, boxRecord, shopStats);

  // Apply Scale Tug-of-War physics & feedback
  let scaleNote = '';
  const scalePct = Math.round(shelfRes.newFruitScale * 100);
  if (rankSpec.id === 'bronze') {
    const pctInc = Math.round(shelfRes.requestedDelta * 100);
    physics.setFruitScale(shelfRes.newFruitScale);
    spawnShockwaveRing(WORLD.width * 0.5, physics.floorY * 0.6, '#f97316', 3.1);
    scaleNote = scalePct >= Math.round(MAX_FRUIT_SCALE * 100)
      ? `BÓNG CĂNG TRẦN ${scalePct}%`
      : `PHÌNH +${pctInc}% → ${scalePct}%`;
  } else if (rankSpec.id === 'silver') {
    spawnShockwaveRing(WORLD.width * 0.5, physics.floorY * 0.6, '#9fb4c7', 2.4);
    scaleNote = 'AN TOÀN 0% • NGẮT CHUỖI PHẠT';
  } else if (shelfRes.goldPerk === 'shrink') {
    const pctDec = Math.abs(Math.round(shelfRes.requestedDelta * 100));
    physics.setFruitScale(shelfRes.newFruitScale);
    spawnShockwaveRing(WORLD.width * 0.5, physics.floorY * 0.58, '#facc15', 3.5);
    scaleNote = `THU NHỎ -${pctDec}% → ${scalePct}%`;
  } else if (shelfRes.goldPerk === 'cleanup') {
    const smallIds = selectSmallestFruitIds(physics.items, GOLD_MAX_CLEANUP_COUNT);
    if (smallIds.length > 0) {
      const smallSet = new Set(smallIds);
      for (const it of physics.items) {
        if (smallSet.has(it.id)) {
          const vis = getTierVisual(it.tier, meta.upgrades.decor);
          physics.particles.spawn(it.x, it.y, vis.color, 12);
          spawnShockwaveRing(it.x, it.y, '#4cc38a', 1.1);
        }
      }
      physics.removeItemsByIds(smallIds);
      scaleNote = `DỌN ${smallIds.length} QUẢ NHỎ`;
    } else {
      scaleNote = `BÓNG TỐI ƯU ${scalePct}%`;
    }
  }

  if (shelfRes.rowCompleted) {
    physics.setCompletedShelfRows(shelfRes.activeFloorRows);
    physics.triggerHitstop(0.06);
    sound.playShelfLift();
    const rowStars = shelfRes.lockedRow.reduce((s, b) => s + b.stars, 0);
    const nextMult = getShelfCoinMultiplier(shelfRes.completedRowNumber);
    const nextWin = getSpawnWindow(shelfRes.completedRowNumber);
    const prevWin = getSpawnWindow(shelfRes.completedRowNumber - 1);
    const nextDrops = getDropsPerTrip(shelfRes.completedRowNumber);
    const prevDrops = getDropsPerTrip(shelfRes.completedRowNumber - 1);
    const milestoneBits = [];
    if (nextWin.minTier > prevWin.minTier) milestoneBits.push(`Vòi lên Lv${nextWin.minTier}–${nextWin.maxTier}`);
    if (nextDrops < prevDrops) milestoneBits.push(`Siêu tốc ${nextDrops} lượt`);
    if (shelfRes.floorCapped) milestoneBits.push(`Trần sàn ${MAX_PHYSICAL_SHELF_ROWS}`);
    const extraTag = milestoneBits.length > 0 ? ` • ${milestoneBits.join(' · ')}` : '';
    spawnCallout({
      variant: 'callout-lift',
      badge: `KIỆN ${rankSpec.rankName} • KHÓA TẦNG ${shelfRes.completedRowNumber} (${rowStars}★)`,
      main: shelfRes.floorCapped ? `LÃI ×${nextMult}!` : `DÂNG SÀN ×${nextMult}!`,
      sub: `+${(rewardCoins + shelfRes.rowBonus).toLocaleString('vi-VN')} Xu${scaleNote ? ` • ${scaleNote}` : ''}`
    });
    showToast(`Khóa Tầng ${shelfRes.completedRowNumber}! Lãi ×${nextMult}${extraTag}${scaleNote ? ` • ${scaleNote}` : ''}`, 3.4);
  } else {
    physics.triggerHitstop(rankSpec.id === 'gold' ? 0.055 : 0.03);
    physics.addTrauma(rankSpec.id === 'gold' ? 0.42 : (rankSpec.id === 'bronze' ? 0.3 : 0.2));
    if (shelfRes.goldPerk === 'shrink') sound.playGoldShrink();
    else if (rankSpec.id === 'bronze') sound.playInflatePenalty();
    else sound.playTruckArrive();

    const streakTag = rankSpec.id === 'gold' && shelfRes.goldStreak >= 2
      ? ` • CHUỖI VÀNG ×${shelfRes.goldStreak}`
      : (rankSpec.id === 'bronze' && shelfRes.penaltyStreak >= 2 ? ` • PHẠT ×${shelfRes.penaltyStreak}` : '');

    spawnCallout({
      variant: `callout-${rankSpec.id}`,
      badge: `${scaleNote}${streakTag}`,
      main: rankSpec.id === 'gold' ? 'KIỆN VÀNG!' : `KIỆN ${rankSpec.rankName}!`,
      sub: `+${rewardCoins.toLocaleString('vi-VN')} Xu • +${rankSpec.stars}★`
    });
    if (rankSpec.id === 'bronze') {
      showToast(`Đạt Đồng (${scaleNote}) — ăn Bạc để ngắt chuỗi hoặc Vàng để xì hơi bóng!`, 2.8);
    } else if (rankSpec.id === 'gold') {
      showToast(`Vàng 3/3! ${scaleNote}${streakTag}`, 2.6);
    }
  }

  renderHUD();
  renderRhythmBar();
  renderOrderDashboard(true);
  renderToolsAndBottomBar();
}

function handleMerge(itemA, itemB, newTier, midX, midY) {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  physics.removeItemsByIds([itemA.id, itemB.id]);

  if (state.tripPhase === 'SETTLING') {
    settlingTimer = Math.max(settlingTimer, 0.45);
  }

  if (newTier >= CHAINS.fruit.maxTier) {
    const peakRows = state.peakShelfRows ?? state.completedRows.length;
    const jackpotCoins = computeWatermelonJackpotCoins(peakRows, shopStats);
    state.dayCoins += jackpotCoins;
    state.dayStars += WATERMELON_JACKPOT_STARS;
    const dropRes = applyWatermelonFloorDrop(state);

    sound.playJackpot();
    physics.triggerHitstop(0.065);
    physics.addTrauma(0.6);
    physics.particles.spawn(midX, midY, '#219653', 28);
    physics.particles.spawn(midX, midY, '#facc15', 20);
    spawnShockwaveRing(midX, midY, '#facc15', 3.4);
    if (dropRes.floorLowered) {
      physics.setCompletedShelfRows(dropRes.newFloorRows);
      spawnShockwaveRing(WORLD.width * 0.5, physics.floorY, '#4cc38a', 3.6);
    }
    spawnCallout({
      variant: 'callout-jackpot',
      badge: `DƯA HẤU LV.11 • +${WATERMELON_JACKPOT_STARS}★${dropRes.floorLowered ? ' • HẠ 1 TẦNG SÀN!' : ''}`,
      main: dropRes.floorLowered ? 'JACKPOT · HẠ SÀN!' : 'JACKPOT!',
      sub: `+${jackpotCoins.toLocaleString('vi-VN')} Xu`
    });
    showToast(
      dropRes.floorLowered
        ? `DƯA HẤU JACKPOT! +${WATERMELON_JACKPOT_STARS}★ & +${jackpotCoins.toLocaleString('vi-VN')} Xu • HẠ 1 TẦNG SÀN (còn tầng ${dropRes.newFloorRows})!`
        : `DƯA HẤU JACKPOT! +${WATERMELON_JACKPOT_STARS}★ & +${jackpotCoins.toLocaleString('vi-VN')} Xu!`,
      3.5
    );
    renderHUD();
    renderOrderDashboard(true);
    return;
  }

  const created = physics.spawnItem({
    chainId: 'fruit',
    tier: newTier,
    x: midX,
    y: midY,
    hasEnteredBucket: true
  });

  if (newTier > state.maxTierReached) state.maxTierReached = newTier;
  const vis = getTierVisual(newTier, meta.upgrades.decor);
  physics.particles.spawn(created.x, created.y, vis.color, newTier >= 6 ? 16 : 10);
  sound.playMerge(newTier);

  if (newTier >= 9) {
    physics.triggerHitstop(0.04);
    physics.addTrauma(0.3);
  } else if (newTier >= 6) {
    physics.triggerHitstop(0.025);
    physics.addTrauma(0.15);
  }

  renderOrderDashboard(true);
}

function handleDayEnd() {
  if (!state || state.phase !== 'PLAYING') return;
  state.phase = 'DAY_ENDED';
  state.activeTool = null;
  toolBanner.classList.add('hidden');
  sound.playLose();

  const finishedDay = meta.dayNumber;
  meta.coins += state.dayCoins;
  meta.dayNumber += 1;
  meta.totalOrdersPacked += state.totalOrdersPacked;
  meta.totalWatermelons += state.watermelonsMade;
  const isNewStarRecord = state.dayStars > meta.bestDayStars;
  if (state.dayStars > meta.bestDayStars) meta.bestDayStars = state.dayStars;
  if (state.totalOrdersPacked > meta.bestDayOrders) meta.bestDayOrders = state.totalOrdersPacked;
  if (state.dayCoins > meta.bestDayCoins) meta.bestDayCoins = state.dayCoins;
  saveMeta();

  endBadge.textContent = isNewStarRecord
    ? `NGÀY ${finishedDay} • KỶ LỤC SAO MỚI!`
    : `HẾT CA NGÀY ${finishedDay} • TRÀN QUẦY`;
  endTitle.textContent = `Tổng Kết Ngày ${finishedDay}`;
  const peakRows = state.peakShelfRows ?? state.completedRows.length;
  endDesc.textContent = `Qua ${state.tripNumber} chuyến xe • Đỉnh Tầng ${peakRows} (${state.totalOrdersPacked} kiện${state.watermelonsMade > 0 ? ` • ${state.watermelonsMade} Dưa hấu` : ''}). Toàn bộ Xu đã cất vào két!`;

  endCntBronze.textContent = `${state.countsByRank.bronze} Đồng`;
  endCntSilver.textContent = `${state.countsByRank.silver} Bạc`;
  endCntGold.textContent = `${state.countsByRank.gold} Vàng`;

  endStatStars.textContent = `${state.totalOrdersPacked} kiện · ${state.dayStars}★`;
  endStatCoins.textContent = `+${state.dayCoins.toLocaleString('vi-VN')}`;
  endStatTotal.textContent = meta.coins.toLocaleString('vi-VN');

  const affordable = getAffordableUpgradeCount();
  if (affordable > 0) {
    endUpgradeHint.textContent = `Bạn đã đủ Xu nâng cấp ${affordable} hạng mục trong Quán Ăn!`;
    endUpgradeHint.classList.remove('hidden');
  } else {
    endUpgradeHint.classList.add('hidden');
  }

  renderHUD();
  dayEndOverlay.classList.remove('hidden');
}

function attemptDrop() {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  if (state.tripPhase !== 'COOKING') return;
  if (state.activeTool === 'remove') return;
  if (dropCooldownTimer > 0) return;
  if (state.dropsLeftInTrip <= 0) return;

  const curTier = state.currentFruitTier;
  const vis = getTierVisual(curTier, meta.upgrades.decor);
  const scaledR = vis.radius * physics.targetFruitScale;
  const clampedX = Math.max(scaledR, Math.min(WORLD.width - scaledR, aimX));

  physics.spawnItem({
    chainId: 'fruit',
    tier: curTier,
    x: clampedX,
    y: WORLD.spawnY,
    hasEnteredBucket: false
  });

  if (curTier > state.maxTierReached) state.maxTierReached = curTier;
  dropCooldownTimer = DROP_COOLDOWN;
  state.dropsLeftInTrip -= 1;

  sound.playDrop();
  if (state.dropsLeftInTrip > 0 && state.dropsLeftInTrip <= 3) {
    sound.playCountdownTick(state.dropsLeftInTrip);
  }

  state.currentFruitTier = state.nextFruitTier;
  state.nextFruitTier = rollSpawnTier(Math.random, state.peakShelfRows ?? state.completedRows.length);

  if (state.dropsLeftInTrip <= 0) {
    state.tripPhase = 'SETTLING';
    settlingTimer = SETTLING_DURATION_SEC;
  }

  renderRhythmBar();
  renderOrderDashboard(true);
  renderToolsAndBottomBar();
}

/* ==========================================================================
   Hard-Capped Tools
   ========================================================================== */

function useShakeTool() {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  sound.init();
  if (shopStats.maxShakePerDay <= 0) {
    showToast('Nâng cấp "Máy Xay Siêu Tốc" ở Quán để mở Tool Lắc Quầy!', 2.4);
    return;
  }
  if (state.toolsLeft.shake <= 0) {
    showToast('Đã dùng hết 1 lượt Lắc Quầy hôm nay!', 2.2);
    return;
  }
  state.activeTool = null;
  toolBanner.classList.add('hidden');
  state.toolsLeft.shake -= 1;
  physics.shakeBucket(4.4);
  physics.suppressOverflowFor(0.8);
  sound.playClick();
  showToast('Lắc quầy! (Còn 0/1 lượt hôm nay)', 2.0);
  renderToolsAndBottomBar();
}

function toggleRemoveTool() {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  sound.init();
  if (shopStats.maxRemovePerDay <= 0) {
    showToast('Nâng cấp "Kệ Dọn Quầy" ở Quán để mở Tool Xóa 1 Quả!', 2.4);
    return;
  }
  if (state.toolsLeft.remove <= 0) {
    showToast('Đã dùng hết 1 lượt Xóa Quả hôm nay!', 2.2);
    return;
  }
  state.activeTool = state.activeTool === 'remove' ? null : 'remove';
  toolBanner.classList.toggle('hidden', state.activeTool !== 'remove');
  sound.playClick();
  renderToolsAndBottomBar();
}

function tryUseRemoveAt(wx, wy) {
  if (!state || !physics || state.activeTool !== 'remove') return false;
  const target = physics.findFruitAt(wx, wy);
  if (!target) return false;
  const vis = getTierVisual(target.tier, meta.upgrades.decor);
  physics.particles.spawn(target.x, target.y, vis.color, 16);
  physics.removeItemsByIds([target.id]);
  physics.suppressOverflowFor(0.5);
  state.toolsLeft.remove -= 1;
  state.activeTool = null;
  toolBanner.classList.add('hidden');
  sound.playClick();
  showToast(`Đã xóa ${vis.name} Lv.${target.tier}!`, 2.0);
  renderOrderDashboard(true);
  renderToolsAndBottomBar();
  return true;
}

/* ==========================================================================
   HUD, Live Forecast Dashboard & Rhythm Bar
   ========================================================================== */

function renderHUD() {
  if (!state) return;
  const theme = shopStats.theme;
  const peakRows = state.peakShelfRows ?? state.completedRows.length;
  const shelfMult = getShelfCoinMultiplier(peakRows);
  const scalePct = Math.round((state.fruitScale ?? 1.0) * 100);
  const spawnWin = getSpawnWindow(peakRows);

  shopDayLabel.textContent = `Ngày ${state.dayNumber}`;
  shopDayLabel.style.backgroundColor = theme.badgeColor;
  themeWatermark.textContent = `v0.5.3 · VÒI LV${spawnWin.minTier}–${spawnWin.maxTier} · ${theme.shortName.toUpperCase()}`;

  statDayStars.textContent = `${state.dayStars}★`;
  statShelfMult.textContent = `Sàn ×${shelfMult.toFixed(1)}`;
  statShelfMult.classList.toggle('boosted', peakRows > 0);
  statDayCoins.textContent = `+${state.dayCoins.toLocaleString('vi-VN')}`;
  statTotalCoins.textContent = (meta.coins + (state.phase === 'PLAYING' ? state.dayCoins : 0)).toLocaleString('vi-VN');

  const isInflated = scalePct > 100 || state.penaltyStreak > 0;
  const isGoldForm = state.goldStreak > 0 || scalePct < 100;
  const isSilverCalm = !isInflated && !isGoldForm && state.lastTripRank === 'silver';

  fruitScaleBadge.classList.toggle('inflated', isInflated);
  fruitScaleBadge.classList.toggle('shrunk', !isInflated && isGoldForm);
  fruitScaleBadge.classList.toggle('silver-calm', isSilverCalm);

  if (state.penaltyStreak > 0) {
    fruitScaleBadge.textContent = `Bóng: ${scalePct}% ▲ Phạt ×${state.penaltyStreak}`;
  } else if (state.goldStreak > 0) {
    fruitScaleBadge.textContent = `Bóng: ${scalePct}% ✦ Vàng ×${state.goldStreak}`;
  } else if (isSilverCalm) {
    fruitScaleBadge.textContent = `Bóng: ${scalePct}% · Bạc`;
  } else {
    fruitScaleBadge.textContent = `Bóng: ${scalePct}%`;
  }
}

function renderRhythmBar() {
  if (!state) return;
  const totalDrops = state.tripTotalDrops || DROPS_PER_TRIP;
  const isOvertime = totalDrops < DROPS_PER_TRIP;
  const isSweeping = state.tripPhase === 'SWEEPING';
  const isSettling = state.tripPhase === 'SETTLING';
  const isUrgent = state.tripPhase === 'COOKING' && state.dropsLeftInTrip <= 3;

  rhythmBar.classList.toggle('overtime', isOvertime && !isUrgent && !isSweeping);
  rhythmBar.classList.toggle('urgent', isUrgent);
  rhythmBar.classList.toggle('sweeping', isSweeping);
  canvasWrapper.classList.toggle('sweeping-active', isSweeping);

  const speedTag = isOvertime ? `⚡ SIÊU TỐC (${totalDrops}) • ` : '';
  if (isSweeping) {
    rhythmTitle.textContent = `XE ĐANG TỰ ĐỘNG HÚT HÀNG — CHUYẾN #${state.tripNumber}!`;
  } else if (isSettling) {
    rhythmTitle.textContent = `Chuyến #${state.tripNumber} • Chờ chuỗi gộp xong để hút hàng...`;
  } else if (isUrgent) {
    rhythmTitle.textContent = `${speedTag}SẮP HÚT HÀNG! Còn ${state.dropsLeftInTrip} lượt cuối!`;
  } else {
    rhythmTitle.textContent = `${speedTag}Chuyến #${state.tripNumber} • Xe hút sau ${state.dropsLeftInTrip} lượt`;
  }

  rhythmPips.innerHTML = '';
  for (let i = 0; i < totalDrops; i += 1) {
    const pip = document.createElement('span');
    pip.className = `rhythm-pip${i < state.dropsLeftInTrip ? ' remaining' : ''}`;
    rhythmPips.appendChild(pip);
  }
}

function renderOrderDashboard(force = true) {
  if (!state || !physics) return;

  const evalRes = evaluateTripTargets(state.targetTiers, physics.items);
  const rowsDone = state.peakShelfRows ?? state.completedRows.length;
  const isShrinkMaxed = (state.fruitScale ?? 1.0) <= MIN_FRUIT_SCALE + 1e-6;

  // Highlight matched fruits on canvas (gold when 3/3 ready, green otherwise)
  const matchedSet = new Set(evalRes.matchedIds);
  const hlColor = evalRes.matchedCount === 3 ? '#f5c451' : '#4cc38a';
  for (const it of physics.items) {
    it.highlightColor = matchedSet.has(it.id) ? hlColor : null;
  }

  const key = `${state.tripNumber}|${state.tripPhase}|${state.isVipTrip ? 1 : 0}|${rowsDone}|${state.activeFloorRows}|${state.activeRow.length}|${state.fruitScale}|${state.penaltyStreak}|${state.goldStreak}|${state.lastTripRank}|${meta.upgrades.decor}|${state.targetTiers.join(',')}|${evalRes.flags.map(Number).join('')}`;
  if (!force && key === lastDashboardKey) return;
  lastDashboardKey = key;

  // Update Live Rank Forecast Bar with real streak deltas!
  orderBar.classList.remove('rank-bronze', 'rank-silver', 'rank-gold');
  if (evalRes.rankSpec) orderBar.classList.add(`rank-${evalRes.rankSpec.id}`);

  const cBronze = computeTripRewardCoins(1, rowsDone, shopStats, state.isVipTrip);
  const cSilver = computeTripRewardCoins(2, rowsDone, shopStats, state.isVipTrip);
  const cGold = computeTripRewardCoins(3, rowsDone, shopStats, state.isVipTrip);

  const nextBronzePct = Math.round(previewTripScaleDelta(1, state.penaltyStreak, state.goldStreak) * 100);
  const nextGoldPct = Math.abs(Math.round(previewTripScaleDelta(3, state.penaltyStreak, state.goldStreak) * 100));

  forecastBronze.textContent = `1/3 ĐỒNG +${cBronze} (+${nextBronzePct}%▲)`;
  forecastSilver.textContent = `2/3 BẠC +${cSilver} (0%)`;
  forecastGold.textContent = isShrinkMaxed
    ? `3/3 VÀNG +${cGold} ✦Dọn 2`
    : `3/3 VÀNG +${cGold} (-${nextGoldPct}%✦)`;

  forecastBronze.classList.toggle('warning-streak', state.penaltyStreak >= 1);
  forecastBronze.classList.toggle('active', evalRes.matchedCount === 1);
  forecastSilver.classList.toggle('active', evalRes.matchedCount === 2);
  forecastGold.classList.toggle('active', evalRes.matchedCount === 3);
  vipTripTag.classList.toggle('hidden', !state.isVipTrip);

  // Render 3 Target Slot Cards
  orderTargetsEl.innerHTML = '';
  state.targetTiers.forEach((tier, idx) => {
    const vis = getTierVisual(tier, meta.upgrades.decor);
    const isHit = evalRes.flags[idx];

    const card = document.createElement('div');
    card.className = `target-slot-card${isHit ? ' matched' : ''}`;

    const main = document.createElement('div');
    main.className = 'target-main';

    const orb = document.createElement('span');
    orb.className = 'col-fruit-orb tabular';
    orb.style.backgroundColor = vis.color;
    orb.style.borderColor = vis.accent;
    orb.textContent = vis.code;

    const txt = document.createElement('div');
    txt.className = 'col-target-text';
    const nameEl = document.createElement('span');
    nameEl.className = 'col-fruit-name';
    nameEl.textContent = vis.name;
    const lvEl = document.createElement('span');
    lvEl.className = 'col-fruit-lv tabular';
    lvEl.textContent = `Đúng Lv.${tier}`;
    txt.appendChild(nameEl);
    txt.appendChild(lvEl);

    main.appendChild(orb);
    main.appendChild(txt);
    card.appendChild(main);

    const status = document.createElement('div');
    status.className = 'target-status-pill';
    status.textContent = isHit ? '✓ ĐÃ CÓ — SẼ HÚT' : `Cần Lv.${tier}`;
    card.appendChild(status);

    orderTargetsEl.appendChild(card);
  });

  // Update Bottom Rack Progress Card
  const rackUsed = state.activeRow.length;
  rackProgressCard.classList.toggle('warning', rackUsed === SHELF_COLS - 1);
  const nextMult = getShelfCoinMultiplier(rowsDone + 1);
  rackProgressSub.textContent = rackUsed === SHELF_COLS - 1
    ? `SẮP DÂNG → ×${nextMult} XU!`
    : `Tầng ${rowsDone + 1} (Đầy → ×${nextMult})`;
  rackProgressTitle.textContent = `${rackUsed} / ${SHELF_COLS} kiện`;
  rackProgressFill.style.width = `${Math.round((rackUsed / SHELF_COLS) * 100)}%`;
}

function renderToolsAndBottomBar() {
  if (!state) return;
  const shakeUnlocked = shopStats.maxShakePerDay > 0;
  btnToolShake.classList.toggle('locked', !shakeUnlocked);
  btnToolShake.classList.toggle('depleted', shakeUnlocked && state.toolsLeft.shake <= 0);
  badgeToolShake.textContent = shakeUnlocked ? String(state.toolsLeft.shake) : '🔒';

  const remUnlocked = shopStats.maxRemovePerDay > 0;
  btnToolRemove.classList.toggle('locked', !remUnlocked);
  btnToolRemove.classList.toggle('depleted', remUnlocked && state.toolsLeft.remove <= 0);
  btnToolRemove.classList.toggle('active', state.activeTool === 'remove');
  badgeToolRemove.textContent = remUnlocked ? String(state.toolsLeft.remove) : '🔒';

  const nextVis = getTierVisual(state.nextFruitTier, meta.upgrades.decor);
  nextPreviewShape.style.backgroundColor = nextVis.color;
  nextPreviewShape.style.borderColor = nextVis.accent;
  nextPreviewShape.textContent = nextVis.code;
  nextPreviewName.textContent = nextVis.name;
}

/* ==========================================================================
   Canvas Rendering
   ========================================================================== */

function resizeCanvas() {
  const rect = canvasWrapper.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const padX = 14;
  const padTop = 8;
  const padBottom = 8;
  const availW = Math.max(60, rect.width - padX * 2);
  const availH = Math.max(80, rect.height - padTop - padBottom);
  viewScale = Math.min(availW / WORLD.width, availH / TOTAL_WORLD_VISUAL_H);
  viewOriginX = (rect.width - WORLD.width * viewScale) * 0.5;
  viewOriginY = padTop + (availH - TOTAL_WORLD_VISUAL_H * viewScale) * 0.5;
}

function drawShelfBox(x, y, w, h, box, isLocked = true) {
  const col = ORDER_COLUMN_MAP[box.colId];
  const pad = 2.5;
  const rx = x + pad;
  const ry = y + pad;
  const rw = Math.max(8, w - pad * 2);
  const rh = Math.max(8, h - pad * 2);

  ctx.save();
  ctx.fillStyle = col.boxFill;
  ctx.strokeStyle = box.isVip ? '#fef08a' : col.boxBorder;
  ctx.lineWidth = box.isVip ? 2 : 1.3;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(rx + 2, ry + rh * 0.16, rw - 4, Math.max(2, rh * 0.16));

  ctx.fillStyle = '#161513';
  ctx.font = `900 ${Math.max(9, Math.round(rh * 0.42))}px ${UI_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${box.matchCount}/3·${box.stars}★`, rx + rw * 0.5, ry + rh * 0.62);
  if (!isLocked) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
  }
  ctx.restore();
}

function drawWarehouseShelves() {
  const bx = toPxX(0);
  const bw = WORLD.width * viewScale;
  const slotW = bw / SHELF_COLS;

  const visibleCount = Math.min(state.activeFloorRows ?? state.completedRows.length, state.completedRows.length);
  if (visibleCount > 0) {
    const visibleRows = state.completedRows.slice(-visibleCount);
    const floorPx = toPxY(physics.floorY);
    const bottomPx = toPxY(WORLD.height);
    const totalStackH = Math.max(0, bottomPx - floorPx);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx, floorPx, bw, totalStackH, [0, 0, 8, 8]);
    ctx.clip();
    ctx.fillStyle = '#12100e';
    ctx.fillRect(bx, floorPx, bw, totalStackH);

    for (let r = 0; r < visibleCount; r += 1) {
      const row = visibleRows[r];
      const rowTopWorld = physics.floorY + (visibleCount - 1 - r) * SHELF_ROW_HEIGHT;
      const ry = toPxY(rowTopWorld);
      const rh = SHELF_ROW_HEIGHT * viewScale;
      for (let c = 0; c < row.length; c += 1) {
        drawShelfBox(bx + c * slotW, ry, slotW, rh, row[c], true);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(bx, ry, bw, 1.5);
    }
    ctx.restore();

    ctx.save();
    const beamGrad = ctx.createLinearGradient(bx, floorPx - 3, bx, floorPx + 4);
    beamGrad.addColorStop(0, '#f5c451');
    beamGrad.addColorStop(0.5, '#b4823a');
    beamGrad.addColorStop(1, '#4a3519');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(bx + 1, floorPx - 2.5, bw - 2, 5);
    ctx.restore();
  }

  const rackY = toPxY(WORLD.height) + 4;
  const rackH = WORLD.loadingRackHeight * viewScale - 4;
  const isAlmostFull = state.activeRow.length === SHELF_COLS - 1;

  ctx.save();
  ctx.fillStyle = isAlmostFull ? 'rgba(245, 158, 11, 0.14)' : '#1a1714';
  ctx.strokeStyle = isAlmostFull ? '#fbbf24' : '#3a332b';
  ctx.lineWidth = isAlmostFull ? 2 : 1.5;
  ctx.beginPath();
  ctx.roundRect(bx, rackY, bw, rackH, 8);
  ctx.fill();
  ctx.stroke();

  for (let c = 0; c < SHELF_COLS; c += 1) {
    const sx = bx + c * slotW;
    const box = state.activeRow[c];
    if (box) {
      drawShelfBox(sx, rackY, slotW, rackH, box, false);
    } else {
      const isLastWarningSlot = isAlmostFull && c === SHELF_COLS - 1;
      ctx.strokeStyle = isLastWarningSlot
        ? `rgba(251, 191, 36, ${0.55 + 0.4 * Math.sin(elapsedTimeSec * 7)})`
        : 'rgba(255, 255, 255, 0.11)';
      ctx.lineWidth = isLastWarningSlot ? 1.8 : 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.roundRect(sx + 3, rackY + 3, slotW - 6, rackH - 6, 5);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = isLastWarningSlot ? '#fde047' : 'rgba(255,255,255,0.22)';
      ctx.font = `800 ${Math.max(8, Math.round(rackH * 0.34))}px ${UI_FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isLastWarningSlot ? '▲' : `${c + 1}`, sx + slotW * 0.5, rackY + rackH * 0.52);
    }
  }
  ctx.restore();
}

function getVisualStreakMode() {
  if (!state) return 'normal';
  if (state.goldStreak >= 1) return 'gold';
  if (state.penaltyStreak >= 1) return 'penalty';
  if (state.lastTripRank === 'silver') return 'silver';
  return 'normal';
}

function drawStreakOverlayOnBall(r, mode, seed = 0) {
  if (mode === 'gold') {
    const strength = Math.min(3, state?.goldStreak || 1);
    // Warm golden aura rim
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.6 + strength * 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle golden top sheen
    ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.36, r * 0.56, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting 4-point star glints (more glints at higher goldStreak)
    const glintCount = strength >= 2 ? 2 : 1;
    for (let g = 0; g < glintCount; g += 1) {
      const ang = elapsedTimeSec * (1.7 + g * 0.6) + seed * 1.9 + g * Math.PI;
      const gx = Math.cos(ang) * (r * 0.72);
      const gy = Math.sin(ang) * (r * 0.72);
      const gs = Math.max(2.6, r * (0.18 + strength * 0.03));
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(gx, gy - gs);
      ctx.lineTo(gx + gs * 0.32, gy - gs * 0.32);
      ctx.lineTo(gx + gs, gy);
      ctx.lineTo(gx + gs * 0.32, gy + gs * 0.32);
      ctx.lineTo(gx, gy + gs);
      ctx.lineTo(gx - gs * 0.32, gy + gs * 0.32);
      ctx.lineTo(gx - gs, gy);
      ctx.lineTo(gx - gs * 0.32, gy - gs * 0.32);
      ctx.closePath();
      ctx.fill();
    }
  } else if (mode === 'silver') {
    // Cool metallic diagonal silver sheen across the ball
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.clip();
    const sweep = ((elapsedTimeSec * 0.45 + seed * 0.37) % 2.4) - 1.2;
    ctx.rotate(-0.55);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.fillRect(sweep * r * 1.6 - r * 0.22, -r * 1.3, r * 0.44, r * 2.6);
    ctx.restore();

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.8)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mode === 'penalty') {
    const heat = Math.min(3, state?.penaltyStreak || 1);
    const pulse = 0.5 + 0.5 * Math.sin(elapsedTimeSec * (5.5 + heat * 1.6) + seed);
    // Warm crimson-orange over-pressure tint inside rim
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 2.0 + heat * 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.stroke();

    // Dashed outer pressure-stress arcs (signals inflated/swollen state!)
    ctx.save();
    ctx.setLineDash([Math.max(3, r * 0.32), Math.max(3, r * 0.28)]);
    ctx.strokeStyle = `rgba(239, 68, 68, ${0.42 + pulse * 0.42})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r - 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFruit(item) {
  const vis = getTierVisual(item.tier, meta.upgrades.decor);
  const px = toPxX(item.x);
  const py = toPxY(item.y);
  const r = item.radius * viewScale;
  const streakMode = getVisualStreakMode();
  const breath = (streakMode === 'penalty' && (state?.penaltyStreak || 0) >= 2)
    ? 1 + 0.022 * Math.sin(elapsedTimeSec * 7.5 + item.spawnSeq)
    : 1;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(item.angle);
  ctx.scale(item.scaleX * breath, item.scaleY * breath);

  if (item.highlightColor) {
    ctx.strokeStyle = item.highlightColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, vis.accent);
  grad.addColorStop(0.28, vis.color);
  grad.addColorStop(1, vis.color);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = item.isOverflowingItem
    ? '#ef4444'
    : (item.tier >= 9 ? '#fde047' : 'rgba(255,255,255,0.28)');
  ctx.lineWidth = item.isOverflowingItem ? 3 : (item.tier >= 9 ? 2.5 : 1.5);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.32, Math.max(2, r * 0.18), 0, Math.PI * 2);
  ctx.fill();

  // Keep streak shimmer/pressure graphics upright and readable
  ctx.rotate(-item.angle);
  drawStreakOverlayOnBall(r, streakMode, item.spawnSeq);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(10, Math.round(r * 0.72))}px ${UI_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 4;
  ctx.fillText(vis.code, 0, 1);

  if (item.flashTimer > 0) {
    ctx.shadowBlur = 0;
    ctx.globalAlpha = Math.min(0.6, item.flashTimer * 3);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawScene() {
  const rect = canvasWrapper.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  if (!physics || !state) return;

  const theme = shopStats.theme;
  const shake = physics.getShakeOffset();

  ctx.save();
  ctx.translate(shake.x * viewScale, shake.y * viewScale);

  const bx = toPxX(0);
  const by = toPxY(0);
  const bw = WORLD.width * viewScale;
  const bh = WORLD.height * viewScale;

  ctx.fillStyle = theme.bucketBg;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();

  const lineY = toPxY(WORLD.overflowY);
  const grace = getOverflowGraceSeconds(state.completedRows.length);
  const dangerRatio = Math.min(1, physics.overflowElapsed / grace);

  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = dangerRatio > 0 ? `rgba(239, 68, 68, ${0.55 + dangerRatio * 0.45})` : 'rgba(229, 72, 77, 0.38)';
  ctx.lineWidth = dangerRatio > 0 ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(bx + 4, lineY);
  ctx.lineTo(bx + bw - 4, lineY);
  ctx.stroke();
  ctx.restore();

  if (dangerRatio > 0.02) {
    const leftSec = Math.max(0, grace - physics.overflowElapsed);
    ctx.fillStyle = 'rgba(229, 72, 77, 0.92)';
    const pillW = 112;
    ctx.beginPath();
    ctx.roundRect(bx + bw * 0.5 - pillW * 0.5, lineY - 21, pillW, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 10px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TRÀN QUẦY ${leftSec.toFixed(1)}s`, bx + bw * 0.5, lineY - 12);
  }

  // Aim guide & preview fruit during COOKING phase
  if (state.phase === 'PLAYING' && state.tripPhase === 'COOKING' && state.activeTool !== 'remove') {
    const curVis = getTierVisual(state.currentFruitTier, meta.upgrades.decor);
    const scaledWorldR = curVis.radius * physics.fruitScale;
    const clampedX = Math.max(scaledWorldR, Math.min(WORLD.width - scaledWorldR, aimX));
    const px = toPxX(clampedX);
    const py = toPxY(WORLD.spawnY);
    const r = scaledWorldR * viewScale;

    ctx.save();
    ctx.strokeStyle = 'rgba(239, 233, 222, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(px, py + r);
    ctx.lineTo(px, toPxY(physics.floorY));
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = dropCooldownTimer > 0 ? 0.45 : 0.95;
    ctx.fillStyle = curVis.color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawStreakOverlayOnBall(r, getVisualStreakMode(), 0);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.max(10, Math.round(r * 0.72))}px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(curVis.code, 0, 1);
    ctx.restore();
  }

  // Subtle bucket mood tint reflecting active streak aura
  const mode = getVisualStreakMode();
  if (mode === 'penalty' || state.fruitScale > 1.01) {
    const heatAlpha = Math.min(0.18, 0.06 + Math.max(0, state.fruitScale - 1.0) * 0.6);
    ctx.save();
    ctx.strokeStyle = `rgba(239, 68, 68, ${heatAlpha + 0.16})`;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(bx + 4, by + 4, bw - 8, bh - 8, 10);
    ctx.stroke();
    ctx.restore();
  } else if (mode === 'gold') {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 196, 81, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 10);
    ctx.stroke();
    ctx.restore();
  } else if (mode === 'silver') {
    ctx.save();
    ctx.strokeStyle = 'rgba(159, 180, 199, 0.18)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 10);
    ctx.stroke();
    ctx.restore();
  }

  drawWarehouseShelves();

  for (const item of physics.items) {
    if (item.isMerging) continue;
    drawFruit(item);
  }

  for (let i = shockwaveRings.length - 1; i >= 0; i -= 1) {
    const ring = shockwaveRings[i];
    ctx.save();
    ctx.globalAlpha = ring.alpha;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(toPxX(ring.x), toPxY(ring.y), ring.r * viewScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  physics.particles.draw(ctx, toPxX, toPxY, viewScale);

  ctx.strokeStyle = dangerRatio > 0
    ? '#ef4444'
    : (state.tripPhase === 'SWEEPING' ? '#f5c451' : theme.bucketBorder);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.stroke();

  ctx.restore();
}

/* ==========================================================================
   Main Loop & Single-Drop Controls (Zero Hold Auto-Drop)
   ========================================================================== */

function gameLoop(now) {
  const dt = Math.min(MAX_DELTA, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  elapsedTimeSec += dt;

  if (toastClearAtSec > 0 && elapsedTimeSec >= toastClearAtSec) {
    statusToast.classList.add('hidden');
    toastClearAtSec = -1;
  }

  if (state && physics && state.phase === 'PLAYING' && shopOverlay.classList.contains('hidden')) {
    if (dropCooldownTimer > 0) dropCooldownTimer = Math.max(0, dropCooldownTimer - dt);

    const checkOverflow = state.tripPhase !== 'SWEEPING';
    const grace = getOverflowGraceSeconds(state.peakShelfRows ?? state.completedRows.length);
    const stepRes = physics.step(dt, checkOverflow, grace);

    if (stepRes.overflowTriggered) {
      handleDayEnd();
    } else {
      if (state.tripPhase === 'SETTLING') {
        settlingTimer -= dt;
        if (settlingTimer <= 0) {
          executeAutoSweep();
        }
      } else if (state.tripPhase === 'SWEEPING') {
        sweepTimer -= dt;
        if (sweepTimer <= 0) {
          startNextCookingTrip(state, shopStats, Math.random);
          renderHUD();
          renderRhythmBar();
          renderOrderDashboard(true);
          renderToolsAndBottomBar();
        }
      }
      renderOrderDashboard(false);
    }
  }

  for (let i = shockwaveRings.length - 1; i >= 0; i -= 1) {
    const ring = shockwaveRings[i];
    ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 8);
    ring.alpha -= dt * 2.4;
    if (ring.alpha <= 0.02) shockwaveRings.splice(i, 1);
  }

  drawScene();
  requestAnimationFrame(gameLoop);
}

function updateAimFromClientX(clientX) {
  const rect = canvas.getBoundingClientRect();
  aimX = Math.max(0.2, Math.min(WORLD.width - 0.2, toWorldX(clientX - rect.left)));
}

canvas.addEventListener('pointerdown', (e) => {
  if (!state || state.phase !== 'PLAYING' || !shopOverlay.classList.contains('hidden')) return;
  sound.init();
  const rect = canvas.getBoundingClientRect();
  const wx = toWorldX(e.clientX - rect.left);
  const wy = toWorldY(e.clientY - rect.top);

  if (state.activeTool === 'remove') {
    tryUseRemoveAt(wx, wy);
    return;
  }
  if (state.tripPhase !== 'COOKING') return;

  isPointerDown = true;
  activePointerId = e.pointerId;
  updateAimFromClientX(e.clientX);
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});

canvas.addEventListener('pointermove', (e) => {
  if (!state || state.phase !== 'PLAYING' || state.tripPhase !== 'COOKING') return;
  if (isPointerDown && e.pointerId === activePointerId) {
    updateAimFromClientX(e.clientX);
  } else if (e.pointerType === 'mouse' && state.activeTool !== 'remove') {
    updateAimFromClientX(e.clientX);
  }
});

function releasePointer(e) {
  if (!isPointerDown || e.pointerId !== activePointerId) return;
  isPointerDown = false;
  activePointerId = null;
  if (state?.phase === 'PLAYING' && state.tripPhase === 'COOKING') attemptDrop();
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

window.addEventListener('keydown', (e) => {
  if (!shopOverlay.classList.contains('hidden') || !dayEndOverlay.classList.contains('hidden')) return;
  if (!state || state.phase !== 'PLAYING') return;

  const key = e.key.toLowerCase();
  if (key === 'a' || key === 'arrowleft') {
    aimX = Math.max(0.2, aimX - 0.35);
  } else if (key === 'd' || key === 'arrowright') {
    aimX = Math.min(WORLD.width - 0.2, aimX + 0.35);
  } else if (key === ' ' || key === 'arrowdown') {
    e.preventDefault();
    if (!e.repeat && state.tripPhase === 'COOKING') {
      sound.init();
      attemptDrop();
    }
  } else if (key === 'm') {
    sound.toggleMute();
    updateSoundIcons();
  } else if (key === 'escape' && state.activeTool === 'remove') {
    state.activeTool = null;
    toolBanner.classList.add('hidden');
    renderToolsAndBottomBar();
  }
});

btnMute.addEventListener('click', () => {
  sound.init();
  sound.toggleMute();
  updateSoundIcons();
});

btnOpenShopHud.addEventListener('click', () => {
  sound.init();
  sound.playClick();
  if (state && state.phase === 'PLAYING' && state.dayCoins > 0) {
    const ok = window.confirm(`Kết thúc sớm Ngày ${state.dayNumber} và mang +${state.dayCoins} Xu (${state.dayStars}★) về Quán?`);
    if (!ok) return;
    handleDayEnd();
    return;
  }
  openShopHub();
});

btnToolShake.addEventListener('click', useShakeTool);
btnToolRemove.addEventListener('click', toggleRemoveTool);
btnCancelTool.addEventListener('click', () => {
  if (!state) return;
  state.activeTool = null;
  toolBanner.classList.add('hidden');
  renderToolsAndBottomBar();
});

btnStartDay.addEventListener('click', startNewDay);
btnGoShop.addEventListener('click', () => {
  sound.playClick();
  openShopHub();
});
btnNextDayDirect.addEventListener('click', startNewDay);

btnResetMeta.addEventListener('click', () => {
  const ok = window.confirm('Xóa toàn bộ Xu và nâng cấp Quán Ăn về Ngày 1?');
  if (!ok) return;
  meta = createDefaultMeta();
  saveMeta();
  renderRestaurantHub();
  showToast('Đã reset Quán Ăn về Ngày 1!', 2.2);
});

window.addEventListener('resize', resizeCanvas);

// Boot
updateSoundIcons();
resizeCanvas();
renderRestaurantHub();
requestAnimationFrame(gameLoop);
