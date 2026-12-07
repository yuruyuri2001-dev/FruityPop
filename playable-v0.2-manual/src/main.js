/**
 * Suika Delivery - Ingredient Booster & Clear Board Prototype (Web)
 * 1 physical Fruit chain in bucket, 4 Tap-to-Deliver 1-to-1 orders (duplicates & 2x T2 allowed),
 * and Clear Board button/trigger to unlock Ingredient Boosters (Milk -> Ice Cream -> Tea).
 */

import {
  CHAINS,
  BOARD_CLEAR_BONUS_POINTS,
  JACKPOT_MAX_FRUIT_POP_POINTS,
  JACKPOT_WATER_POP_POINTS,
  RESCUE_COOLDOWN_SECONDS,
  FEVER_DURATION_DROPS,
  FEVER_EXTEND_PER_ORDER,
  FEVER_MAX_DROPS,
  isWaterUnlocked,
  getEffectiveScoreMultiplier,
  getOverflowGraceSeconds,
  getPrestigeReward,
  getRewardFruitTier,
  getTierVisual,
  rollSpawnTier,
  shouldTriggerRescueOrder,
  generateRescueOrder,
  matchOrder,
  getRequirementMatchFlags,
  decideAutoBoardSwitch,
  computeFeverCharge,
  getBoosterPhaseInfo,
  getPhaseOrderQuota,
  generateManualWaveOrders,
  computeMergeScore,
  computeOrderScore,
  createBoosterGameState
} from './core.js?v=manual1';

import {
  WORLD,
  SoundFX,
  PhysicsWorld
} from './physics-engine.js?v=manual1';

const HIGHSCORE_STORAGE_KEY = 'suika_booster_manual_highscore';
const UI_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MAX_DELTA = 0.1;
const DROP_COOLDOWN = 0.30;
const RESCUE_AUTO_DELIVER_DELAY = 0.35;
const AUTO_SWITCH_DELAY = 0.45;
const HOLD_THRESHOLD_SEC = 0.40;
const HOLD_DROP_INTERVAL = 0.26;

// DOM Elements
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const canvasWrapper = document.getElementById('canvas-wrapper');
const calloutLayer = document.getElementById('callout-layer');

const boosterLabel = document.getElementById('booster-label');
const multPill = document.getElementById('mult-pill');
const statScore = document.getElementById('stat-score');
const statHighscore = document.getElementById('stat-highscore');
const statusToast = document.getElementById('status-toast');

const btnRetryQuick = document.getElementById('btn-retry-quick');
const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const menuOverlay = document.getElementById('menu-overlay');
const btnStartGame = document.getElementById('btn-start-game');

const loseOverlay = document.getElementById('lose-overlay');
const loseBadge = document.getElementById('lose-badge');
const loseTitle = document.getElementById('lose-title');
const loseDesc = document.getElementById('lose-desc');
const loseStatScore = document.getElementById('lose-stat-score');
const loseStatBest = document.getElementById('lose-stat-best');
const loseStatOrders = document.getElementById('lose-stat-orders');
const btnLoseRetry = document.getElementById('btn-lose-retry');

const orderBar = document.querySelector('.order-bar');
const orderCardsContainer = document.getElementById('order-cards');
const evolutionBar = document.getElementById('evolution-bar');
const evolutionStrip = document.getElementById('evolution-strip');
const feverLabel = document.getElementById('fever-label');
const feverFill = document.getElementById('fever-fill');

const boardSwitchTabs = document.getElementById('board-switch-tabs');
const tabBoardFruit = document.getElementById('tab-board-fruit');
const tabBoardWater = document.getElementById('tab-board-water');
const waterUnlockOverlay = document.getElementById('water-unlock-overlay');
const btnWaterUnlockOk = document.getElementById('btn-water-unlock-ok');

const bottomBar = document.querySelector('.bottom-bar');
const phaseProgressCard = document.getElementById('phase-progress-card');
const phaseProgressSub = document.getElementById('phase-progress-sub');
const phaseProgressTitle = document.getElementById('phase-progress-title');
const phaseProgressFill = document.getElementById('phase-progress-fill');
const btnManualDeliver = document.getElementById('btn-manual-deliver');
const manualDeliverTitle = document.getElementById('manual-deliver-title');
const manualDeliverSub = document.getElementById('manual-deliver-sub');

const nextPreviewShape = document.getElementById('next-preview-shape');
const nextPreviewName = document.getElementById('next-preview-name');

// Runtime state
let sound = new SoundFX();
let physicsFruit = null;
let physicsWater = null;
let state = null;
let highScore = loadHighScore();
let isNewHighScore = false;
let aimX = WORLD.width * 0.5;
let dropCooldownTimer = 0;
let isPointerDown = false;
let activePointerId = null;
let pointerStartX = 0;
let pointerStartY = 0;
let pointerStartMs = 0;
let pointerHoldTime = 0;
let isSpaceDown = false;
let spaceHoldTime = 0;
let holdBurstActive = false;
let holdDropTimer = 0;
let lastTime = performance.now();
let elapsedTimeSec = 0;
let toastClearAtSec = -1;
let wasOrderReady = false;
let rescueAutoTimer = 0;
let autoSwitchTimer = 0;
let pendingSwitchTarget = null;
let shockwaveRings = [];

function getActiveBoard() {
  return state?.activeBoard === 'water' ? 'water' : 'fruit';
}

function getActivePhysics() {
  return getActiveBoard() === 'water' ? physicsWater : physicsFruit;
}

function getBoardMap() {
  return {
    fruit: physicsFruit ? physicsFruit.items : [],
    water: physicsWater ? physicsWater.items : []
  };
}

function spawnShockwaveRing(wx, wy, color = '#fde047', maxRadius = 2.6) {
  shockwaveRings.push({ x: wx, y: wy, r: 0.2, maxR: maxRadius, alpha: 0.9, color });
}

function spawnJuiceCallout({
  isCombo = false,
  comboCount = 0,
  isFantastic = false,
  isOverTier = false,
  isLegendary = false,
  isFeverBanner = false,
  isRescue = false,
  isRescueBanner = false,
  customBadge = '',
  customTitle = '',
  gained = 0
}) {
  if (!calloutLayer) return;
  const el = document.createElement('div');
  let variant = 'callout-tasty';
  let badgeText = '';
  let mainText = 'TASTY';

  if (isFeverBanner) {
    variant = 'callout-fever';
    badgeText = 'NHÂN ĐÔI ĐIỂM';
    mainText = 'FEVER ×2';
  } else if (isRescueBanner) {
    variant = 'callout-rescue';
    badgeText = 'THÙNG ĐANG ĐẦY';
    mainText = 'ĐƠN CỨU NGUY';
  } else if (isCombo && comboCount >= 1) {
    variant = 'callout-combo';
    badgeText = isOverTier ? 'VƯỢT CẤP • COMBO' : (comboCount >= 3 ? 'FEVER BÙNG NỔ' : 'FEVER COMBO');
    mainText = `COMBO ×${comboCount}`;
  } else if (isLegendary) {
    variant = 'callout-legendary';
    badgeText = customBadge || 'MỐC ĐỈNH';
    mainText = customTitle || 'UNBELIEVABLE';
  } else if (isRescue) {
    variant = 'callout-rescue';
    badgeText = 'DỌN BÀN';
    mainText = 'CỨU NGUY XONG';
  } else if (isFantastic || isOverTier) {
    variant = 'callout-fantastic';
    badgeText = isOverTier ? 'VƯỢT CẤP' : 'XUẤT SẮC';
    mainText = 'FANTASTIC';
  }

  el.className = `juice-callout ${variant}`;
  const driftX = (isFeverBanner || isRescueBanner) ? 0 : (Math.random() - 0.5) * 24;
  el.style.left = `calc(50% + ${driftX.toFixed(0)}px)`;
  if (isFeverBanner) {
    el.style.top = '26%';
  } else if (isRescueBanner) {
    el.style.top = '22%';
  }

  if (badgeText) {
    const badgeEl = document.createElement('span');
    badgeEl.className = 'juice-callout-badge';
    badgeEl.textContent = badgeText;
    el.appendChild(badgeEl);
  }

  const mainEl = document.createElement('span');
  mainEl.className = 'juice-callout-main';
  mainEl.textContent = mainText;
  if (isCombo) {
    mainEl.style.fontSize = `${Math.min(40, 28 + comboCount * 3)}px`;
  }

  el.appendChild(mainEl);

  if (gained > 0 || isRescue) {
    const subEl = document.createElement('span');
    subEl.className = 'juice-callout-sub tabular';
    const feverBonusStr = isRescue ? ' • +Hưng phấn' : '';
    subEl.textContent = `+${gained.toLocaleString('vi-VN')}đ${feverBonusStr}`;
    el.appendChild(subEl);
  }

  calloutLayer.appendChild(el);
  setTimeout(() => el.remove(), isFeverBanner ? 1150 : 960);
}

