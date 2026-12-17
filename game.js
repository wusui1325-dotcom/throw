// ============================================================
// THROW v5.0 — 120Hz CCD Physics, Kinetic Damage, 3-Section
// Castle Structural Failure & Tactical Pirate Fleet AI Engine
// ============================================================

import {
  GRAVITY, API_BASE,
  TOWER_TIERS, LAUNCHER_DEFS, PROJECTILE_DEFS, SKILL_DEFS,
  ADDON_DEFS, FORGE_DEFS, WEATHER_STATES, ENEMY_TYPES,
  getEnemyHpScale, getEnemyDmgScale, getBountyScale,
  getDayDuration, getDayKillTarget, getEnemyCaps,
  getForgePowerMult, getForgeReloadMult, getForgeGreedMult,
  getMagnetGoldMult, getProjectileLevelMult,
  getProjectileUpgradeCost, getAddonUpgradeCost, getForgeUpgradeCost,
  getSkillCost, getShipDeckY,
} from './config.js?v=5.0';
import { ICONS, getTowerTierIcon } from './icons.js?v=5.0';
import { sound } from './audio.js?v=5.0';
import {
  FIXED_DT, clamp, stepBallistic, solveBallisticVelocity,
  sweepSegmentCircle, sweepSegmentEllipse, sweepSegmentAABB,
  computeImpactKinematics, reflectProjectile, tryWaterSkip,
  applyShipImpactImpulse, recordBalloonTear, ruptureAirshipBalloon,
} from './physics.js?v=5.2';
import {
  calculateKineticDamage, createCastleStructure, syncCastleTotalHp,
  applyEnemyHitToCastle, stepCastleStructure, repairCastleStructure,
  upgradeCastleStructure,
} from './damage.js?v=5.0';
import {
  pickTacticalSlot, interruptEnemyTelegraph, stepEnemiesAI,
} from './enemy_ai.js?v=5.2';
import {
  drawPaintedBackdrop, drawBaySurfaceBack,
  drawUnderwaterCutawayFront, drawWeatherEffects, invalidateBackdropCache,
} from './backdrop.js?v=5.0';
import {
  drawCastleTower, drawCatapultAndDefender, drawShieldDome,
  drawEnemyEntity, drawSinkingShips, drawRollingStones,
  drawRagdolls, drawProjectiles, drawSupplyCrates, drawMines,
  drawSkillsAndFX, drawMechanicRepairBeams, drawAimTrajectory,
  drawSkillTargetingOverlay, drawPopups,
} from './renderer.js?v=5.2';

const SAVE_KEY = 'throw_autosave_v5';

