/**
 * Suika Quán Ăn v0.3 — Main Loop, Delivery Bag Physics & Restaurant Hub UI
 */

import {
  CHAINS,
  SHOP_UPGRADES,
  createDefaultMeta,
  sanitizeMeta,
  getShopDerivedStats,
  getShopCompletionPercent,
  getUpgradeNextCost,
  buyShopUpgrade,
  getTierVisual,
  getWaveSpec,
  getWaveOrderQuota,
  getWaveCoinMultiplier,
  getOverflowGraceSeconds,
  rollSpawnTier,
  computeWaveBurstCoins,
  computeWatermelonJackpotCoins,
  generateWaveOrders,
  matchOrder,
  createDayRunState
} from './core.js?v=shop1';

import {
  WORLD,
  SoundFX,
  PhysicsWorld
} from './physics-engine.js?v=shop1';

const META_STORAGE_KEY = 'suika_shop_meta_v3';
const UI_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MAX_DELTA = 0.1;
const DROP_COOLDOWN = 0.30;
const HOLD_THRESHOLD_SEC = 0.40;
const HOLD_DROP_INTERVAL = 0.26;

// DOM Elements
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const canvasWrapper = document.getElementById('canvas-wrapper');
const calloutLayer = document.getElementById('callout-layer');

const shopDayLabel = document.getElementById('shop-day-label');
const waveMultPill = document.getElementById('wave-mult-pill');
const statDayCoins = document.getElementById('stat-day-coins');
const statTotalCoins = document.getElementById('stat-total-coins');
const btnOpenShopHud = document.getElementById('btn-open-shop-hud');
const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const orderCardsContainer = document.getElementById('order-cards');
const evolutionStrip = document.getElementById('evolution-strip');
const waveLabel = document.getElementById('wave-label');
const waveBagStatus = document.getElementById('wave-bag-status');
const themeWatermark = document.getElementById('theme-watermark');
const statusToast = document.getElementById('status-toast');
const toolBanner = document.getElementById('tool-banner');
const btnCancelTool = document.getElementById('btn-cancel-tool');

const btnToolShake = document.getElementById('btn-tool-shake');
const badgeToolShake = document.getElementById('badge-tool-shake');
const btnToolRemove = document.getElementById('btn-tool-remove');
const badgeToolRemove = document.getElementById('badge-tool-remove');

const phaseProgressCard = document.getElementById('phase-progress-card');
const phaseProgressSub = document.getElementById('phase-progress-sub');
const phaseProgressTitle = document.getElementById('phase-progress-title');
const phaseProgressFill = document.getElementById('phase-progress-fill');
const btnManualDeliver = document.getElementById('btn-manual-deliver');
const manualDeliverTitle = document.getElementById('manual-deliver-title');
const manualDeliverSub = document.getElementById('manual-deliver-sub');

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

// End-of-Day Overlay Elements
const dayEndOverlay = document.getElementById('day-end-overlay');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const endStatCoins = document.getElementById('end-stat-coins');
const endStatWaves = document.getElementById('end-stat-waves');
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
let pointerHoldTime = 0;
let isSpaceDown = false;
let spaceHoldTime = 0;
let holdBurstActive = false;
let holdDropTimer = 0;
let lastTime = performance.now();
let elapsedTimeSec = 0;
let toastClearAtSec = -1;
let shockwaveRings = [];
let lastOrderBarKey = '';

// Canvas view transform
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
  } catch {
    // Ignore storage quota errors
  }
}

function showToast(msg, durationSec = 2.6) {
  statusToast.textContent = msg;
  statusToast.classList.remove('hidden');
  toastClearAtSec = elapsedTimeSec + durationSec;
}

function spawnShockwaveRing(wx, wy, color = '#fde047', maxRadius = 2.2) {
  shockwaveRings.push({ x: wx, y: wy, r: 0.2, maxR: maxRadius, alpha: 0.9, color });
}