function spawnFlyingFruitOrb(item, targetCardEl, tierInfo, isMilestone = false) {
  if (!canvas || !targetCardEl || !tierInfo) return;
  const canvasRect = canvas.getBoundingClientRect();
  const cardRect = targetCardEl.getBoundingClientRect();
  if (canvasRect.width <= 0 || cardRect.width <= 0) return;

  const startX = canvasRect.left + toPxX(item.x);
  const startY = canvasRect.top + toPxY(item.y);
  const endX = cardRect.left + cardRect.width * 0.5;
  const endY = cardRect.top + cardRect.height * 0.5;

  const diameter = Math.max(22, Math.min(48, Math.round(item.radius * viewScale * 1.9)));
  const orb = document.createElement('div');
  orb.className = 'flying-fruit-orb tabular';
  orb.style.width = `${diameter}px`;
  orb.style.height = `${diameter}px`;
  orb.style.left = `${-diameter * 0.5}px`;
  orb.style.top = `${-diameter * 0.5}px`;
  orb.style.fontSize = `${Math.max(10, Math.round(diameter * 0.44))}px`;
  orb.style.backgroundColor = isMilestone ? '#f59e0b' : tierInfo.color;
  orb.style.borderColor = isMilestone ? '#fef08a' : tierInfo.accent;
  orb.textContent = tierInfo.code;
  document.body.appendChild(orb);

  const ctrlX = (startX + endX) * 0.5 + (startX < endX ? -28 : 28);
  const ctrlY = Math.min(startY, endY) - 46;
  const durationMs = 380;
  const t0 = performance.now();

  function tick(now) {
    const raw = Math.min(1, (now - t0) / durationMs);
    const t = 1 - (1 - raw) * (1 - raw);
    const inv = 1 - t;
    const x = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
    const y = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;
    const scale = 1 - 0.45 * raw;
    const opacity = raw < 0.8 ? 1 : Math.max(0, 1 - (raw - 0.8) / 0.2);

    orb.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    orb.style.opacity = String(opacity);

    if (raw < 1) {
      requestAnimationFrame(tick);
    } else {
      orb.remove();
      if (targetCardEl.isConnected) {
        targetCardEl.classList.remove('delivering');
        void targetCardEl.offsetWidth;
        targetCardEl.classList.add('delivering');
      }
    }
  }

  requestAnimationFrame(tick);
}

// Drawing transform state
let viewScale = 1;
let viewOriginX = 0;
let viewOriginY = 0;

function toPxX(wx) {
  return viewOriginX + wx * viewScale;
}

function toPxY(wy) {
  return viewOriginY + wy * viewScale;
}

function toWorldX(px) {
  return (px - viewOriginX) / viewScale;
}

