/**
 * Suika Quán Ăn v0.4 — Main Loop, 3-Column Orders, Rising Warehouse Shelf & Shop Hub
 */

import {
  CHAINS,
  SHELF_COLS,
  SHELF_ROW_HEIGHT,
  ORDER_COLUMNS,
  ORDER_COLUMN_MAP,
  SHOP_UPGRADES,
  WATERMELON_JACKPOT_STARS,
  MIN_FRUIT_SCALE,
  GOLD_MAX_CLEANUP_COUNT,
  createDefaultMeta,
  sanitizeMeta,
  getShopDerivedStats,
  getShopCompletionPercent,
  getUpgradeNextCost,
  buyShopUpgrade,
  getTierVisual,
  getOverflowGraceSeconds,
  getShelfCoinMultiplier,
  getOrderEffectiveCoins,
  selectSmallestFruitIds,
  rollSpawnTier,
  advanceColumnSlot,
  computeWatermelonJackpotCoins,
  matchSingleTierOrder,
  recordPackedBoxOnShelf,
  createDayRunState
} from './core.js?v=shelf2';

import {
  WORLD,
  SoundFX,
  PhysicsWorld
} from './physics-engine.js?v=shelf2';

const META_STORAGE_KEY = 'suika_shelf_meta_v4';
const UI_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MAX_DELTA = 0.1;
const DROP_COOLDOWN = 0.30;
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

const orderColumnsEl = document.getElementById('order-columns');
const evolutionStrip = document.getElementById('evolution-strip');
const shelfCountLabel = document.getElementById('shelf-count-label');
const fruitScaleBadge = document.getElementById('fruit-scale-badge');
const shelfRackAlert = document.getElementById('shelf-rack-alert');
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
const btnQuickPack = document.getElementById('btn-quick-pack');
const quickPackTitle = document.getElementById('quick-pack-title');
const quickPackSub = document.getElementById('quick-pack-sub');

const nextPreviewShape = document.getElementById('next-preview-shape');
const nextPreviewName = document.getElementById('next-preview-name');

// Restaurant Hub Elements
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
let isPointerDown = false;
let activePointerId = null;
let lastTime = performance.now();
let elapsedTimeSec = 0;
let toastClearAtSec = -1;
let shockwaveRings = [];
let lastOrderColumnsKey = '';

// Canvas transform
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
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {}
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
  setTimeout(() => el.remove(), 980);
}