function distSq(x1, y1, x2, y2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return dx * dx + dy * dy;
}
function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function formatCompact(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1)}K`;
  return String(Math.floor(n));
}

// ============================================================
// CANVAS, LAYOUT & DOM REFERENCES
// ============================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const dom = {
  projectileDock: document.getElementById('projectileDock'),
  skillDock: document.getElementById('skillDock'),
  dayIcon: document.getElementById('dayIcon'),
  dayText: document.getElementById('dayText'),
  dayBarFill: document.getElementById('dayBarFill'),
  daySword: document.getElementById('daySword'),
  enemyCapText: document.getElementById('enemyCapText'),
  towerPill: document.getElementById('towerPill'),
  towerTierIcon: document.getElementById('towerTierIcon'),
  towerTierBadge: document.getElementById('towerTierBadge'),
  secParapetDot: document.getElementById('secParapetDot'),
  secMidDot: document.getElementById('secMidDot'),
  secBaseDot: document.getElementById('secBaseDot'),
  coinText: document.getElementById('coinText'),
  coinShopBtn: document.getElementById('coinShopBtn'),
  weatherIcon: document.getElementById('weatherIcon'),
  weatherText: document.getElementById('weatherText'),
  timeText: document.getElementById('timeText'),
  speedBtn: document.getElementById('speedBtn'),
  speedText: document.getElementById('speedText'),
  shopBtn: document.getElementById('shopBtn'),
  leaderboardBtn: document.getElementById('leaderboardBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  soundBtn: document.getElementById('soundBtn'),
  comboBanner: document.getElementById('comboBanner'),
  comboText: document.getElementById('comboText'),
  comboFill: document.getElementById('comboFill'),
  rushBanner: document.getElementById('rushBanner'),
  rushFill: document.getElementById('rushFill'),
  shieldBanner: document.getElementById('shieldBanner'),
  shieldTimerText: document.getElementById('shieldTimerText'),
  targetHint: document.getElementById('targetHint'),
  targetHintText: document.getElementById('targetHintText'),
  cancelTargetBtn: document.getElementById('cancelTargetBtn'),
  controlHint: document.getElementById('controlHint'),
  skillDragGhost: document.getElementById('skillDragGhost'),
  shopModal: document.getElementById('shopModal'),
  shopCoinText: document.getElementById('shopCoinText'),
  shopBody: document.getElementById('shopBody'),
  closeShopBtn: document.getElementById('closeShopBtn'),
  leaderboardModal: document.getElementById('leaderboardModal'),
  lbBody: document.getElementById('lbBody'),
  closeLbBtn: document.getElementById('closeLbBtn'),
  pauseModal: document.getElementById('pauseModal'),
  resumeBtn: document.getElementById('resumeBtn'),
  pauseRestartBtn: document.getElementById('pauseRestartBtn'),
  gameOverModal: document.getElementById('gameOverModal'),
  gameOverReason: document.getElementById('gameOverReason'),
  finalTime: document.getElementById('finalTime'),
  finalIntensity: document.getElementById('finalIntensity'),
  finalKills: document.getElementById('finalKills'),
  finalCombo: document.getElementById('finalCombo'),
  playerNameInput: document.getElementById('playerNameInput'),
  submitScoreBtn: document.getElementById('submitScoreBtn'),
  submitStatus: document.getElementById('submitStatus'),
  restartBtn: document.getElementById('restartBtn'),
  goLbBtn: document.getElementById('goLbBtn'),
};

const L = {
  isPortrait: false,
  worldW: 1280,
  worldH: 720,
  seaY: 584,
  towerBaseY: 572,
  towerX: 112,
  towerW: 100,
  towerTopY: 338,
  catapultX: 118,
  catapultY: 326,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  dpr: 1,
};

let state = null;
let shopTab = 'tower';
let autoSaveAccum = 0;
let nextEntityId = 1;

const hudCache = Object.create(null);
const projBtnMap = new Map();
const skillBtnMap = new Map();

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  L.dpr = dpr;
  canvas.width = Math.floor(vw * dpr);
  canvas.height = Math.floor(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;

  const isPortrait = vh > vw * 1.05;
  L.isPortrait = isPortrait;

  if (isPortrait) {
    L.worldW = 760;
    L.scale = vw / L.worldW;
    L.worldH = vh / L.scale;
    L.offsetX = 0;
    L.offsetY = 0;
    L.seaY = Math.round(L.worldH * 0.72);
    L.towerBaseY = L.seaY - 12;
    L.towerX = 82;
    L.towerW = 82;
    L.towerTopY = L.towerBaseY - 194;
  } else {
    L.worldW = 1280;
    L.worldH = 720;
    L.scale = Math.min(vw / L.worldW, vh / L.worldH);
    L.offsetX = (vw - L.worldW * L.scale) * 0.5;
    L.offsetY = (vh - L.worldH * L.scale) * 0.5;
    L.seaY = 584;
    L.towerBaseY = 572;
    L.towerX = 112;
    L.towerW = 100;
    L.towerTopY = 338;
  }
  L.catapultX = L.towerX + 6;
  L.catapultY = L.towerTopY - 12;

  invalidateBackdropCache();

  if (state && state.enemies) {
    const minS = L.towerX + L.towerW * 0.5 + 115;
    const maxS = L.worldW - 85;
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      e.stopX = clamp(e.stopX, minS, maxS);
      if (e.stopped) e.x = clamp(e.x, minS, maxS);
      if (e.cfg.air && !e.crashing) {
        const airMinY = L.isPortrait ? Math.max(150, L.seaY - 375) : 120;
        const airMaxY = L.seaY - (L.isPortrait ? 185 : 240);
        e.cruiseY = clamp(e.cruiseY || e.y, airMinY, airMaxY);
        e.y = clamp(e.y, airMinY, airMaxY);
      }
    }
  }
}

function screenToWorld(clientX, clientY) {
  return {
    x: (clientX - L.offsetX) / L.scale,
    y: (clientY - L.offsetY) / L.scale,
  };
}

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    const key = el.getAttribute('data-icon');
    if (ICONS[key]) el.innerHTML = ICONS[key];
  });
}

// ============================================================
// STATE INITIALIZATION & AUTO-SAVE (v5)
// ============================================================
function createInitialState() {
  const projectiles = {};
  PROJECTILE_DEFS.forEach((def) => {
    projectiles[def.id] = {
      unlocked: def.id === 'stone',
      level: 1,
      charges: def.maxCharges,
      timer: 0,
    };
  });

  const skills = {};
  SKILL_DEFS.forEach((def) => {
    skills[def.id] = { count: 0, cd: 0 };
  });

  const castle = createCastleStructure(0);

  const st = {
    elapsed: 0,
    day: 1,
    dayTime: 0,
    dayKills: 0,
    bossSpawnedForDay: 0,
    coins: 0,
    kills: 0,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    towerTier: 0,
    towerHp: TOWER_TIERS[0].maxHp,
    towerMaxHp: TOWER_TIERS[0].maxHp,
    towerArmor: TOWER_TIERS[0].armor,
    castle,
    towerDents: [],
    towerCracks: [],
    collapsing: false,
    collapseTimer: 0,
    collapseBlocks: [],
    shieldTimer: 0,
    slowmoTimer: 0,
    overdriveTimer: 0,
    selectedProj: 'stone',
    projectiles,
    skills,
    addons: { ballista: 0, aa: 0, magnet: 0, repairbot: 0, mortar: 0, stabilizer: 0 },
    forge: { power: 0, reload: 0, greed: 0, plating: 0 },
    launcher: 'catapult',
    unlockedLaunchers: { catapult: true },
    gameSpeed: 1,
    ballistaTimer: 0,
    aaTimer: 0,
    mortarTimer: 0,
    repairTick: 0,
    // Weather & Two-Plane Volumetric Clouds
    weatherIdx: 0,
    weatherTimer: 36,
    windX: 0,
    targetWindX: 0,
    lightningFlash: 0,
    clouds: [
      { x: 160, y: 120, r: 24, speed: 3.5, far: true },
      { x: 540, y: 98, r: 28, speed: 4.0, far: true },
      { x: 960, y: 112, r: 25, speed: 3.2, far: true },
      { x: 120, y: 74, r: 26, speed: 8.5, far: false },
      { x: 430, y: 58, r: 22, speed: 10.5, far: false },
      { x: 760, y: 78, r: 30, speed: 7.5, far: false },
      { x: 1080, y: 66, r: 24, speed: 9.5, far: false },
    ],
    birds: Array.from({ length: 4 }, (_, i) => ({
      x: 240 + i * 270,
      y: 115 + i * 28,
      vx: -20 - i * 4,
      phase: i * 1.5,
    })),
    rainDrops: Array.from({ length: 65 }, () => ({
      x: Math.random() * 1400,
      y: Math.random() * 900,
      len: 14 + Math.random() * 12,
    })),
    // Entities & Bounded Pools
    enemies: [],
    enemyMap: new Map(),
    sinking: [],
    ragdolls: [],
    playerProjs: [],
    rollingStones: [],
    enemyProjs: [],
    mines: [],
    crates: [],
    crateTimer: 18,
    coinDrops: [],
    debris: [],
    particles: [],
    popups: [],
    rainArrows: [],
    tracers: [],
    waves: [],
    lightningBolts: [],
    plumes: [],
    ripples: [],
    // Spawning & Clear Rush
    spawnTimer: 1.8,
    hasSpawnedAny: false,
    rushTimer: 0,
    rushMax: 2.8,
    // UI State
    shopOpen: false,
    lbOpen: false,
    paused: false,
    gameOver: false,
    scoreSubmitted: false,
    shake: 0,
    towerFlash: 0,
    catapultRecoil: 0,
    hintDismissed: false,
    // Input / Aiming
    aiming: false,
    aimStartX: 0,
    aimStartY: 0,
    aimCurrX: 0,
    aimCurrY: 0,
    aimVx: 0,
    aimVy: 0,
    activeTargetSkill: null,
    draggingSkill: null,
    pointerWorldX: L.worldW * 0.58,
    pointerWorldY: L.seaY - 40,
  };
  syncCastleTotalHp(st);
  return st;
}

function saveProgress() {
  if (!state || state.gameOver || state.collapsing || state.elapsed < 1.0) return;
  const doSave = () => {
    try {
      const payload = {
        v: 5,
        elapsed: state.elapsed,
        day: state.day,
        dayTime: state.dayTime,
        dayKills: state.dayKills,
        bossSpawnedForDay: state.bossSpawnedForDay,
        coins: state.coins,
        kills: state.kills,
        combo: state.combo,
        maxCombo: state.maxCombo,
        comboTimer: state.comboTimer,
        towerTier: state.towerTier,
        castle: state.castle,
        towerDents: state.towerDents,
        towerCracks: state.towerCracks,
        shieldTimer: state.shieldTimer,
        slowmoTimer: state.slowmoTimer,
        overdriveTimer: state.overdriveTimer,
        selectedProj: state.selectedProj,
        projectiles: state.projectiles,
        skills: state.skills,
        addons: state.addons,
        forge: state.forge,
        launcher: state.launcher,
        unlockedLaunchers: state.unlockedLaunchers,
        gameSpeed: state.gameSpeed,
        weatherIdx: state.weatherIdx,
        weatherTimer: state.weatherTimer,
        windX: state.windX,
        targetWindX: state.targetWindX,
        mines: state.mines,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {}
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(doSave, { timeout: 600 });
  else doSave();
}

function clearProgress() {
  try { localStorage.removeItem(SAVE_KEY); } catch {}
}

function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || d.v !== 5 || typeof d.elapsed !== 'number' || !d.castle?.sections) return false;
    const s = d.castle.sections;
    if (s.base.hp <= 0 || s.mid.hp <= 0 || s.parapet.hp <= 0) return false;

    const base = createInitialState();
    const tierId = clamp(d.towerTier || 0, 0, TOWER_TIERS.length - 1);
    Object.assign(base, {
      elapsed: d.elapsed,
      day: Math.max(1, d.day || 1),
      dayTime: d.dayTime || 0,
      dayKills: d.dayKills || 0,
      bossSpawnedForDay: d.bossSpawnedForDay || 0,
      coins: d.coins || 0,
      kills: d.kills || 0,
      combo: d.combo || 0,
      maxCombo: d.maxCombo || 0,
      comboTimer: d.comboTimer || 0,
      towerTier: tierId,
      towerArmor: TOWER_TIERS[tierId].armor,
      castle: d.castle,
      towerDents: Array.isArray(d.towerDents) ? d.towerDents.sort((a, b) => a.yRel - b.yRel) : [],
      towerCracks: Array.isArray(d.towerCracks) ? d.towerCracks : [],
      shieldTimer: d.shieldTimer || 0,
      slowmoTimer: d.slowmoTimer || 0,
      overdriveTimer: d.overdriveTimer || 0,
      weatherIdx: clamp(d.weatherIdx || 0, 0, WEATHER_STATES.length - 1),
      weatherTimer: d.weatherTimer ?? 32,
      windX: d.windX || 0,
      targetWindX: d.targetWindX || 0,
      mines: Array.isArray(d.mines) ? d.mines : [],
      gameSpeed: [1, 2, 3].includes(d.gameSpeed) ? d.gameSpeed : 1,
      hintDismissed: true,
    });
    syncCastleTotalHp(base);

    if (d.projectiles) Object.keys(base.projectiles).forEach((k) => { if (d.projectiles[k]) Object.assign(base.projectiles[k], d.projectiles[k]); });
    if (d.selectedProj && base.projectiles[d.selectedProj]?.unlocked) base.selectedProj = d.selectedProj;
    if (d.skills) Object.keys(base.skills).forEach((k) => { if (d.skills[k]) Object.assign(base.skills[k], d.skills[k]); });
    if (d.addons) Object.keys(base.addons).forEach((k) => { if (typeof d.addons[k] === 'number') base.addons[k] = d.addons[k]; });
    if (d.forge) Object.keys(base.forge).forEach((k) => { if (typeof d.forge[k] === 'number') base.forge[k] = d.forge[k]; });
    if (d.unlockedLaunchers) Object.assign(base.unlockedLaunchers, d.unlockedLaunchers);
    if (d.launcher && base.unlockedLaunchers[d.launcher]) base.launcher = d.launcher;

    state = base;
    state.paused = true;
    dom.controlHint.classList.add('fade-out');
    dom.pauseModal.querySelector('h2').textContent = '已恢復上次守衛進度';
    dom.pauseModal.querySelector('.modal-sub').textContent =
      `Day ${state.day} · ${TOWER_TIERS[state.towerTier].name} · ${formatTime(state.elapsed)} · ${formatCompact(state.coins)}G`;
    dom.pauseModal.classList.remove('hidden');
    dom.pauseBtn.querySelector('.ico').innerHTML = ICONS.play;
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// HELPERS & FX CALLBACK BRIDGE
// ============================================================
function getWaveY(x) {
  const w = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[0];
  return L.seaY + Math.sin(x * 0.017 - state.elapsed * 2.4) * w.waveAmp;
}
function getComboMultiplier() {
  if (state.combo < 2) return 1;
  return Math.min(3.0, 1 + Math.floor(state.combo / 2) * 0.2);
}
function registerComboHit() {
  state.combo += 1;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  state.comboTimer = 6.0;
}
function resetCombo() {
  state.combo = 0;
  state.comboTimer = 0;
}
function getActiveLauncher() {
  return LAUNCHER_DEFS.find((l) => l.id === state.launcher) || LAUNCHER_DEFS[0];
}
function getEffectiveGravity() {
  return GRAVITY * getActiveLauncher().gravMult;
}
function getEffectiveWind() {
  const stab = state.addons.stabilizer || 0;
  const stabMult = Math.max(0, 1 - stab * 0.125);
  return state.windX * stabMult * getActiveLauncher().windMult;
}
function getEffectiveReload(def) {
  const forgeReload = getForgeReloadMult(state.forge.reload);
  const overdrive = state.overdriveTimer > 0 ? 0.52 : 1.0;
  const staggerPenalty = (state.castle && state.castle.defenderStagger > 0) ? 1.45 : 1.0;
  return Math.max(0.16, def.reload * forgeReload * overdrive * staggerPenalty);
}
function getProjectileDamage(def, level) {
  return Math.round(
    def.damage *
    getProjectileLevelMult(level) *
    getForgePowerMult(state.forge.power) *
    getActiveLauncher().dmgMult
  );
}
function getSkillDamageScale() {
  return Math.sqrt(getEnemyHpScale(state.day)) * Math.pow(getForgePowerMult(state.forge.power), 0.72);
}

function addPopup(x, y, text, color = '#fff7d6', size = 15) {
  if (state.popups.length >= 24) state.popups.shift();
  state.popups.push({ x, y, text, color, size, life: 1.05, maxLife: 1.05, vy: -46 });
}
function spawnParticles(x, y, count, opts = {}) {
  const { color = '#ffffff', speed = 150, gravity = 360, size = 3.2, life = 0.6, spread = Math.PI * 2, angle = -Math.PI / 2 } = opts;
  const cap = 160;
  if (state.particles.length + count > cap) {
    state.particles.splice(0, Math.min(state.particles.length, state.particles.length + count - cap));
  }
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const sp = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      gravity, size: size * (0.6 + Math.random() * 0.8), color,
      life: life * (0.65 + Math.random() * 0.5), maxLife: life,
    });
  }
}
function spawnDebris(x, y, count, color, vxBias = 50) {
  const cap = 65;
  if (state.debris.length + count > cap) {
    state.debris.splice(0, Math.min(state.debris.length, state.debris.length + count - cap));
  }
  for (let i = 0; i < count; i++) {
    state.debris.push({
      x, y,
      vx: vxBias + (Math.random() - 0.5) * 190,
      vy: -95 - Math.random() * 185,
      w: 5 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 11,
      color,
      life: 1.45,
    });
  }
}
function spawnClothShreds(x, y, count, isDirigible = false, vxBias = 0, vyBias = -45) {
  const cap = 72;
  if (state.debris.length + count > cap) {
    state.debris.splice(0, Math.min(state.debris.length, state.debris.length + count - cap));
  }
  const palette = isDirigible
    ? ['#5c6672', '#444c56', '#7b8591', '#b44332', '#d2c2a3']
    : ['#efe2c8', '#dcc69f', '#c9ae80', '#d6654f', '#b44332'];
  for (let i = 0; i < count; i++) {
    state.debris.push({
      kind: 'cloth',
      x: x + (Math.random() - 0.5) * 18,
      y: y + (Math.random() - 0.5) * 12,
      vx: vxBias + (Math.random() - 0.5) * 165,
      vy: vyBias + (Math.random() - 0.5) * 115,
      w: 10 + Math.random() * 12,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 7.5,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterSpeed: 7 + Math.random() * 6,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: 1.85 + Math.random() * 0.95,
    });
  }
}
function onBalloonRupture(enemy, hitX, hitY, vx = 0, vy = 0, popupText = '氣球撕裂爆破！') {
  const bx = enemy.x;
  const by = enemy.y + (enemy.cfg.balloonOy || -44);
  enemy.balloonHp = 0;
  ruptureAirshipBalloon(enemy, hitX, hitY, vx, vy);
  sound.playBalloonPop();
  spawnClothShreds(bx, by, 14, enemy.type === 'bomberBalloon', vx * 0.16, vy * 0.1 - 55);
  spawnParticles(bx, by, 16, {
    color: 'rgba(240, 245, 252, 0.85)', speed: 175, gravity: -55, size: 5.2, life: 0.48,
  });
  spawnParticles(enemy.x, enemy.y - 16, 7, {
    color: '#ffd54f', speed: 145, gravity: 240, size: 2.6, life: 0.34,
  });
  if (popupText) addPopup(bx, by - 16, popupText, '#ffe066', 16);
}
function shatterAirshipMidAir(enemy, hitX, hitY, vx = 0, vy = 0) {
  if (enemy.dead) return;
  spawnDebris(enemy.x, enemy.y + 8, 13, '#8b5a2b', vx * 0.2);
  spawnDebris(enemy.x, enemy.y + 4, 6, '#5c6672', vx * 0.15);
  spawnClothShreds(enemy.x, enemy.y + (enemy.cfg.balloonOy || -44), 12, enemy.type === 'bomberBalloon', vx * 0.22, -75);
  spawnParticles(hitX, hitY, 18, { color: '#ffab40', speed: 195, gravity: 180, size: 4.5, life: 0.45 });
  addPopup(enemy.x, enemy.y - 38, '飛艇空中解體！', '#ffab40', 17);
  sinkEnemyShip(enemy, true);
}
function spawnWaterSplash(x, power = 1) {
  const sy = getWaveY(x);
  if (state.ripples.length >= 18) state.ripples.shift();
  state.ripples.push({ x, y: sy + 6, r: 6, maxR: 26 + 22 * power, life: 0.72, maxLife: 0.72 });
  if (power >= 0.75) {
    if (state.plumes.length >= 12) state.plumes.shift();
    state.plumes.push({ x, y: sy + 6, h: 10, maxH: 26 + 34 * power, w: 7 + 6 * power, life: 0.45, maxLife: 0.45 });
  }
  spawnParticles(x, sy, Math.round(9 * power), {
    color: 'rgba(235, 253, 255, 0.92)', speed: 155 * power, gravity: 470,
    size: 3.2, life: 0.55, spread: Math.PI * 0.65, angle: -Math.PI / 2,
  });
  sound.playSplash();
}
function spawnExplosion(x, y, radius, isFire = false) {
  state.shake = Math.min(16, state.shake + (isFire ? 6.5 : 9));
  sound.playExplosion();
  state.particles.push({
    type: 'ring', x, y, r: 10, maxR: radius,
    color: isFire ? '#ff9f1c' : '#ffe082', life: 0.34, maxLife: 0.34,
  });
  spawnParticles(x, y, isFire ? 20 : 16, {
    color: isFire ? '#ff7043' : '#ffd54f', speed: 225, gravity: 210, size: 4.2, life: 0.6,
  });
  spawnParticles(x, y, 8, {
    color: 'rgba(65, 60, 56, 0.72)', speed: 110, gravity: -60, size: 6.5, life: 0.75,
  });
}
function spawnCoinBurst(x, y, rawCoins) {
  const magnetMult = getMagnetGoldMult(state.addons.magnet);
  const greedMult = getForgeGreedMult(state.forge.greed);
  const finalAmount = Math.max(1, Math.round(rawCoins * getComboMultiplier() * magnetMult * greedMult));
  const pieces = clamp(Math.ceil(finalAmount / 18), 2, 5);
  const perPiece = Math.floor(finalAmount / pieces);
  let rem = finalAmount - perPiece * pieces;

  if (state.coinDrops.length >= 34) {
    state.coins += finalAmount;
    addPopup(x, y - 24, `+${formatCompact(finalAmount)}G`, '#ffe066', 15);
    return;
  }
  for (let i = 0; i < pieces; i++) {
    const val = perPiece + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
    state.coinDrops.push({
      x, y,
      vx: (Math.random() - 0.5) * 165,
      vy: -155 - Math.random() * 135,
      val, life: 0, spin: Math.random() * Math.PI * 2,
    });
  }
  addPopup(x, y - 24, `+${formatCompact(finalAmount)}G`, '#ffe066', 15);
}
function spawnRagdoll(x, y, vx, vy, bandana = null) {
  if (state.ragdolls.length >= 16) state.ragdolls.shift();
  state.ragdolls.push({
    x, y, vx, vy, bandana, rot: 0,
    vrot: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 7),
    life: 2.0,
  });
}

// ============================================================
// CASTLE COLLAPSE SEQUENCE (TAILORED TO EXACT FAILURE MODE!)
// ============================================================
function startTowerCollapse(mode = 'base_shear', reason = '城堡結構受創崩塌！') {
  if (state.collapsing) return;
  clearProgress();
  state.collapsing = true;
  state.collapseTimer = 1.85;
  state.shake = 18;
  state.castle.collapseMode = mode;
  state.castle.collapseReason = reason;
  cancelSkillTargeting();
  sound.playExplosion();

  const tier = TOWER_TIERS[state.towerTier];
  const towerH = L.towerBaseY - L.towerTopY;
  const rows = 5;
  const segH = towerH / rows;
  state.collapseBlocks = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      let vx = (c === 0 ? -1 : 1) * (36 + Math.random() * 80) + (rows - r) * 22;
      let vy = -45 - Math.random() * 105;
      let vrot = (Math.random() - 0.3) * 4.5;

      if (mode === 'over_tilt') {
        // Whole tower topples strongly seaward (right)!
        vx = 95 + (rows - r) * 52 + Math.random() * 35;
        vy = -25 - r * 12;
        vrot = 2.6 + Math.random() * 2.2;
      } else if (mode === 'parapet_collapse' && r <= 1) {
        // Upper parapet blasts right off into the sea
        vx = 130 + Math.random() * 95;
        vy = -120 - Math.random() * 90;
      } else if (mode === 'mid_snap' && r <= 2) {
        // Upper half shears sideways from mid-wall snap
        vx = 110 + (3 - r) * 45;
        vy = -65 - Math.random() * 70;
      }

      state.collapseBlocks.push({
        x: L.towerX - L.towerW * 0.25 + c * (L.towerW * 0.5),
        y: L.towerTopY + r * segH + segH * 0.5,
        w: L.towerW * 0.48,
        h: segH * 0.92,
        vx, vy, rot: 0, vrot,
        color: r === 4 ? '#9aa4ae' : tier.primary,
      });
    }
  }
  spawnRagdoll(L.catapultX - 28, L.towerTopY - 24, mode === 'over_tilt' ? 140 : -75, -250, '#29b6f6');
  spawnParticles(L.towerX, L.towerTopY + towerH * 0.5, 32, { color: '#ffe6b0', speed: 215, gravity: 280, size: 4.5, life: 0.95 });
  addPopup(L.towerX + 65, L.towerTopY - 20, mode === 'over_tilt' ? '城堡傾覆！' : mode === 'parapet_collapse' ? '頂層坍塌！' : '城牆崩裂！', '#ff5252', 19);
}

function openGameOverModal() {
  state.gameOver = true;
  if (dom.gameOverReason) {
    dom.gameOverReason.textContent = state.castle.collapseReason || '海盜艦隊衝破了海岸防線';
  }
  dom.finalTime.textContent = formatTime(state.elapsed);
  dom.finalIntensity.textContent = `Day ${state.day}`;
  dom.finalKills.textContent = state.kills;
  dom.finalCombo.textContent = state.maxCombo;
  dom.playerNameInput.value = localStorage.getItem('throw_player_name') || '';
  dom.submitScoreBtn.disabled = false;
  dom.submitStatus.classList.add('hidden');
  dom.gameOverModal.classList.remove('hidden');
}

// ============================================================
// ENEMY SPAWNING WITH ROLE RANGE BANDS & STRICT CAPS
// ============================================================
function getActiveDomainCounts() {
  let total = 0, air = 0, sea = 0, boss = 0;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;
    total++;
    if (e.cfg.air) air++; else sea++;
    if (e.cfg.boss) boss++;
  }
  return { total, air, sea, boss };
}

function spawnEnemy(forceType = null, originX = null) {
  const day = state.day;
  const caps = getEnemyCaps(day, L.isPortrait);
  const counts = getActiveDomainCounts();

  if (!forceType && counts.total >= caps.totalMax) return null;
  if (forceType === 'dreadnought' && counts.boss >= caps.bossMax) return null;
  if (forceType && forceType !== 'dreadnought' && counts.total >= caps.totalMax) return null;

  let typeKey = forceType;
  if (!typeKey) {
    const pool = [];
    let totalW = 0;
    for (const [k, cfg] of Object.entries(ENEMY_TYPES)) {
      if (cfg.boss || cfg.weight <= 0 || day < cfg.minDay) continue;
      if (cfg.air && counts.air >= caps.airMax) continue;
      if (!cfg.air && counts.sea >= caps.seaMax) continue;
      const recencyBoost = day - cfg.minDay <= 2 ? 1.35 : 1.0;
      const w = cfg.weight * recencyBoost;
      pool.push({ k, w });
      totalW += w;
    }
    if (pool.length === 0) return null;
    let r = Math.random() * totalW;
    typeKey = pool[0].k;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) { typeKey = pool[i].k; break; }
    }
  }

  const cfg = ENEMY_TYPES[typeKey];
  const hpScale = getEnemyHpScale(day);
  const dmgScale = getEnemyDmgScale(day);
  const bountyScale = getBountyScale(day);
  const speedScale = (1 + Math.min(0.45, (day - 1) * 0.025)) * (L.isPortrait ? 0.76 : 1.0);

  const maxHp = Math.round(cfg.hp * hpScale);
  const slot = pickTacticalSlot(cfg, state, L);
  const maxBalloonHp = cfg.hasBalloon ? Math.round(cfg.balloonHp * hpScale) : 0;

  const weapons = (cfg.weapons || []).map((w) => ({
    ...w,
    hp: Math.round(w.hp * hpScale),
    maxHp: Math.round(w.hp * hpScale),
    cdTimer: 1.5 + Math.random() * 1.4,
    windup: 0,
    recoil: 0,
    destroyed: false,
  }));

  const crew = (cfg.crewSlots || []).map((s) => ({
    ...s,
    alive: true,
    cdTimer: 1.4 + Math.random() * 1.6,
    windup: 0,
  }));

  const enemy = {
    id: nextEntityId++,
    type: typeKey,
    cfg,
    dead: false,
    x: originX !== null ? originX : (L.worldW + cfg.width * 0.65 + Math.random() * 45),
    y: cfg.air ? slot.y : L.seaY,
    cruiseY: slot.y,
    hp: maxHp,
    maxHp,
    armor: Math.round(cfg.armor * (1 + (day - 1) * 0.14)),
    speed: cfg.speed * speedScale,
    damage: Math.round(cfg.damage * dmgScale),
    bounty: Math.round(cfg.bounty * bountyScale),
    stopX: slot.x,
    stopped: false,
    // Rigid-body buoyancy & flooding state
    heaveVel: 0,
    pitchVel: 0,
    surgeVx: 0,
    listAngle: 0,
    listDir: Math.random() < 0.5 ? -1 : 1,
    floodLevel: 0,
    floodRate: 0,
    // Component hit points
    balloonHp: maxBalloonHp,
    maxBalloonHp,
    sailHp: cfg.hasSail ? Math.round(cfg.sailHp * hpScale) : 0,
    shieldHp: cfg.hasShield ? Math.round(cfg.shieldHp * hpScale) : 0,
    crashing: false,
    // Airship tearing, gas-pressure & gondola pendulum state
    balloonTears: [],
    brokenRopes: [false, false, false, false],
    gasPressure: 1.0,
    deflateAnim: 0,
    ruptureWhipTimer: 0,
    gondolaSwing: 0,
    gondolaSwingVel: 0,
    // Tactical AI states
    passDir: -1,
    healTimer: cfg.healer ? 2.8 : 0,
    healBeamTargetId: null,
    bossPhase: 1,
    staggerTimer: 0,
    deployed: false,
    // Status & visuals
    burnTimer: 0,
    burnDps: 0,
    freezeTimer: 0,
    hitFlash: 0,
    fireRecoil: 0,
    bobPhase: Math.random() * Math.PI * 2,
    cracks: [],
    crew,
    weapons,
    unmannedTimer: 0,
  };

  state.enemies.push(enemy);
  state.enemyMap.set(enemy.id, enemy);
  state.hasSpawnedAny = true;
  return enemy;
}

// ============================================================
// MULTI-PART KINETIC DAMAGE, FLOODING & CCD COLLISION
// ============================================================
function killCrewMember(enemy, crewObj, kickVx, kickVy, isHeadshot = false) {
  if (!crewObj.alive || enemy.dead) return;
  crewObj.alive = false;
  registerComboHit();
  const cx = enemy.x + crewObj.ox;
  const cy = enemy.y + crewObj.oy - 12;
  spawnRagdoll(cx, cy, kickVx, kickVy, crewObj.bandana);
  spawnParticles(cx, cy, isHeadshot ? 12 : 8, { color: isHeadshot ? '#ffd54f' : '#fff3d6', speed: 155, life: 0.45 });
  const mult = isHeadshot ? 0.38 : 0.25;
  const crewCoin = Math.max(5, Math.round(enemy.bounty * mult));
  spawnCoinBurst(cx, cy, crewCoin);
  addPopup(cx, cy - 28, isHeadshot ? '精準爆頭！' : '擊飛海盜！', isHeadshot ? '#ffab40' : '#ffe066', isHeadshot ? 16 : 14);
  sound.playHit(isHeadshot);
}

function damageEnemyWeapon(enemy, wObj, rawDmg) {
  if (wObj.destroyed || enemy.dead) return false;
  wObj.hp -= rawDmg;
  enemy.hitFlash = 0.12;
  const wx = enemy.x + wObj.ox;
  const wy = enemy.y + wObj.oy - 8;
  spawnParticles(wx, wy, 7, { color: '#ffd54f', speed: 150, life: 0.4 });
  if (wObj.hp <= 0) {
    wObj.destroyed = true;
    wObj.windup = 0;
    sound.playExplosion();
    spawnDebris(wx, wy, 6, '#5a636e', 20);
    addPopup(wx, wy - 22, '火砲摧毀！', '#ffab40', 14);
    registerComboHit();
    return true;
  }
  sound.playArmorClang();
  return false;
}

function damageEnemyHull(enemy, rawDmg, opts = {}) {
  if (enemy.dead) return false;
  const {
    ignoreArmor = false,
    armorPen = 0,
    dmgType = 'blunt',
    burnDps = 0,
    burnDur = 0,
    hitX = enemy.x,
    hitY = enemy.y - 14,
    breachForce = false,
    keNorm = 1.0,
    cosTheta = 1.0,
    isRawFinal = false,
  } = opts;

  let dmg;
  let isHeavy = breachForce;
  if (isRawFinal) {
    dmg = Math.max(3, Math.round(rawDmg));
  } else {
    const calc = calculateKineticDamage({
      baseDamage: rawDmg,
      dmgType,
      armorPen: ignoreArmor ? 1.0 : armorPen,
      targetMaterial: enemy.cfg.wood ? 'wood' : 'iron',
      targetArmor: enemy.armor,
      keNorm,
      cosTheta,
    });
    dmg = calc.finalDmg;
    if (calc.isHeavyHit) isHeavy = true;
  }

  enemy.hp -= dmg;
  enemy.hitFlash = 0.13;

  // Heavy kinetic or waterline strikes breach the hull & trigger active flooding!
  if (!enemy.cfg.air && (isHeavy || dmg >= enemy.maxHp * 0.34)) {
    const floodAdd = clamp(dmg / Math.max(40, enemy.maxHp) * 0.24, 0.04, 0.22);
    enemy.floodRate = Math.min(0.45, (enemy.floodRate || 0) + floodAdd);
  }

  if (enemy.cracks.length < 7) {
    enemy.cracks.push({
      ox: clamp(hitX - enemy.x, -enemy.cfg.width * 0.36, enemy.cfg.width * 0.36),
      oy: enemy.cfg.air
        ? clamp(hitY - enemy.y, 0, 22)
        : clamp(hitY - enemy.y, -enemy.cfg.height + 4, -4),
      len: 10 + Math.random() * 14,
      ang: (Math.random() - 0.5) * 2.1,
    });
  }
  spawnDebris(hitX, hitY, isHeavy ? 5 : 3, enemy.cfg.wood ? '#b87634' : '#7b8794', 28);

  if (burnDps > 0) {
    const woodBonus = enemy.cfg.wood ? 1.55 : 0.85;
    enemy.burnDps = Math.max(enemy.burnDps, burnDps * woodBonus);
    enemy.burnTimer = Math.max(enemy.burnTimer, burnDur);
  }

  // Interrupt enemy telegraph when landing a solid blow!
  if (dmg >= enemy.maxHp * 0.16 || isHeavy) {
    interruptEnemyTelegraph(enemy, aiFx, isHeavy);
  }

  if (enemy.hp <= 0 || (breachForce && enemy.hp < enemy.maxHp * 0.24 && !enemy.cfg.boss)) {
    sinkEnemyShip(enemy, breachForce || dmg > enemy.maxHp * 0.55);
    return true;
  }
  return false;
}

function sinkEnemyShip(enemy, splitSnap = false) {
  if (enemy.dead) return;
  enemy.dead = true;
  state.enemyMap.delete(enemy.id);

  state.kills += 1;
  state.dayKills += 1;
  sound.playCoin();

  for (let i = 0; i < enemy.crew.length; i++) {
    const c = enemy.crew[i];
    if (c.alive) {
      c.alive = false;
      spawnRagdoll(
        enemy.x + c.ox,
        enemy.y + c.oy - 10,
        (Math.random() - 0.5) * 185,
        -180 - Math.random() * 110,
        c.bandana
      );
    }
  }

  spawnCoinBurst(enemy.x, enemy.y - (enemy.cfg.air ? 0 : enemy.cfg.height) - 16, enemy.bounty);

  if (enemy.cfg.explosive) {
    spawnExplosion(enemy.x, enemy.y - 12, 168, true);
    addPopup(enemy.x, enemy.y - 54, '火藥艙連鎖大爆炸！', '#ffab40', 16);
    const blastDmg = Math.round(72 * Math.sqrt(getEnemyHpScale(state.day)));
    for (let i = 0; i < state.enemies.length; i++) {
      const other = state.enemies[i];
      if (other.dead || other === enemy) continue;
      const rad = 168 + other.cfg.width * 0.42;
      if (distSq(other.x, other.y, enemy.x, enemy.y) <= rad * rad) {
        applyShipImpactImpulse(other, enemy.x, enemy.y, (other.x - enemy.x) * 3.5, -240, 2.2);
        if (other.cfg.air && other.balloonHp > 0) {
          onBalloonRupture(other, enemy.x, enemy.y, (other.x - enemy.x) * 2.5, -180, '衝擊波撕裂氣球！');
        }
        damageEnemyHull(other, blastDmg, { ignoreArmor: true, dmgType: 'explosive', burnDps: 20, burnDur: 3.8, breachForce: true });
      }
    }
    for (let j = state.enemyProjs.length - 1; j >= 0; j--) {
      if (distSq(state.enemyProjs[j].x, state.enemyProjs[j].y, enemy.x, enemy.y) <= 160 * 160) {
        state.enemyProjs.splice(j, 1);
      }
    }
  } else if (splitSnap && !enemy.cfg.air) {
    addPopup(enemy.x, enemy.y - enemy.cfg.height - 40, '龍骨砸斷沉沒！', '#fff7d6', 15);
    spawnDebris(enemy.x, enemy.y - 12, 10, enemy.cfg.wood ? '#b87634' : '#7b8794', 0);
  } else if (enemy.cfg.boss) {
    addPopup(enemy.x, enemy.y - 105, '擊沉黑鬍子海盜旗艦！！', '#ffd54f', 19);
    spawnExplosion(enemy.x, enemy.y - 24, 155, true);
  }

  if (state.sinking.length >= 12) state.sinking.shift();
  state.sinking.push({
    x: enemy.x, y: enemy.y, cfg: enemy.cfg, type: enemy.type,
    split: splitSnap && !enemy.cfg.air, splitGap: 0,
    tilt: enemy.listAngle, tiltDir: enemy.listDir || 1,
    vy: enemy.cfg.air ? 95 : 24, alpha: 1, life: 1.55,
  });

  if (!enemy.cfg.air) {
    spawnWaterSplash(enemy.x, splitSnap ? 1.55 : 0.95);
  } else {
    spawnClothShreds(enemy.x, enemy.y + (enemy.cfg.balloonOy || -44), 10, enemy.type === 'bomberBalloon', 0, -55);
    spawnDebris(enemy.x, enemy.y + 6, 8, '#8b5a2b', 0);
    spawnExplosion(enemy.x, enemy.y, 75, true);
  }

  let anyAlive = false;
  for (let i = 0; i < state.enemies.length; i++) if (!state.enemies[i].dead) { anyAlive = true; break; }
  if (state.hasSpawnedAny && !anyAlive) {
    state.rushTimer = state.rushMax;
    state.spawnTimer = Math.min(state.spawnTimer, 0.35);
    addPopup(L.worldW * 0.5, 168, '海灣清場！下一波加速逼近', '#fff7d6', 17);
  }
}

// Swept Continuous Collision check for player projectile (prevX,prevY)->(x,y) vs ONE enemy
function resolveSweptProjectileEnemy(p, enemy) {
  const x0 = p.prevX, y0 = p.prevY, x1 = p.x, y1 = p.y;
  const isExplosive = p.type === 'bomb' || p.type === 'fire' || p.type === 'frost';

  // 1. AIRSHIP BALLOON PUNCTURE (Swept Ellipse CCD!)
  if (enemy.cfg.air && enemy.cfg.hasBalloon && enemy.balloonHp > 0) {
    const bx = enemy.x;
    const by = enemy.y + (enemy.cfg.balloonOy || -44);
    const hit = sweepSegmentEllipse(x0, y0, x1, y1, bx, by, enemy.cfg.balloonRx || 44, enemy.cfg.balloonRy || 26, p.r);
    if (hit) {
      p.x = hit.ix; p.y = hit.iy;
      p.hasHitAnything = true;
      registerComboHit();
      applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass);
      if (isExplosive) { detonatePlayerProj(p); return 'remove'; }

      const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
      const calc = calculateKineticDamage({
        baseDamage: p.damage, dmgType: p.dmgType, armorPen: p.armorPen,
        targetMaterial: 'balloon', targetArmor: 0, keNorm: kin.keNorm, cosTheta: kin.cosTheta,
      });
      const maxB = Math.max(1, enemy.maxBalloonHp || enemy.cfg.balloonHp || 1);
      const tearRatio = clamp(calc.finalDmg / maxB, 0.15, 1.0);
      enemy.balloonHp -= calc.finalDmg;
      enemy.hitFlash = 0.14;
      recordBalloonTear(enemy, hit.ix, hit.iy, p.vx, p.vy, tearRatio);
      spawnClothShreds(hit.ix, hit.iy, enemy.balloonHp <= 0 ? 12 : 4, enemy.type === 'bomberBalloon', p.vx * 0.2, p.vy * 0.15);
      spawnParticles(hit.ix, hit.iy, 9, { color: 'rgba(235, 242, 248, 0.8)', speed: 145, gravity: -40, size: 4.2, life: 0.38 });
      if (enemy.balloonHp <= 0) {
        onBalloonRupture(enemy, hit.ix, hit.iy, p.vx, p.vy, '氣球撕裂墜落！');
      } else {
        sound.playHit(false);
        addPopup(bx, by - 12, '帆布撕開漏氣！', '#fff3d6', 13);
      }
      damageEnemyHull(enemy, calc.finalDmg * 0.45, { isRawFinal: true, hitX: hit.ix, hitY: hit.iy });
      return p.pierceLeft <= 1 ? 'remove' : 'pierce';
    }
  }

  // 2. CREW HEADSHOT / BODY SNIPE (Swept Circle CCD!)
  for (let i = 0; i < enemy.crew.length; i++) {
    const c = enemy.crew[i];
    if (!c.alive) continue;
    const cx = enemy.x + c.ox;
    const headY = enemy.y + c.oy - 25;
    const bodyY = enemy.y + c.oy - 11;
    const headHit = sweepSegmentCircle(x0, y0, x1, y1, cx, headY, p.r + 9);
    const bodyHit = headHit || sweepSegmentCircle(x0, y0, x1, y1, cx, bodyY, p.r + 12);
    if (bodyHit) {
      p.x = bodyHit.ix; p.y = bodyHit.iy;
      p.hasHitAnything = true;
      if (isExplosive) { detonatePlayerProj(p); return 'remove'; }
      killCrewMember(enemy, c, p.vx * 0.44, -225, !!headHit);
      p.vx *= 0.8; p.vy *= 0.8;
      if (p.type !== 'spike' && p.type !== 'chain') break;
    }
  }

  // 3. IRON-SHIELD CANOPY (Swept AABB CCD + Real Angle Ricochet!)
  if (enemy.cfg.hasShield && enemy.shieldHp > 0) {
    const minX = enemy.x - enemy.cfg.width * 0.5;
    const maxX = enemy.x + enemy.cfg.width * 0.26;
    const minY = enemy.y - enemy.cfg.height - 42;
    const maxY = enemy.y - enemy.cfg.height - 6;
    const hit = sweepSegmentAABB(x0, y0, x1, y1, minX, minY, maxX, maxY, p.r);
    if (hit) {
      p.x = hit.ix; p.y = hit.iy;
      p.hasHitAnything = true;
      registerComboHit();
      applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass * 0.7);
      if (isExplosive) {
        enemy.shieldHp -= Math.round(p.damage * 1.4);
        detonatePlayerProj(p);
        if (enemy.shieldHp <= 0) {
          enemy.shieldHp = 0;
          addPopup(enemy.x, minY - 12, '鐵盾炸碎！', '#ffab40', 15);
          spawnDebris(enemy.x, minY + 12, 8, '#586573', 40);
        }
        return 'remove';
      }

      const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
      const calc = calculateKineticDamage({
        baseDamage: p.damage, dmgType: p.dmgType, armorPen: p.armorPen,
        targetMaterial: 'shield', targetArmor: enemy.armor, keNorm: kin.keNorm, cosTheta: kin.cosTheta,
      });
      enemy.shieldHp -= calc.finalDmg;
      enemy.hitFlash = 0.12;
      if (enemy.shieldHp <= 0) {
        enemy.shieldHp = 0;
        sound.playExplosion();
        spawnDebris(hit.ix, hit.iy, 9, '#586573', 35);
        addPopup(enemy.x, minY - 12, '粉碎鐵盾！', '#ffd54f', 15);
      } else if (p.type !== 'spike' && (kin.cosTheta < 0.65 || p.dmgType === 'blunt')) {
        // Real rigid-body ricochet off the iron shield canopy!
        sound.playArmorClang();
        spawnParticles(hit.ix, hit.iy, 9, { color: '#ffe066', speed: 190, life: 0.35 });
        addPopup(hit.ix, hit.iy - 16, '鐵盾物理彈開！', '#cfd8e0', 12);
        reflectProjectile(p, hit.nx, hit.ny, 0.58, 0.15);
        p.bounces = (p.bounces || 0) + 1;
        p.hitIds.add(enemy.id);
        return p.bounces > 2 ? 'remove' : 'continue';
      } else {
        sound.playArmorClang();
        spawnParticles(hit.ix, hit.iy, 7, { color: '#ffd54f', speed: 150, life: 0.35 });
      }
      if (enemy.shieldHp > 0 && p.type !== 'spike') return 'remove';
    }
  }

  // 4. SAIL TEARING (Swept AABB CCD!)
  if (enemy.cfg.hasSail && enemy.sailHp > 0 && !enemy.cfg.air) {
    const sx = enemy.x - 10;
    const sy = enemy.y - enemy.cfg.height - 34;
    const hit = sweepSegmentAABB(x0, y0, x1, y1, sx - 24, sy - 24, sx + 24, sy + 24, p.r);
    if (hit) {
      p.hasHitAnything = true;
      registerComboHit();
      if (isExplosive) { enemy.sailHp = 0; detonatePlayerProj(p); return 'remove'; }
      const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
      const calc = calculateKineticDamage({
        baseDamage: p.damage, dmgType: p.dmgType, armorPen: 1,
        targetMaterial: 'sail', targetArmor: 0, keNorm: kin.keNorm, cosTheta: 0.9,
      });
      enemy.sailHp = Math.max(0, enemy.sailHp - calc.finalDmg);
      spawnParticles(hit.ix, hit.iy, 7, { color: '#f2e1c4', speed: 130, life: 0.4 });
      if (enemy.sailHp <= 0) {
        addPopup(sx, sy - 14, '船帆撕裂減速！', '#fff3d6', 14);
        sound.playHit(false);
      }
      p.hitIds.add(`sail_${enemy.id}`);
      return 'continue';
    }
  }

  // 5. POWDER KEG WEAK-SPOT ON FIRESHIP!
  if (enemy.cfg.explosive) {
    const kx = enemy.x + (enemy.cfg.kegOx || -10);
    const ky = enemy.y + (enemy.cfg.kegOy || -24);
    const hit = sweepSegmentCircle(x0, y0, x1, y1, kx, ky, p.r + 16);
    if (hit) {
      p.hasHitAnything = true;
      registerComboHit();
      sinkEnemyShip(enemy, true);
      return 'remove';
    }
  }

  // 6. DECK WEAPON STATION KNOCKOUT (Swept Circle CCD!)
  for (let i = 0; i < enemy.weapons.length; i++) {
    const wObj = enemy.weapons[i];
    if (wObj.destroyed) continue;
    const wx = enemy.x + wObj.ox;
    const wy = enemy.y + wObj.oy - 8;
    const hit = sweepSegmentCircle(x0, y0, x1, y1, wx, wy, p.r + 14);
    if (hit) {
      p.x = hit.ix; p.y = hit.iy;
      p.hasHitAnything = true;
      registerComboHit();
      applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass * 0.8);
      if (isExplosive) {
        damageEnemyWeapon(enemy, wObj, p.damage * 1.25);
        detonatePlayerProj(p);
        return 'remove';
      }
      const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
      const calc = calculateKineticDamage({
        baseDamage: p.damage, dmgType: p.dmgType, armorPen: p.armorPen,
        targetMaterial: 'iron', targetArmor: enemy.armor * 0.5, keNorm: kin.keNorm, cosTheta: kin.cosTheta,
      });
      damageEnemyWeapon(enemy, wObj, calc.finalDmg);
      damageEnemyHull(enemy, calc.finalDmg * 0.5, { isRawFinal: true, hitX: hit.ix, hitY: hit.iy });
      return p.pierceLeft <= 1 ? 'remove' : 'pierce';
    }
  }

  // 7. MAIN HULL / GONDOLA COLLISION (Swept AABB CCD + Rigid-Body Impulse + Angle Physics!)
  const halfW = enemy.cfg.width * 0.5;
  const minY = enemy.cfg.air ? (enemy.y - 6) : (enemy.y - enemy.cfg.height - 14);
  const maxY = enemy.cfg.air ? (enemy.y + 28) : (enemy.y + 8);
  const hit = sweepSegmentAABB(x0, y0, x1, y1, enemy.x - halfW, minY, enemy.x + halfW, maxY, p.r);
  if (!hit) return 'miss';

  p.x = hit.ix; p.y = hit.iy;
  p.hitIds.add(enemy.id);
  p.hasHitAnything = true;
  registerComboHit();

  // Transfer real linear & rotational impulse into floating ship / airship!
  applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass);

  if (isExplosive) {
    detonatePlayerProj(p);
    return 'remove';
  }

  const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
  const strongBreach = p.type === 'spike' || (kin.cosTheta > 0.72 && kin.keNorm > 1.15) || p.damage >= enemy.hp;
  sound.playHit(strongBreach);

  if (enemy.cfg.air && enemy.crashing && (strongBreach || p.damage >= enemy.hp * 0.35)) {
    shatterAirshipMidAir(enemy, hit.ix, hit.iy, p.vx, p.vy);
    return 'remove';
  }

  const sunk = damageEnemyHull(enemy, p.damage, {
    dmgType: p.dmgType,
    armorPen: p.armorPen,
    hitX: hit.ix,
    hitY: hit.iy,
    breachForce: strongBreach,
    keNorm: kin.keNorm,
    cosTheta: kin.cosTheta,
  });
  if (sunk) return 'remove';

  // Kinetic Stone Outcome: High-Energy Shatter vs Deck Roll vs Glancing Bounce!
  if ((p.type === 'stone' || p.type === 'triple') && !p.isShard && !enemy.cfg.air) {
    if (kin.keNorm > 1.25 && kin.cosTheta > 0.65) {
      addPopup(hit.ix, hit.iy - 18, '高動能碎石！', '#ffffff', 13);
      spawnParticles(hit.ix, hit.iy, 10, { color: '#cfd8e0', speed: 185, life: 0.42 });
      for (let s = 0; s < 3; s++) {
        state.playerProjs.push({
          type: 'stone', isShard: true,
          x: hit.ix, y: hit.iy - 6, prevX: hit.ix, prevY: hit.iy - 6,
          vx: (Math.random() - 0.35) * 330, vy: -155 - Math.random() * 175,
          r: 5, mass: 0.35, drag: 0.0003, restitution: 0.35,
          dmgType: 'blunt', armorPen: 0.1, canSkip: false,
          damage: Math.round(p.damage * 0.44), aoe: 0, pierceLeft: 1,
          hitIds: new Set([enemy.id]),
          burnDps: 0, burnDur: 0, freezeDur: 0, splitDone: true,
          rot: Math.random() * 6, omega: 10, trail: [], hasHitAnything: true,
        });
      }
      for (let cIdx = 0; cIdx < enemy.crew.length; cIdx++) {
        const c = enemy.crew[cIdx];
        if (c.alive && Math.abs((enemy.x + c.ox) - hit.ix) < 38) {
          killCrewMember(enemy, c, (Math.random() - 0.5) * 195, -180, false);
        }
      }
      return 'remove';
    }

    // Shallow angle landing on top deck -> Roll across deck crushing crew!
    if (hit.ny < -0.5) {
      state.rollingStones.push({
        shipId: enemy.id,
        ox: clamp(hit.ix - enemy.x, -enemy.cfg.width * 0.42, enemy.cfg.width * 0.42),
        vx: clamp(p.vx * 0.4, -190, 220) || 115,
        r: p.r * 0.9, rot: p.rot,
        damage: Math.round(p.damage * 0.5), life: 2.1,
      });
      return 'remove';
    }

    // Side glancing blow -> Real rigid-body bounce!
    if ((p.bounces || 0) < 1 && kin.cosTheta < 0.55) {
      reflectProjectile(p, hit.nx, hit.ny, p.restitution || 0.45, 0.2);
      p.bounces = (p.bounces || 0) + 1;
      p.damage = Math.round(p.damage * 0.72);
      return 'continue';
    }
  }

  return p.pierceLeft <= 1 ? 'remove' : 'pierce';
}

function detonatePlayerProj(p) {
  const isFire = p.type === 'fire';
  const isFrost = p.type === 'frost';
  spawnExplosion(p.x, p.y, p.aoe, isFire);
  if (isFrost) {
    spawnParticles(p.x, p.y, 16, { color: '#7ce5ff', speed: 190, gravity: 85, size: 4.2, life: 0.72 });
  }
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;
    const cy = e.cfg.air ? e.y : (e.y - e.cfg.height * 0.45);
    const maxR = p.aoe + e.cfg.width * 0.44;
    const d2 = distSq(e.x, cy, p.x, p.y);
    if (d2 <= maxR * maxR) {
      const dist = Math.sqrt(d2);
      const falloff = 1 - (dist / (maxR + 10)) * 0.36;
      // Blast radial impulse knocks & rocks nearby ships!
      const dx = e.x - p.x || 1;
      applyShipImpactImpulse(e, p.x, p.y, Math.sign(dx) * 280 * falloff, -180 * falloff, p.mass * 1.4);

      if (isFrost && p.freezeDur) {
        e.freezeTimer = Math.max(e.freezeTimer, p.freezeDur);
        interruptEnemyTelegraph(e, aiFx, true);
        addPopup(e.x, cy - 34, '冰封打斷！', '#7ce5ff', 14);
      }
      if (e.cfg.air && e.balloonHp > 0 && (isFire || p.type === 'bomb')) {
        const bDmg = Math.round(p.damage * falloff * (isFire ? 1.5 : 0.95));
        e.balloonHp -= bDmg;
        recordBalloonTear(e, p.x, p.y, (e.x - p.x) * 3, -120, clamp(bDmg / Math.max(1, e.maxBalloonHp || 1), 0.25, 1));
        if (e.balloonHp <= 0) {
          onBalloonRupture(e, p.x, p.y, (e.x - p.x) * 3, -140, '氣球燃爆撕裂！');
        }
      }
      damageEnemyHull(e, p.damage * falloff, {
        dmgType: p.dmgType || 'explosive',
        armorPen: p.armorPen || 0.65,
        burnDps: p.burnDps,
        burnDur: p.burnDur,
        breachForce: p.type === 'bomb',
      });
    }
  }
}

// Bridge objects passed into damage.js & enemy_ai.js
const castleFx = {
  spawnParticles,
  spawnDebris,
  addPopup,
  playTowerHit: () => sound.playTowerHit(),
  playClang: () => sound.playArmorClang(),
  triggerCollapse: (mode, reason) => startTowerCollapse(mode, reason),
};

const aiFx = {
  spawnParticles,
  spawnClothShreds,
  spawnWaterSplash,
  addPopup,
  playBalloonPop: () => sound.playBalloonPop(),
  onBalloonRupture,
  damageEnemyHull,
  sinkEnemyShip,
  hitCastle: (opts) => applyEnemyHitToCastle(state, L, opts, castleFx),
  deployCarrierRaiders: (carrier) => {
    const caps = getEnemyCaps(state.day, L.isPortrait);
    const room = Math.max(0, caps.totalMax - getActiveDomainCounts().total);
    const deployN = Math.min(3, room);
    if (deployN > 0) {
      addPopup(carrier.x, carrier.y - 68, `母艦釋放 ${deployN} 艘突擊艇！`, '#ffe066', 15);
      for (let d = 0; d < deployN; d++) spawnEnemy('miniRaider', carrier.x - 24 + d * 26);
    }
  },
};

// ============================================================
// PLAYER LAUNCHING & SKILLS
// ============================================================
function fireProjectile(vx, vy) {
  const id = state.selectedProj;
  const def = PROJECTILE_DEFS.find((d) => d.id === id);
  const ps = state.projectiles[id];
  if (!def || !ps.unlocked || ps.charges < 1) return false;

  ps.charges -= 1;
  state.catapultRecoil = 1.0;
  sound.playThrow(id);

  if (!state.hintDismissed) {
    state.hintDismissed = true;
    dom.controlHint.classList.add('fade-out');
  }

  const dmg = getProjectileDamage(def, ps.level);
  const sx = L.catapultX + 12;
  const sy = L.catapultY - 12;
  const spawnOne = (ovx, ovy) => {
    state.playerProjs.push({
      type: id,
      x: sx, y: sy, prevX: sx, prevY: sy,
      vx: ovx, vy: ovy,
      r: def.radius,
      mass: def.mass || 1.0,
      drag: def.drag || 0.00018,
      restitution: def.restitution || 0.4,
      dmgType: def.dmgType || 'blunt',
      armorPen: def.armorPen || 0.1,
      canSkip: !!def.canSkip,
      skipCount: 0,
      bounces: 0,
      damage: dmg,
      aoe: def.aoe || 0,
      pierceLeft: def.pierce || 1,
      hitIds: new Set(),
      burnDps: def.burnDps || 0,
      burnDur: def.burnDur || 0,
      freezeDur: def.freezeDur || 0,
      splitDone: false,
      rot: 0,
      omega: 7.5,
      trail: [],
      hasHitAnything: false,
      isShard: false,
    });
  };

  const ln = getActiveLauncher();
  const baseVx = vx * ln.speedMult;
  const baseVy = vy * ln.speedMult;
  const totalVolley = (id === 'triple' ? 3 : 1) + ln.extraShots;

  if (totalVolley === 1) {
    spawnOne(baseVx, baseVy);
  } else {
    const isTriple = id === 'triple';
    const vxFan = isTriple ? 0.26 : 0.12;
    const vyFan = isTriple ? 0.18 : 0.09;
    const vyShift = isTriple ? 145 : 70;
    for (let k = 0; k < totalVolley; k++) {
      const frac = k / (totalVolley - 1) - 0.5;
      spawnOne(baseVx * (1 + frac * vxFan), baseVy * (1 + frac * vyFan) + frac * vyShift);
    }
  }
  return true;
}

function solveQuickBallistic(tx, ty) {
  const sx = L.catapultX + 12;
  const sy = L.catapultY - 12;
  const dx = Math.max(60, tx - sx);
  const def = PROJECTILE_DEFS.find((d) => d.id === state.selectedProj) || PROJECTILE_DEFS[0];
  const ln = getActiveLauncher();
  const flightT = clamp(dx / (L.isPortrait ? 470 : 610), 0.46, 1.48);
  const vel = solveBallisticVelocity(
    sx, sy, tx, ty, flightT,
    def.mass || 1.0, def.drag || 0.00018,
    getEffectiveWind(), getEffectiveGravity()
  );
  // Divide by launcher speedMult because fireProjectile multiplies by it!
  return {
    vx: clamp(vel.vx / ln.speedMult, 120, 1120),
    vy: clamp(vel.vy / ln.speedMult, -980, -90),
  };
}

function cancelSkillTargeting() {
  state.activeTargetSkill = null;
  state.draggingSkill = null;
  dom.targetHint.classList.add('hidden');
  dom.skillDragGhost.classList.add('hidden');
}

function castSkill(id, wx) {
  const def = SKILL_DEFS.find((d) => d.id === id);
  const ss = state.skills[id];
  if (!def || ss.count <= 0 || ss.cd > 0) return;

  ss.count -= 1;
  ss.cd = def.cooldown;
  cancelSkillTargeting();
  sound.playSkill();

  const tx = clamp(wx, L.towerX + 90, L.worldW - 30);
  const skScale = getSkillDamageScale();

  if (id === 'repair') {
    repairCastleStructure(state, Math.round(state.towerMaxHp * 0.38), true);
    spawnParticles(L.towerX, L.towerTopY + 80, 22, { color: '#76e05c', speed: 135, gravity: -80, size: 4.2, life: 0.85 });
    addPopup(L.towerX, L.towerTopY - 26, '三段城牆修繕與滅火！', '#8ef56e', 16);
  } else if (id === 'shield') {
    state.shieldTimer = 5.5;
    spawnParticles(L.towerX, L.towerTopY + 80, 20, { color: '#7ce5ff', speed: 165, gravity: 0, size: 3.8, life: 0.65 });
    addPopup(L.towerX, L.towerTopY - 26, '聖光護盾 5.5s', '#7ce5ff', 16);
  } else if (id === 'arrows') {
    const dmg = Math.round(25 * skScale);
    const span = L.isPortrait ? 210 : 280;
    for (let i = 0; i < 26; i++) {
      state.rainArrows.push({
        x: clamp(tx + (Math.random() - 0.5) * span, L.towerX + 70, L.worldW - 15),
        y: -40 - Math.random() * 320,
        vx: -38 + state.windX * 0.25 + Math.random() * 20,
        vy: 760 + Math.random() * 200,
        damage: dmg, type: 'arrow',
      });
    }
    addPopup(tx, 145, '萬箭齊發！', '#ffe066', 17);
  } else if (id === 'meteor') {
    const dmg = Math.round(76 * skScale);
    for (let i = 0; i < 7; i++) {
      state.rainArrows.push({
        x: clamp(tx + (i - 3) * 38, L.towerX + 80, L.worldW - 25) - 75,
        y: -70 - i * 82 - Math.random() * 40,
        vx: 115 + state.windX * 0.22,
        vy: 640 + Math.random() * 95,
        damage: dmg, type: 'meteor',
      });
    }
    addPopup(tx, 140, '烈焰隕石雨！', '#ff9f1c', 17);
  } else if (id === 'mine') {
    state.mines.push({
      x: tx, phase: Math.random() * Math.PI * 2, radius: 18,
      damage: Math.round(138 * skScale), aoe: 140, armed: 0.35,
    });
    spawnWaterSplash(tx, 0.85);
    addPopup(tx, L.seaY - 36, '漂浮水雷就位', '#fff7d6', 14);
  } else if (id === 'wave') {
    state.waves.push({
      x: L.towerX + L.towerW * 0.5, vx: 470, width: 70, height: 115,
      damage: Math.round(70 * skScale), hitIds: new Set(),
    });
    state.shake = Math.min(16, state.shake + 9);
    spawnWaterSplash(L.towerX + 75, 1.75);
    addPopup(L.towerX + 135, L.seaY - 92, '海嘯巨浪衝擊！', '#7ce5ff', 17);
  } else if (id === 'lightning') {
    const isStorm = WEATHER_STATES[state.weatherIdx].id === 'storm';
    const dmg = Math.round(170 * skScale * (isStorm ? 1.5 : 1.0));
    const pts = [{ x: tx, y: 0 }];
    for (let y = 55; y <= L.seaY; y += 55) pts.push({ x: tx + (Math.random() - 0.5) * 34, y });
    state.lightningBolts.push({ x: tx, pts, life: 0.42, maxLife: 0.42 });
    state.lightningFlash = 0.32;
    state.shake = Math.min(16, state.shake + 11);
    sound.playExplosion();
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dead) continue;
      if (Math.abs(e.x - tx) <= 122 + e.cfg.width * 0.45) {
        if (e.shieldHp > 0) e.shieldHp = 0;
        if (e.balloonHp > 0) { onBalloonRupture(e, e.x, e.y + (e.cfg.balloonOy || -44), 0, 180, '天雷劈裂氣球！'); }
        interruptEnemyTelegraph(e, aiFx, true);
        damageEnemyHull(e, dmg, { ignoreArmor: true, dmgType: 'explosive', breachForce: true, hitX: e.x, hitY: e.y - 16 });
      }
    }
    spawnWaterSplash(tx, 1.45);
    addPopup(tx, 155, isStorm ? '驟雨天雷 ×1.5！' : '天譴落雷！', '#ffe047', 17);
  } else if (id === 'slowmo') {
    state.slowmoTimer = 6.0;
    addPopup(L.worldW * 0.5, 165, '時光緩速 · 6 秒', '#7ce5ff', 17);
  }
}

// ============================================================
// 120Hz SUB-STEPPED PROJECTILE PHYSICS & CCD COLLISION LOOP
// ============================================================
function stepProjectilesPhysics(dt, enemyDt) {
  const effWind = getEffectiveWind();
  const effGrav = getEffectiveGravity();

  // Compute substeps so no projectile ever travels far enough to tunnel!
  const subCount = Math.max(1, Math.min(6, Math.ceil(dt / FIXED_DT)));
  const subDt = dt / subCount;
  const subEnemyDt = enemyDt / subCount;

  const towerLeft = L.towerX - L.towerW * 0.5;
  const towerRight = L.towerX + L.towerW * 0.5;
  const towerTop = L.towerTopY - 10;
  const towerBot = L.towerBaseY;
  const shieldR = L.isPortrait ? 128 : 156;
  const shieldCx = L.towerX + 4;
  const shieldCy = L.towerTopY + 100;

  for (let sub = 0; sub < subCount; sub++) {
    // 1. Player Projectiles (Drag Ballistics + CCD + Water Skipping!)
    for (let i = state.playerProjs.length - 1; i >= 0; i--) {
      const p = state.playerProjs[i];
      p.prevX = p.x;
      p.prevY = p.y;
      stepBallistic(p, effWind, effGrav, subDt);

      // Cluster Bomb split on descent
      if (p.type === 'cluster' && !p.splitDone && p.vy > 40) {
        p.splitDone = true;
        sound.playThrow('triple');
        spawnParticles(p.x, p.y, 10, { color: '#ffd54f', speed: 150, life: 0.4 });
        for (let k = -2; k <= 2; k++) {
          state.playerProjs.push({
            type: 'bomb', isShard: true,
            x: p.x, y: p.y, prevX: p.x, prevY: p.y,
            vx: p.vx * (0.85 + k * 0.14), vy: p.vy + Math.abs(k) * 28 - 40,
            r: 8.5, mass: 0.85, drag: 0.00024, restitution: 0.15,
            dmgType: 'explosive', armorPen: 0.65, canSkip: false,
            damage: Math.round(p.damage * 0.8), aoe: p.aoe,
            pierceLeft: 1, hitIds: new Set(),
            burnDps: 0, burnDur: 0, freezeDur: 0, splitDone: true,
            rot: 0, omega: 9, trail: [], hasHitAnything: true,
          });
        }
        state.playerProjs.splice(i, 1);
        continue;
      }

      // CCD Mid-Air Interception against Enemy Projectiles!
      let removed = false;
      for (let j = state.enemyProjs.length - 1; j >= 0; j--) {
        const ep = state.enemyProjs[j];
        if (ep.reflected) continue;
        const hit = sweepSegmentCircle(p.prevX, p.prevY, p.x, p.y, ep.x, ep.y, p.r + ep.r + 7);
        if (hit) {
          state.enemyProjs.splice(j, 1);
          p.hasHitAnything = true;
          registerComboHit();
          spawnParticles(hit.ix, hit.iy, 10, { color: '#fff3d6', speed: 145, life: 0.42 });
          addPopup(hit.ix, hit.iy - 14, '空中攔截！', '#ffe066', 13);
          sound.playHit(false);
          if (p.type === 'bomb' || p.type === 'fire' || p.type === 'frost') {
            p.x = hit.ix; p.y = hit.iy;
            detonatePlayerProj(p);
            state.playerProjs.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;

      // CCD Floating Supply Crates
      for (let cIdx = state.crates.length - 1; cIdx >= 0; cIdx--) {
        const cr = state.crates[cIdx];
        if (sweepSegmentCircle(p.prevX, p.prevY, p.x, p.y, cr.x, cr.y, p.r + 20)) {
          state.crates.splice(cIdx, 1);
          p.hasHitAnything = true;
          registerComboHit();
          sound.playBuy();
          spawnParticles(cr.x, cr.y, 16, { color: '#ffe066', speed: 180, life: 0.6 });
          if (cr.kind === 'gold') {
            spawnCoinBurst(cr.x, cr.y - 10, Math.round(52 * getBountyScale(state.day)));
            addPopup(cr.x, cr.y - 36, '海上寶箱！', '#ffe066', 16);
          } else if (cr.kind === 'repair') {
            repairCastleStructure(state, Math.round(state.towerMaxHp * 0.28), true);
            addPopup(cr.x, cr.y - 36, '補給：城堡修繕！', '#8ef56e', 16);
          } else {
            state.overdriveTimer = 7.0;
            addPopup(cr.x, cr.y - 36, '補給：極速裝填 ×2！', '#7ce5ff', 16);
          }
          break;
        }
      }

      // CCD Enemy Multi-Part Hitboxes!
      for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
        const e = state.enemies[eIdx];
        if (e.dead || p.hitIds.has(e.id)) continue;
        const res = resolveSweptProjectileEnemy(p, e);
        if (res === 'remove') {
          state.playerProjs.splice(i, 1);
          removed = true;
          break;
        } else if (res === 'pierce') {
          p.pierceLeft -= 1;
          if (p.pierceLeft <= 0) {
            state.playerProjs.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;

      // Water Surface: Real Shallow-Angle Water Skipping ("打水漂!") or Splash!
      const waterY = getWaveY(p.x);
      if (p.y >= waterY) {
        if (p.type === 'bomb' || p.type === 'fire' || p.type === 'frost') {
          p.y = waterY;
          detonatePlayerProj(p);
          state.playerProjs.splice(i, 1);
        } else if (tryWaterSkip(p, waterY)) {
          spawnWaterSplash(p.x, 0.6);
          if (p.skipCount === 1) addPopup(p.x, waterY - 22, '打水漂！', '#7ce5ff', 13);
        } else {
          spawnWaterSplash(p.x, p.isShard ? 0.45 : 0.78);
          if (!p.hasHitAnything && !p.isShard) resetCombo();
          state.playerProjs.splice(i, 1);
        }
      } else if (p.x > L.worldW + 150 || p.x < -150 || p.y > L.worldH + 150) {
        state.playerProjs.splice(i, 1);
      }
    }

    // 2. Enemy Projectiles (Drag Ballistics + Shield Bounce + CCD vs 3-Section Castle!)
    for (let i = state.enemyProjs.length - 1; i >= 0; i--) {
      const ep = state.enemyProjs[i];
      ep.prevX = ep.x;
      ep.prevY = ep.y;
      stepBallistic(ep, state.windX * 0.45, ep.gravity, subEnemyDt);

      // Physical Shield Dome Deflection (shots literally bounce off the dome!)
      if (!ep.reflected && state.shieldTimer > 0) {
        const shHit = sweepSegmentCircle(ep.prevX, ep.prevY, ep.x, ep.y, shieldCx, shieldCy, shieldR + ep.r);
        if (shHit && ep.vx < 0) {
          ep.x = shHit.ix; ep.y = shHit.iy;
          reflectProjectile(ep, shHit.nx, shHit.ny, 0.78, 0.05);
          ep.reflected = true;
          spawnParticles(shHit.ix, shHit.iy, 9, { color: '#7ce5ff', speed: 165, gravity: 0, size: 3.4, life: 0.4 });
          addPopup(shHit.ix + 16, shHit.iy - 12, '聖光彈反！', '#7ce5ff', 13);
          sound.playArmorClang();
          continue;
        }
      }

      // CCD vs Castle Wall (exact hitY picks Base / Mid / Parapet!)
      if (!ep.reflected) {
        const cHit = sweepSegmentAABB(ep.prevX, ep.prevY, ep.x, ep.y, towerLeft, towerTop, towerRight, towerBot, ep.r);
        if (cHit) {
          applyEnemyHitToCastle(state, L, {
            rawDmg: ep.damage,
            hitY: cHit.iy,
            projType: ep.type,
            impactSpeed: Math.hypot(ep.vx, ep.vy),
          }, castleFx);
          state.enemyProjs.splice(i, 1);
          continue;
        }
      }

      if (ep.y >= getWaveY(ep.x) || ep.x < -80 || ep.x > L.worldW + 140) {
        if (ep.y >= L.seaY - 14) spawnWaterSplash(ep.x, 0.45);
        state.enemyProjs.splice(i, 1);
      }
    }
  }

  // Record visual projectile motion trails once per frame (clean & lightweight!)
  for (let i = 0; i < state.playerProjs.length; i++) {
    const p = state.playerProjs[i];
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 10) p.trail.shift();
  }
}

// ============================================================
// MAIN SIMULATION UPDATE (PURE LOGIC — ZERO DOM TOUCHES!)
// ============================================================
function update(dt) {
  if (state.shopOpen || state.lbOpen || state.paused || state.gameOver) return;

  if (state.collapsing) {
    state.collapseTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 14);
    for (let i = 0; i < state.collapseBlocks.length; i++) {
      const b = state.collapseBlocks[i];
      b.vy += GRAVITY * 0.85 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;
    }
    updateVisualSubsystems(dt);
    if (state.collapseTimer <= 0) openGameOverModal();
    return;
  }

  state.elapsed += dt;
  state.dayTime += dt;

  // Day Progression
  const dayProgress = Math.max(state.dayTime / getDayDuration(state.day), state.dayKills / getDayKillTarget(state.day));
  if (dayProgress >= 1.0) {
    state.day += 1;
    state.dayTime = 0;
    state.dayKills = 0;
    sound.playDayUp();
    addPopup(L.worldW * 0.5, 168, `Day ${state.day} 來臨！`, '#ffe066', 20);
  }

  // Boss Flagship arrives every 5th Day
  if (state.day >= 5 && state.day % 5 === 0 && state.bossSpawnedForDay !== state.day) {
    state.bossSpawnedForDay = state.day;
    if (spawnEnemy('dreadnought')) {
      addPopup(L.worldW * 0.5, 198, '警報：黑鬍子海盜旗艦進犯！', '#ff7043', 19);
    }
  }

  // Weather & Wind Cycle
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherIdx = (state.weatherIdx + 1) % WEATHER_STATES.length;
    const w = WEATHER_STATES[state.weatherIdx];
    const dir = w.id === 'wind' && Math.random() < 0.35 ? -1 : 1;
    state.targetWindX = w.wind * dir;
    state.weatherTimer = 36;
    addPopup(L.worldW * 0.5, 168, `海象變化：${w.name}`, '#fff7d6', 16);
  }
  state.windX += (state.targetWindX - state.windX) * Math.min(1, dt * 1.4);
  const isRaining = WEATHER_STATES[state.weatherIdx].rain > 0;
  if (isRaining && Math.random() < dt * 0.11) state.lightningFlash = 0.22;
  if (state.lightningFlash > 0) state.lightningFlash = Math.max(0, state.lightningFlash - dt);

  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) resetCombo(); }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.towerFlash > 0) state.towerFlash = Math.max(0, state.towerFlash - dt);
  if (state.catapultRecoil > 0) state.catapultRecoil = Math.max(0, state.catapultRecoil - dt * 4.5);
  if (state.shieldTimer > 0) state.shieldTimer = Math.max(0, state.shieldTimer - dt);
  if (state.slowmoTimer > 0) state.slowmoTimer = Math.max(0, state.slowmoTimer - dt);
  if (state.overdriveTimer > 0) state.overdriveTimer = Math.max(0, state.overdriveTimer - dt);

  // Step 3-Section Castle Structural Simulation (fires, rain extinguishing, lean & collapse check!)
  stepCastleStructure(state, L, dt, isRaining, castleFx);
  if (state.collapsing) return;

  const enemyDt = state.slowmoTimer > 0 ? dt * 0.3 : dt;
  const rushMult = state.rushTimer > 0 ? 2.5 : 1.0;
  if (state.rushTimer > 0) state.rushTimer = Math.max(0, state.rushTimer - dt);

  // Supply Crates
  state.crateTimer -= dt;
  if (state.crateTimer <= 0 && state.crates.length < 2) {
    state.crateTimer = 22 + Math.random() * 14;
    const kinds = ['gold', 'repair', 'overdrive'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const minC = L.towerX + L.towerW * 0.5 + 140;
    const maxC = L.worldW - 140;
    state.crates.push({
      x: minC + Math.random() * Math.max(100, maxC - minC),
      y: -30, kind, floating: false, phase: Math.random() * Math.PI * 2, life: 16,
    });
  }
  for (let i = state.crates.length - 1; i >= 0; i--) {
    const cr = state.crates[i];
    cr.phase += dt * 3;
    const wy = getWaveY(cr.x);
    if (!cr.floating) {
      cr.y += 90 * dt;
      cr.x += state.windX * 0.16 * dt;
      if (cr.y >= wy - 6) { cr.y = wy - 6; cr.floating = true; spawnWaterSplash(cr.x, 0.5); }
    } else {
      cr.y = wy - 6 + Math.sin(cr.phase) * 3;
      cr.life -= dt;
      if (cr.life <= 0) state.crates.splice(i, 1);
    }
  }

  // Projectile Recharge
  for (let i = 0; i < PROJECTILE_DEFS.length; i++) {
    const def = PROJECTILE_DEFS[i];
    const ps = state.projectiles[def.id];
    if (!ps.unlocked || ps.charges >= def.maxCharges) continue;
    ps.timer += dt;
    const effRel = getEffectiveReload(def);
    if (ps.timer >= effRel) {
      ps.timer -= effRel;
      ps.charges += 1;
      if (ps.charges >= def.maxCharges) ps.timer = 0;
    }
  }

  // Skill Cooldowns
  for (let i = 0; i < SKILL_DEFS.length; i++) {
    const ss = state.skills[SKILL_DEFS[i].id];
    if (ss.cd > 0) ss.cd = Math.max(0, ss.cd - dt);
  }

  updateTowerAddons(dt);

  // Wave Spawner (Strictly Enforces Enemy Population Cap!)
  const baseInterval = Math.max(1.25, 3.6 - state.day * 0.14);
  state.spawnTimer -= dt * rushMult;
  if (state.spawnTimer <= 0) {
    const caps = getEnemyCaps(state.day, L.isPortrait);
    const counts = getActiveDomainCounts();
    if (counts.total < caps.totalMax) {
      const burst = state.day >= 6 ? (Math.random() < 0.45 ? 2 : 1) : 1;
      for (let b = 0; b < burst; b++) spawnEnemy();
      state.spawnTimer = baseInterval * (0.78 + Math.random() * 0.44);
    } else {
      state.spawnTimer = 0.65;
    }
  }

  // 120Hz Sub-Stepped Ballistics & CCD Collision
  stepProjectilesPhysics(dt, enemyDt);

  // Rolling Stones on Contoured Decks
  for (let i = state.rollingStones.length - 1; i >= 0; i--) {
    const rs = state.rollingStones[i];
    rs.life -= dt;
    const ship = state.enemyMap.get(rs.shipId);
    if (!ship || ship.dead || rs.life <= 0) { state.rollingStones.splice(i, 1); continue; }
    const yPrev = getShipDeckY(ship.type, ship.cfg, rs.ox);
    const nextOx = rs.ox + rs.vx * dt;
    const yNext = getShipDeckY(ship.type, ship.cfg, nextOx);
    if (yPrev - yNext > 7) {
      rs.vx = -rs.vx * 0.45;
      rs.life -= 0.45;
      spawnParticles(ship.x + rs.ox, ship.y + yPrev, 4, { color: '#e6d6bc', speed: 75, life: 0.28 });
    } else {
      const slope = (yNext - yPrev) / Math.max(1, Math.abs(nextOx - rs.ox));
      rs.vx += (Math.sin(ship.listAngle) * 340 + slope * 260) * dt;
      rs.vx *= Math.pow(0.88, dt);
      rs.ox = nextOx;
    }
    rs.rot += (rs.vx / Math.max(6, rs.r)) * dt;

    const stoneDeckY = getShipDeckY(ship.type, ship.cfg, rs.ox);
    for (let cIdx = 0; cIdx < ship.crew.length; cIdx++) {
      const c = ship.crew[cIdx];
      if (c.alive && Math.abs(rs.ox - c.ox) < rs.r + 14 && Math.abs(stoneDeckY - c.oy) < 18) {
        killCrewMember(ship, c, rs.vx * 0.9, -195, false);
        damageEnemyHull(ship, rs.damage * 0.45, { isRawFinal: true, hitX: ship.x + rs.ox, hitY: ship.y + stoneDeckY });
      }
    }

    if (Math.abs(rs.vx) < 14 && rs.life < 1.5) {
      state.rollingStones.splice(i, 1);
    } else if (Math.abs(rs.ox) > ship.cfg.width * 0.52) {
      const rx = ship.x + rs.ox;
      const ry = ship.y - ship.cfg.height;
      state.playerProjs.push({
        type: 'stone', isShard: true,
        x: rx, y: ry, prevX: rx, prevY: ry,
        vx: rs.vx * 1.1, vy: -40, r: rs.r, mass: 0.85, drag: 0.0002, restitution: 0.35,
        dmgType: 'blunt', armorPen: 0.1, canSkip: false,
        damage: rs.damage, aoe: 0, pierceLeft: 1, hitIds: new Set([ship.id]),
        burnDps: 0, burnDur: 0, freezeDur: 0, splitDone: true,
        rot: rs.rot, omega: 8, trail: [], hasHitAnything: true,
      });
      state.rollingStones.splice(i, 1);
    }
  }

  // Rain Arrows & Meteors
  for (let i = state.rainArrows.length - 1; i >= 0; i--) {
    const r = state.rainArrows[i];
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    const wy = getWaveY(r.x);
    if (r.type === 'arrow') {
      let hit = false;
      for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
        const e = state.enemies[eIdx];
        if (e.dead) continue;
        const cy = e.cfg.air ? e.y : (e.y - e.cfg.height * 0.5);
        if (Math.abs(r.x - e.x) < e.cfg.width * 0.54 && Math.abs(r.y - cy) < e.cfg.height * 0.7 + 16) {
          for (let cIdx = 0; cIdx < e.crew.length; cIdx++) {
            const c = e.crew[cIdx];
            if (c.alive && Math.abs((e.x + c.ox) - r.x) < 22) killCrewMember(e, c, -60, -155, false);
          }
          if (e.cfg.air && e.balloonHp > 0) {
            e.balloonHp -= r.damage;
            recordBalloonTear(e, r.x, r.y, r.vx, r.vy, 0.22);
            if (e.balloonHp <= 0) { onBalloonRupture(e, r.x, r.y, r.vx, r.vy, '箭雨刺穿氣球！'); }
          }
          damageEnemyHull(e, r.damage, { dmgType: 'pierce', armorPen: 0.35, hitX: r.x, hitY: r.y });
          hit = true;
          break;
        }
      }
      if (hit || r.y >= wy) { if (!hit) spawnWaterSplash(r.x, 0.35); state.rainArrows.splice(i, 1); }
    } else {
      if (Math.random() < 0.65) spawnParticles(r.x, r.y, 1, { color: '#ff9800', speed: 35, gravity: -20, size: 3.6, life: 0.26 });
      let hitEnemy = false;
      for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
        const e = state.enemies[eIdx];
        if (e.dead) continue;
        const cy = e.cfg.air ? e.y : (e.y - 16);
        const rad = e.cfg.width * 0.52;
        if (distSq(r.x, r.y, e.x, cy) <= rad * rad) { hitEnemy = true; break; }
      }
      if (hitEnemy || r.y >= wy) {
        const ey = Math.min(r.y, wy);
        spawnExplosion(r.x, ey, 118, true);
        for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
          const e = state.enemies[eIdx];
          if (e.dead) continue;
          const rad = 118 + e.cfg.width * 0.42;
          if (distSq(e.x, e.y, r.x, ey) <= rad * rad) {
            applyShipImpactImpulse(e, r.x, ey, (e.x - r.x) * 2.5, -220, 2.0);
            damageEnemyHull(e, r.damage, { dmgType: 'fire', armorPen: 0.55, burnDps: 22, burnDur: 4.5, breachForce: true });
          }
        }
        state.rainArrows.splice(i, 1);
      }
    }
  }

  // Sea Mines
  for (let i = state.mines.length - 1; i >= 0; i--) {
    const m = state.mines[i];
    m.phase += dt * 3;
    if (m.armed > 0) { m.armed -= dt; continue; }
    let triggered = false;
    for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
      const e = state.enemies[eIdx];
      if (!e.dead && !e.cfg.air && Math.abs(e.x - m.x) < e.cfg.width * 0.48 + m.radius) { triggered = true; break; }
    }
    if (triggered) {
      const wy = getWaveY(m.x);
      spawnExplosion(m.x, wy, m.aoe, false);
      spawnWaterSplash(m.x, 1.65);
      for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
        const t = state.enemies[eIdx];
        if (t.dead || t.cfg.air) continue;
        if (Math.abs(t.x - m.x) <= m.aoe + t.cfg.width * 0.4) {
          applyShipImpactImpulse(t, m.x, wy, 220, -240, 2.4);
          damageEnemyHull(t, m.damage, { ignoreArmor: true, dmgType: 'explosive', breachForce: true });
        }
      }
      state.mines.splice(i, 1);
    }
  }

  // Tactical Pirate Fleet AI, Buoyancy, Flooding & Attack Telegraphs!
  stepEnemiesAI(state, L, dt, enemyDt, getWaveY, aiFx);

  // Compact dead enemies cleanly once per step
  let writeIdx = 0;
  for (let i = 0; i < state.enemies.length; i++) {
    if (!state.enemies[i].dead) state.enemies[writeIdx++] = state.enemies[i];
  }
  state.enemies.length = writeIdx;

  updateVisualSubsystems(dt);

  autoSaveAccum += dt;
  if (autoSaveAccum >= 3.5) {
    autoSaveAccum = 0;
    saveProgress();
  }
}

function updateTowerAddons(dt) {
  const fPow = getForgePowerMult(state.forge.power);

  if (state.addons.ballista > 0 && state.enemies.length > 0) {
    state.ballistaTimer -= dt;
    if (state.ballistaTimer <= 0) {
      const lv = state.addons.ballista;
      state.ballistaTimer = Math.max(0.42, 1.75 / (1 + lv * 0.14));
      let nearest = null;
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (!e.dead && (!nearest || e.x < nearest.x)) nearest = e;
      }
      if (nearest) {
        const bx = L.towerX + L.towerW * 0.48;
        const by = L.towerTopY + 50;
        const dmg = Math.round((15 + lv * 8) * Math.pow(fPow, 0.78));
        state.tracers.push({ x1: bx, y1: by, x2: nearest.x, y2: nearest.y - (nearest.cfg.air ? 0 : nearest.cfg.height * 0.5), life: 0.14, color: '#fff3c4' });
        const aliveC = nearest.crew.find((c) => c.alive);
        if (aliveC && Math.random() < 0.4) killCrewMember(nearest, aliveC, 85, -140, false);
        damageEnemyHull(nearest, dmg, { dmgType: 'pierce', armorPen: 0.35, hitX: nearest.x, hitY: nearest.y - 14 });
        sound.playThrow('triple');
      }
    }
  }

  if (state.addons.aa > 0) {
    state.aaTimer -= dt;
    if (state.aaTimer <= 0) {
      const lv = state.addons.aa;
      const ax = L.towerX + L.towerW * 0.36;
      const ay = L.towerTopY + 18;
      let threatIdx = -1;
      for (let i = 0; i < state.enemyProjs.length; i++) {
        if (!state.enemyProjs[i].reflected && state.enemyProjs[i].x < L.worldW * 0.68) { threatIdx = i; break; }
      }
      if (threatIdx !== -1) {
        const threat = state.enemyProjs[threatIdx];
        state.aaTimer = Math.max(0.36, 1.6 / (1 + lv * 0.15));
        state.tracers.push({ x1: ax, y1: ay, x2: threat.x, y2: threat.y, life: 0.15, color: '#7ce5ff' });
        spawnParticles(threat.x, threat.y, 8, { color: '#fff3d6', speed: 120, life: 0.34 });
        state.enemyProjs.splice(threatIdx, 1);
      } else {
        const airTarget = state.enemies.find((e) => !e.dead && e.cfg.air && !e.crashing);
        if (airTarget) {
          state.aaTimer = Math.max(0.45, 1.45 / (1 + lv * 0.13));
          const dmg = Math.round((20 + lv * 10) * Math.pow(fPow, 0.78));
          state.tracers.push({ x1: ax, y1: ay, x2: airTarget.x, y2: airTarget.y - 36, life: 0.15, color: '#7ce5ff' });
          if (airTarget.balloonHp > 0) {
            airTarget.balloonHp -= dmg;
            recordBalloonTear(airTarget, airTarget.x, airTarget.y + (airTarget.cfg.balloonOy || -44), 220, -140, 0.35);
            spawnClothShreds(airTarget.x, airTarget.y + (airTarget.cfg.balloonOy || -44), 3, airTarget.type === 'bomberBalloon', 80, -40);
            if (airTarget.balloonHp <= 0) {
              onBalloonRupture(airTarget, airTarget.x, airTarget.y + (airTarget.cfg.balloonOy || -44), 240, -160, '防空擊穿撕裂！');
            }
          }
          damageEnemyHull(airTarget, dmg * 0.75, { dmgType: 'pierce', armorPen: 0.3, hitX: airTarget.x, hitY: airTarget.y });
        }
      }
    }
  }

  // Auto Repair Carpenters (intelligently repairs weakest section & extinguishes fires!)
  if (state.addons.repairbot > 0 && state.towerHp < state.towerMaxHp) {
    const lv = state.addons.repairbot;
    const healPerSec = state.towerMaxHp * (0.0085 + lv * 0.0036);
    repairCastleStructure(state, healPerSec * dt, false);
    state.repairTick += dt;
    if (state.repairTick >= 3.2) {
      state.repairTick = 0;
      if (state.towerDents.length > 0) state.towerDents.pop();
      if (state.towerCracks.length > 0) state.towerCracks.pop();
      spawnParticles(L.towerX, L.towerTopY + 70, 5, { color: '#8ef56e', speed: 55, gravity: -50, size: 2.8, life: 0.5 });
    }
  }

  if (state.addons.mortar > 0 && state.enemies.length > 0) {
    state.mortarTimer -= dt;
    if (state.mortarTimer <= 0) {
      const lv = state.addons.mortar;
      state.mortarTimer = Math.max(1.6, 4.2 / (1 + lv * 0.12));
      const target = state.enemies[Math.floor(Math.random() * state.enemies.length)];
      if (target && !target.dead) {
        const mx = L.towerX + L.towerW * 0.44;
        const my = L.towerTopY + (L.towerBaseY - L.towerTopY) * 0.56;
        const vel = solveBallisticVelocity(mx, my, target.x, target.y - 12, 1.15, 1.35, 0.00022, getEffectiveWind(), getEffectiveGravity());
        state.playerProjs.push({
          type: 'bomb', isShard: true,
          x: mx, y: my, prevX: mx, prevY: my,
          vx: vel.vx, vy: vel.vy, r: 10, mass: 1.35, drag: 0.00022, restitution: 0.15,
          dmgType: 'explosive', armorPen: 0.7, canSkip: false,
          damage: Math.round((34 + lv * 16) * Math.pow(fPow, 0.8)),
          aoe: 88 + lv * 6, pierceLeft: 1, hitIds: new Set(),
          burnDps: 0, burnDur: 0, freezeDur: 0, splitDone: true,
          rot: 0, omega: 8, trail: [], hasHitAnything: true,
        });
        sound.playThrow('bomb');
      }
    }
  }
}

function updateVisualSubsystems(dt) {
  const magnetLv = state.addons.magnet;
  for (let i = state.coinDrops.length - 1; i >= 0; i--) {
    const c = state.coinDrops[i];
    c.life += dt;
    c.spin += dt * 10;
    const pullDelay = magnetLv > 0 ? 0.2 : 0.48;
    if (c.life < pullDelay) {
      c.vy += GRAVITY * 0.65 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    } else {
      const tx = L.worldW - 150, ty = 34;
      const pullSpeed = 540 + magnetLv * 220;
      const dx = tx - c.x, dy = ty - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 32 || c.life > 2.2) { state.coins += c.val; state.coinDrops.splice(i, 1); continue; }
      c.x += (dx / dist) * pullSpeed * dt;
      c.y += (dy / dist) * pullSpeed * dt;
    }
  }

  for (let i = state.ragdolls.length - 1; i >= 0; i--) {
    const rg = state.ragdolls[i];
    rg.life -= dt;
    rg.vy += GRAVITY * 0.85 * dt;
    rg.x += rg.vx * dt;
    rg.y += rg.vy * dt;
    rg.rot += rg.vrot * dt;
    if (rg.y >= getWaveY(rg.x)) { spawnWaterSplash(rg.x, 0.45); state.ragdolls.splice(i, 1); }
    else if (rg.life <= 0) state.ragdolls.splice(i, 1);
  }

  for (let i = state.debris.length - 1; i >= 0; i--) {
    const d = state.debris[i];
    d.life -= dt;
    if (d.kind === 'cloth') {
      d.flutterPhase = (d.flutterPhase || 0) + dt * (d.flutterSpeed || 9);
      const drag = Math.exp(-2.2 * dt);
      d.vx = d.vx * drag + (state.windX || 0) * 0.48 * dt;
      d.vy = Math.min(135, d.vy * drag + GRAVITY * 0.14 * dt);
      d.x += (d.vx + Math.sin(d.flutterPhase) * 34) * dt;
      d.y += (d.vy + Math.cos(d.flutterPhase * 1.3) * 14) * dt;
      d.rot += (d.vrot * 0.55 + Math.sin(d.flutterPhase) * 2.4) * dt;
    } else {
      d.vy += GRAVITY * 0.9 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
    }
    if (d.y >= getWaveY(d.x) || d.life <= 0) state.debris.splice(i, 1);
  }

  for (let i = state.sinking.length - 1; i >= 0; i--) {
    const s = state.sinking[i];
    s.life -= dt;
    s.y += s.vy * dt;
    s.tilt += s.tiltDir * dt * 0.95;
    if (s.split) s.splitGap += dt * 36;
    s.alpha = clamp(s.life / 1.55, 0, 1);
    if (s.life <= 0) state.sinking.splice(i, 1);
  }

  for (let i = state.waves.length - 1; i >= 0; i--) {
    const wv = state.waves[i];
    wv.x += wv.vx * dt;
    for (let j = state.enemyProjs.length - 1; j >= 0; j--) {
      if (Math.abs(state.enemyProjs[j].x - wv.x) < wv.width) state.enemyProjs.splice(j, 1);
    }
    for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
      const e = state.enemies[eIdx];
      if (e.dead || e.cfg.air || wv.hitIds.has(e.id)) continue;
      if (Math.abs(e.x - wv.x) < wv.width * 0.65 + e.cfg.width * 0.42) {
        wv.hitIds.add(e.id);
        applyShipImpactImpulse(e, e.x - 20, e.y, 380, -140, 2.5);
        interruptEnemyTelegraph(e, aiFx, true);
        e.stopped = false;
        damageEnemyHull(e, wv.damage, { dmgType: 'blunt', armorPen: 0.4, hitX: e.x, hitY: e.y - 16 });
      }
    }
    if (wv.x > L.worldW + 120) state.waves.splice(i, 1);
  }

  for (let i = state.lightningBolts.length - 1; i >= 0; i--) {
    state.lightningBolts[i].life -= dt;
    if (state.lightningBolts[i].life <= 0) state.lightningBolts.splice(i, 1);
  }
  for (let i = state.tracers.length - 1; i >= 0; i--) {
    state.tracers[i].life -= dt;
    if (state.tracers[i].life <= 0) state.tracers.splice(i, 1);
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
    if (pt.type === 'ring') pt.r = pt.maxR * (1 - pt.life / pt.maxLife);
    else { pt.vy += pt.gravity * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pp = state.popups[i];
    pp.life -= dt;
    pp.y += pp.vy * dt;
    if (pp.life <= 0) state.popups.splice(i, 1);
  }
  for (let i = state.plumes.length - 1; i >= 0; i--) {
    const pl = state.plumes[i];
    pl.life -= dt;
    pl.h = pl.maxH * Math.sin((1 - pl.life / pl.maxLife) * Math.PI);
    if (pl.life <= 0) state.plumes.splice(i, 1);
  }
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const rp = state.ripples[i];
    rp.life -= dt;
    rp.r = rp.maxR * (1 - rp.life / rp.maxLife);
    if (rp.life <= 0) state.ripples.splice(i, 1);
  }

  for (let i = 0; i < state.clouds.length; i++) {
    const cl = state.clouds[i];
    cl.x += (cl.speed + state.windX * (cl.far ? 0.06 : 0.14)) * dt;
    if (cl.x > L.worldW + 140) cl.x = -120;
    else if (cl.x < -140) cl.x = L.worldW + 120;
  }
  for (let i = 0; i < state.birds.length; i++) {
    const b = state.birds[i];
    b.phase += dt * 5;
    b.x += (b.vx + state.windX * 0.12) * dt;
    if (b.x < -80) { b.x = L.worldW + 80; b.y = 85 + Math.random() * 130; }
  }

  if (WEATHER_STATES[state.weatherIdx].rain > 0) {
    for (let i = 0; i < state.rainDrops.length; i++) {
      const rd = state.rainDrops[i];
      rd.x += state.windX * 1.5 * dt;
      rd.y += 720 * dt;
      if (rd.y > L.worldH) { rd.y = -20; rd.x = Math.random() * (L.worldW + 240); }
      if (rd.x < -120) rd.x = L.worldW + 100;
    }
  }
}

// ============================================================
// RENDER PIPELINE (MULTI-PLANE DEPTH + CARTOON LAYERS)
// ============================================================
function render() {
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const wState = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[0];

  ctx.fillStyle = wState.skyTop;
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  ctx.translate(L.offsetX + shakeX, L.offsetY + shakeY);
  ctx.scale(L.scale, L.scale);

  drawPaintedBackdrop(ctx, L, state);
  drawBaySurfaceBack(ctx, L, state);

  drawCastleTower(ctx, L, state);
  if (!state.collapsing) drawCatapultAndDefender(ctx, L, state);
  drawShieldDome(ctx, L, state);

  drawMines(ctx, state, getWaveY);
  drawSupplyCrates(ctx, state);
  drawSinkingShips(ctx, state, state.windX);
  drawMechanicRepairBeams(ctx, state);
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.dead) drawEnemyEntity(ctx, e, state.elapsed, state.windX);
  }
  drawRollingStones(ctx, state);
  drawRagdolls(ctx, state);

  drawUnderwaterCutawayFront(ctx, L, state, getWaveY);

  drawProjectiles(ctx, state);
  drawSkillsAndFX(ctx, L, state);
  drawWeatherEffects(ctx, L, state);
  drawAimTrajectory(ctx, L, state, getEffectiveWind(), getEffectiveGravity(), getActiveLauncher().speedMult);
  drawSkillTargetingOverlay(ctx, L, state);
  drawPopups(ctx, state);

  if (state.lightningFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${state.lightningFlash * 0.45})`;
    ctx.fillRect(-160, -120, L.worldW + 320, L.worldH + 240);
  }

  ctx.restore();
}