function loadHighScore() {
  try {
    const val = parseInt(localStorage.getItem(HIGHSCORE_STORAGE_KEY) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(val) {
  try {
    localStorage.setItem(HIGHSCORE_STORAGE_KEY, String(val));
  } catch {
    // Ignore storage errors
  }
}

function showToast(msg, durationSec = 3.0) {
  if (!statusToast) return;
  statusToast.textContent = msg;
  statusToast.classList.remove('hidden');
  toastClearAtSec = elapsedTimeSec + durationSec;
}

function awardScore(delta) {
  if (!state || delta <= 0) return;
  state.score += delta;
  if (state.score > highScore) {
    highScore = state.score;
    isNewHighScore = true;
    saveHighScore(highScore);
  }
}

function grantBonusFruitReward() {
  if (!state) return 0;
  const rewardTier = getRewardFruitTier(state.boosterLevel, 'fruit');
  if (rewardTier > state.nextFruitTier) {
    state.nextFruitTier = rewardTier;
  }
  if (isWaterUnlocked(state.boosterLevel)) {
    const waterReward = getRewardFruitTier(state.boosterLevel, 'water');
    if (waterReward > state.waterNextTier) {
      state.waterNextTier = waterReward;
    }
  }
  updateNextPreviewUI();
  // Pause active hold-burst briefly so the player can aim their reward item cleanly
  holdBurstActive = false;
  pointerHoldTime = 0;
  spaceHoldTime = 0;
  return state.nextFruitTier;
}

function getEffectiveMultiplier() {
  if (!state) return 1;
  return getEffectiveScoreMultiplier(state.scoreMultiplier, state.feverDropsLeft, state.feverComboCount);
}

function activateFeverMode(showBanner = true) {
  const activePhys = getActivePhysics();
  if (!state || !activePhys) return 0;
  state.feverCharge = 0;
  state.feverDropsLeft = FEVER_DURATION_DROPS;
  state.feverComboCount = 0;

  spawnShockwaveRing(WORLD.width * 0.5, WORLD.height * 0.65, '#fde047', 3.6);
  activePhys.particles.spawn(WORLD.width * 0.5, WORLD.height * 0.65, '#f59e0b', 24);
  if (showBanner) {
    spawnJuiceCallout({ isFeverBanner: true });
  }
  sound.playWin();
  activePhys.triggerHitstop(0.05);
  activePhys.addTrauma(0.45);
  return 0;
}

/**
 * Advance to next Wave / Ingredient Booster while keeping ALL board items intact.
 */
function triggerWaveAdvance(feverActivated = false) {
  const activePhys = getActivePhysics();
  if (!state || !activePhys) return;

  const effMult = getEffectiveMultiplier();
  const bonus = Math.round(BOARD_CLEAR_BONUS_POINTS * effMult);
  awardScore(bonus);
  state.boardClears += 1;
  state.boosterLevel += 1;
  state.deliveredInPhase = 0;
  state.savedMainOrder = null;

  const nextPhase = getBoosterPhaseInfo(state.boosterLevel);
  state.scoreMultiplier = nextPhase.multiplier;
  wasOrderReady = false;
  rescueAutoTimer = 0;
  autoSwitchTimer = 0;
  pendingSwitchTarget = null;
  state.activeOrders = generateManualWaveOrders(state.boosterLevel, Math.random);
  const rewardTier = grantBonusFruitReward();

  sound.playWin();
  activePhys.triggerHitstop(0.05);
  activePhys.addTrauma(0.4);
  physicsFruit?.suppressOverflowFor(0.6);
  physicsWater?.suppressOverflowFor(0.6);
  activePhys.particles.spawn(WORLD.width * 0.5, WORLD.height * 0.4, nextPhase.badgeColor, 24);

  if (isWaterUnlocked(state.boosterLevel) && !state.waterUnlockedShown) {
    state.waterUnlockedShown = true;
    isPointerDown = false;
    activePointerId = null;
    isSpaceDown = false;
    holdBurstActive = false;
    waterUnlockOverlay?.classList.remove('hidden');
  }

  const feverTag = feverActivated ? ' • FEVER ×2' : '';
  const waterGift = isWaterUnlocked(state.boosterLevel) ? ` & Nước W${state.waterNextTier}` : '';
  showToast(
    `STAGE ${state.boosterLevel + 1} • ${nextPhase.shortName.toUpperCase()} (×${nextPhase.multiplier}) + Mồi T${rewardTier}${waterGift}${feverTag}`,
    3.4
  );
  renderHUD();
  renderFeverBar();
  updateNextPreviewUI();
  renderEvolutionStrip();
  renderOrderBar();
  updateBoardSwitchUI();
}

function handleMerge(itemA, itemB, nextTier, x, y) {
  const chainId = itemA.chainId === 'water' ? 'water' : 'fruit';
  const targetPhysics = chainId === 'water' ? physicsWater : physicsFruit;
  if (!targetPhysics) return;
  targetPhysics.removeItemsByIds([itemA.id, itemB.id]);

  const chain = CHAINS[chainId];
  const maxTier = chain.maxTier;
  const effMult = getEffectiveMultiplier();

  if (nextTier <= maxTier) {
    targetPhysics.spawnItem({
      chainId,
      tier: nextTier,
      x,
      y,
      hasEnteredBucket: true
    });
    awardScore(computeMergeScore(nextTier, effMult));
    if (chainId === 'water') {
      if (nextTier > state.waterMaxTierReached) {
        state.waterMaxTierReached = nextTier;
      }
      if (nextTier === maxTier) {
        spawnJuiceCallout({ isFantastic: true, gained: computeMergeScore(nextTier, effMult) });
      }
    } else {
      if (nextTier > state.maxTierReached) {
        state.maxTierReached = nextTier;
      }
      const prestige = getPrestigeReward(nextTier);
      if (prestige) {
        if (!state.prestigeCounts) state.prestigeCounts = { 9: 0, 10: 0, 11: 0 };
        state.prestigeCounts[nextTier] = (state.prestigeCounts[nextTier] || 0) + 1;

        const peakBonus = Math.round(prestige.points * effMult);
        awardScore(peakBonus);
        if (state.feverDropsLeft <= 0) {
          activateFeverMode(false);
        } else {
          state.feverDropsLeft = Math.min(FEVER_MAX_DROPS, state.feverDropsLeft + 2);
        }
        spawnShockwaveRing(x, y, '#facc15', 3.4);
        targetPhysics.particles.spawn(x, y, '#facc15', 24);
        spawnJuiceCallout({
          isLegendary: true,
          customBadge: `THÀNH TỰU ĐỈNH • +${prestige.clearStage ? 'QUA STAGE' : `${prestige.orderProgress} ĐƠN`}`,
          customTitle: prestige.label,
          gained: peakBonus
        });

        const quota = getPhaseOrderQuota(state.boosterLevel);
        let creditsLeft = prestige.clearStage ? quota : prestige.orderProgress;
        for (let i = 0; i < state.activeOrders.length && creditsLeft > 0; i += 1) {
          const ord = state.activeOrders[i];
          if (ord && !ord.delivered && !ord.isRescue) {
            ord.delivered = true;
            ord.clearedByPrestige = true;
            state.deliveredInPhase += 1;
            state.totalDelivered += 1;
            creditsLeft -= 1;
          }
        }

        if (prestige.clearStage || state.deliveredInPhase >= quota) {
          triggerWaveAdvance(true);
        } else {
          showToast(
            `★ ${prestige.label}! +${peakBonus.toLocaleString('vi-VN')}đ • +${prestige.orderProgress} đơn (${state.deliveredInPhase}/${quota}) • Quả được giữ lại!`,
            3.2
          );
          renderOrderBar();
        }
      }
    }
  } else {
    if (chainId === 'water') {
      state.waterMaxTierReached = maxTier;
      const waterJackpot = Math.round(JACKPOT_WATER_POP_POINTS * effMult);
      awardScore(waterJackpot);
      spawnJuiceCallout({ isLegendary: true, gained: waterJackpot });
      showToast(`SÓNG ĐẠI DƯƠNG +${waterJackpot.toLocaleString('vi-VN')}đ`, 3.0);
    } else {
      state.maxTierReached = maxTier;
      const jackpot = Math.round(JACKPOT_MAX_FRUIT_POP_POINTS * effMult);
      awardScore(jackpot);
      spawnJuiceCallout({ isLegendary: true, gained: jackpot });
      showToast(`JACKPOT DƯA HẤU +${jackpot.toLocaleString('vi-VN')}đ`, 3.0);
    }
  }

  targetPhysics.triggerHitstop(0.035);
  targetPhysics.addTrauma(nextTier > maxTier ? 0.5 : 0.25);
  sound.playMerge(Math.min(nextTier, maxTier));

  const tierInfo = getTierVisual(Math.min(nextTier, maxTier), state.boosterLevel, chainId);
  if (tierInfo) {
    targetPhysics.particles.spawn(x, y, tierInfo.color, nextTier > maxTier ? 22 : 12);
  }

  renderHUD();
  renderEvolutionStrip();
  updateOrderHighlights();
  updatePhaseProgressUI();
}

function startNewRun(showMenu = false) {
  state = createBoosterGameState();
  state.activeOrders = generateManualWaveOrders(0, Math.random);
  isNewHighScore = false;
  aimX = WORLD.width * 0.5;
  dropCooldownTimer = 0.2;
  toastClearAtSec = -1;
  wasOrderReady = false;
  rescueAutoTimer = 0;
  autoSwitchTimer = 0;
  pendingSwitchTarget = null;
  shockwaveRings = [];
  isPointerDown = false;
  activePointerId = null;
  isSpaceDown = false;
  pointerHoldTime = 0;
  spaceHoldTime = 0;
  holdBurstActive = false;
  if (calloutLayer) calloutLayer.innerHTML = '';
  statusToast?.classList.add('hidden');
  waterUnlockOverlay?.classList.add('hidden');

  if (!physicsFruit) {
    physicsFruit = new PhysicsWorld(handleMerge, { isLiquid: false, idPrefix: 'fruit' });
  } else {
    physicsFruit.reset();
  }
  if (!physicsWater) {
    physicsWater = new PhysicsWorld(handleMerge, { isLiquid: true, idPrefix: 'water' });
  } else {
    physicsWater.reset();
  }

  loseOverlay.classList.add('hidden');
  if (showMenu) {
    menuOverlay.classList.remove('hidden');
  } else {
    menuOverlay.classList.add('hidden');
  }

  renderHUD();
  renderFeverBar();
  renderEvolutionStrip();
  renderOrderBar();
  updateNextPreviewUI();
  updatePhaseProgressUI();
  updateBoardSwitchUI();
}

function renderFeverBar() {
  if (!state) return;
  const isFever = state.feverDropsLeft > 0;
  evolutionBar?.classList.toggle('fever-active', isFever);
  canvasWrapper?.classList.toggle('fever-active', isFever);

  if (isFever) {
    const pct = Math.min(100, Math.round((state.feverDropsLeft / FEVER_MAX_DROPS) * 100));
    const comboStr = state.feverComboCount > 0 ? `COMBO ×${state.feverComboCount} • ` : '';
    if (feverLabel) {
      feverLabel.textContent = `FEVER ${comboStr}Còn ${state.feverDropsLeft} lượt (+${FEVER_EXTEND_PER_ORDER}/đơn)`;
    }
    if (feverFill) feverFill.style.width = `${pct}%`;
  } else {
    const charge = Math.min(100, Math.max(0, Math.round(state.feverCharge)));
    if (feverLabel) feverLabel.textContent = `Hưng phấn ${charge}% • Đầy = ×2 điểm`;
    if (feverFill) feverFill.style.width = `${charge}%`;
  }
}

function formatPrestigeSummary(counts) {
  if (!counts) return '';
  const parts = [];
  if (counts[9] > 0) parts.push(`Lv9×${counts[9]}`);
  if (counts[10] > 0) parts.push(`Lv10×${counts[10]}`);
  if (counts[11] > 0) parts.push(`Lv11×${counts[11]}`);
  return parts.join(' · ');
}

function renderEvolutionStrip() {
  if (!evolutionStrip || !state) return;
  evolutionStrip.innerHTML = '';
  const chainId = getActiveBoard();
  const maxTier = CHAINS[chainId].maxTier;
  const unlockedMax = chainId === 'water' ? state.waterMaxTierReached : state.maxTierReached;

  for (let t = 1; t <= maxTier; t += 1) {
    const tierInfo = getTierVisual(t, state.boosterLevel, chainId);
    const node = document.createElement('span');
    node.className = 'evo-node tabular';
    const pCount = chainId === 'fruit' && t >= 9 ? (state.prestigeCounts?.[t] || 0) : 0;
    node.textContent = chainId === 'water'
      ? `W${tierInfo.code}`
      : (pCount > 1 ? `★${tierInfo.code}×${pCount}` : (pCount === 1 ? `★${tierInfo.code}` : tierInfo.code));
    node.title = pCount > 0
      ? `${tierInfo.name} (Cấp ${t}) • Đã đạt ${pCount} lần!`
      : `${tierInfo.name} (Cấp ${t})`;

    if (t <= unlockedMax) {
      node.classList.add('unlocked');
      node.style.backgroundColor = tierInfo.color;
      node.style.borderColor = tierInfo.accent;
      if (t === unlockedMax) {
        node.classList.add('current');
      }
    }
    if (pCount > 0) {
      node.classList.add('prestige-earned');
    }

    evolutionStrip.appendChild(node);
  }
}

function renderHUD() {
  if (!state) return;
  const phase = getBoosterPhaseInfo(state.boosterLevel);
  const showBooster = state.boosterLevel >= 1;
  const isFever = state.feverDropsLeft > 0;
  boosterLabel.classList.toggle('hidden', !showBooster);
  multPill.classList.toggle('hidden', !showBooster && !isFever);
  multPill.classList.toggle('fever-active', isFever);
  if (showBooster) {
    boosterLabel.textContent = `Stage ${state.boosterLevel + 1} • ${phase.shortName}`;
    boosterLabel.style.backgroundColor = phase.badgeColor;
  }
  if (showBooster || isFever) {
    multPill.textContent = isFever ? `FEVER ×${getEffectiveMultiplier()}` : `×${state.scoreMultiplier}`;
  }
  statScore.textContent = state.score.toLocaleString('vi-VN');
  statHighscore.textContent = highScore.toLocaleString('vi-VN');
}

function updateMuteUI() {
  if (sound.isMuted) {
    iconSoundOn.classList.add('hidden');
    iconSoundOff.classList.remove('hidden');
  } else {
    iconSoundOn.classList.remove('hidden');
    iconSoundOff.classList.add('hidden');
  }
}

function updateNextPreviewUI() {
  if (!state) return;
  const chainId = getActiveBoard();
  const nextTier = chainId === 'water' ? state.waterNextTier : state.nextFruitTier;
  const tierInfo = getTierVisual(nextTier, state.boosterLevel, chainId);
  if (!tierInfo) return;

  nextPreviewShape.style.backgroundColor = tierInfo.color;
  nextPreviewShape.style.borderColor = tierInfo.accent;
  nextPreviewShape.style.borderRadius = chainId === 'water' ? '50% 50% 50% 18%' : '50%';
  nextPreviewShape.textContent = chainId === 'water' ? `W${tierInfo.code}` : tierInfo.code;
  nextPreviewName.textContent = tierInfo.name;
}

function updateBoardSwitchUI(precomputed = null) {
  if (!state || !boardSwitchTabs) return;
  const unlocked = isWaterUnlocked(state.boosterLevel);
  boardSwitchTabs.classList.toggle('hidden', !unlocked);
  if (!unlocked) return;

  const active = getActiveBoard();
  tabBoardFruit?.classList.toggle('active', active === 'fruit');
  tabBoardWater?.classList.toggle('active', active === 'water');

  let fruitReady = false;
  let waterReady = false;
  if (precomputed) {
    fruitReady = Boolean(precomputed.fruitReady);
    waterReady = Boolean(precomputed.waterReady);
  } else {
    const boardMap = getBoardMap();
    state.activeOrders.forEach((order) => {
      if (!order || order.delivered) return;
      const flags = getRequirementMatchFlags(order.requirements, boardMap, { allowCovered: true });
      order.requirements.forEach((req, idx) => {
        if (req.chainId === 'water' && flags[idx]) waterReady = true;
        if (req.chainId === 'fruit' && flags[idx]) fruitReady = true;
      });
    });
  }
  tabBoardFruit?.classList.toggle('has-ready', fruitReady);
  tabBoardWater?.classList.toggle('has-ready', waterReady);
}

function switchBoard(targetBoard) {
  if (!state || !isWaterUnlocked(state.boosterLevel)) return;
  const normalized = targetBoard === 'water' ? 'water' : 'fruit';
  if (state.activeBoard === normalized) return;

  state.activeBoard = normalized;
  isPointerDown = false;
  activePointerId = null;
  pointerHoldTime = 0;
  holdBurstActive = false;
  sound.playClick();

  const currentTier = normalized === 'water' ? state.waterCurrentTier : state.currentFruitTier;
  const info = getTierVisual(currentTier, state.boosterLevel, normalized);
  if (info) {
    aimX = Math.max(info.radius, Math.min(WORLD.width - info.radius, aimX));
  }

  canvas.style.opacity = '0.65';
  canvas.style.transform = normalized === 'water' ? 'translateX(14px)' : 'translateX(-14px)';
  requestAnimationFrame(() => {
    canvas.style.opacity = '1';
    canvas.style.transform = 'translateX(0)';
  });

  renderEvolutionStrip();
  updateNextPreviewUI();
  updateBoardSwitchUI();
  updateOrderHighlights();
}

function getActiveOrderReadyState() {
  if (!state || state.phase !== 'PLAYING' || !physicsFruit || !physicsWater) {
    return { order: null, primaryIndex: -1, readyCount: 0, isReady: false };
  }
  const boardMap = getBoardMap();
  let bestOrder = null;
  let bestIndex = -1;
  let bestMult = -1;
  let readyCount = 0;

  state.activeOrders.forEach((order, idx) => {
    if (!order || order.delivered || order.isRescue) return;
    const match = matchOrder(order.requirements, boardMap, { allowCovered: true });
    if (match.isReady) {
      readyCount += 1;
      const mult = order.difficultyMultiplier || 1;
      if (mult >= bestMult) {
        bestMult = mult;
        bestOrder = order;
        bestIndex = idx;
      }
    }
  });

  return { order: bestOrder, primaryIndex: bestIndex, readyCount, isReady: readyCount > 0 };
}

function deliverBestReadyOrder() {
  const { primaryIndex, isReady } = getActiveOrderReadyState();
  if (isReady && primaryIndex >= 0) {
    deliverOrder(primaryIndex);
  }
}

function updatePhaseProgressUI(precomputed = null) {
  if (!state) return;
  bottomBar?.classList.remove('compact');

  const { order, primaryIndex, readyCount, isReady } = precomputed || getActiveOrderReadyState();
  const showManualBtn = Boolean(isReady && order && state.phase === 'PLAYING');

  if (showManualBtn) {
    phaseProgressCard?.classList.add('hidden');
    if (btnManualDeliver) {
      btnManualDeliver.classList.remove('hidden');
      btnManualDeliver.classList.toggle('rescue', false);
      btnManualDeliver.classList.toggle('milestone', Boolean(order.isMilestone));
    }
    if (manualDeliverTitle) {
      manualDeliverTitle.textContent = readyCount > 1
        ? `GIAO ĐƠN #${primaryIndex + 1} (${readyCount} sẵn)`
        : `GIAO ĐƠN #${primaryIndex + 1}`;
    }
    if (manualDeliverSub) {
      manualDeliverSub.textContent = order.resultTitle
        ? `${order.resultTitle} (F)`
        : 'Bấm để giao (F)';
    }
  } else {
    phaseProgressCard?.classList.remove('hidden');
    btnManualDeliver?.classList.add('hidden');
  }

  const quota = getPhaseOrderQuota(state.boosterLevel);
  const progress = Math.min(quota, state.deliveredInPhase);
  const nextPhase = getBoosterPhaseInfo(state.boosterLevel + 1);
  const pct = Math.min(100, Math.round((progress / quota) * 100));

  if (phaseProgressSub) {
    phaseProgressSub.textContent = `Stage ${state.boosterLevel + 2} → ${nextPhase.shortName} (×${nextPhase.multiplier})`;
  }
  if (phaseProgressTitle) {
    phaseProgressTitle.textContent = `Giao ${progress} / ${quota}`;
  }
  if (phaseProgressFill) {
    phaseProgressFill.style.width = `${pct}%`;
  }
}

function renderOrderBar() {
  if (!state) return;
  orderCardsContainer.innerHTML = '';
  orderCardsContainer.classList.add('grid-4');

  state.activeOrders.forEach((order, orderIdx) => {
    const card = document.createElement('div');
    if (!order || order.delivered) {
      card.className = 'order-card order-card-compact completed';
      const done = document.createElement('span');
      done.className = 'order-done-label';
      done.textContent = order?.clearedByPrestige ? '★ ĐỈNH' : (order?.isRescue ? '✓ CỨU' : '✓ XONG');
      card.appendChild(done);
      orderCardsContainer.appendChild(card);
      return;
    }

    const roleClass = order.isRescue ? 'rescue' : (order.isMilestone ? 'milestone' : 'main');
    card.className = `order-card order-card-compact ${roleClass}`;
    card.dataset.orderId = order.id;

    const topBadge = document.createElement('span');
    topBadge.className = `order-compact-badge ${roleClass}`;
    topBadge.textContent = order.isRescue
      ? 'CỨU NGUY'
      : (order.isMilestone ? 'MỐC ĐỈNH' : `ĐƠN #${orderIdx + 1}`);

    const itemsList = document.createElement('div');
    itemsList.className = 'order-items-list order-items-compact';

    order.requirements.forEach((req) => {
      const chainId = req.chainId === 'water' ? 'water' : 'fruit';
      const tierInfo = getTierVisual(req.tier, state.boosterLevel, chainId);
      const chip = document.createElement('div');
      chip.className = `order-item-chip order-chip-compact ${chainId === 'water' ? 'chip-water' : ''}`;

      const icon = document.createElement('span');
      icon.className = `order-shape-icon ${chainId === 'water' ? 'order-shape-water' : 'order-shape-circle'}`;
      if (tierInfo) {
        icon.style.backgroundColor = tierInfo.color;
        icon.style.borderColor = tierInfo.accent;
        const prefix = chainId === 'water' ? 'W' : '';
        icon.textContent = req.allowHigher ? `${prefix}${tierInfo.code}+` : `${prefix}${tierInfo.code}`;
      }
      chip.appendChild(icon);

      if ((req.qty ?? 1) > 1) {
        const qtyEl = document.createElement('span');
        qtyEl.className = 'order-item-qty';
        qtyEl.textContent = `×${req.qty}`;
        chip.appendChild(qtyEl);
      }

      itemsList.appendChild(chip);
    });

    const deliverBtn = document.createElement('span');
    deliverBtn.className = 'btn-deliver';
    deliverBtn.textContent = order.isRescue ? 'TỰ XẢ' : 'GIAO';

    card.onclick = () => {
      if (order.delivered || order.isRescue) return;
      sound.init();
      deliverOrder(orderIdx);
    };

    card.appendChild(topBadge);
    card.appendChild(itemsList);
    card.appendChild(deliverBtn);
    orderCardsContainer.appendChild(card);
  });

  updateOrderHighlights();
  updatePhaseProgressUI();
}

function updateOrderHighlights() {
  const activePhys = getActivePhysics();
  if (!state || !activePhys) return;

  const boardMap = getBoardMap();
  const cards = orderCardsContainer.querySelectorAll('.order-card');
  const highlightedIds = new Set();
  let manualReadyCount = 0;
  let fruitReady = false;
  let waterReady = false;
  let bestOrder = null;
  let bestIndex = -1;
  let bestMult = -1;

  state.activeOrders.forEach((order, idx) => {
    if (!order || order.delivered) return;
    const card = cards[idx];
    const match = matchOrder(order.requirements, boardMap, { allowCovered: true });
    const reqFlags = getRequirementMatchFlags(order.requirements, boardMap, { allowCovered: true });

    order.requirements.forEach((req, rIdx) => {
      if (req.chainId === 'water' && reqFlags[rIdx]) waterReady = true;
      if (req.chainId === 'fruit' && reqFlags[rIdx]) fruitReady = true;
    });

    if (match.isReady && !order.isRescue) {
      manualReadyCount += 1;
      const mult = order.difficultyMultiplier || 1;
      if (mult >= bestMult) {
        bestMult = mult;
        bestOrder = order;
        bestIndex = idx;
      }
    }

    if (card) {
      card.classList.toggle('ready', match.isReady);
      const chips = card.querySelectorAll('.order-item-chip');
      chips.forEach((chip, reqIdx) => {
        chip.classList.toggle('matched', Boolean(reqFlags[reqIdx]));
      });
    }

    if (match.isReady) {
      match.matchedIds.forEach((id) => highlightedIds.add(id));
    }
  });

  const anyManualReady = manualReadyCount > 0;
  if (anyManualReady && !wasOrderReady && state.phase === 'PLAYING') {
    sound.playClick();
  }
  wasOrderReady = anyManualReady;

  for (const phys of [physicsFruit, physicsWater]) {
    if (!phys) continue;
    phys.items.forEach((item) => {
      item.isHighlighted = highlightedIds.has(item.id);
      item.isCoveredMatch = false;
    });
  }

  updateBoardSwitchUI({ fruitReady, waterReady });
  updatePhaseProgressUI({ order: bestOrder, primaryIndex: bestIndex, readyCount: manualReadyCount, isReady: anyManualReady });
}

function processRescueAutoDeliver(dt) {
  if (!state || !physicsFruit || !physicsWater || state.phase !== 'PLAYING') {
    rescueAutoTimer = 0;
    return;
  }
  const rescueIdx = state.activeOrders.findIndex((o) => o && !o.delivered && o.isRescue);
  if (rescueIdx === -1) {
    rescueAutoTimer = 0;
    return;
  }
  const rescueOrder = state.activeOrders[rescueIdx];
  const match = matchOrder(rescueOrder.requirements, getBoardMap(), { allowCovered: true });
  if (!match.isReady) {
    // Rescue items merged or changed before auto-deliver fired: restore original main order immediately so slot never locks
    rescueAutoTimer = 0;
    if (state.savedMainOrder && state.savedMainOrder.slotIdx === rescueIdx && state.savedMainOrder.order) {
      state.activeOrders[rescueIdx] = state.savedMainOrder.order;
      state.savedMainOrder = null;
      renderOrderBar();
    }
    return;
  }
  rescueAutoTimer += dt;
  if (rescueAutoTimer >= RESCUE_AUTO_DELIVER_DELAY) {
    rescueAutoTimer = 0;
    deliverOrder(rescueIdx);
  }
}

function processAutoBoardSwitch(dt) {
  if (!state || !physicsFruit || !physicsWater || state.phase !== 'PLAYING') {
    autoSwitchTimer = 0;
    pendingSwitchTarget = null;
    return;
  }

  const desiredBoard = decideAutoBoardSwitch({
    activeBoard: getActiveBoard(),
    activeOrders: state.activeOrders,
    boardMap: getBoardMap(),
    waterUnlocked: isWaterUnlocked(state.boosterLevel)
  });

  if (!desiredBoard) {
    autoSwitchTimer = 0;
    pendingSwitchTarget = null;
    return;
  }

  if (pendingSwitchTarget !== desiredBoard) {
    pendingSwitchTarget = desiredBoard;
    autoSwitchTimer = 0;
    isPointerDown = false;
    activePointerId = null;
    isSpaceDown = false;
    pointerHoldTime = 0;
    spaceHoldTime = 0;
    holdBurstActive = false;
    showToast(
      desiredBoard === 'water'
        ? 'Đủ Quả ✓ → Tự chuyển sang Thùng Nước!'
        : 'Đủ Nước ✓ → Tự chuyển về Thùng Quả!',
      1.6
    );
  }

  autoSwitchTimer += dt;
  if (autoSwitchTimer >= AUTO_SWITCH_DELAY) {
    const target = pendingSwitchTarget;
    autoSwitchTimer = 0;
    pendingSwitchTarget = null;
    switchBoard(target);
  }
}

function maybeSwapInRescueOrder() {
  const activePhys = getActivePhysics();
  if (!state || !activePhys || state.phase !== 'PLAYING') return;

  const hasActiveRescue = state.activeOrders.some((o) => o && !o.delivered && o.isRescue);
  if (hasActiveRescue) return;

  const boardMap = getBoardMap();
  const anyMainReady = state.activeOrders.some((o) => {
    if (!o || o.delivered || o.isRescue) return false;
    return matchOrder(o.requirements, boardMap, { allowCovered: true }).isReady;
  });
  if (anyMainReady) return;

  const targetSlotIdx = state.activeOrders.findIndex((o) => o && !o.delivered && !o.isRescue);
  if (targetSlotIdx === -1) return;

  const activeBoard = getActiveBoard();
  if (
    !shouldTriggerRescueOrder(
      activePhys.items,
      state.activeOrders[targetSlotIdx],
      activePhys.overflowElapsed,
      WORLD.height,
      state.rescueCooldown,
      activeBoard
    )
  ) {
    return;
  }

  const rescueOrder = generateRescueOrder(
    activePhys.items,
    state.boosterLevel,
    activePhys.overflowElapsed,
    Math.random,
    activeBoard
  );
  if (!rescueOrder) return;

  state.savedMainOrder = { slotIdx: targetSlotIdx, order: state.activeOrders[targetSlotIdx] };
  rescueOrder.delivered = false;
  state.activeOrders[targetSlotIdx] = rescueOrder;
  rescueAutoTimer = 0;
  spawnJuiceCallout({ isRescueBanner: true });
  renderOrderBar();
}

function deliverOrder(orderIndex) {
  const activePhys = getActivePhysics();
  if (!state || !activePhys || state.phase !== 'PLAYING') return;

  const order = state.activeOrders[orderIndex];
  if (!order || order.delivered) return;

  const match = matchOrder(order.requirements, getBoardMap(), { allowCovered: true });
  if (!match.isReady) return;

  wasOrderReady = false;
  autoSwitchTimer = 0;
  pendingSwitchTarget = null;
  if (order.isRescue) {
    rescueAutoTimer = 0;
    state.savedMainOrder = null;
  }
  const wasInFever = state.feverDropsLeft > 0;
  if (wasInFever) {
    state.feverComboCount += 1;
  }
  sound.playDeliver(wasInFever ? state.feverComboCount : 0);
  activePhys.triggerHitstop(order.isMilestone ? 0.06 : 0.045);
  activePhys.addTrauma(order.isMilestone ? 0.5 : 0.35);

  const targetCardEl = orderCardsContainer.children[orderIndex] || null;
  const matchedIdSet = new Set(match.matchedIds);
  for (const item of activePhys.items) {
    if (matchedIdSet.has(item.id)) {
      const tierInfo = getTierVisual(item.tier, state.boosterLevel, item.chainId);
      activePhys.particles.spawn(
        item.x,
        item.y,
        order.isRescue ? '#fb923c' : (order.isMilestone ? '#fde047' : tierInfo.color),
        16
      );
      spawnShockwaveRing(
        item.x,
        item.y,
        order.isRescue ? '#fb923c' : (wasInFever || order.isMilestone ? '#fde047' : '#4cc38a'),
        1.6
      );
      spawnFlyingFruitOrb(item, targetCardEl, tierInfo, order.isMilestone);
      if (order.isMilestone) {
        item.flashTimer = 0.25;
      }
    }
  }

  if (order.isMilestone) {
    state.nextMilestoneTier = Math.max(state.nextMilestoneTier + 1, (order.requirements[0]?.tier ?? 10) + 1);
  } else {
    physicsFruit?.removeItemsByIds(match.matchedIds);
    physicsWater?.removeItemsByIds(match.matchedIds);
    physicsFruit?.suppressOverflowFor(0.6);
    physicsWater?.suppressOverflowFor(0.6);
  }

  const gained = computeOrderScore(
    order,
    state.boosterLevel,
    getEffectiveMultiplier(),
    match.hasOverTier,
    match.matchedTiers
  );
  awardScore(gained);
  order.delivered = true;
  state.deliveredInPhase += 1;
  state.totalDelivered += 1;
  if (order.isRescue) {
    state.rescueCooldown = RESCUE_COOLDOWN_SECONDS;
  }

  const maxReqTier = order.requirements.reduce((m, r) => Math.max(m, r.tier), 1);
  const isFantastic = !order.isRescue && (order.requirements.length > 1 || maxReqTier >= 6);
  spawnJuiceCallout({
    isCombo: wasInFever,
    comboCount: state.feverComboCount,
    isFantastic,
    isOverTier: Boolean(match.hasOverTier),
    isLegendary: order.isMilestone,
    isRescue: Boolean(order.isRescue),
    gained
  });

  let feverActivated = false;
  let feverExtendedBy = 0;
  if (wasInFever) {
    const beforeDrops = state.feverDropsLeft;
    state.feverDropsLeft = Math.min(FEVER_MAX_DROPS, state.feverDropsLeft + FEVER_EXTEND_PER_ORDER);
    feverExtendedBy = state.feverDropsLeft - beforeDrops;
  } else {
    state.feverCharge = Math.min(100, state.feverCharge + computeFeverCharge(order));
    if (state.feverCharge >= 100) {
      activateFeverMode(true);
      feverActivated = true;
    }
  }

  const quota = getPhaseOrderQuota(state.boosterLevel);
  if (state.deliveredInPhase >= quota) {
    triggerWaveAdvance(feverActivated);
    return;
  }

  const dishTag = order.resultTitle ? `${order.resultTitle} ` : '';
  const progressSuffix = order.isRescue
    ? ` (+1/4 tiến độ: ${state.deliveredInPhase}/${quota})`
    : ` (${state.deliveredInPhase}/${quota})`;
  const feverToast = feverActivated
    ? ' • FEVER ×2'
    : (wasInFever
      ? ` • COMBO ×${state.feverComboCount}${feverExtendedBy > 0 ? ` (+${feverExtendedBy})` : ''}`
      : '');
  showToast(`${order.isRescue ? 'CỨU NGUY' : 'TASTY'} ${dishTag}+${gained.toLocaleString('vi-VN')}đ${progressSuffix}${feverToast}`, 2.2);

  renderHUD();
  renderFeverBar();
  renderOrderBar();
}

function handleLose(boardLabel = 'Thùng Quả') {
  state.phase = 'LOST_OVERFLOW';
  sound.playLose();
  updatePhaseProgressUI();

  const graceSec = getOverflowGraceSeconds(state.boosterLevel);
  const prestigeStr = formatPrestigeSummary(state.prestigeCounts);
  loseBadge.textContent = isNewHighScore ? 'BẢN B · BẤM GIAO • KỶ LỤC MỚI' : 'BẢN B · BẤM GIAO • TRÀN THÙNG';
  loseTitle.textContent = isNewHighScore ? 'Kỷ Lục Mới!' : `Tràn ${boardLabel}`;
  loseDesc.textContent = prestigeStr
    ? `Thành tích Đỉnh: ${prestigeStr} • Vượt vạch đỏ quá ${graceSec.toFixed(1)}s.`
    : `Vật phẩm vượt vạch đỏ quá ${graceSec.toFixed(1)} giây.`;
  loseStatScore.textContent = state.score.toLocaleString('vi-VN');
  loseStatBest.textContent = highScore.toLocaleString('vi-VN');
  loseStatOrders.textContent = `Stage ${state.boosterLevel + 1} / ${state.totalDelivered} đơn`;
  loseOverlay.classList.remove('hidden');
}

function attemptDrop() {
  const activePhys = getActivePhysics();
  if (!state || !activePhys || state.phase !== 'PLAYING') return;
  if (dropCooldownTimer > 0) return;

  const chainId = getActiveBoard();
  const isWater = chainId === 'water';
  const curTier = isWater ? state.waterCurrentTier : state.currentFruitTier;
  const tierInfo = getTierVisual(curTier, state.boosterLevel, chainId);
  const clampedX = Math.max(tierInfo.radius, Math.min(WORLD.width - tierInfo.radius, aimX));

  activePhys.spawnItem({
    chainId,
    tier: curTier,
    x: clampedX,
    y: WORLD.spawnY,
    hasEnteredBucket: false
  });

  dropCooldownTimer = DROP_COOLDOWN;
  sound.playDrop();

  if (isWater) {
    if (curTier > state.waterMaxTierReached) state.waterMaxTierReached = curTier;
    state.waterCurrentTier = state.waterNextTier;
    state.waterNextTier = rollSpawnTier('water', Math.random, state.boosterLevel);
  } else {
    if (curTier > state.maxTierReached) state.maxTierReached = curTier;
    state.currentFruitTier = state.nextFruitTier;
    state.nextFruitTier = rollSpawnTier('fruit', Math.random, state.boosterLevel);
  }

  if (state.feverDropsLeft > 0) {
    state.feverDropsLeft -= 1;
    if (state.feverDropsLeft <= 0) {
      state.feverComboCount = 0;
    }
  }

  renderHUD();
  renderFeverBar();
  renderEvolutionStrip();
  updateNextPreviewUI();
  updateOrderHighlights();
  updatePhaseProgressUI();
}

function renderCanvas() {
  const rect = canvasWrapper.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const displayWidth = Math.round(rect.width);
  const displayHeight = Math.round(rect.height);

  if (canvas.width !== displayWidth * dpr || canvas.height !== displayHeight * dpr) {
    canvas.width = displayWidth * dpr;
    canvas.height = displayHeight * dpr;
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, displayWidth, displayHeight);

  const padX = 14;
  const padBottom = 16;
  const padTop = 14;
  const maxBucketW = displayWidth - padX * 2;
  const maxBucketH = displayHeight - padBottom - padTop;

  viewScale = Math.min(maxBucketW / WORLD.width, maxBucketH / WORLD.height);
  const bucketPxW = WORLD.width * viewScale;
  const bucketPxH = WORLD.height * viewScale;

  viewOriginX = (displayWidth - bucketPxW) * 0.5;
  viewOriginY = displayHeight - padBottom - bucketPxH;

  const activePhys = getActivePhysics();
  const activeBoard = getActiveBoard();
  const isWater = activeBoard === 'water';

  if (activePhys) {
    const shake = activePhys.getShakeOffset();
    ctx.translate(shake.x * viewScale, shake.y * viewScale);
  }

  const activePhase = getBoosterPhaseInfo(state?.boosterLevel || 0);
  ctx.fillStyle = isWater ? '#0f1a24' : (activePhase.bucketBg || '#181614');
  ctx.fillRect(toPxX(0), toPxY(WORLD.overflowY), WORLD.width * viewScale, (WORLD.height - WORLD.overflowY) * viewScale);

  if (isWater && activePhys) {
    // Gentle animated water ripples inside the Liquid bucket backdrop
    ctx.save();
    ctx.beginPath();
    ctx.rect(toPxX(0), toPxY(WORLD.overflowY), WORLD.width * viewScale, (WORLD.height - WORLD.overflowY) * viewScale);
    ctx.clip();
    const waveT = activePhys.sloshWaveTime || elapsedTimeSec;
    for (let row = 0; row < 2; row += 1) {
      const baseWy = WORLD.height - 0.85 - row * 1.1;
      ctx.beginPath();
      ctx.moveTo(toPxX(0), toPxY(WORLD.height));
      for (let x = 0; x <= WORLD.width + 0.01; x += 0.25) {
        const wy = baseWy + Math.sin(x * 1.9 + waveT * 2.6 + row * 1.8) * 0.08;
        ctx.lineTo(toPxX(x), toPxY(wy));
      }
      ctx.lineTo(toPxX(WORLD.width), toPxY(WORLD.height));
      ctx.closePath();
      ctx.fillStyle = row === 0 ? 'rgba(14, 165, 233, 0.14)' : 'rgba(56, 189, 248, 0.08)';
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.strokeStyle = isWater ? '#234761' : (activePhase.bucketBorder || '#2d2924');
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toPxX(0), toPxY(WORLD.overflowY));
  ctx.lineTo(toPxX(0), toPxY(WORLD.height));
  ctx.lineTo(toPxX(WORLD.width), toPxY(WORLD.height));
  ctx.lineTo(toPxX(WORLD.width), toPxY(WORLD.overflowY));
  ctx.stroke();

  const overflowPxY = toPxY(WORLD.overflowY);
  const isOverflowActive = activePhys && activePhys.overflowElapsed > 0;

  ctx.save();
  if (isOverflowActive) {
    ctx.strokeStyle = '#ff4d57';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 4]);
    ctx.shadowColor = 'rgba(255, 77, 87, 0.85)';
    ctx.shadowBlur = 10;
  } else {
    ctx.strokeStyle = 'rgba(229, 72, 77, 0.62)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
  }

  ctx.beginPath();
  ctx.moveTo(toPxX(0), overflowPxY);
  ctx.lineTo(toPxX(WORLD.width), overflowPxY);
  ctx.stroke();
  ctx.restore();

  if (isOverflowActive) {
    const graceLimit = activePhys.currentOverflowGrace || 1.8;
    const barProgress = Math.min(1, activePhys.overflowElapsed / graceLimit);
    const barW = WORLD.width * viewScale * barProgress;
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(toPxX(0), overflowPxY - 3, barW, 3);
    ctx.font = `600 11px ${UI_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(`TRÀN THÙNG: ${Math.max(0, graceLimit - activePhys.overflowElapsed).toFixed(1)}s`, displayWidth * 0.5, overflowPxY - 8);
  }

  if (state && activePhys && state.phase === 'PLAYING') {
    const heldTier = isWater ? state.waterCurrentTier : state.currentFruitTier;
    const tierInfo = getTierVisual(heldTier, state.boosterLevel, activeBoard);
    if (tierInfo) {
      const clampedX = Math.max(tierInfo.radius, Math.min(WORLD.width - tierInfo.radius, aimX));
      const guideX = toPxX(clampedX);
      const spawnPxY = toPxY(WORLD.spawnY);

      ctx.save();
      ctx.setLineDash([4, 8]);
      ctx.strokeStyle = isWater ? 'rgba(125, 211, 252, 0.28)' : 'rgba(239, 233, 222, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(guideX, spawnPxY);
      ctx.lineTo(guideX, toPxY(WORLD.height));
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(guideX, spawnPxY);
      ctx.globalAlpha = 0.92;
      const aimR = tierInfo.radius * viewScale;
      if (isWater) {
        drawLiquidBlobVisual(ctx, tierInfo, aimR, elapsedTimeSec * 4.5, 0.045);
      } else {
        drawFruitVisual(ctx, tierInfo, aimR);
      }

      const activeHoldTime = isPointerDown ? pointerHoldTime : (isSpaceDown ? spaceHoldTime : 0);
      if (holdBurstActive) {
        ctx.beginPath();
        ctx.arc(0, 0, aimR + 4, 0, Math.PI * 2);
        ctx.strokeStyle = isWater ? '#38bdf8' : '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (activeHoldTime > 0.08) {
        const pct = Math.min(1, activeHoldTime / HOLD_THRESHOLD_SEC);
        ctx.beginPath();
        ctx.arc(0, 0, aimR + 4, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
        ctx.strokeStyle = isWater ? '#7dd3fc' : '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (activePhys) {
    activePhys.items.forEach((item) => {
      if (item.isMerging) return;
      const tierInfo = getTierVisual(item.tier, state?.boosterLevel || 0, item.chainId);
      if (!tierInfo) return;

      const baseR = item.radius * viewScale;
      ctx.save();
      ctx.translate(toPxX(item.x), toPxY(item.y));
      ctx.scale(item.scaleX || 1, item.scaleY || 1);

      if (item.isOverflowingItem) {
        ctx.save();
        const pulse = 0.6 + 0.4 * Math.sin(elapsedTimeSec * 16);
        ctx.strokeStyle = `rgba(255, 77, 87, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.shadowColor = 'rgba(255, 77, 87, 0.9)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, baseR + 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (item.isHighlighted) {
        ctx.save();
        ctx.strokeStyle = '#4cc38a';
        ctx.lineWidth = 3;
        ctx.shadowColor = 'rgba(76, 195, 138, 0.65)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, baseR + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (item.isCoveredMatch) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, baseR + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const capHalf = Math.max(5, Math.min(14, baseR * 0.48));
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-capHalf, -baseR - 4.5);
        ctx.lineTo(capHalf, -baseR - 4.5);
        ctx.stroke();
        ctx.restore();
      }

      if (item.chainId === 'water') {
        drawLiquidBlobVisual(ctx, tierInfo, baseR, item.wobblePhase || elapsedTimeSec * 4, item.wobbleAmp || 0.05);
      } else {
        drawFruitVisual(ctx, tierInfo, baseR, item.angle || 0);
      }

      if (item.flashTimer > 0) {
        const flashAlpha = Math.min(1, item.flashTimer / 0.16) * 0.7;
        ctx.beginPath();
        ctx.arc(0, 0, baseR, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
        ctx.fill();
      }

      ctx.restore();
    });

    activePhys.particles.draw(ctx, toPxX, toPxY, viewScale);

    for (const ring of shockwaveRings) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(toPxX(ring.x), toPxY(ring.y), ring.r * viewScale, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = Math.max(0, ring.alpha);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawFruitMaterial(context, tierInfo, radiusPx) {
  const mat = tierInfo.material || 'fruit';

  // Clip interior material accents cleanly inside the orb
  context.save();
  context.beginPath();
  context.arc(0, 0, Math.max(1, radiusPx - 1), 0, Math.PI * 2);
  context.clip();

  // Bottom 3D bevel shadow arc for Block Blast depth
  context.beginPath();
  context.arc(0, radiusPx * 0.14, radiusPx * 0.96, 0.15 * Math.PI, 0.85 * Math.PI);
  context.lineWidth = Math.max(2.5, radiusPx * 0.18);
  context.strokeStyle = 'rgba(0, 0, 0, 0.24)';
  context.stroke();

  if (mat === 'milk') {
    // Cream-glaze top cap + colorful confetti sprinkles
    context.beginPath();
    context.arc(0, -radiusPx * 0.38, radiusPx * 0.95, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255, 249, 240, 0.42)';
    context.fill();
    context.beginPath();
    context.arc(0, -radiusPx * 0.42, radiusPx * 0.95, 0.18 * Math.PI, 0.82 * Math.PI);
    context.lineWidth = Math.max(1.5, radiusPx * 0.06);
    context.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    context.stroke();

    if (radiusPx >= 12) {
      const sprinkles = [
        [-0.38, -0.34, 0.4, '#f472b6'],
        [0.36, -0.32, -0.5, '#fde047'],
        [-0.08, -0.56, 0.15, '#38bdf8']
      ];
      for (const [sx, sy, rot, col] of sprinkles) {
        context.save();
        context.translate(sx * radiusPx, sy * radiusPx);
        context.rotate(rot);
        context.fillStyle = col;
        context.fillRect(-radiusPx * 0.1, -radiusPx * 0.035, radiusPx * 0.2, radiusPx * 0.07);
        context.restore();
      }
    }
  } else if (mat === 'gem') {
    // Block Blast crystal bevel: diagonal gloss band + faceted inner octagon rim
    context.save();
    context.rotate(-0.62);
    context.fillStyle = 'rgba(255, 255, 255, 0.24)';
    context.fillRect(-radiusPx * 1.1, -radiusPx * 0.36, radiusPx * 2.2, radiusPx * 0.24);
    context.fillStyle = 'rgba(255, 255, 255, 0.11)';
    context.fillRect(-radiusPx * 1.1, radiusPx * 0.04, radiusPx * 2.2, radiusPx * 0.12);
    context.restore();

    if (radiusPx >= 11) {
      const sides = 6;
      const innerR = radiusPx * 0.72;
      context.beginPath();
      for (let s = 0; s < sides; s += 1) {
        const a = (Math.PI * 2 * s) / sides - Math.PI / 6;
        const px = Math.cos(a) * innerR;
        const py = Math.sin(a) * innerR;
        if (s === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.lineWidth = Math.max(1.4, radiusPx * 0.07);
      context.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      context.stroke();
    }
  } else if (mat === 'tea') {
    // Golden tea medallion double concentric rings + twin leaf notches
    context.beginPath();
    context.arc(0, 0, radiusPx * 0.76, 0, Math.PI * 2);
    context.lineWidth = Math.max(1.4, radiusPx * 0.06);
    context.strokeStyle = 'rgba(254, 240, 138, 0.48)';
    context.stroke();

    if (radiusPx >= 12) {
      for (const dir of [-1, 1]) {
        context.save();
        context.translate(dir * radiusPx * 0.26, -radiusPx * 0.62);
        context.rotate(dir * 0.55);
        context.beginPath();
        context.ellipse(0, 0, radiusPx * 0.16, radiusPx * 0.07, 0, 0, Math.PI * 2);
        context.fillStyle = 'rgba(254, 249, 195, 0.65)';
        context.fill();
        context.restore();
      }
    }
  } else {
    // Fresh fruit glossy top highlight + crown leaf
    context.beginPath();
    context.arc(-radiusPx * 0.24, -radiusPx * 0.26, Math.max(2.5, radiusPx * 0.4), 0, Math.PI * 2);
    context.fillStyle = 'rgba(255, 255, 255, 0.18)';
    context.fill();

    if (radiusPx >= 11) {
      context.save();
      context.translate(radiusPx * 0.16, -radiusPx * 0.72);
      context.rotate(-0.45);
      context.beginPath();
      context.ellipse(0, 0, Math.max(2.8, radiusPx * 0.18), Math.max(1.6, radiusPx * 0.09), 0, 0, Math.PI * 2);
      context.fillStyle = 'rgba(255, 255, 255, 0.52)';
      context.fill();
      context.restore();
    }
  }

  // Top-left 3D bevel highlight arc
  context.beginPath();
  context.arc(0, 0, Math.max(2, radiusPx - 2), -0.88 * Math.PI, -0.18 * Math.PI);
  context.lineWidth = Math.max(1.6, radiusPx * 0.09);
  context.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  context.stroke();

  context.restore();
}

function drawLiquidBlobVisual(context, tierInfo, radiusPx, wobblePhase = 0, wobbleAmp = 0.05) {
  const amp = Math.min(0.16, Math.max(0.025, wobbleAmp));
  const steps = 20;

  context.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const theta = (Math.PI * 2 * i) / steps;
    const deform = 1 + amp * Math.sin(theta * 3 + wobblePhase) + amp * 0.45 * Math.cos(theta * 5 - wobblePhase * 1.3);
    const r = radiusPx * deform;
    const px = Math.cos(theta) * r;
    const py = Math.sin(theta) * r;
    if (i === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.closePath();

  // Translucent glossy water body
  context.save();
  context.globalAlpha *= 0.88;
  context.fillStyle = tierInfo.color;
  context.fill();
  context.restore();

  // Inner sloshing waterline sheen clipped to blob
  context.save();
  context.clip();
  context.beginPath();
  context.arc(-radiusPx * 0.25, -radiusPx * 0.28, Math.max(3, radiusPx * 0.46), 0, Math.PI * 2);
  context.fillStyle = 'rgba(255, 255, 255, 0.28)';
  context.fill();

  const sloshY = Math.sin(wobblePhase * 0.8) * radiusPx * 0.08;
  context.beginPath();
  context.moveTo(-radiusPx * 1.2, sloshY);
  context.quadraticCurveTo(0, sloshY + radiusPx * 0.24, radiusPx * 1.2, sloshY);
  context.lineTo(radiusPx * 1.2, radiusPx * 1.2);
  context.lineTo(-radiusPx * 1.2, radiusPx * 1.2);
  context.closePath();
  context.fillStyle = 'rgba(8, 25, 44, 0.24)';
  context.fill();

  if (radiusPx >= 11) {
    context.beginPath();
    context.arc(radiusPx * 0.34, radiusPx * 0.26, Math.max(1.8, radiusPx * 0.11), 0, Math.PI * 2);
    context.fillStyle = 'rgba(224, 242, 254, 0.65)';
    context.fill();
  }
  context.restore();

  context.lineWidth = tierInfo.isPrestige ? 3.0 : 2.2;
  context.strokeStyle = tierInfo.accent;
  context.stroke();

  // Upright crisp label W1..W7
  const label = `W${tierInfo.code}`;
  const fontPx = Math.max(9, Math.round(radiusPx * 0.56));
  context.font = `800 ${fontPx}px ${UI_FONT_FAMILY}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineWidth = Math.max(2, Math.round(fontPx * 0.22));
  context.strokeStyle = 'rgba(8, 24, 38, 0.82)';
  context.strokeText(label, 0, 1);
  context.fillStyle = '#ffffff';
  context.fillText(label, 0, 1);
}

function drawFruitVisual(context, tierInfo, radiusPx, rotationAngle = 0) {
  // 1. Rotate body + material texture so rolling physics feels crisp and alive
  context.save();
  context.rotate(rotationAngle);

  context.beginPath();
  context.arc(0, 0, radiusPx, 0, Math.PI * 2);
  context.fillStyle = tierInfo.color;
  context.fill();

  drawFruitMaterial(context, tierInfo, radiusPx);

  context.beginPath();
  context.arc(0, 0, radiusPx, 0, Math.PI * 2);
  context.lineWidth = tierInfo.isPrestige ? 3.2 : 2.4;
  context.strokeStyle = tierInfo.accent;
  context.stroke();

  if (tierInfo.isPrestige) {
    context.beginPath();
    context.arc(0, 0, Math.max(4, radiusPx - 5), 0, Math.PI * 2);
    context.lineWidth = 1.4;
    context.strokeStyle = 'rgba(255, 248, 196, 0.75)';
    context.stroke();
  }
  context.restore();

  // 2. Keep prestige mark and tier number STRICTLY UPRIGHT at all angles
  if (tierInfo.isPrestige) {
    const cy = -radiusPx * 0.52;
    const d = Math.max(3.5, radiusPx * 0.14);
    context.beginPath();
    context.moveTo(0, cy - d);
    context.lineTo(d * 0.85, cy);
    context.lineTo(0, cy + d);
    context.lineTo(-d * 0.85, cy);
    context.closePath();
    context.fillStyle = '#fef08a';
    context.fill();
  }

  const isTwoDigits = tierInfo.code.length >= 2;
  const fontScale = isTwoDigits ? 0.62 : 0.78;
  const fontPx = Math.max(9, Math.round(radiusPx * fontScale));
  const labelY = tierInfo.isPrestige ? 3 : 1;
  context.font = `800 ${fontPx}px ${UI_FONT_FAMILY}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.lineWidth = Math.max(2, Math.round(fontPx * 0.22));
  context.strokeStyle = 'rgba(18, 16, 14, 0.75)';
  context.strokeText(tierInfo.code, 0, labelY);
  context.fillStyle = '#ffffff';
  context.fillText(tierInfo.code, 0, labelY);
}

function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, MAX_DELTA);
  lastTime = now;
  elapsedTimeSec += dt;

  if (dropCooldownTimer > 0) {
    dropCooldownTimer = Math.max(0, dropCooldownTimer - dt);
  }

  if (toastClearAtSec > 0 && elapsedTimeSec >= toastClearAtSec) {
    toastClearAtSec = -1;
    statusToast?.classList.add('hidden');
  }

  for (let i = shockwaveRings.length - 1; i >= 0; i -= 1) {
    const ring = shockwaveRings[i];
    ring.r += (ring.maxR - ring.r) * Math.min(1, 9 * dt) + dt * 1.4;
    ring.alpha -= dt * 2.2;
    if (ring.alpha <= 0) {
      shockwaveRings.splice(i, 1);
    }
  }

  const isIntroOpen = waterUnlockOverlay && !waterUnlockOverlay.classList.contains('hidden');
  const activePhys = getActivePhysics();
  if (state && activePhys && !isIntroOpen && (state.phase === 'PLAYING' || state.phase === 'LOST_OVERFLOW')) {
    const graceSec = getOverflowGraceSeconds(state.boosterLevel);
    // Freeze hidden board completely; only step the active board in front of the player
    const stepResult = activePhys.step(dt, state.phase === 'PLAYING', graceSec);
    if (state.phase === 'PLAYING') {
      if (stepResult.overflowTriggered) {
        handleLose(getActiveBoard() === 'water' ? 'Thùng Nước' : 'Thùng Quả');
      } else {
        if (isPointerDown || isSpaceDown) {
          if (isPointerDown) pointerHoldTime += dt;
          if (isSpaceDown) spaceHoldTime += dt;
          const heldSec = Math.max(pointerHoldTime, spaceHoldTime);
          if (!holdBurstActive && heldSec >= HOLD_THRESHOLD_SEC) {
            holdBurstActive = true;
            holdDropTimer = 0;
          }
          if (holdBurstActive) {
            holdDropTimer -= dt;
            if (holdDropTimer <= 0 && dropCooldownTimer <= 0) {
              attemptDrop();
              holdDropTimer = HOLD_DROP_INTERVAL;
            }
          }
        }
        if (state.rescueCooldown > 0) {
          state.rescueCooldown = Math.max(0, state.rescueCooldown - dt);
        }
        maybeSwapInRescueOrder();
        updateOrderHighlights();
        processRescueAutoDeliver(dt);
        processAutoBoardSwitch(dt);
      }
    }
  }

  renderCanvas();
  requestAnimationFrame(gameLoop);
}

function setupInput() {
  const minAimMargin = CHAINS.fruit.tiers[0].radius;

  function handlePointerAim(e) {
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const wx = toWorldX(px);
    aimX = Math.max(minAimMargin, Math.min(WORLD.width - minAimMargin, wx));
  }

  function resetPointerHold() {
    isPointerDown = false;
    activePointerId = null;
    pointerHoldTime = 0;
    holdBurstActive = false;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (isPointerDown && activePointerId !== null && activePointerId !== e.pointerId) return;
    sound.init();
    isPointerDown = true;
    activePointerId = e.pointerId;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    pointerStartMs = performance.now();
    pointerHoldTime = 0;
    holdBurstActive = false;
    holdDropTimer = 0;
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic event pointer capture issues
    }
    handlePointerAim(e);
  });

  window.addEventListener('pointermove', (e) => {
    if (isPointerDown && (activePointerId === null || e.pointerId === activePointerId)) {
      handlePointerAim(e);
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (isPointerDown && (activePointerId === null || e.pointerId === activePointerId)) {
      const wasHoldBurst = holdBurstActive;
      resetPointerHold();

      if (!wasHoldBurst) {
        handlePointerAim(e);
        attemptDrop();
      }
    }
  });

  // Bản B: dùng chung cơ chế Auto-Switch Quả <-> Nước tự động qua processAutoBoardSwitch.

  btnWaterUnlockOk?.addEventListener('click', () => {
    sound.playClick();
    waterUnlockOverlay?.classList.add('hidden');
  });

  btnManualDeliver?.addEventListener('click', () => {
    sound.init();
    deliverBestReadyOrder();
  });

  window.addEventListener('pointercancel', (e) => {
    if (isPointerDown && (activePointerId === null || e.pointerId === activePointerId)) {
      resetPointerHold();
    }
  });

  window.addEventListener('blur', () => {
    resetPointerHold();
    isSpaceDown = false;
    spaceHoldTime = 0;
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
    sound.init();

    switch (e.key) {
      case 'a':
      case 'A':
      case 'ArrowLeft':
        aimX = Math.max(minAimMargin, aimX - 0.2);
        break;
      case 'd':
      case 'D':
      case 'ArrowRight':
        aimX = Math.min(WORLD.width - minAimMargin, aimX + 0.2);
        break;
      case ' ':
      case 'Enter':
        e.preventDefault();
        if (!e.repeat && !isSpaceDown) {
          isSpaceDown = true;
          spaceHoldTime = 0;
          holdBurstActive = false;
          holdDropTimer = 0;
        }
        break;
      case 'r':
      case 'R':
        sound.playClick();
        startNewRun(false);
        break;
      case 'f':
      case 'F':
        if (state?.phase === 'PLAYING') {
          deliverBestReadyOrder();
        }
        break;
      case 'm':
      case 'M':
        sound.toggleMute();
        updateMuteUI();
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (isSpaceDown) {
        const wasHoldBurst = holdBurstActive;
        isSpaceDown = false;
        spaceHoldTime = 0;
        holdBurstActive = false;
        if (!wasHoldBurst) {
          attemptDrop();
        }
      }
    }
  });

  btnMute.onclick = () => {
    sound.toggleMute();
    updateMuteUI();
  };

  btnRetryQuick.onclick = () => {
    sound.playClick();
    startNewRun(false);
  };

  btnStartGame.onclick = () => {
    sound.init();
    sound.playClick();
    startNewRun(false);
  };

  btnLoseRetry.onclick = () => {
    sound.playClick();
    startNewRun(false);
  };

  window.addEventListener('resize', () => {
    renderCanvas();
  });
}

function init() {
  updateMuteUI();
  setupInput();
  startNewRun(true);
  requestAnimationFrame(gameLoop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