function spawnCallout({ variant = 'callout-bag', badge = '', main = '', sub = '' }) {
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

function spawnFlyingBagToTop(bag) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0) return;
  const startX = rect.left + toPxX(bag.x);
  const startY = rect.top + toPxY(bag.y);
  const endX = rect.left + rect.width * 0.5;
  const endY = rect.top - 24;

  const orb = document.createElement('div');
  orb.className = 'flying-orb';
  orb.style.width = '28px';
  orb.style.height = '28px';
  orb.style.left = '-14px';
  orb.style.top = '-14px';
  orb.textContent = '✓';
  document.body.appendChild(orb);

  const t0 = performance.now();
  const duration = 420;
  function tick(now) {
    const raw = Math.min(1, (now - t0) / duration);
    const ease = 1 - (1 - raw) * (1 - raw);
    const x = startX + (endX - startX) * ease;
    const y = startY + (endY - startY) * ease - Math.sin(raw * Math.PI) * 34;
    orb.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(1 - 0.35 * raw).toFixed(2)})`;
    orb.style.opacity = String(raw < 0.8 ? 1 : Math.max(0, 1 - (raw - 0.8) / 0.2));
    if (raw < 1) {
      requestAnimationFrame(tick);
    } else {
      orb.remove();
    }
  }
  requestAnimationFrame(tick);
}

function updateSoundIcons() {
  if (sound.isMuted) {
    iconSoundOn.classList.add('hidden');
    iconSoundOff.classList.remove('hidden');
  } else {
    iconSoundOn.classList.remove('hidden');
    iconSoundOff.classList.add('hidden');
  }
}

/* ==========================================================================
   Restaurant Hub Rendering & Upgrades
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

  // Dynamic visual shopfront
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
  shopBestText.textContent = `Kỷ lục: Đợt ${meta.bestWave} • ${meta.bestDayCoins.toLocaleString('vi-VN')} Xu/ngày`;
  shopCompletionFill.style.width = `${pct}%`;

  // Render 5 upgrades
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
  pointerHoldTime = 0;
  holdBurstActive = false;
  shockwaveRings = [];
  lastOrderBarKey = '';

  shopOverlay.classList.add('hidden');
  dayEndOverlay.classList.add('hidden');
  toolBanner.classList.add('hidden');

  renderHUD();
  renderEvolutionStrip();
  renderOrderBar();
  renderToolsAndBottomBar();
  showToast(`Ngày ${state.dayNumber} bắt đầu! Ghép đúng cấp để Đóng Túi.`, 2.6);
}

function handleMerge(itemA, itemB, newTier, midX, midY) {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  physics.removeItemsByIds([itemA.id, itemB.id]);

  // Lv11 Watermelon Jackpot! Pops immediately & awards big coins
  if (newTier >= CHAINS.fruit.maxTier) {
    const jackpotCoins = computeWatermelonJackpotCoins(state.waveIndex, shopStats);
    state.dayCoins += jackpotCoins;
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
      badge: 'DƯA HẤU LV.11',
      main: 'JACKPOT!',
      sub: `+${jackpotCoins.toLocaleString('vi-VN')} Xu`
    });
    showToast(`DƯA HẤU JACKPOT! +${jackpotCoins.toLocaleString('vi-VN')} Xu & giải phóng chỗ!`, 3.2);
    renderHUD();
    renderEvolutionStrip();
    renderOrderBar();
    return;
  }

  const created = physics.spawnItem({
    chainId: 'fruit',
    tier: newTier,
    x: midX,
    y: midY,
    hasEnteredBucket: true
  });

  if (newTier > state.maxTierReached) {
    state.maxTierReached = newTier;
  }

  const vis = getTierVisual(newTier, meta.upgrades.decor);
  physics.particles.spawn(created.x, created.y, vis.color, newTier >= 6 ? 16 : 10);
  sound.playMerge(newTier);

  if (newTier >= 9) {
    physics.triggerHitstop(0.045);
    physics.addTrauma(0.32);
    showToast(`Quả nặng ${vis.name} Lv.${newTier}! Nuôi tới Lv.11 để nổ Jackpot!`, 2.5);
  } else if (newTier >= 6) {
    physics.triggerHitstop(0.025);
    physics.addTrauma(0.16);
  }

  renderEvolutionStrip();
  renderOrderBar();
  renderToolsAndBottomBar();
}

function packOrder(orderIndex) {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  const order = state.activeOrders[orderIndex];
  if (!order || order.packed) return;

  const match = matchOrder(order.requirements, physics.items);
  if (!match.isReady) return;

  // Locate primary fruit position to spawn the compressed Delivery Bag
  const matchedSet = new Set(match.matchedIds);
  let anchorX = WORLD.width * 0.5;
  let anchorY = WORLD.height - 1.0;
  for (const it of physics.items) {
    if (matchedSet.has(it.id)) {
      anchorX = it.x;
      anchorY = it.y;
      const vis = getTierVisual(it.tier, meta.upgrades.decor);
      physics.particles.spawn(it.x, it.y, vis.color, 14);
    }
  }

  physics.removeItemsByIds(match.matchedIds);
  physics.suppressOverflowFor(0.55);

  order.packed = true;
  state.ordersPackedInWave += 1;
  state.totalOrdersPacked += 1;
  state.dayCoins += order.coinReward;

  const quota = getWaveOrderQuota(state.waveIndex);
  const isWaveComplete = state.ordersPackedInWave >= quota;

  if (isWaveComplete) {
    // COMBO BURST: clear ALL Delivery Bags on board + grant Wave Burst Bonus!
    const bags = physics.removeAllBags();
    for (const bag of bags) {
      physics.particles.spawn(bag.x, bag.y, '#f5c451', 14);
      spawnShockwaveRing(bag.x, bag.y, '#4cc38a', 1.9);
      spawnFlyingBagToTop(bag);
    }
    spawnShockwaveRing(anchorX, anchorY, '#fde047', 2.6);

    const burstBonus = computeWaveBurstCoins(state.waveIndex, shopStats);
    state.dayCoins += burstBonus;
    state.wavesCleared += 1;
    state.waveIndex += 1;
    state.ordersPackedInWave = 0;
    state.activeOrders = generateWaveOrders(state.waveIndex, shopStats, Math.random);

    physics.triggerHitstop(0.055);
    physics.addTrauma(0.45);
    physics.suppressOverflowFor(0.9);
    sound.playWaveBurst();

    const nextSpec = getWaveSpec(state.waveIndex);
    spawnCallout({
      variant: 'callout-wave',
      badge: `XONG ĐỢT ${state.waveIndex} • XẢ ${bags.length + 1} TÚI`,
      main: 'GIAO CỤM!',
      sub: `+${(order.coinReward + burstBonus).toLocaleString('vi-VN')} Xu`
    });
    showToast(`Sang Đợt ${state.waveIndex + 1}: ${nextSpec.label} (${nextSpec.orders.length} đơn · ×${nextSpec.coinMult} Xu)!`, 3.0);
  } else {
    // Compress into a small non-mergeable Delivery Bag right inside the bucket
    const bag = physics.spawnDeliveryBag({
      x: anchorX,
      y: anchorY,
      label: `#${order.slotIndex + 1}`,
      isVip: order.isVip
    });
    order.bagId = bag.id;

    physics.triggerHitstop(0.03);
    physics.addTrauma(0.2);
    spawnShockwaveRing(bag.x, bag.y, order.isVip ? '#f5c451' : '#c89b63', 1.4);
    sound.playBagPack(state.ordersPackedInWave);

    spawnCallout({
      variant: 'callout-bag',
      badge: order.isVip ? 'KHÁCH VIP ×1.5' : `ĐÃ ĐÓNG ${state.ordersPackedInWave}/${quota}`,
      main: 'ĐÓNG TÚI!',
      sub: `+${order.coinReward.toLocaleString('vi-VN')} Xu`
    });
  }

  renderHUD();
  renderOrderBar();
  renderToolsAndBottomBar();
}