// ============================================================
// DIRTY-CHECKED HUD, 3-SECTION CASTLE INDICATOR & SHOP
// ============================================================
function sectionColorClass(sec) {
  if (sec.burnTimer > 0) return 'burn';
  const r = sec.hp / Math.max(1, sec.maxHp);
  if (r <= 0.35) return 'crit';
  if (r <= 0.68) return 'warn';
  return 'ok';
}

function renderProjectileDock() {
  dom.projectileDock.innerHTML = '';
  projBtnMap.clear();
  PROJECTILE_DEFS.forEach((def) => {
    const btn = document.createElement('button');
    btn.className = 'ammo-orb';
    btn.title = `${def.name} [${def.key}]`;
    btn.innerHTML = `
      <span class="orb-clip">
        <span class="orb-ico">${ICONS[def.icon]}</span>
        <span class="orb-fill"></span>
      </span>
      <span class="orb-badge"></span>
      <span class="orb-key">${def.key}</span>
    `;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const ps = state.projectiles[def.id];
      if (!ps.unlocked) { openShop('projectile'); return; }
      state.selectedProj = def.id;
      updateHudDirty();
    });
    dom.projectileDock.appendChild(btn);
    projBtnMap.set(def.id, {
      btn,
      badge: btn.querySelector('.orb-badge'),
      fill: btn.querySelector('.orb-fill'),
      lastBadge: '', lastPct: -1, lastActive: null, lastLocked: null,
    });
  });
}

