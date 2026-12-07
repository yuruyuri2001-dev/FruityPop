/**
 * Suika Quán Ăn v0.7 — Main Loop: Single Order · Gold Orbs (6 Detonate -> Smash 1 Bronze) vs Heavy Bronze Orbs
 */

import {
  CHAINS,
  GOLD_ORBS_FOR_BURST,
  WATERMELON_JACKPOT_STARS,
  SHOP_UPGRADES,
  createDefaultMeta,
  sanitizeMeta,
  getShopDerivedStats,
  getShopCompletionPercent,
  getUpgradeNextCost,
  buyShopUpgrade,
  getTierVisual,
  getSpawnWindow,
  rollSpawnTier,
  getOverflowGraceSeconds,
  computeSingleOrderReward,
  computeBurstBonusReward,
  computeWatermelonJackpotCoins,
  findOrderMatch,
  evaluateGoldOrbBurst,
  advanceToNextOrder,
  resetOrderBudgetAfterFail,
  createDayRunState
} from './core.js?v=orbs2';

import {
  WORLD,
  SoundFX,
  PhysicsWorld
} from './physics-engine.js?v=orbs2';

const META_STORAGE_KEY = 'suika_orbs_meta_v7';
const UI_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MAX_DELTA = 0.1;
const DROP_COOLDOWN = 0.28;
const INSTANT_COMPLETE_DELAY = 0.26;
const FAIL_SETTLE_DELAY = 0.68;
const BURST_TELEGRAPH_DELAY = 0.36;

// DOM Elements
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const canvasWrapper = document.getElementById('canvas-wrapper');
const calloutLayer = document.getElementById('callout-layer');

const shopDayLabel = document.getElementById('shop-day-label');
const statDayStars = document.getElementById('stat-day-stars');
const statDayCoins = document.getElementById('stat-day-coins');
const statTotalCoins = document.getElementById('stat-total-coins');
const btnOpenShopHud = document.getElementById('btn-open-shop-hud');
const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const singleOrderCard = document.getElementById('single-order-card');
const orderFruitOrb = document.getElementById('order-fruit-orb');
const orderNumTag = document.getElementById('order-num-tag');
const vipOrderTag = document.getElementById('vip-order-tag');
const orderFruitTitle = document.getElementById('order-fruit-title');
const outcomePassChip = document.getElementById('outcome-pass-chip');

const rhythmBar = document.getElementById('rhythm-bar');
const rhythmTitle = document.getElementById('rhythm-title');
const hudGoldCount = document.getElementById('hud-gold-count');
const hudBronzeCount = document.getElementById('hud-bronze-count');
const rhythmPips = document.getElementById('rhythm-pips');

const themeWatermark = document.getElementById('theme-watermark');
const statusToast = document.getElementById('status-toast');
const toolBanner = document.getElementById('tool-banner');
const btnCancelTool = document.getElementById('btn-cancel-tool');

const btnToolShake = document.getElementById('btn-tool-shake');
const badgeToolShake = document.getElementById('badge-tool-shake');
const btnToolRemove = document.getElementById('btn-tool-remove');
const badgeToolRemove = document.getElementById('badge-tool-remove');
const burstProgressCard = document.getElementById('burst-progress-card');
const burstProgressSub = document.getElementById('burst-progress-sub');
const burstProgressTitle = document.getElementById('burst-progress-title');
const burstDotsEl = document.getElementById('burst-dots');
const nextPreviewShape = document.getElementById('next-preview-shape');
const nextPreviewName = document.getElementById('next-preview-name');

// Shop Hub Overlay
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

// End-of-Day Overlay
const dayEndOverlay = document.getElementById('day-end-overlay');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endDesc = document.getElementById('end-desc');
const endCntGold = document.getElementById('end-cnt-gold');
const endCntBurst = document.getElementById('end-cnt-burst');
const endCntBronze = document.getElementById('end-cnt-bronze');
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
let state = null;
let physics = null;

let aimX = WORLD.width * 0.5;
let isPointerDown = false;
let activePointerId = null;
let dropCooldownTimer = 0;
let pendingCompleteItemId = null;
let completeTimer = 0;
let failSettleTimer = 0;
let pendingBurst = null; // { timer, goldOrbIds, smashedBronzeId, isPerfectCleanse }

let lastTime = performance.now();
let elapsedTimeSec = 0;
let toastClearAtSec = -1;
let lastOrderUIKey = '';
let shockwaveRings = [];

let viewScale = 50;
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

function showToast(msg, duration = 2.4) {
  statusToast.textContent = msg;
  statusToast.classList.remove('hidden');
  toastClearAtSec = elapsedTimeSec + duration;
}