function spawnFlyingBoxToRack(startWorldX, startWorldY, slotIndex, colId, tier) {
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
  orb.style.width = '26px';
  orb.style.height = '26px';
  orb.style.left = '-13px';
  orb.style.top = '-13px';
  orb.style.backgroundColor = col.boxFill;
  orb.style.borderColor = col.boxBorder;
  orb.textContent = `${tier}`;
  document.body.appendChild(orb);

  const t0 = performance.now();
  const duration = 360;
  function tick(now) {
    const raw = Math.min(1, (now - t0) / duration);
    const ease = raw * raw;
    const x = sx + (ex - sx) * raw;
    const y = sy + (ey - sy) * ease;
    orb.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(1.15 - 0.25 * raw).toFixed(2)})`;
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
  shopBestText.textContent = `Kỷ lục: ${meta.bestDayStars}★ (${meta.bestDayOrders} đơn)`;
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
    descEl.textContent = isMax
      ? `Đã tối đa: ${up.descByLevel[up.maxLevel - 1]}`
      : up.descByLevel[lvl];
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
   Gameplay Lifecycle
   ========================================================================== */

function startNewDay() {
  sound.init();
  sound.playClick();
  shopStats = getShopDerivedStats(meta);
  state = createDayRunState(meta, Math.random);
  physics = new PhysicsWorld(handleMerge);
  aimX = WORLD.width * 0.5;
  dropCooldownTimer = 0;
  isPointerDown = false;
  activePointerId = null;
  shockwaveRings = [];
  lastOrderColumnsKey = '';

  shopOverlay.classList.add('hidden');
  dayEndOverlay.classList.add('hidden');
  toolBanner.classList.add('hidden');

  renderHUD();
  renderEvolutionStrip();
  renderOrderColumns(true);
  renderToolsAndBottomBar();
  showToast(`Ngày ${state.dayNumber}: Chọn đóng Đồng (1★), Bạc (3★) hoặc nuôi Vàng (8★)!`, 2.8);
}

function handleMerge(itemA, itemB, newTier, midX, midY) {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  physics.removeItemsByIds([itemA.id, itemB.id]);

  // Lv11 Watermelon Jackpot!
  if (newTier >= CHAINS.fruit.maxTier) {
    const jackpotCoins = computeWatermelonJackpotCoins(state.completedRows.length, shopStats);
    state.dayCoins += jackpotCoins;
    state.dayStars += WATERMELON_JACKPOT_STARS;
    state.watermelonsMade += 1;
    state.maxTierReached = CHAINS.fruit.maxTier;

    sound.playJackpot();
    physics.triggerHitstop(0.065);
    physics.addTrauma(0.6);
    physics.particles.spawn(midX, midY, '#219653', 28);
    physics.particles.spawn(midX, midY, '#facc15', 20);
    spawnShockwaveRing(midX, midY, '#facc15', 3.4);
    spawnCallout({
      variant: 'callout-jackpot',
      badge: `DƯA HẤU LV.11 • +${WATERMELON_JACKPOT_STARS}★`,
      main: 'JACKPOT!',
      sub: `+${jackpotCoins.toLocaleString('vi-VN')} Xu`
    });
    showToast(`DƯA HẤU JACKPOT! +${WATERMELON_JACKPOT_STARS}★ & +${jackpotCoins.toLocaleString('vi-VN')} Xu!`, 3.2);
    renderHUD();
    renderEvolutionStrip();
    renderOrderColumns(true);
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

  renderEvolutionStrip();
  renderOrderColumns(true);
}

function packColumn(colId) {
  if (!state || !physics || state.phase !== 'PLAYING') return false;
  const slot = state.columns[colId];
  if (!slot) return false;

  const ord = slot.current;
  const match = matchSingleTierOrder(ord.tier, physics.items);
  if (!match.isReady || !match.matchedId) return false;

  const fruit = physics.items.find((it) => it.id === match.matchedId);
  const fx = fruit ? fruit.x : WORLD.width * 0.5;
  const fy = fruit ? fruit.y : physics.floorY - 1.0;
  const colSpec = ORDER_COLUMN_MAP[colId];

  const targetRackSlot = state.activeRow.length;
  physics.particles.spawn(fx, fy, colSpec.accentColor, 16);
  physics.removeItemsByIds([match.matchedId]);
  physics.suppressOverflowFor(0.45);
  spawnShockwaveRing(fx, fy, colSpec.accentColor, 1.5);
  spawnFlyingBoxToRack(fx, fy, targetRackSlot, colId, ord.tier);

  const effectiveCoins = getOrderEffectiveCoins(ord, state.completedRows.length);
  const boxRecord = {
    colId,
    tier: ord.tier,
    stars: ord.stars,
    coinReward: effectiveCoins,
    isVip: ord.isVip
  };

  const shelfRes = recordPackedBoxOnShelf(state, boxRecord, shopStats);
  // Advance this column smoothly to its previewed Next order!
  state.columns[colId] = advanceColumnSlot(slot, shopStats, Math.random);

  // Apply immediate visible Gold Order survival perk!
  let goldPerkNote = '';
  if (shelfRes.goldPerk === 'shrink') {
    physics.setFruitScale(shelfRes.newFruitScale);
    spawnShockwaveRing(WORLD.width * 0.5, physics.floorY * 0.6, '#facc15', 3.4);
    goldPerkNote = `BÓNG THU NHỎ CÒN ${Math.round(shelfRes.newFruitScale * 100)}%`;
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
      goldPerkNote = `DỌN SẠCH ${smallIds.length} QUẢ NHỎ`;
    }
  }

  if (shelfRes.rowCompleted) {
    physics.setCompletedShelfRows(shelfRes.completedRowNumber);
    physics.triggerHitstop(0.055);
    sound.playShelfLift();
    const rowStars = shelfRes.lockedRow.reduce((s, b) => s + b.stars, 0);
    const nextShelfMult = getShelfCoinMultiplier(shelfRes.completedRowNumber);
    spawnCallout({
      variant: 'callout-lift',
      badge: `ĐẦY KỆ TẦNG ${shelfRes.completedRowNumber} (${rowStars}★) • SÀN ×${nextShelfMult}`,
      main: 'DÂNG SÀN!',
      sub: `+${(effectiveCoins + shelfRes.rowBonus).toLocaleString('vi-VN')} Xu${goldPerkNote ? ` • ${goldPerkNote}` : ''}`
    });
    showToast(`Khóa Tầng ${shelfRes.completedRowNumber}! Lãi mọi đơn lên ×${nextShelfMult} (+${shelfRes.rowBonus} Xu)${goldPerkNote ? ` • ${goldPerkNote}!` : ''}`, 3.1);
  } else {
    physics.triggerHitstop(colId === 'gold' ? 0.045 : 0.025);
    physics.addTrauma(colId === 'gold' ? 0.38 : 0.16);
    if (shelfRes.goldPerk === 'shrink') {
      sound.playGoldShrink();
    } else {
      sound.playPack(colId);
    }
    spawnCallout({
      variant: `callout-${colId}`,
      badge: goldPerkNote || `${colSpec.rankName} +${ord.stars}★${ord.isVip ? ' • VIP ×1.5' : ''}`,
      main: shelfRes.goldPerk === 'shrink' ? 'THU NHỎ -5%!' : (colId === 'gold' ? 'HỘP VÀNG!' : 'ĐÓNG HỘP!'),
      sub: `+${effectiveCoins.toLocaleString('vi-VN')} Xu • +${ord.stars}★`
    });
    if (goldPerkNote) {
      showToast(`Đơn Vàng kích hoạt: ${goldPerkNote}! Dễ ghép Lv.10–11 hơn!`, 2.6);
    } else if (state.activeRow.length === SHELF_COLS - 1) {
      const nextMult = getShelfCoinMultiplier(state.completedRows.length + 1);
      showToast(`Còn 1 ô nữa là đầy Kệ — sàn dâng lên & nhân lãi ×${nextMult}!`, 2.5);
    }
  }

  renderHUD();
  renderOrderColumns(true);
  renderToolsAndBottomBar();
  return true;
}

function packHighestReadyColumn() {
  if (!state || !physics || state.phase !== 'PLAYING') return false;
  // Priority: Gold -> Silver -> Bronze
  for (const colId of ['gold', 'silver', 'bronze']) {
    const ord = state.columns[colId].current;
    if (matchSingleTierOrder(ord.tier, physics.items).isReady) {
      return packColumn(colId);
    }
  }
  return false;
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
  endDesc.textContent = `Đã xếp ${state.completedRows.length} tầng kệ đáy (${state.totalOrdersPacked} đơn). Toàn bộ Xu đã cất vào két quán!`;

  endCntBronze.textContent = `${state.countsByRank.bronze} Đồng`;
  endCntSilver.textContent = `${state.countsByRank.silver} Bạc`;
  endCntGold.textContent = `${state.countsByRank.gold} Vàng`;

  endStatStars.textContent = `${state.totalOrdersPacked} đơn · ${state.dayStars}★`;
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
  if (state.activeTool === 'remove') return;
  if (dropCooldownTimer > 0) return;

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
  sound.playDrop();
  state.currentFruitTier = state.nextFruitTier;
  state.nextFruitTier = rollSpawnTier(Math.random);

  renderEvolutionStrip();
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
  renderOrderColumns(true);
  renderToolsAndBottomBar();
  return true;
}

/* ==========================================================================
   HUD & 3-Column Order Rendering (Memoized)
   ========================================================================== */

function renderHUD() {
  if (!state) return;
  const theme = shopStats.theme;
  const rowsDone = state.completedRows.length;
  const shelfMult = getShelfCoinMultiplier(rowsDone);
  const scalePct = Math.round((state.fruitScale ?? 1.0) * 100);

  shopDayLabel.textContent = `Ngày ${state.dayNumber}`;
  shopDayLabel.style.backgroundColor = theme.badgeColor;
  themeWatermark.textContent = `v0.4.1 · ${theme.shortName.toUpperCase()}`;

  statDayStars.textContent = `${state.dayStars}★`;
  statShelfMult.textContent = `Sàn ×${shelfMult.toFixed(1)}`;
  statShelfMult.classList.toggle('boosted', rowsDone > 0);
  statDayCoins.textContent = `+${state.dayCoins.toLocaleString('vi-VN')}`;
  statTotalCoins.textContent = (meta.coins + (state.phase === 'PLAYING' ? state.dayCoins : 0)).toLocaleString('vi-VN');

  const rackUsed = state.activeRow.length;
  shelfCountLabel.textContent = `Đã đóng: ${state.totalOrdersPacked} đơn • ${rowsDone} tầng`;
  fruitScaleBadge.textContent = scalePct <= Math.round(MIN_FRUIT_SCALE * 100) ? `Bóng: ${scalePct}% MAX` : `Bóng: ${scalePct}%`;
  fruitScaleBadge.classList.toggle('shrunk', scalePct < 100);

  if (rackUsed === SHELF_COLS - 1) {
    shelfRackAlert.textContent = `Kệ ${rackUsed}/${SHELF_COLS} • SẮP DÂNG!`;
    shelfRackAlert.classList.add('warning');
  } else {
    shelfRackAlert.textContent = `Kệ: ${rackUsed}/${SHELF_COLS}`;
    shelfRackAlert.classList.remove('warning');
  }
}

function renderEvolutionStrip() {
  if (!state) return;
  evolutionStrip.innerHTML = '';
  for (let tier = 1; tier <= CHAINS.fruit.maxTier; tier += 1) {
    const vis = getTierVisual(tier, meta.upgrades.decor);
    const node = document.createElement('span');
    node.className = 'evo-node tabular';
    if (tier <= state.maxTierReached) {
      node.classList.add('unlocked');
      node.style.backgroundColor = vis.color;
      node.style.borderColor = vis.accent;
    }
    if (tier === state.maxTierReached && state.maxTierReached > 0) node.classList.add('current');
    if (tier === CHAINS.fruit.maxTier) node.classList.add('jackpot-tier');
    node.textContent = vis.code;
    node.title = `${vis.name} (Lv.${tier})`;
    evolutionStrip.appendChild(node);
  }
}

function renderOrderColumns(force = true) {
  if (!state || !physics) return;

  const evals = {};
  const highlightMap = new Map();
  let bestReady = null;

  for (const col of ORDER_COLUMNS) {
    const slot = state.columns[col.id];
    const match = matchSingleTierOrder(slot.current.tier, physics.items);
    evals[col.id] = match;
    if (match.isReady && match.matchedId) {
      highlightMap.set(match.matchedId, col.accentColor);
      bestReady = { col, order: slot.current }; // iterates bronze -> silver -> gold, so gold wins!
    }
  }

  for (const it of physics.items) {
    it.highlightColor = highlightMap.get(it.id) || null;
  }

  const nextKey = `${meta.upgrades.decor}|${state.activeRow.length}|${state.completedRows.length}|${state.fruitScale}|` +
    ORDER_COLUMNS.map((c) => {
      const s = state.columns[c.id];
      return `${c.id}:${s.current.stepIndex}:${s.current.tier}:${s.current.isVip ? 1 : 0}:${evals[c.id].isReady ? 1 : 0}`;
    }).join(';');

  if (!force && nextKey === lastOrderColumnsKey) return;
  lastOrderColumnsKey = nextKey;

  orderColumnsEl.innerHTML = '';

  const rowsDone = state.completedRows.length;
  const isShrinkMaxed = (state.fruitScale ?? 1.0) <= MIN_FRUIT_SCALE + 1e-6;

  ORDER_COLUMNS.forEach((col, colIdx) => {
    const slot = state.columns[col.id];
    const cur = slot.current;
    const nxt = slot.next;
    const curVis = getTierVisual(cur.tier, meta.upgrades.decor);
    const nxtVis = getTierVisual(nxt.tier, meta.upgrades.decor);
    const isReady = evals[col.id].isReady;
    const effCoins = getOrderEffectiveCoins(cur, rowsDone);

    const card = document.createElement('div');
    card.className = `order-col-card col-${col.id}${isReady ? ' ready' : ''}`;

    const topRow = document.createElement('div');
    topRow.className = 'col-top-row';
    const rankBadge = document.createElement('span');
    rankBadge.className = `col-rank-badge ${col.id} tabular`;
    rankBadge.textContent = `${col.rankName} ${col.stars}★`;
    const coinBadge = document.createElement('span');
    coinBadge.className = `col-coin-reward tabular${cur.isVip ? ' vip' : ''}`;
    coinBadge.textContent = cur.isVip ? `VIP +${effCoins}` : `+${effCoins}`;
    topRow.appendChild(rankBadge);
    topRow.appendChild(coinBadge);
    card.appendChild(topRow);

    if (col.id === 'gold') {
      const perk = document.createElement('div');
      perk.className = `col-perk-banner${isShrinkMaxed ? ' cleanup' : ''}`;
      perk.textContent = isShrinkMaxed ? '✦ DỌN 2 QUẢ NHỎ' : '✦ THU NHỎ BÓNG -5%';
      card.appendChild(perk);
    }

    const mid = document.createElement('div');
    mid.className = 'col-main-target';
    const orb = document.createElement('span');
    orb.className = 'col-fruit-orb tabular';
    orb.style.backgroundColor = curVis.color;
    orb.style.borderColor = curVis.accent;
    orb.textContent = curVis.code;

    const txt = document.createElement('div');
    txt.className = 'col-target-text';
    const fName = document.createElement('span');
    fName.className = 'col-fruit-name';
    fName.textContent = curVis.name;
    const fLv = document.createElement('span');
    fLv.className = 'col-fruit-lv tabular';
    fLv.textContent = `Đúng Lv.${cur.tier}`;
    txt.appendChild(fName);
    txt.appendChild(fLv);
    mid.appendChild(orb);
    mid.appendChild(txt);
    card.appendChild(mid);

    const actionBtn = document.createElement('div');
    actionBtn.className = 'col-action-btn';
    actionBtn.textContent = isReady ? `ĐÓNG HỘP (${colIdx + 1})` : `Cần Lv.${cur.tier}`;
    card.appendChild(actionBtn);

    const nextRow = document.createElement('div');
    nextRow.className = 'col-next-row tabular';
    const nextLbl = document.createElement('span');
    nextLbl.textContent = 'Kế:';
    const nextDot = document.createElement('span');
    nextDot.className = 'col-next-dot';
    nextDot.style.backgroundColor = nxtVis.color;
    nextDot.textContent = nxtVis.code;
    const nextName = document.createElement('span');
    nextName.textContent = `Lv.${nxt.tier}`;
    nextRow.appendChild(nextLbl);
    nextRow.appendChild(nextDot);
    nextRow.appendChild(nextName);
    card.appendChild(nextRow);

    if (isReady) {
      card.addEventListener('click', () => {
        sound.init();
        packColumn(col.id);
      });
    }

    orderColumnsEl.appendChild(card);
  });

  // Bottom bar CTA vs Shelf Rack progress
  const rackUsed = state.activeRow.length;
  if (bestReady) {
    rackProgressCard.classList.add('hidden');
    btnQuickPack.classList.remove('hidden');
    const bestCoins = getOrderEffectiveCoins(bestReady.order, rowsDone);
    const willLift = rackUsed + 1 >= SHELF_COLS;
    quickPackTitle.textContent = willLift
      ? `ĐÓNG ${bestReady.col.rankName} → NÂNG SÀN!`
      : `ĐÓNG ${bestReady.col.rankName} (+${bestReady.col.stars}★)`;
    quickPackSub.textContent = `+${bestCoins} Xu${bestReady.col.id === 'gold' ? (isShrinkMaxed ? ' • Dọn 2 nhỏ' : ' • Nhỏ bóng -5%') : ' • Phím F'}`;
  } else {
    btnQuickPack.classList.add('hidden');
    rackProgressCard.classList.remove('hidden');
    rackProgressCard.classList.toggle('warning', rackUsed === SHELF_COLS - 1);
    const nextMult = getShelfCoinMultiplier(rowsDone + 1);
    rackProgressSub.textContent = rackUsed === SHELF_COLS - 1
      ? `SẮP DÂNG → ×${nextMult} XU!`
      : `Tầng ${rowsDone + 1} (Đầy → ×${nextMult})`;
    rackProgressTitle.textContent = `${rackUsed} / ${SHELF_COLS} ô`;
    rackProgressFill.style.width = `${Math.round((rackUsed / SHELF_COLS) * 100)}%`;
  }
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
   Canvas Rendering: Bucket + Rising Completed Shelves + 6-Slot Loading Rack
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

  // Top tape/ribbon stripe
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(rx + 2, ry + rh * 0.16, rw - 4, Math.max(2, rh * 0.16));

  // Fruit tier & star label
  ctx.fillStyle = '#161513';
  ctx.font = `900 ${Math.max(9, Math.round(rh * 0.42))}px ${UI_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${box.tier}·${box.stars}★`, rx + rw * 0.5, ry + rh * 0.62);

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

  // 1. Draw permanently stacked completed shelf rows from bottom up (y = floorY .. WORLD.height)
  const completedCount = state.completedRows.length;
  if (completedCount > 0) {
    const floorPx = toPxY(physics.floorY);
    const bottomPx = toPxY(WORLD.height);
    const totalStackH = Math.max(0, bottomPx - floorPx);

    // Subtle dark warehouse backdrop under floor
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(bx, floorPx, bw, totalStackH, [0, 0, 8, 8]);
    ctx.clip();

    ctx.fillStyle = '#12100e';
    ctx.fillRect(bx, floorPx, bw, totalStackH);

    for (let r = 0; r < completedCount; r += 1) {
      const row = state.completedRows[r];
      // Row 0 sits at bottom, newest row sits right below floorY
      const rowTopWorld = physics.floorY + (completedCount - 1 - r) * SHELF_ROW_HEIGHT;
      const ry = toPxY(rowTopWorld);
      const rh = SHELF_ROW_HEIGHT * viewScale;

      for (let c = 0; c < row.length; c += 1) {
        drawShelfBox(bx + c * slotW, ry, slotW, rh, row[c], true);
      }

      // Row divider beam
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(bx, ry, bw, 1.5);
    }
    ctx.restore();

    // Hydraulic steel floor beam at physics.floorY
    ctx.save();
    const beamGrad = ctx.createLinearGradient(bx, floorPx - 3, bx, floorPx + 4);
    beamGrad.addColorStop(0, '#f5c451');
    beamGrad.addColorStop(0.5, '#b4823a');
    beamGrad.addColorStop(1, '#4a3519');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(bx + 1, floorPx - 2.5, bw - 2, 5);
    ctx.restore();
  }

  // 2. Draw Active 6-Slot Loading Rack cleanly beneath WORLD.height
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

function drawFruit(item) {
  const vis = getTierVisual(item.tier, meta.upgrades.decor);
  const px = toPxX(item.x);
  const py = toPxY(item.y);
  const r = item.radius * viewScale;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(item.angle);
  ctx.scale(item.scaleX, item.scaleY);

  if (item.highlightColor) {
    ctx.strokeStyle = item.highlightColor;
    ctx.lineWidth = 3.5;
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

  ctx.rotate(-item.angle);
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

  // Bucket interior backdrop
  ctx.fillStyle = theme.bucketBg;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();

  // Overflow danger line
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

  // Aim line & preview fruit (scaled by current physics.fruitScale)
  if (state.phase === 'PLAYING' && state.activeTool !== 'remove') {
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
    ctx.globalAlpha = dropCooldownTimer > 0 ? 0.45 : 0.95;
    ctx.fillStyle = curVis.color;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.max(10, Math.round(r * 0.72))}px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(curVis.code, px, py + 1);
    ctx.restore();
  }

  // Draw Warehouse Shelves (stacked completed rows + active 6-slot loading rack)
  drawWarehouseShelves();

  // Draw living fruits
  for (const item of physics.items) {
    if (item.isMerging) continue;
    drawFruit(item);
  }

  // Shockwave rings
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

  // Outer bucket frame
  ctx.strokeStyle = dangerRatio > 0 ? '#ef4444' : theme.bucketBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.stroke();

  ctx.restore();
}

/* ==========================================================================
   Main Loop & Controls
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

    const grace = getOverflowGraceSeconds(state.completedRows.length);
    const stepRes = physics.step(dt, true, grace);
    if (stepRes.overflowTriggered) {
      handleDayEnd();
    } else {
      renderOrderColumns(false);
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

  isPointerDown = true;
  activePointerId = e.pointerId;
  updateAimFromClientX(e.clientX);
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});

canvas.addEventListener('pointermove', (e) => {
  if (!state || state.phase !== 'PLAYING') return;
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
  if (state?.phase === 'PLAYING') attemptDrop();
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
    if (!e.repeat) {
      sound.init();
      attemptDrop();
    }
  } else if (key === '1') {
    sound.init();
    packColumn('bronze');
  } else if (key === '2') {
    sound.init();
    packColumn('silver');
  } else if (key === '3') {
    sound.init();
    packColumn('gold');
  } else if (key === 'f' || key === 'enter') {
    e.preventDefault();
    sound.init();
    packHighestReadyColumn();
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

btnQuickPack.addEventListener('click', () => {
  sound.init();
  packHighestReadyColumn();
});

btnStartDay.addEventListener('click', startNewDay);
btnGoShop.addEventListener('click', () => {
  sound.playClick();
  openShopHub();
});
btnNextDayDirect.addEventListener('click', startNewDay);

btnResetMeta.addEventListener('click', () => {
  const ok = window.confirm('Xóa toàn bộ Xu và nâng cấp Quán Ăn để test lại từ Ngày 1?');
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