function renderSkillDock() {
  dom.skillDock.innerHTML = '';
  skillBtnMap.clear();
  SKILL_DEFS.forEach((def) => {
    const btn = document.createElement('button');
    btn.className = 'skill-orb';
    btn.title = def.name;
    btn.innerHTML = `
      <span class="orb-clip">
        <span class="orb-ico">${ICONS[def.icon]}</span>
        <span class="orb-fill"></span>
      </span>
      <span class="orb-badge"></span>
    `;

    let sx = 0, sy = 0, mode = 'tap';
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      sound.init();
      if (state.gameOver || state.collapsing || state.paused || state.shopOpen || state.lbOpen) return;

      const ss = state.skills[def.id];
      sx = e.clientX; sy = e.clientY; mode = 'tap';
      const canDrag = ss.count > 0 && ss.cd <= 0;

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        dom.skillDragGhost.classList.add('hidden');
      };
      const onCancel = () => { cleanup(); state.draggingSkill = null; };
      const onMove = (ev) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (mode === 'tap' && Math.hypot(dx, dy) > 9) {
          const intoField = L.isPortrait
            ? (dy < -10 && Math.abs(dy) > Math.abs(dx))
            : (dx < -10 && Math.abs(dx) > Math.abs(dy));
          if (canDrag && intoField) {
            mode = 'drag';
            state.draggingSkill = def.id;
            state.activeTargetSkill = null;
            dom.skillDragGhost.innerHTML = `<span class="ico">${ICONS[def.icon]}</span>`;
            dom.skillDragGhost.classList.remove('hidden');
          } else mode = 'scroll';
        }
        if (mode === 'drag') {
          const wp = screenToWorld(ev.clientX, ev.clientY);
          state.pointerWorldX = wp.x;
          state.pointerWorldY = wp.y;
          dom.skillDragGhost.style.left = `${ev.clientX}px`;
          dom.skillDragGhost.style.top = `${ev.clientY}px`;
        }
      };
      const onUp = (ev) => {
        cleanup();
        if (mode === 'scroll') return;
        if (mode === 'drag') {
          const wp = screenToWorld(ev.clientX, ev.clientY);
          state.draggingSkill = null;
          const droppedOnField = L.isPortrait ? ev.clientY < window.innerHeight - 76 : ev.clientX < window.innerWidth - 76;
          if (droppedOnField || !def.targeted) castSkill(def.id, wp.x);
          return;
        }
        if (ss.count <= 0) { openShop('skill'); return; }
        if (ss.cd > 0) return;
        if (!def.targeted) castSkill(def.id, L.towerX);
        else if (state.activeTargetSkill === def.id) cancelSkillTargeting();
        else {
          state.activeTargetSkill = def.id;
          dom.targetHintText.textContent = `點擊海灣施放「${def.name}」`;
          dom.targetHint.classList.remove('hidden');
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });

    dom.skillDock.appendChild(btn);
    skillBtnMap.set(def.id, {
      btn,
      badge: btn.querySelector('.orb-badge'),
      fill: btn.querySelector('.orb-fill'),
      lastBadge: '', lastPct: -1, lastEmpty: null, lastTargeting: null,
    });
  });
}