function packFirstReadyOrder() {
  if (!state || !physics || state.phase !== 'PLAYING') return false;
  for (let i = 0; i < state.activeOrders.length; i += 1) {
    const ord = state.activeOrders[i];
    if (!ord.packed && matchOrder(ord.requirements, physics.items).isReady) {
      packOrder(i);
      return true;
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

  // Persist permanent meta — NEVER lost on overflow!
  const finishedDay = meta.dayNumber;
  meta.coins += state.dayCoins;
  meta.dayNumber += 1;
  meta.totalOrdersDelivered += state.totalOrdersPacked;
  meta.totalWatermelons += state.watermelonsMade;
  if (state.dayCoins > meta.bestDayCoins) meta.bestDayCoins = state.dayCoins;
  if (state.waveIndex + 1 > meta.bestWave) meta.bestWave = state.waveIndex + 1;
  saveMeta();

  const grace = getOverflowGraceSeconds(state.waveIndex);
  endBadge.textContent = `HẾT CA NGÀY ${finishedDay} • TRÀN QUẦY`;
  endTitle.textContent = `Đóng Cửa Ngày ${finishedDay}`;
  endDesc.textContent = `Quầy quá tải quá ${grace.toFixed(1)}s. Toàn bộ +${state.dayCoins.toLocaleString('vi-VN')} Xu hôm nay đã cất an toàn vào két quán!`;
  endStatCoins.textContent = `+${state.dayCoins.toLocaleString('vi-VN')}`;
  endStatWaves.textContent = `Đợt ${state.waveIndex + 1} / ${state.totalOrdersPacked}`;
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
  const clampedX = Math.max(vis.radius, Math.min(WORLD.width - vis.radius, aimX));

  physics.spawnItem({
    chainId: 'fruit',
    tier: curTier,
    x: clampedX,
    y: WORLD.spawnY,
    hasEnteredBucket: false
  });

  if (curTier > state.maxTierReached) {
    state.maxTierReached = curTier;
  }

  dropCooldownTimer = DROP_COOLDOWN;
  sound.playDrop();
  state.currentFruitTier = state.nextFruitTier;
  state.nextFruitTier = rollSpawnTier(Math.random);

  renderEvolutionStrip();
  renderToolsAndBottomBar();
}

/* ==========================================================================
   Hard-Capped Shop Tools (Max 1 Shake + Max 1 Remove per Day)
   ========================================================================== */

function useShakeTool() {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  sound.init();
  if (shopStats.maxShakePerDay <= 0) {
    showToast('Nâng cấp "Máy Xay Siêu Tốc" ở Quán để mở Tool Lắc Quầy!', 2.4);
    return;
  }
  if (state.toolsLeft.shake <= 0) {
    showToast('Đã dùng hết 1 lượt Lắc Quầy hôm nay (hồi vào Ngày mai)!', 2.2);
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
    showToast('Đã dùng hết 1 lượt Xóa Quả hôm nay (hồi vào Ngày mai)!', 2.2);
    return;
  }
  if (state.activeTool === 'remove') {
    state.activeTool = null;
    toolBanner.classList.add('hidden');
  } else {
    state.activeTool = 'remove';
    toolBanner.classList.remove('hidden');
  }
  sound.playClick();
  renderToolsAndBottomBar();
}

function tryUseRemoveAt(wx, wy) {
  if (!state || !physics || state.activeTool !== 'remove') return false;
  // Check if user clicked a Delivery Bag
  for (let i = physics.items.length - 1; i >= 0; i -= 1) {
    const it = physics.items[i];
    if (!it.isBag) continue;
    const dx = it.x - wx;
    const dy = it.y - wy;
    if (dx * dx + dy * dy <= it.radius * it.radius * 1.2) {
      showToast('Không thể xóa Túi Giao Hàng! Hãy chọn 1 quả trái cây.', 2.0);
      return true;
    }
  }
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
  showToast(`Đã xóa ${vis.name} Lv.${target.tier}! (Còn 0/1 lượt hôm nay)`, 2.2);
  renderOrderBar();
  renderToolsAndBottomBar();
  return true;
}

/* ==========================================================================
   HUD & UI Rendering
   ========================================================================== */

function renderHUD() {
  if (!state) return;
  const spec = getWaveSpec(state.waveIndex);
  const theme = shopStats.theme;

  shopDayLabel.textContent = `Ngày ${state.dayNumber}`;
  shopDayLabel.style.backgroundColor = theme.badgeColor;
  themeWatermark.textContent = `v0.3 · ${theme.shortName.toUpperCase()}`;

  waveMultPill.textContent = `×${spec.coinMult}`;
  statDayCoins.textContent = `+${state.dayCoins.toLocaleString('vi-VN')}`;
  statTotalCoins.textContent = (meta.coins + (state.phase === 'PLAYING' ? state.dayCoins : 0)).toLocaleString('vi-VN');

  const quota = getWaveOrderQuota(state.waveIndex);
  const burstBonus = computeWaveBurstCoins(state.waveIndex, shopStats);
  waveLabel.textContent = `Đợt ${state.waveIndex + 1} · ${spec.label}`;
  waveBagStatus.textContent = `Túi ${state.ordersPackedInWave}/${quota} • Nổ +${burstBonus} Xu`;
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
    if (tier === state.maxTierReached && state.maxTierReached > 0) {
      node.classList.add('current');
    }
    if (tier === CHAINS.fruit.maxTier) {
      node.classList.add('jackpot-tier');
    }
    node.textContent = vis.code;
    node.title = `${vis.name} (Lv.${tier})${tier === 11 ? ' — Nổ Jackpot Xu!' : ''}`;
    evolutionStrip.appendChild(node);
  }
}

function renderOrderBar(force = true) {
  if (!state || !physics) return;
  const orders = state.activeOrders;
  const evals = orders.map((order) => (
    order.packed ? { isReady: false, matchedIds: [], flags: [] } : matchOrder(order.requirements, physics.items)
  ));

  const highlightedIds = new Set();
  evals.forEach((m) => {
    if (m.isReady) m.matchedIds.forEach((id) => highlightedIds.add(id));
  });
  for (const it of physics.items) {
    it.isHighlighted = !it.isBag && highlightedIds.has(it.id);
  }

  const nextKey = `${state.waveIndex}|${state.ordersPackedInWave}|${meta.upgrades.decor}|` + orders
    .map((o, idx) => `${o.id}:${o.packed ? 1 : 0}:${evals[idx].isReady ? 1 : 0}:${evals[idx].flags.map(Number).join('')}`)
    .join(';');

  if (!force && nextKey === lastOrderBarKey) {
    return;
  }
  lastOrderBarKey = nextKey;

  orderCardsContainer.className = `order-cards-container ${orders.length <= 4 ? 'grid-4' : 'grid-3x2'}`;
  orderCardsContainer.innerHTML = '';

  let firstReadyOrder = null;

  orders.forEach((order, idx) => {
    const card = document.createElement('div');
    card.className = 'order-card-compact';
    if (order.isVip) card.classList.add('vip');

    if (order.packed) {
      card.classList.add('packed');
      const done = document.createElement('span');
      done.className = 'order-packed-label';
      done.textContent = 'ĐÃ ĐÓNG TÚI ✓';
      card.appendChild(done);
      orderCardsContainer.appendChild(card);
      return;
    }

    const match = evals[idx];
    if (match.isReady) {
      card.classList.add('ready');
      if (!firstReadyOrder) firstReadyOrder = { order, idx };
    }

    const top = document.createElement('div');
    top.className = 'order-card-top';
    const badge = document.createElement('span');
    badge.className = `order-compact-badge${order.isVip ? ' vip' : ''}`;
    badge.textContent = order.isVip ? 'VIP' : `#${idx + 1}`;
    const coinTag = document.createElement('span');
    coinTag.className = 'order-coin-tag tabular';
    coinTag.textContent = `+${order.coinReward}`;
    top.appendChild(badge);
    top.appendChild(coinTag);
    card.appendChild(top);

    const list = document.createElement('div');
    list.className = 'order-items-compact';
    order.requirements.forEach((req, rIdx) => {
      const vis = getTierVisual(req.tier, meta.upgrades.decor);
      const chip = document.createElement('span');
      chip.className = `order-item-chip${match.flags[rIdx] ? ' matched' : ''}`;
      const icon = document.createElement('span');
      icon.className = 'order-shape-icon tabular';
      icon.style.backgroundColor = vis.color;
      icon.textContent = vis.code;
      chip.title = `${vis.name} đúng cấp ${req.tier}`;
      chip.appendChild(icon);
      list.appendChild(chip);
    });
    card.appendChild(list);

    const btn = document.createElement('div');
    btn.className = 'btn-deliver';
    btn.textContent = match.isReady ? 'ĐÓNG TÚI' : 'ĐÚNG CẤP';
    card.appendChild(btn);

    if (match.isReady) {
      card.addEventListener('click', () => {
        sound.init();
        packOrder(idx);
      });
    }

    orderCardsContainer.appendChild(card);
  });

  // Update bottom CTA button vs progress card
  const quota = getWaveOrderQuota(state.waveIndex);
  if (firstReadyOrder) {
    phaseProgressCard.classList.add('hidden');
    btnManualDeliver.classList.remove('hidden');
    const isFinal = state.ordersPackedInWave + 1 >= quota;
    manualDeliverTitle.textContent = isFinal ? 'NỔ CỤM TÚI!' : 'ĐÓNG TÚI NGAY';
    manualDeliverSub.textContent = `+${firstReadyOrder.order.coinReward} Xu (Phím F)`;
  } else {
    btnManualDeliver.classList.add('hidden');
    phaseProgressCard.classList.remove('hidden');
    phaseProgressSub.textContent = `Đợt ${state.waveIndex + 1} · Đã đóng`;
    phaseProgressTitle.textContent = `${state.ordersPackedInWave} / ${quota}`;
    phaseProgressFill.style.width = `${Math.round((state.ordersPackedInWave / quota) * 100)}%`;
  }
}

function renderToolsAndBottomBar() {
  if (!state) return;

  // Shake Tool
  const shakeUnlocked = shopStats.maxShakePerDay > 0;
  btnToolShake.classList.toggle('locked', !shakeUnlocked);
  btnToolShake.classList.toggle('depleted', shakeUnlocked && state.toolsLeft.shake <= 0);
  badgeToolShake.textContent = shakeUnlocked ? String(state.toolsLeft.shake) : '🔒';

  // Remove Tool
  const remUnlocked = shopStats.maxRemovePerDay > 0;
  btnToolRemove.classList.toggle('locked', !remUnlocked);
  btnToolRemove.classList.toggle('depleted', remUnlocked && state.toolsLeft.remove <= 0);
  btnToolRemove.classList.toggle('active', state.activeTool === 'remove');
  badgeToolRemove.textContent = remUnlocked ? String(state.toolsLeft.remove) : '🔒';

  // Next Preview
  const nextVis = getTierVisual(state.nextFruitTier, meta.upgrades.decor);
  nextPreviewShape.style.backgroundColor = nextVis.color;
  nextPreviewShape.style.borderColor = nextVis.accent;
  nextPreviewShape.textContent = nextVis.code;
  nextPreviewName.textContent = `${nextVis.name}`;
}

/* ==========================================================================
   Canvas Sizing & Rendering (Fruits + Crafted Delivery Bags)
   ========================================================================== */

function resizeCanvas() {
  const rect = canvasWrapper.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const padX = 16;
  const padTop = 10;
  const padBottom = 10;
  const availW = Math.max(60, rect.width - padX * 2);
  const availH = Math.max(80, rect.height - padTop - padBottom);
  viewScale = Math.min(availW / WORLD.width, availH / WORLD.height);
  viewOriginX = (rect.width - WORLD.width * viewScale) * 0.5;
  viewOriginY = padTop + (availH - WORLD.height * viewScale) * 0.5;
}

function drawDeliveryBag(bag) {
  const px = toPxX(bag.x);
  const py = toPxY(bag.y);
  const r = bag.radius * viewScale;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(bag.angle);
  ctx.scale(bag.scaleX, bag.scaleY);

  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.arc(0, r * 0.1, r * 1.02, 0, Math.PI * 2);
  ctx.fill();

  // Outer rounded parcel circle/squircle
  const fillCol = bag.isVip ? '#d9a441' : '#c89b63';
  const strokeCol = bag.isOverflowingItem ? '#ef4444' : (bag.isVip ? '#fef08a' : '#6e4a23');

  ctx.fillStyle = fillCol;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = bag.isOverflowingItem ? 3 : 2;
  ctx.beginPath();
  ctx.roundRect(-r * 0.92, -r * 0.88, r * 1.84, r * 1.78, r * 0.36);
  ctx.fill();
  ctx.stroke();

  // Top kraft fold & twine ribbon
  ctx.fillStyle = bag.isVip ? '#9a6b19' : '#8c6234';
  ctx.fillRect(-r * 0.88, -r * 0.52, r * 1.76, r * 0.24);

  // Center seal & checkmark
  ctx.fillStyle = bag.isVip ? '#fef08a' : '#4cc38a';
  ctx.beginPath();
  ctx.arc(0, r * 0.2, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#121814';
  ctx.font = `900 ${Math.max(9, Math.round(r * 0.62))}px ${UI_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✓', 0, r * 0.22);

  if (bag.flashTimer > 0) {
    ctx.globalAlpha = Math.min(0.65, bag.flashTimer * 2.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-r * 0.92, -r * 0.88, r * 1.84, r * 1.78, r * 0.36);
    ctx.fill();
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

  // Highlight glow when matched by a ready order
  if (item.isHighlighted) {
    ctx.strokeStyle = '#4cc38a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body gradient
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, vis.accent);
  grad.addColorStop(0.28, vis.color);
  grad.addColorStop(1, vis.color);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp outline
  ctx.strokeStyle = item.isOverflowingItem
    ? '#ef4444'
    : (item.tier >= 9 ? '#fde047' : 'rgba(255,255,255,0.28)');
  ctx.lineWidth = item.isOverflowingItem ? 3 : (item.tier >= 9 ? 2.5 : 1.5);
  ctx.stroke();

  // Specular dot
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.32, Math.max(2, r * 0.18), 0, Math.PI * 2);
  ctx.fill();

  // Tier number label (upright for legibility)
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

  // Bucket interior
  const bx = toPxX(0);
  const by = toPxY(0);
  const bw = WORLD.width * viewScale;
  const bh = WORLD.height * viewScale;

  ctx.fillStyle = theme.bucketBg;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();

  // Overflow line
  const lineY = toPxY(WORLD.overflowY);
  const grace = getOverflowGraceSeconds(state.waveIndex);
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

  // Danger countdown pill when overflowing
  if (dangerRatio > 0.02) {
    const leftSec = Math.max(0, grace - physics.overflowElapsed);
    ctx.fillStyle = 'rgba(229, 72, 77, 0.9)';
    const pillW = 112;
    ctx.beginPath();
    ctx.roundRect(bx + bw * 0.5 - pillW * 0.5, lineY - 22, pillW, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 10px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`TRÀN QUẦY ${leftSec.toFixed(1)}s`, bx + bw * 0.5, lineY - 13);
  }

  // Aim guide + held fruit preview (when not in remove tool mode)
  if (state.phase === 'PLAYING' && state.activeTool !== 'remove') {
    const curVis = getTierVisual(state.currentFruitTier, meta.upgrades.decor);
    const clampedX = Math.max(curVis.radius, Math.min(WORLD.width - curVis.radius, aimX));
    const px = toPxX(clampedX);
    const py = toPxY(WORLD.spawnY);
    const r = curVis.radius * viewScale;

    ctx.save();
    ctx.strokeStyle = 'rgba(239, 233, 222, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(px, py + r);
    ctx.lineTo(px, toPxY(WORLD.height));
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

  // Draw items (fruits & delivery bags)
  for (const item of physics.items) {
    if (item.isMerging) continue;
    if (item.isBag) {
      drawDeliveryBag(item);
    } else {
      drawFruit(item);
    }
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

  // Particles
  physics.particles.draw(ctx, toPxX, toPxY, viewScale);

  // Bucket walls border
  ctx.strokeStyle = dangerRatio > 0 ? '#ef4444' : theme.bucketBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.stroke();

  ctx.restore();
}

/* ==========================================================================
   Main Loop & Input Handling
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
    if (dropCooldownTimer > 0) {
      dropCooldownTimer = Math.max(0, dropCooldownTimer - dt);
    }

    // Hold-to-rapid-drop support
    if ((isPointerDown || isSpaceDown) && state.activeTool !== 'remove') {
      if (isPointerDown) pointerHoldTime += dt;
      if (isSpaceDown) spaceHoldTime += dt;
      const holdT = Math.max(pointerHoldTime, spaceHoldTime);
      if (holdT >= HOLD_THRESHOLD_SEC) {
        if (!holdBurstActive) {
          holdBurstActive = true;
          holdDropTimer = 0;
        }
        holdDropTimer -= dt;
        if (holdDropTimer <= 0 && dropCooldownTimer <= 0) {
          attemptDrop();
          holdDropTimer = HOLD_DROP_INTERVAL;
        }
      }
    }

    const grace = getOverflowGraceSeconds(state.waveIndex);
    const stepRes = physics.step(dt, true, grace);
    if (stepRes.overflowTriggered) {
      handleDayEnd();
    } else {
      // Refresh ready highlights without DOM thrashing
      renderOrderBar(false);
    }
  }

  // Update shockwave rings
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
  pointerHoldTime = 0;
  holdBurstActive = false;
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
  const wasBurst = holdBurstActive;
  isPointerDown = false;
  activePointerId = null;
  pointerHoldTime = 0;
  holdBurstActive = false;
  if (!wasBurst && state?.phase === 'PLAYING') {
    attemptDrop();
  }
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
    if (!isSpaceDown) {
      isSpaceDown = true;
      spaceHoldTime = 0;
      holdBurstActive = false;
      sound.init();
      attemptDrop();
    }
  } else if (key === 'f' || key === 'enter') {
    e.preventDefault();
    sound.init();
    packFirstReadyOrder();
  } else if (key === 'm') {
    sound.toggleMute();
    updateSoundIcons();
  } else if (key === 'escape' && state.activeTool === 'remove') {
    state.activeTool = null;
    toolBanner.classList.add('hidden');
    renderToolsAndBottomBar();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'ArrowDown') {
    isSpaceDown = false;
    spaceHoldTime = 0;
    holdBurstActive = false;
  }
});

// UI Button Bindings
btnMute.addEventListener('click', () => {
  sound.init();
  sound.toggleMute();
  updateSoundIcons();
});

btnOpenShopHud.addEventListener('click', () => {
  sound.init();
  sound.playClick();
  if (state && state.phase === 'PLAYING' && state.dayCoins > 0) {
    const ok = window.confirm(`Kết thúc sớm Ngày ${state.dayNumber} và mang +${state.dayCoins} Xu về Quán?`);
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

btnManualDeliver.addEventListener('click', () => {
  sound.init();
  packFirstReadyOrder();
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