function spawnCallout({ variant, badge, main, sub }) {
  const el = document.createElement('div');
  el.className = `callout-banner ${variant || 'callout-gold'}`;

  const badgeEl = document.createElement('div');
  badgeEl.className = 'callout-badge';
  badgeEl.textContent = badge;
  el.appendChild(badgeEl);

  const mainEl = document.createElement('div');
  mainEl.className = 'callout-main';
  mainEl.textContent = main;
  el.appendChild(mainEl);

  if (sub) {
    const subEl = document.createElement('div');
    subEl.className = 'callout-sub';
    subEl.textContent = sub;
    el.appendChild(subEl);
  }

  calloutLayer.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

function spawnShockwaveRing(wx, wy, color = '#f5c451', maxR = 2.2) {
  shockwaveRings.push({ x: wx, y: wy, r: 0.16, maxR, color, alpha: 0.92 });
}

function updateSoundIcons() {
  iconSoundOn.classList.toggle('hidden', sound.isMuted);
  iconSoundOff.classList.toggle('hidden', !sound.isMuted);
}

function getBoardOrbCounts() {
  if (!physics) return { goldCount: 0, bronzeCount: 0 };
  let goldCount = 0;
  let bronzeCount = 0;
  for (const it of physics.items) {
    if (it.isMerging) continue;
    if (it.kind === 'gold_orb') goldCount += 1;
    else if (it.kind === 'bronze_orb') bronzeCount += 1;
  }
  return { goldCount, bronzeCount };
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

    const desc = document.createElement('div');
    desc.className = 'upgrade-desc';
    desc.textContent = isMax ? `Đã tối đa • ${up.descByLevel[up.maxLevel - 1]}` : up.descByLevel[lvl];

    info.appendChild(header);
    info.appendChild(desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `upgrade-buy-btn tabular ${isMax ? 'maxed' : (canAfford ? 'affordable' : 'locked')}`;
    btn.textContent = isMax ? 'MAX' : `${nextCost} Xu`;
    btn.disabled = isMax || !canAfford;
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
   Single-Order Lifecycle: Instant Complete -> Gold Orb (6/6 Burst) vs Fail -> Bronze Orb
   ========================================================================== */

function startNewDay() {
  sound.init();
  sound.playClick();
  shopStats = getShopDerivedStats(meta);
  state = createDayRunState(meta, Math.random);
  physics = new PhysicsWorld(handleMerge);
  aimX = WORLD.width * 0.5;
  dropCooldownTimer = 0;
  pendingCompleteItemId = null;
  completeTimer = 0;
  failSettleTimer = 0;
  pendingBurst = null;
  isPointerDown = false;
  activePointerId = null;
  shockwaveRings = [];
  lastOrderUIKey = '';

  shopOverlay.classList.add('hidden');
  dayEndOverlay.classList.add('hidden');
  toolBanner.classList.add('hidden');

  renderAllUI(true);
  showToast(`Đơn #1: Ghép đúng Lv.${state.targetTier} trong ${state.dropsTotalInOrder} lượt → Bóng Vàng!`, 3.0);
}

function beginOrderCompletion(matchedItem) {
  if (!state || !matchedItem || state.orderPhase === 'COMPLETING') return;
  state.orderPhase = 'COMPLETING';
  pendingCompleteItemId = matchedItem.id;
  completeTimer = INSTANT_COMPLETE_DELAY;
  failSettleTimer = 0;
  matchedItem.highlightColor = '#f5c451';
  matchedItem.flashTimer = 0.35;
  renderOrderCard(true);
  renderRhythmBar();
}

function finishOrderCompletion() {
  if (!state || !physics) return;
  const targetItem = physics.items.find((it) => it.id === pendingCompleteItemId && !it.isMerging)
    || findOrderMatch(state.targetTier, physics.items);
  pendingCompleteItemId = null;

  if (!targetItem) {
    // Target disappeared (e.g., merged into higher tier mid-delay); resume order cleanly
    state.orderPhase = state.dropsLeftInOrder <= 0 ? 'SETTLING_FAIL' : 'ACTIVE';
    if (state.orderPhase === 'SETTLING_FAIL') failSettleTimer = FAIL_SETTLE_DELAY;
    renderAllUI(true);
    return;
  }

  const spawnX = targetItem.x;
  const spawnY = targetItem.y;
  const completedOrderNum = state.orderNumber;
  const completedTier = state.targetTier;
  const reward = computeSingleOrderReward(completedTier, completedOrderNum, shopStats, state.isVipOrder);

  physics.removeItemsByIds([targetItem.id]);
  state.dayCoins += reward.coins;
  state.dayStars += reward.stars;
  state.ordersCompleted += 1;
  state.goldOrbsSpawned += 1;

  const goldOrb = physics.spawnGoldOrb({ x: spawnX, y: spawnY, orderIndex: state.goldOrbsSpawned });
  physics.particles.spawn(spawnX, spawnY, '#f5c451', 18);
  spawnShockwaveRing(spawnX, spawnY, '#f5c451', 1.9);
  sound.playGoldOrbSpawn();
  physics.triggerHitstop(0.035);
  physics.addTrauma(0.24);
  physics.suppressOverflowFor(0.5);

  const burstCheck = evaluateGoldOrbBurst(physics.items);
  if (burstCheck.triggered) {
    // Queue dramatic 6-Gold-Orb detonation telegraph!
    pendingBurst = {
      timer: BURST_TELEGRAPH_DELAY,
      goldOrbIds: burstCheck.goldOrbIds,
      smashedBronzeId: burstCheck.smashedBronzeId,
      isPerfectCleanse: burstCheck.isPerfectCleanse
    };
    canvasWrapper.classList.add('burst-active');
    showToast('ĐỦ 6/6 BÓNG VÀNG! Chuẩn bị nổ giải phóng không gian!', 1.8);
  } else {
    spawnCallout({
      variant: 'callout-gold',
      badge: `ĐƠN #${completedOrderNum} HOÀN THÀNH • BÓNG VÀNG ${burstCheck.goldOrbCount}/${GOLD_ORBS_FOR_BURST}`,
      main: `+1 BÓNG VÀNG!`,
      sub: `+${reward.coins.toLocaleString('vi-VN')} Xu • +${reward.stars}★`
    });
    if (burstCheck.goldOrbCount === GOLD_ORBS_FOR_BURST - 1) {
      showToast('Đã có 5/6 Bóng Vàng! Thêm 1 đơn nữa để NỔ ĐẬP BÓNG ĐỒNG!', 2.6);
    }
  }

  const prevWin = getSpawnWindow(state.orderNumber);
  const nextSpec = advanceToNextOrder(state, shopStats, Math.random);
  const nextWin = getSpawnWindow(state.orderNumber);
  if (nextWin.minTier > prevWin.minTier) {
    showToast(`Đơn #${nextSpec.orderNumber}: Vòi thả nâng lên Lv.${nextWin.minTier}–Lv.${nextWin.maxTier}!`, 3.0);
  }

  goldOrb.flashTimer = 0.35;
  renderAllUI(true);
}

function executeGoldOrbBurst() {
  if (!state || !physics || !pendingBurst) return;
  const { goldOrbIds, smashedBronzeId, isPerfectCleanse } = pendingBurst;
  pendingBurst = null;
  canvasWrapper.classList.remove('burst-active');

  const removeIds = [...goldOrbIds];
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  const goldSet = new Set(goldOrbIds);

  for (const it of physics.items) {
    if (goldSet.has(it.id)) {
      sumX += it.x;
      sumY += it.y;
      count += 1;
      physics.particles.spawn(it.x, it.y, '#f5c451', 14);
      spawnShockwaveRing(it.x, it.y, '#fde047', 1.4);
    }
  }

  let smashedBronze = false;
  if (smashedBronzeId) {
    const bronzeItem = physics.items.find((it) => it.id === smashedBronzeId);
    if (bronzeItem) {
      removeIds.push(bronzeItem.id);
      smashedBronze = true;
      state.bronzeOrbsSmashed += 1;
      physics.particles.spawn(bronzeItem.x, bronzeItem.y, '#cd8b52', 26);
      physics.particles.spawn(bronzeItem.x, bronzeItem.y, '#fef08a', 14);
      spawnShockwaveRing(bronzeItem.x, bronzeItem.y, '#f97316', 2.8);
    }
  }

  // Strictly remove ONLY the 6 Gold Orbs + at most 1 Bronze Orb — NEVER touch fruits!
  physics.removeItemsByIds(removeIds);
  physics.suppressOverflowFor(0.85);
  physics.triggerHitstop(0.065);
  physics.addTrauma(0.58);
  sound.playGoldBurst();

  state.burstsTriggered += 1;
  const bonus = computeBurstBonusReward(smashedBronze, state.burstsTriggered, shopStats);
  state.dayCoins += bonus.coins;
  state.dayStars += bonus.stars;

  const cx = count > 0 ? sumX / count : WORLD.width * 0.5;
  const cy = count > 0 ? sumY / count : WORLD.height * 0.55;
  spawnShockwaveRing(cx, cy, '#fde047', 3.6);

  spawnCallout({
    variant: 'callout-burst',
    badge: smashedBronze
      ? 'NỔ 6/6 BÓNG VÀNG • ĐẬP VỠ 1 BÓNG ĐỒNG!'
      : (isPerfectCleanse ? 'NỔ 6/6 BÓNG VÀNG • BÀN SẠCH HOÀN HẢO!' : 'NỔ 6/6 BÓNG VÀNG!'),
    main: smashedBronze ? 'PHÁ BÓNG ĐỒNG!' : 'GIẢI PHÓNG THÙNG!',
    sub: `+${bonus.coins.toLocaleString('vi-VN')} Xu • +${bonus.stars}★ • Trái cây nguyên vẹn`
  });

  showToast(
    smashedBronze
      ? `Nổ 6 Bóng Vàng: đập tan 1 Bóng Đồng & giữ nguyên toàn bộ trái cây! (+${bonus.coins} Xu)`
      : `Nổ 6 Bóng Vàng hoàn hảo: giải phóng không gian + thưởng ${bonus.coins} Xu!`,
    3.2
  );

  renderAllUI(true);
}

function executeOrderFail() {
  if (!state || !physics) return;
  const failedOrderNum = state.orderNumber;
  const failedTier = state.targetTier;

  state.ordersFailed += 1;
  state.bronzeOrbsSpawned += 1;

  // Drop heavy Bronze Orb near center with slight horizontal variation
  const dropX = WORLD.width * (0.35 + Math.random() * 0.30);
  physics.spawnBronzeOrb({ x: dropX, y: WORLD.spawnY, orderIndex: state.bronzeOrbsSpawned });
  sound.playBronzeDrop();
  spawnShockwaveRing(dropX, WORLD.overflowY + 0.5, '#cd8b52', 2.4);

  const kept = resetOrderBudgetAfterFail(state);

  spawnCallout({
    variant: 'callout-bronze',
    badge: `TRƯỢT ĐƠN #${failedOrderNum} (THIẾU LV.${failedTier})`,
    main: 'RƠI BÓNG ĐỒNG!',
    sub: `Giữ nguyên đơn Lv.${kept.targetTier} • Nạp lại ${kept.dropsBudget} lượt mới`
  });
  showToast(`Hết lượt! Rơi 1 Bóng Đồng — giữ nguyên đơn Lv.${kept.targetTier} và nạp lại ${kept.dropsBudget} lượt!`, 3.0);

  renderAllUI(true);
}

function handleMerge(itemA, itemB, newTier, midX, midY) {
  if (!state || !physics || state.phase !== 'PLAYING') return;
  physics.removeItemsByIds([itemA.id, itemB.id]);

  if (state.orderPhase === 'SETTLING_FAIL') {
    failSettleTimer = Math.max(failSettleTimer, 0.45);
  }

  if (newTier >= CHAINS.fruit.maxTier) {
    const jackpotCoins = computeWatermelonJackpotCoins(state.orderNumber, shopStats);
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
    renderAllUI(true);
    return;
  }

  const created = physics.spawnFruit({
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

  // Instant Complete check right on merge!
  if (
    !pendingBurst &&
    (state.orderPhase === 'ACTIVE' || state.orderPhase === 'SETTLING_FAIL') &&
    created.tier === state.targetTier
  ) {
    beginOrderCompletion(created);
  } else {
    renderOrderCard(false);
  }
}

function handleDayEnd() {
  if (!state || state.phase !== 'PLAYING') return;
  state.phase = 'DAY_ENDED';
  state.activeTool = null;
  pendingBurst = null;
  canvasWrapper.classList.remove('burst-active');
  toolBanner.classList.add('hidden');
  sound.playLose();

  const finishedDay = meta.dayNumber;
  meta.coins += state.dayCoins;
  meta.dayNumber += 1;
  meta.totalOrdersCompleted += state.ordersCompleted;
  meta.totalBursts += state.burstsTriggered;
  meta.totalWatermelons += state.watermelonsMade;
  const isNewStarRecord = state.dayStars > meta.bestDayStars;
  if (state.dayStars > meta.bestDayStars) meta.bestDayStars = state.dayStars;
  if (state.ordersCompleted > meta.bestDayOrders) meta.bestDayOrders = state.ordersCompleted;
  if (state.dayCoins > meta.bestDayCoins) meta.bestDayCoins = state.dayCoins;
  saveMeta();

  endBadge.textContent = isNewStarRecord
    ? `NGÀY ${finishedDay} • KỶ LỤC SAO MỚI!`
    : `HẾT CA NGÀY ${finishedDay} • TRÀN QUẦY`;
  endTitle.textContent = `Tổng Kết Ngày ${finishedDay}`;
  endDesc.textContent = `Hoàn thành ${state.ordersCompleted} đơn · Đập vỡ ${state.bronzeOrbsSmashed} Bóng Đồng${state.watermelonsMade > 0 ? ` · ${state.watermelonsMade} Dưa hấu` : ''}. Toàn bộ Xu đã cất vào két!`;

  endCntGold.textContent = `${state.ordersCompleted} Đơn Đạt`;
  endCntBurst.textContent = `${state.burstsTriggered} Lần Nổ 6/6`;
  endCntBronze.textContent = `${state.ordersFailed} Bóng Đồng`;

  endStatStars.textContent = `${state.dayStars}★`;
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
  if (state.orderPhase !== 'ACTIVE' || pendingBurst) return;
  if (state.activeTool === 'remove') return;
  if (dropCooldownTimer > 0) return;
  if (state.dropsLeftInOrder <= 0) return;

  const curTier = state.currentFruitTier;
  const vis = getTierVisual(curTier, meta.upgrades.decor);
  const clampedX = Math.max(vis.radius, Math.min(WORLD.width - vis.radius, aimX));

  physics.spawnFruit({
    tier: curTier,
    x: clampedX,
    y: WORLD.spawnY,
    hasEnteredBucket: false
  });

  if (curTier > state.maxTierReached) state.maxTierReached = curTier;
  dropCooldownTimer = DROP_COOLDOWN;
  state.dropsLeftInOrder -= 1;

  sound.playDrop();
  if (state.dropsLeftInOrder > 0 && state.dropsLeftInOrder <= 3) {
    sound.playCountdownTick(state.dropsLeftInOrder);
  }

  state.currentFruitTier = state.nextFruitTier;
  state.nextFruitTier = rollSpawnTier(Math.random, state.orderNumber);

  if (state.dropsLeftInOrder <= 0) {
    state.orderPhase = 'SETTLING_FAIL';
    failSettleTimer = FAIL_SETTLE_DELAY;
  }

  renderRhythmBar();
  renderOrderCard(false);
  renderToolsAndBottomBar();
}

/* ==========================================================================
   Hard-Capped Tools (Remove strictly forbids Bronze/Gold Orbs!)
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
  if (target.kind !== 'fruit') {
    showToast('Chỉ xóa được TRÁI CÂY — Bóng Đồng phải nổ 6 Bóng Vàng mới phá được!', 2.6);
    sound.playClick();
    return false;
  }
  const vis = getTierVisual(target.tier, meta.upgrades.decor);
  physics.particles.spawn(target.x, target.y, vis.color, 16);
  physics.removeItemsByIds([target.id]);
  physics.suppressOverflowFor(0.5);
  state.toolsLeft.remove -= 1;
  state.activeTool = null;
  toolBanner.classList.add('hidden');
  sound.playClick();
  showToast(`Đã xóa ${vis.name} Lv.${target.tier}!`, 2.0);
  renderAllUI(true);
  return true;
}

/* ==========================================================================
   HUD, Single Order Card & Rhythm Bar
   ========================================================================== */

function renderAllUI(force = false) {
  renderHUD();
  renderOrderCard(force);
  renderRhythmBar();
  renderToolsAndBottomBar();
}

function renderHUD() {
  if (!state) return;
  const theme = shopStats.theme;
  const spawnWin = getSpawnWindow(state.orderNumber);

  shopDayLabel.textContent = `Ngày ${state.dayNumber}`;
  shopDayLabel.style.backgroundColor = theme.badgeColor;
  themeWatermark.textContent = `v0.7 · VÒI LV${spawnWin.minTier}–${spawnWin.maxTier} · ${theme.shortName.toUpperCase()}`;

  statDayStars.textContent = `${state.dayStars}★`;
  statDayCoins.textContent = `+${state.dayCoins.toLocaleString('vi-VN')}`;
  statTotalCoins.textContent = (meta.coins + (state.phase === 'PLAYING' ? state.dayCoins : 0)).toLocaleString('vi-VN');
}

function renderOrderCard(force = false) {
  if (!state || !physics) return;
  const { goldCount, bronzeCount } = getBoardOrbCounts();
  const key = `${state.orderNumber}|${state.orderPhase}|${state.targetTier}|${state.isVipOrder ? 1 : 0}|${goldCount}|${bronzeCount}|${meta.upgrades.decor}`;
  if (!force && key === lastOrderUIKey) return;
  lastOrderUIKey = key;

  const vis = getTierVisual(state.targetTier, meta.upgrades.decor);
  const reward = computeSingleOrderReward(state.targetTier, state.orderNumber, shopStats, state.isVipOrder);

  singleOrderCard.classList.toggle('completing', state.orderPhase === 'COMPLETING');
  singleOrderCard.classList.toggle('failing', state.orderPhase === 'SETTLING_FAIL');

  orderFruitOrb.style.backgroundColor = vis.color;
  orderFruitOrb.style.borderColor = vis.accent;
  orderFruitOrb.textContent = vis.code;

  orderNumTag.textContent = `ĐƠN #${state.orderNumber}`;
  vipOrderTag.classList.toggle('hidden', !state.isVipOrder);
  orderFruitTitle.innerHTML = `${vis.name} <span class="order-lv-sub">Đúng Lv.${state.targetTier}</span>`;
  outcomePassChip.textContent = `✓ ĐẠT → +${reward.coins} Xu · ✦ Bóng Vàng nhỏ`;

  // Update Bottom 6-Gold-Orb Detonation Gauge
  const filledCount = Math.min(GOLD_ORBS_FOR_BURST, goldCount);
  burstProgressCard.classList.toggle('near-ready', filledCount >= GOLD_ORBS_FOR_BURST - 1);
  burstProgressSub.textContent = bronzeCount > 0
    ? `Nổ 6 Vàng → Đập 1/${bronzeCount} Đồng`
    : 'Nổ 6 Vàng → +150 Xu';
  burstProgressTitle.textContent = `${filledCount} / ${GOLD_ORBS_FOR_BURST}`;
  const dots = burstDotsEl.children;
  for (let i = 0; i < dots.length; i += 1) {
    dots[i].classList.toggle('filled', i < filledCount);
  }
}

function renderRhythmBar() {
  if (!state) return;
  const totalDrops = state.dropsTotalInOrder || 10;
  const { goldCount, bronzeCount } = getBoardOrbCounts();
  const isCompleting = state.orderPhase === 'COMPLETING';
  const isSettlingFail = state.orderPhase === 'SETTLING_FAIL';
  const isUrgent = state.orderPhase === 'ACTIVE' && state.dropsLeftInOrder <= 3;

  rhythmBar.classList.toggle('gold-flash', isCompleting || Boolean(pendingBurst));
  rhythmBar.classList.toggle('urgent', (isUrgent || isSettlingFail) && !isCompleting && !pendingBurst);

  if (pendingBurst) {
    rhythmTitle.textContent = '✦ ĐỦ 6/6 BÓNG VÀNG — ĐANG KÍCH NỔ!';
  } else if (isCompleting) {
    rhythmTitle.textContent = `✓ ĐẠT ĐƠN #${state.orderNumber} — HÓA BÓNG VÀNG!`;
  } else if (isSettlingFail) {
    rhythmTitle.textContent = 'HẾT LƯỢT! Chờ chuỗi gộp cuối...';
  } else if (isUrgent) {
    rhythmTitle.textContent = `SẮP HẾT LƯỢT! Còn ${state.dropsLeftInOrder} / ${totalDrops} lượt`;
  } else {
    rhythmTitle.textContent = `Còn ${state.dropsLeftInOrder} / ${totalDrops} lượt thả`;
  }

  hudGoldCount.textContent = `✦ Vàng: ${goldCount}/${GOLD_ORBS_FOR_BURST}`;
  hudGoldCount.classList.toggle('near-burst', goldCount >= GOLD_ORBS_FOR_BURST - 1);
  hudBronzeCount.textContent = `● Đồng: ${bronzeCount}`;
  hudBronzeCount.classList.toggle('has-bronze', bronzeCount > 0);

  rhythmPips.innerHTML = '';
  for (let i = 0; i < totalDrops; i += 1) {
    const pip = document.createElement('span');
    pip.className = `rhythm-pip${i < state.dropsLeftInOrder ? ' remaining' : ''}`;
    rhythmPips.appendChild(pip);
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
   Canvas Rendering: Pure Suika Fruits + Radiant Gold Orbs + Heavy Bronze Orbs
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
  viewScale = Math.min(availW / WORLD.width, availH / WORLD.height);
  viewOriginX = (rect.width - WORLD.width * viewScale) * 0.5;
  viewOriginY = padTop + (availH - WORLD.height * viewScale) * 0.5;
}

function drawFourPointStar(cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawGoldOrb(item, goldCount) {
  const px = toPxX(item.x);
  const py = toPxY(item.y);
  const r = item.radius * viewScale;
  const nearBurst = goldCount >= GOLD_ORBS_FOR_BURST - 1;
  const pulse = 1 + Math.sin(elapsedTimeSec * (nearBurst ? 9.5 : 5.0) + item.spawnSeq) * (nearBurst ? 0.07 : 0.03);

  ctx.save();
  ctx.translate(px, py);
  ctx.scale((item.scaleX || 1) * pulse, (item.scaleY || 1) * pulse);

  // Soft outer golden aura
  ctx.save();
  ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
  ctx.shadowBlur = nearBurst ? 16 : 9;
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#fef9c3');
  grad.addColorStop(0.45, '#f5c451');
  grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp gold rim
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = Math.max(1.8, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
  ctx.stroke();

  // Center gleaming star emblem
  ctx.fillStyle = '#fffbeb';
  drawFourPointStar(0, 0, r * 0.48, r * 0.19);

  // Orbiting mini sparkle when near burst
  if (nearBurst) {
    const a = elapsedTimeSec * 4.2 + item.spawnSeq;
    ctx.fillStyle = '#fef9c3';
    drawFourPointStar(Math.cos(a) * (r + 3.5), Math.sin(a) * (r + 3.5), 3.6, 1.3);
  }

  ctx.restore();
}

function drawBronzeOrb(item, isTargetedForSmash) {
  const px = toPxX(item.x);
  const py = toPxY(item.y);
  const r = item.radius * viewScale;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(item.angle || 0);
  ctx.scale(item.scaleX || 1, item.scaleY || 1);

  // Heavy hammered metallic bronze sphere
  const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.08, 0, 0, r);
  grad.addColorStop(0, '#eab682');
  grad.addColorStop(0.42, '#9a5a28');
  grad.addColorStop(0.85, '#593115');
  grad.addColorStop(1, '#331b0b');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Heavy outer iron-bronze rim
  ctx.strokeStyle = isTargetedForSmash ? '#fef08a' : '#d69c66';
  ctx.lineWidth = Math.max(2.5, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // Inner recessed metallic ring + 4 rivets to communicate "heavy blocker"
  ctx.strokeStyle = 'rgba(255, 224, 185, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 224, 185, 0.55)';
  for (let k = 0; k < 4; k += 1) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, Math.max(2, r * 0.065), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Upright bold lock/weight badge so player reads immediately that it won't merge
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = isTargetedForSmash ? '#fef08a' : 'rgba(255, 240, 220, 0.9)';
  ctx.font = `900 ${Math.max(10, Math.round(r * 0.34))}px ${UI_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isTargetedForSmash ? 'SẮP VỠ!' : 'ĐỒNG', 0, 1);
  ctx.restore();
}

function drawFruit(item) {
  const vis = getTierVisual(item.tier, meta.upgrades.decor);
  const px = toPxX(item.x);
  const py = toPxY(item.y);
  const r = item.radius * viewScale;

  ctx.save();
  ctx.translate(px, py);
  ctx.scale(item.scaleX || 1, item.scaleY || 1);

  if (item.highlightColor) {
    ctx.save();
    ctx.strokeStyle = item.highlightColor;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = item.highlightColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(item.angle || 0);
  ctx.fillStyle = vis.color;
  ctx.strokeStyle = item.isOverflowingItem ? '#ef4444' : vis.accent;
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.28, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  if (item.flashTimer > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.65, item.flashTimer * 2.5)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(10, Math.round(r * 0.72))}px ${UI_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 3;
  ctx.fillText(vis.code, 0, 1);

  ctx.restore();
}

function drawBurstBeams() {
  if (!pendingBurst || !physics) return;
  const goldSet = new Set(pendingBurst.goldOrbIds);
  const goldItems = physics.items.filter((it) => goldSet.has(it.id));
  const bronzeTarget = pendingBurst.smashedBronzeId
    ? physics.items.find((it) => it.id === pendingBurst.smashedBronzeId)
    : null;
  if (goldItems.length === 0) return;

  let cx = 0;
  let cy = 0;
  if (bronzeTarget) {
    cx = toPxX(bronzeTarget.x);
    cy = toPxY(bronzeTarget.y);
  } else {
    for (const g of goldItems) {
      cx += toPxX(g.x);
      cy += toPxY(g.y);
    }
    cx /= goldItems.length;
    cy /= goldItems.length;
  }

  ctx.save();
  ctx.strokeStyle = '#fef08a';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3.2;
  for (const g of goldItems) {
    ctx.beginPath();
    ctx.moveTo(toPxX(g.x), toPxY(g.y));
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScene() {
  const rect = canvasWrapper.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
  if (!state || !physics) return;

  const theme = shopStats.theme;
  const shake = physics.getShakeOffset(7);
  const { goldCount } = getBoardOrbCounts();

  ctx.save();
  ctx.translate(shake.x, shake.y);

  const bx = toPxX(0);
  const by = toPxY(0);
  const bw = WORLD.width * viewScale;
  const bh = WORLD.height * viewScale;

  // Bucket backdrop
  ctx.fillStyle = theme.bucketBg;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();

  // Overflow red line
  const overflowPy = toPxY(WORLD.overflowY);
  const dangerRatio = Math.min(1, physics.overflowElapsed / Math.max(0.5, physics.currentOverflowGrace));
  ctx.save();
  ctx.strokeStyle = dangerRatio > 0 ? '#ef4444' : 'rgba(229, 72, 77, 0.42)';
  ctx.lineWidth = dangerRatio > 0 ? 2.5 : 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(bx + 4, overflowPy);
  ctx.lineTo(bx + bw - 4, overflowPy);
  ctx.stroke();
  ctx.restore();

  if (dangerRatio > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(229, 72, 77, ${0.08 + dangerRatio * 0.16})`;
    ctx.fillRect(bx + 2, by + 2, bw - 4, overflowPy - by);
    ctx.fillStyle = '#fecaca';
    ctx.font = `900 11px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'right';
    ctx.fillText(`TRÀN ${Math.max(0, physics.currentOverflowGrace - physics.overflowElapsed).toFixed(1)}s`, bx + bw - 8, overflowPy - 6);
    ctx.restore();
  }

  // Aim guide + held fruit
  if (state.phase === 'PLAYING' && state.orderPhase === 'ACTIVE' && !pendingBurst && state.activeTool !== 'remove') {
    const curVis = getTierVisual(state.currentFruitTier, meta.upgrades.decor);
    const clampedX = Math.max(curVis.radius, Math.min(WORLD.width - curVis.radius, aimX));
    const ax = toPxX(clampedX);
    const ay = toPxY(WORLD.spawnY);
    const ar = curVis.radius * viewScale;

    ctx.save();
    ctx.strokeStyle = 'rgba(243, 237, 226, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(ax, ay + ar);
    ctx.lineTo(ax, toPxY(WORLD.height) - 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = curVis.color;
    ctx.strokeStyle = curVis.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ax, ay, ar, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(10, Math.round(ar * 0.72))}px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(curVis.code, ax, ay + 1);
    ctx.restore();
  }

  // Draw all bodies: Fruits, Gold Orbs, Bronze Orbs
  const smashTargetId = pendingBurst?.smashedBronzeId || null;
  for (const item of physics.items) {
    if (item.isMerging) continue;
    if (item.kind === 'gold_orb') drawGoldOrb(item, goldCount);
    else if (item.kind === 'bronze_orb') drawBronzeOrb(item, item.id === smashTargetId);
    else drawFruit(item);
  }

  drawBurstBeams();

  for (let i = shockwaveRings.length - 1; i >= 0; i -= 1) {
    const ring = shockwaveRings[i];
    ctx.save();
    ctx.globalAlpha = ring.alpha;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(toPxX(ring.x), toPxY(ring.y), ring.r * viewScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  physics.particles.draw(ctx, toPxX, toPxY, viewScale);

  // Bucket border
  ctx.strokeStyle = dangerRatio > 0
    ? '#ef4444'
    : (pendingBurst ? '#fde047' : theme.bucketBorder);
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

    const checkOverflow = !pendingBurst && state.orderPhase !== 'COMPLETING';
    const grace = getOverflowGraceSeconds(state.orderNumber);
    const stepRes = physics.step(dt, checkOverflow, grace);

    if (stepRes.overflowTriggered) {
      handleDayEnd();
    } else if (pendingBurst) {
      pendingBurst.timer -= dt;
      if (pendingBurst.timer <= 0) {
        executeGoldOrbBurst();
      }
    } else if (state.orderPhase === 'COMPLETING') {
      completeTimer -= dt;
      if (completeTimer <= 0) {
        finishOrderCompletion();
      }
    } else {
      // Check if an eligible target fruit already sits on the board (instant complete / clutch save!)
      const match = findOrderMatch(state.targetTier, physics.items);
      if (match) {
        beginOrderCompletion(match);
      } else if (state.orderPhase === 'SETTLING_FAIL') {
        failSettleTimer -= dt;
        if (failSettleTimer <= 0) {
          executeOrderFail();
        }
      }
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
  if (state.orderPhase !== 'ACTIVE' || pendingBurst) return;

  isPointerDown = true;
  activePointerId = e.pointerId;
  updateAimFromClientX(e.clientX);
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});

canvas.addEventListener('pointermove', (e) => {
  if (!state || state.phase !== 'PLAYING' || state.orderPhase !== 'ACTIVE' || pendingBurst) return;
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
  if (state?.phase === 'PLAYING' && state.orderPhase === 'ACTIVE' && !pendingBurst) attemptDrop();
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
    if (!e.repeat && state.orderPhase === 'ACTIVE' && !pendingBurst) {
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
btnGoShop.addEventListener('click', () => { sound.playClick(); openShopHub(); });
btnNextDayDirect.addEventListener('click', startNewDay);

btnResetMeta.addEventListener('click', () => {
  if (!window.confirm('Reset toàn bộ Xu, nâng cấp quán và kỷ lục v0.7 về Ngày 1?')) return;
  meta = createDefaultMeta();
  saveMeta();
  renderRestaurantHub();
});

window.addEventListener('resize', resizeCanvas);

// Boot
updateSoundIcons();
resizeCanvas();
renderRestaurantHub();
requestAnimationFrame(gameLoop);