function updateHudDirty() {
  const tier = TOWER_TIERS[state.towerTier];
  const secs = state.castle.sections;

  if (hudCache.towerTier !== state.towerTier) {
    hudCache.towerTier = state.towerTier;
    dom.towerTierBadge.textContent = tier.name;
    dom.towerTierIcon.innerHTML = getTowerTierIcon(tier);
  }

  // 3-section castle integrity micro-bars (Parapet / Mid / Base!)
  const pCls = sectionColorClass(secs.parapet);
  const mCls = sectionColorClass(secs.mid);
  const bCls = sectionColorClass(secs.base);
  if (hudCache.pCls !== pCls && dom.secParapetDot) { hudCache.pCls = pCls; dom.secParapetDot.className = `sec-bar ${pCls}`; }
  if (hudCache.mCls !== mCls && dom.secMidDot) { hudCache.mCls = mCls; dom.secMidDot.className = `sec-bar ${mCls}`; }
  if (hudCache.bCls !== bCls && dom.secBaseDot) { hudCache.bCls = bCls; dom.secBaseDot.className = `sec-bar ${bCls}`; }

  const towerDanger = pCls === 'crit' || mCls === 'crit' || bCls === 'crit' || state.castle.leanAngle > state.castle.maxSafeLean * 0.72;
  if (hudCache.towerDanger !== towerDanger) {
    hudCache.towerDanger = towerDanger;
    dom.towerPill.classList.toggle('danger', towerDanger);
  }

  if (hudCache.day !== state.day) {
    hudCache.day = state.day;
    dom.dayText.textContent = `Day ${state.day}`;
  }
  const dayProg = clamp(
    Math.max(state.dayTime / getDayDuration(state.day), state.dayKills / getDayKillTarget(state.day)),
    0, 1
  );
  const progPct = Math.round(dayProg * 100);
  if (hudCache.progPct !== progPct) {
    hudCache.progPct = progPct;
    dom.dayBarFill.style.width = `${progPct}%`;
    if (dom.daySword) dom.daySword.style.left = `${progPct}%`;
  }

  const caps = getEnemyCaps(state.day, L.isPortrait);
  const enemyStr = `${state.enemies.length}/${caps.totalMax}`;
  if (hudCache.enemyStr !== enemyStr && dom.enemyCapText) {
    hudCache.enemyStr = enemyStr;
    dom.enemyCapText.textContent = enemyStr;
  }

  const coinStr = formatCompact(state.coins);
  if (hudCache.coinStr !== coinStr) {
    hudCache.coinStr = coinStr;
    dom.coinText.textContent = coinStr;
    dom.shopCoinText.textContent = coinStr;
  }

  const secInt = Math.floor(state.elapsed);
  if (hudCache.secInt !== secInt) {
    hudCache.secInt = secInt;
    dom.timeText.textContent = formatTime(secInt);
  }

  const w = WEATHER_STATES[state.weatherIdx];
  const windArrow = state.windX < -18 ? ' ←' : state.windX > 18 ? ' →' : '';
  const weatherStr = `${w.name}${windArrow}`;
  if (hudCache.weatherIdx !== state.weatherIdx) {
    hudCache.weatherIdx = state.weatherIdx;
    dom.weatherIcon.innerHTML = ICONS[w.icon];
  }
  if (hudCache.weatherStr !== weatherStr) {
    hudCache.weatherStr = weatherStr;
    dom.weatherText.textContent = weatherStr;
  }

  if (hudCache.gameSpeed !== state.gameSpeed) {
    hudCache.gameSpeed = state.gameSpeed;
    dom.speedText.textContent = `${state.gameSpeed}×`;
    dom.speedBtn.classList.toggle('speed-on', state.gameSpeed > 1);
  }

  const showCombo = state.combo >= 2 && state.comboTimer > 0;
  if (hudCache.showCombo !== showCombo) { hudCache.showCombo = showCombo; dom.comboBanner.classList.toggle('hidden', !showCombo); }
  if (showCombo) {
    const cTxt = `${state.combo} 連擊 · 金幣 ×${getComboMultiplier().toFixed(1)}`;
    if (hudCache.cTxt !== cTxt) { hudCache.cTxt = cTxt; dom.comboText.textContent = cTxt; }
    const cPct = Math.round((state.comboTimer / 6.0) * 100);
    if (hudCache.cPct !== cPct) { hudCache.cPct = cPct; dom.comboFill.style.width = `${cPct}%`; }
  }

  const showRush = state.rushTimer > 0;
  if (hudCache.showRush !== showRush) { hudCache.showRush = showRush; dom.rushBanner.classList.toggle('hidden', !showRush); }
  if (showRush) {
    const rPct = Math.round((state.rushTimer / state.rushMax) * 100);
    if (hudCache.rPct !== rPct) { hudCache.rPct = rPct; dom.rushFill.style.width = `${rPct}%`; }
  }

  const showShield = state.shieldTimer > 0;
  if (hudCache.showShield !== showShield) { hudCache.showShield = showShield; dom.shieldBanner.classList.toggle('hidden', !showShield); }
  if (showShield) {
    const sTxt = `聖光護盾 ${state.shieldTimer.toFixed(1)}s`;
    if (hudCache.sTxt !== sTxt) { hudCache.sTxt = sTxt; dom.shieldTimerText.textContent = sTxt; }
  }

  for (let i = 0; i < PROJECTILE_DEFS.length; i++) {
    const def = PROJECTILE_DEFS[i];
    const ps = state.projectiles[def.id];
    const entry = projBtnMap.get(def.id);
    if (!entry) continue;

    const isActive = state.selectedProj === def.id;
    const isLocked = !ps.unlocked;
    if (entry.lastActive !== isActive) { entry.lastActive = isActive; entry.btn.classList.toggle('active', isActive); }
    if (entry.lastLocked !== isLocked) { entry.lastLocked = isLocked; entry.btn.classList.toggle('locked', isLocked); }

    const badgeText = isLocked ? `${def.unlockCost}G` : def.infinite && ps.charges >= def.maxCharges ? '∞' : `${ps.charges}`;
    if (entry.lastBadge !== badgeText) { entry.lastBadge = badgeText; entry.badge.textContent = badgeText; }

    const pct = isLocked ? 0 : ps.charges >= def.maxCharges ? 0 : Math.round((1 - ps.timer / getEffectiveReload(def)) * 100);
    if (entry.lastPct !== pct) { entry.lastPct = pct; entry.fill.style.height = `${pct}%`; }
  }

  for (let i = 0; i < SKILL_DEFS.length; i++) {
    const def = SKILL_DEFS[i];
    const ss = state.skills[def.id];
    const entry = skillBtnMap.get(def.id);
    if (!entry) continue;

    const isEmpty = ss.count <= 0;
    const isTarg = state.activeTargetSkill === def.id;
    if (entry.lastEmpty !== isEmpty) { entry.lastEmpty = isEmpty; entry.btn.classList.toggle('empty', isEmpty); }
    if (entry.lastTargeting !== isTarg) { entry.lastTargeting = isTarg; entry.btn.classList.toggle('targeting', isTarg); }

    const badgeText = ss.cd > 0 ? `${ss.cd.toFixed(0)}s` : ss.count > 0 ? `${ss.count}` : '+';
    if (entry.lastBadge !== badgeText) { entry.lastBadge = badgeText; entry.badge.textContent = badgeText; }

    const pct = ss.cd > 0 ? Math.round((ss.cd / def.cooldown) * 100) : 0;
    if (entry.lastPct !== pct) { entry.lastPct = pct; entry.fill.style.height = `${pct}%`; }
  }
}

// ============================================================
// SHOP MODAL (PAUSES TIME)
// ============================================================
function openShop(tab = shopTab) {
  if (state.gameOver || state.collapsing) return;
  shopTab = tab;
  state.shopOpen = true;
  cancelSkillTargeting();
  dom.shopModal.classList.remove('hidden');
  document.querySelectorAll('.shop-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === shopTab));
  renderShopBody();
  updateHudDirty();
}

function closeShop() {
  state.shopOpen = false;
  dom.shopModal.classList.add('hidden');
  saveProgress();
}

function renderShopBody() {
  dom.shopBody.innerHTML = '';

  if (shopTab === 'tower') {
    TOWER_TIERS.forEach((tier) => {
      const isCurrent = state.towerTier === tier.id;
      const isOwned = state.towerTier > tier.id;
      const isNext = state.towerTier + 1 === tier.id;
      const lockedFuture = tier.id > state.towerTier + 1;

      const card = document.createElement('div');
      card.className = `shop-card${isCurrent ? ' owned-current' : ''}${lockedFuture ? ' dimmed' : ''}`;

      let btnHtml = '';
      if (isCurrent) btnHtml = `<button class="buy-btn equipped" disabled><span class="ico">${ICONS.check}</span><span>目前要塞</span></button>`;
      else if (isOwned) btnHtml = `<button class="buy-btn" disabled><span class="ico">${ICONS.check}</span><span>已超越</span></button>`;
      else if (isNext) btnHtml = `<button class="buy-btn" ${state.coins >= tier.cost ? '' : 'disabled'} data-buy-tower="${tier.id}"><span class="ico">${ICONS.upgrade}</span><span>升級加固 · ${formatCompact(tier.cost)}G</span></button>`;
      else btnHtml = `<button class="buy-btn" disabled><span class="ico">${ICONS.lock}</span><span>需先升前一階 · ${formatCompact(tier.cost)}G</span></button>`;

      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon"><span class="ico">${getTowerTierIcon(tier)}</span></div>
          <div class="card-title-wrap"><div class="card-title">${tier.name} <span class="card-tag">T${tier.id + 1}</span></div></div>
        </div>
        <p class="card-desc">${tier.desc}</p>
        <div class="card-stats">
          <span class="card-stat-chip">總結構 ${formatCompact(tier.maxHp)}</span>
          <span class="card-stat-chip">護甲 +${tier.armor}</span>
        </div>
        ${btnHtml}
      `;
      dom.shopBody.appendChild(card);
    });

    dom.shopBody.querySelectorAll('[data-buy-tower]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextId = Number(btn.dataset.buyTower);
        const tier = TOWER_TIERS[nextId];
        if (!tier || state.towerTier + 1 !== nextId || state.coins < tier.cost) return;
        state.coins -= tier.cost;
        upgradeCastleStructure(state, nextId);
        sound.playBuy();
        spawnParticles(L.towerX, L.towerTopY + 60, 22, { color: '#ffe066', speed: 175, life: 0.72 });
        addPopup(L.towerX, L.towerTopY - 30, `要塞升級：${tier.name}`, '#ffe066', 16);
        renderShopBody();
        updateHudDirty();
      });
    });
  } else if (shopTab === 'launcher') {
    LAUNCHER_DEFS.forEach((def) => {
      const unlocked = !!state.unlockedLaunchers[def.id];
      const equipped = state.launcher === def.id;
      const card = document.createElement('div');
      card.className = `shop-card${equipped ? ' owned-current' : ''}`;
      let btnHtml = '';
      if (equipped) btnHtml = `<button class="buy-btn equipped" disabled><span class="ico">${ICONS.check}</span><span>目前裝備中</span></button>`;
      else if (unlocked) btnHtml = `<button class="buy-btn" data-equip-launcher="${def.id}"><span class="ico">${ICONS.play}</span><span>切換裝備</span></button>`;
      else btnHtml = `<button class="buy-btn" ${state.coins >= def.cost ? '' : 'disabled'} data-buy-launcher="${def.id}"><span class="ico">${ICONS.coin}</span><span>購買並裝備 · ${formatCompact(def.cost)}G</span></button>`;

      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon"><span class="ico">${ICONS[def.icon]}</span></div>
          <div class="card-title-wrap"><div class="card-title">${def.name} <span class="card-tag">${equipped ? '使用中' : unlocked ? '已擁有' : '未解鎖'}</span></div></div>
        </div>
        <p class="card-desc">${def.desc}</p>
        <div class="card-stats">
          <span class="card-stat-chip">威力 ×${def.dmgMult.toFixed(2)}</span>
          <span class="card-stat-chip">額外齊射 +${def.extraShots}</span>
        </div>
        ${btnHtml}
      `;
      dom.shopBody.appendChild(card);
    });

    dom.shopBody.querySelectorAll('[data-buy-launcher]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyLauncher;
        const def = LAUNCHER_DEFS.find((l) => l.id === id);
        if (!def || state.unlockedLaunchers[id] || state.coins < def.cost) return;
        state.coins -= def.cost;
        state.unlockedLaunchers[id] = true;
        state.launcher = id;
        sound.playBuy();
        addPopup(L.towerX, L.towerTopY - 30, `更換器械：${def.name}`, '#ffe066', 16);
        renderShopBody();
        updateHudDirty();
      });
    });
    dom.shopBody.querySelectorAll('[data-equip-launcher]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.equipLauncher;
        if (!state.unlockedLaunchers[id]) return;
        state.launcher = id;
        sound.playBuy();
        renderShopBody();
        updateHudDirty();
      });
    });
  } else if (shopTab === 'projectile') {
    PROJECTILE_DEFS.forEach((def) => {
      const ps = state.projectiles[def.id];
      const upgCost = getProjectileUpgradeCost(def, ps.level);
      const dmgNow = getProjectileDamage(def, ps.level);
      const card = document.createElement('div');
      card.className = `shop-card${state.selectedProj === def.id ? ' owned-current' : ''}`;
      const btnHtml = !ps.unlocked
        ? `<button class="buy-btn" ${state.coins >= def.unlockCost ? '' : 'disabled'} data-unlock-proj="${def.id}"><span class="ico">${ICONS.coin}</span><span>解鎖彈藥 · ${formatCompact(def.unlockCost)}G</span></button>`
        : `<button class="buy-btn" ${state.coins >= upgCost ? '' : 'disabled'} data-upg-proj="${def.id}"><span class="ico">${ICONS.upgrade}</span><span>強化 Lv.${ps.level + 1} · ${formatCompact(upgCost)}G</span></button>`;

      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon"><span class="ico">${ICONS[def.icon]}</span></div>
          <div class="card-title-wrap"><div class="card-title">${def.name} <span class="card-tag">${ps.unlocked ? `Lv.${ps.level}` : '未解鎖'}</span></div></div>
        </div>
        <p class="card-desc">${def.desc}</p>
        <div class="card-stats">
          <span class="card-stat-chip">威力 ${formatCompact(dmgNow)}</span>
          <span class="card-stat-chip">穿甲 ${Math.round((def.armorPen || 0) * 100)}%</span>
        </div>
        ${btnHtml}
      `;
      dom.shopBody.appendChild(card);
    });

    dom.shopBody.querySelectorAll('[data-unlock-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.unlockProj;
        const def = PROJECTILE_DEFS.find((d) => d.id === id);
        const ps = state.projectiles[id];
        if (!def || ps.unlocked || state.coins < def.unlockCost) return;
        state.coins -= def.unlockCost;
        ps.unlocked = true;
        ps.charges = def.maxCharges;
        state.selectedProj = id;
        sound.playBuy();
        renderShopBody();
        updateHudDirty();
      });
    });
    dom.shopBody.querySelectorAll('[data-upg-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgProj;
        const def = PROJECTILE_DEFS.find((d) => d.id === id);
        const ps = state.projectiles[id];
        const upgCost = getProjectileUpgradeCost(def, ps.level);
        if (!def || !ps.unlocked || state.coins < upgCost) return;
        state.coins -= upgCost;
        ps.level += 1;
        sound.playBuy();
        renderShopBody();
        updateHudDirty();
      });
    });
  } else if (shopTab === 'skill') {
    SKILL_DEFS.forEach((def) => {
      const ss = state.skills[def.id];
      const dynCost = getSkillCost(def, state.day);
      const card = document.createElement('div');
      card.className = `shop-card${ss.count > 0 ? ' owned-current' : ''}`;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon"><span class="ico">${ICONS[def.icon]}</span></div>
          <div class="card-title-wrap"><div class="card-title">${def.name} <span class="card-tag">庫存 ×${ss.count}</span></div></div>
        </div>
        <p class="card-desc">${def.desc}</p>
        <div class="card-stats">
          <span class="card-stat-chip">冷卻 ${def.cooldown}s</span>
          <span class="card-stat-chip">${def.targeted ? '拖曳 / 點擊施放' : '即刻發動'}</span>
        </div>
        <button class="buy-btn" ${state.coins >= dynCost ? '' : 'disabled'} data-buy-skill="${def.id}">
          <span class="ico">${ICONS.coin}</span><span>購買 1 次 · ${formatCompact(dynCost)}G</span>
        </button>
      `;
      dom.shopBody.appendChild(card);
    });
    dom.shopBody.querySelectorAll('[data-buy-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buySkill;
        const def = SKILL_DEFS.find((d) => d.id === id);
        const dynCost = getSkillCost(def, state.day);
        if (!def || state.coins < dynCost) return;
        state.coins -= dynCost;
        state.skills[id].count += 1;
        sound.playBuy();
        renderShopBody();
        updateHudDirty();
      });
    });
  } else if (shopTab === 'addon') {
    ADDON_DEFS.forEach((def) => {
      const lv = state.addons[def.id];
      const cost = getAddonUpgradeCost(def, lv);
      const card = document.createElement('div');
      card.className = `shop-card${lv > 0 ? ' owned-current' : ''}`;
      const btnHtml = lv >= def.maxLv
        ? `<button class="buy-btn equipped" disabled><span class="ico">${ICONS.check}</span><span>已達滿級</span></button>`
        : `<button class="buy-btn" ${state.coins >= cost ? '' : 'disabled'} data-buy-addon="${def.id}"><span class="ico">${ICONS.upgrade}</span><span>${lv === 0 ? '安裝掛件' : `升級 Lv.${lv + 1}`} · ${formatCompact(cost)}G</span></button>`;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon"><span class="ico">${ICONS[def.icon]}</span></div>
          <div class="card-title-wrap"><div class="card-title">${def.name} <span class="card-tag">${lv > 0 ? `Lv.${lv}/${def.maxLv}` : '未安裝'}</span></div></div>
        </div>
        <p class="card-desc">${def.desc}</p>
        ${btnHtml}
      `;
      dom.shopBody.appendChild(card);
    });
    dom.shopBody.querySelectorAll('[data-buy-addon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyAddon;
        const def = ADDON_DEFS.find((d) => d.id === id);
        const lv = state.addons[id];
        const cost = getAddonUpgradeCost(def, lv);
        if (!def || lv >= def.maxLv || state.coins < cost) return;
        state.coins -= cost;
        state.addons[id] += 1;
        sound.playBuy();
        addPopup(L.towerX, L.towerTopY - 26, `已裝備：${def.name}`, '#ffe066', 15);
        renderShopBody();
        updateHudDirty();
      });
    });
  } else if (shopTab === 'forge') {
    FORGE_DEFS.forEach((def) => {
      const lv = state.forge[def.id];
      const cost = getForgeUpgradeCost(def, lv);
      const card = document.createElement('div');
      card.className = `shop-card${lv > 0 ? ' owned-current' : ''}`;
      const btnHtml = lv >= def.maxLv
        ? `<button class="buy-btn equipped" disabled><span class="ico">${ICONS.check}</span><span>已達滿級</span></button>`
        : `<button class="buy-btn" ${state.coins >= cost ? '' : 'disabled'} data-buy-forge="${def.id}"><span class="ico">${ICONS.upgrade}</span><span>鍛造 Lv.${lv + 1} · ${formatCompact(cost)}G</span></button>`;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-icon"><span class="ico">${ICONS[def.icon]}</span></div>
          <div class="card-title-wrap"><div class="card-title">${def.name} <span class="card-tag">Lv.${lv}/${def.maxLv}</span></div></div>
        </div>
        <p class="card-desc">${def.desc}</p>
        ${btnHtml}
      `;
      dom.shopBody.appendChild(card);
    });
    dom.shopBody.querySelectorAll('[data-buy-forge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.buyForge;
        const def = FORGE_DEFS.find((d) => d.id === id);
        const lv = state.forge[id];
        const cost = getForgeUpgradeCost(def, lv);
        if (!def || lv >= def.maxLv || state.coins < cost) return;
        state.coins -= cost;
        state.forge[id] += 1;
        sound.playBuy();
        addPopup(L.towerX, L.towerTopY - 26, `鍛造升級：${def.name}`, '#ffe066', 15);
        renderShopBody();
        updateHudDirty();
      });
    });
  }
}

// ============================================================
// GLOBAL LEADERBOARD
// ============================================================
async function openLeaderboard() {
  state.lbOpen = true;
  dom.leaderboardModal.classList.remove('hidden');
  dom.lbBody.innerHTML = '<p class="lb-empty">正在同步全球榜單...</p>';
  try {
    const res = await fetch(`${API_BASE}/api/leaderboard`);
    const data = await res.json();
    renderLeaderboardRows(data.scores || []);
  } catch {
    dom.lbBody.innerHTML = '<p class="lb-empty">暫時無法連線至排行榜伺服器</p>';
  }
}
function closeLeaderboard() {
  state.lbOpen = false;
  dom.leaderboardModal.classList.add('hidden');
}
function renderLeaderboardRows(scores) {
  if (!scores.length) {
    dom.lbBody.innerHTML = '<p class="lb-empty">尚無紀錄，成為第一位登榜的守衛者！</p>';
    return;
  }
  dom.lbBody.innerHTML = '';
  scores.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = `lb-row${i < 3 ? ' top3' : ''}`;
    const tierName = TOWER_TIERS[s.towerTier]?.name || '原木哨塔';
    row.innerHTML = `
      <span class="lb-rank">#${i + 1}</span>
      <span class="lb-name">${s.name}</span>
      <span class="lb-meta">${tierName} · Day ${s.intensity}</span>
      <span class="lb-meta">${s.kills} 擊敗</span>
      <span class="lb-time">${formatTime(s.timeSec)}</span>
    `;
    dom.lbBody.appendChild(row);
  });
}
async function submitLeaderboardScore() {
  if (state.scoreSubmitted) return;
  const name = dom.playerNameInput.value.trim() || '無名守衛';
  localStorage.setItem('throw_player_name', name);
  dom.submitScoreBtn.disabled = true;
  dom.submitStatus.textContent = '上傳中...';
  dom.submitStatus.classList.remove('hidden');
  try {
    const res = await fetch(`${API_BASE}/api/leaderboard`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        timeSec: Math.floor(state.elapsed),
        intensity: state.day,
        kills: state.kills,
        maxCombo: state.maxCombo,
        towerTier: state.towerTier,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      state.scoreSubmitted = true;
      dom.submitStatus.textContent = `已登榜！目前全球第 #${data.rank} 名`;
    } else {
      dom.submitScoreBtn.disabled = false;
      dom.submitStatus.textContent = '上傳失敗，請稍後再試';
    }
  } catch {
    dom.submitScoreBtn.disabled = false;
    dom.submitStatus.textContent = '網路異常，無法上傳';
  }
}

// ============================================================
// INPUTS & CONTROLS
// ============================================================
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) { cancelSkillTargeting(); return; }
  sound.init();
  if (state.shopOpen || state.lbOpen || state.paused || state.gameOver || state.collapsing) return;

  const wp = screenToWorld(e.clientX, e.clientY);
  state.pointerWorldX = wp.x;
  state.pointerWorldY = wp.y;

  if (state.activeTargetSkill) {
    castSkill(state.activeTargetSkill, wp.x);
    return;
  }

  state.aiming = true;
  state.aimStartX = wp.x;
  state.aimStartY = wp.y;
  state.aimCurrX = wp.x;
  state.aimCurrY = wp.y;
  const q = solveQuickBallistic(wp.x, wp.y);
  state.aimVx = q.vx;
  state.aimVy = q.vy;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});

canvas.addEventListener('pointermove', (e) => {
  const wp = screenToWorld(e.clientX, e.clientY);
  state.pointerWorldX = wp.x;
  state.pointerWorldY = wp.y;
  if (!state.aiming) return;

  state.aimCurrX = wp.x;
  state.aimCurrY = wp.y;
  const dx = state.aimStartX - state.aimCurrX;
  const dy = state.aimStartY - state.aimCurrY;
  const dist = Math.hypot(dx, dy);

  if (dist < 14) {
    const q = solveQuickBallistic(wp.x, wp.y);
    state.aimVx = q.vx;
    state.aimVy = q.vy;
  } else {
    const powerScale = L.isPortrait ? 4.6 : 4.2;
    const power = clamp(dist * powerScale, 200, 1180);
    const ang = Math.atan2(dy, dx);
    state.aimVx = clamp(Math.cos(ang) * power, 110, 1120);
    state.aimVy = clamp(Math.sin(ang) * power, -980, -60);
  }
});

canvas.addEventListener('pointerup', () => {
  if (!state.aiming) return;
  state.aiming = false;
  fireProjectile(state.aimVx, state.aimVy);
});

canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); cancelSkillTargeting(); });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (state.shopOpen) closeShop();
    else if (state.lbOpen) closeLeaderboard();
    else if (state.activeTargetSkill) cancelSkillTargeting();
    else if (state.paused) togglePause();
    return;
  }
  if (state.gameOver) return;
  const k = e.key.toLowerCase();
  if (k === 's') state.shopOpen ? closeShop() : openShop();
  else if (k === 'l') state.lbOpen ? closeLeaderboard() : openLeaderboard();
  else if (k === 'p') { if (!state.shopOpen && !state.lbOpen) togglePause(); }
  else if (k === 'm') toggleSound();
  else if (k === 'f') toggleSpeed();
  else if (['1', '2', '3', '4', '5', '6', '7', '8'].includes(k)) {
    const def = PROJECTILE_DEFS[Number(k) - 1];
    if (def && state.projectiles[def.id].unlocked) {
      state.selectedProj = def.id;
      updateHudDirty();
    }
  }
});

function togglePause() {
  if (state.shopOpen || state.lbOpen || state.gameOver) return;
  state.paused = !state.paused;
  if (state.paused) {
    saveProgress();
    dom.pauseModal.querySelector('h2').textContent = '戰場已暫停';
    dom.pauseModal.querySelector('.modal-sub').textContent = '進度已自動保存，隨時可繼續守衛海灣';
  }
  dom.pauseModal.classList.toggle('hidden', !state.paused);
  dom.pauseBtn.querySelector('.ico').innerHTML = state.paused ? ICONS.play : ICONS.pause;
}
function toggleSpeed() {
  state.gameSpeed = state.gameSpeed === 1 ? 2 : state.gameSpeed === 2 ? 3 : 1;
  saveProgress();
  updateHudDirty();
}
function toggleSound() {
  const muted = sound.toggleMute();
  dom.soundBtn.querySelector('.ico').innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
}
function restartGame() {
  clearProgress();
  Object.keys(hudCache).forEach((k) => delete hudCache[k]);
  state = createInitialState();
  dom.pauseModal.querySelector('h2').textContent = '戰場已暫停';
  dom.pauseModal.querySelector('.modal-sub').textContent = '海風平息，隨時準備再次開火';
  dom.shopModal.classList.add('hidden');
  dom.leaderboardModal.classList.add('hidden');
  dom.pauseModal.classList.add('hidden');
  dom.gameOverModal.classList.add('hidden');
  dom.controlHint.classList.remove('fade-out');
  dom.pauseBtn.querySelector('.ico').innerHTML = ICONS.pause;
  renderProjectileDock();
  renderSkillDock();
  updateHudDirty();
}

dom.shopBtn.addEventListener('click', () => openShop());
if (dom.coinShopBtn) dom.coinShopBtn.addEventListener('click', () => openShop());
dom.closeShopBtn.addEventListener('click', closeShop);
dom.shopModal.addEventListener('click', (e) => { if (e.target === dom.shopModal) closeShop(); });
document.querySelectorAll('.shop-tab').forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    shopTab = tabBtn.dataset.tab;
    document.querySelectorAll('.shop-tab').forEach((t) => t.classList.toggle('active', t === tabBtn));
    renderShopBody();
  });
});

dom.leaderboardBtn.addEventListener('click', openLeaderboard);
dom.goLbBtn.addEventListener('click', openLeaderboard);
dom.closeLbBtn.addEventListener('click', closeLeaderboard);
dom.leaderboardModal.addEventListener('click', (e) => { if (e.target === dom.leaderboardModal) closeLeaderboard(); });
dom.submitScoreBtn.addEventListener('click', submitLeaderboardScore);
dom.pauseBtn.addEventListener('click', togglePause);
dom.resumeBtn.addEventListener('click', togglePause);
dom.pauseRestartBtn.addEventListener('click', restartGame);
dom.restartBtn.addEventListener('click', restartGame);
dom.soundBtn.addEventListener('click', toggleSound);
dom.speedBtn.addEventListener('click', toggleSpeed);
dom.cancelTargetBtn.addEventListener('click', cancelSkillTargeting);

// ============================================================
// BOOTSTRAP & MAIN LOOP
// ============================================================
hydrateStaticIcons();
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

if (!loadSavedProgress()) {
  state = createInitialState();
}
renderProjectileDock();
renderSkillDock();
updateHudDirty();

let lastTs = performance.now();
function loop(ts) {
  requestAnimationFrame(loop);
  const dt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
  lastTs = ts;
  try {
    const steps = state ? state.gameSpeed : 1;
    for (let s = 0; s < steps; s++) update(dt);
    render();
    updateHudDirty();
  } catch (err) {
    console.error('[THROW] recovered frame error:', err);
  }
}
requestAnimationFrame(loop);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state && !state.gameOver && !state.collapsing) {
    saveProgress();
    if (!state.paused && !state.shopOpen && !state.lbOpen) togglePause();
  }
});
window.addEventListener('pagehide', saveProgress);
window.addEventListener('beforeunload', saveProgress);
