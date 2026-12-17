// ============================================================
// THROW — Infinite 3-Stone Stress-Relief Edition (Day 80 ×3)
// Constant Day 80 · 3x Enemy Count (1x Speed) · Nonstop Rush
// Reaching Tower = Defeat · Infinite Scatter 3-Stone (Lv.11)
// Golden Legendary Fortress · Triple Royal Naval Cannon
// Workshop: Power 31 / Reload 20 / Greed 25 / Plating 21
// Disabled: Skills, Shop, Tower Defenses (Addons)
// Control: Point-and-Click Auto-Ballistic Targeting + Hold Fire
// ============================================================

import {
  GRAVITY,
  TOWER_TIERS, LAUNCHER_DEFS, PROJECTILE_DEFS,
  WEATHER_STATES, ENEMY_TYPES,
  getEnemyHpScale, getEnemyDmgScale, getBountyScale,
  getEnemyCaps,
  getForgePowerMult, getForgeReloadMult,
  getProjectileLevelMult, getShipDeckY,
} from '../config.js?v=5.0';
import { ICONS, getTowerTierIcon } from '../icons.js?v=5.0';
import { sound } from '../audio.js?v=5.0';
import {
  FIXED_DT, clamp, stepBallistic, predictTrajectoryPoints,
  sweepSegmentCircle, sweepSegmentEllipse, sweepSegmentAABB,
  computeImpactKinematics, reflectProjectile, tryWaterSkip,
  applyShipImpactImpulse, recordBalloonTear, ruptureAirshipBalloon,
} from '../physics.js?v=5.2';
import {
  calculateKineticDamage, createCastleStructure, syncCastleTotalHp,
} from '../damage.js?v=5.0';
import {
  getRushAirBand, pickRushSpawnY, stepRushEnemiesAI,
} from './enemy_ai_rush.js?v=1.9';
import {
  INF_EXTRA_ENEMIES, CARRIER_SQUADRON_POOL,
} from './inf_entities.js?v=1.9';
import {
  drawInfSpecialEntity, drawSeaFirepowerZones, drawBossTowerAuxCannons,
} from './inf_renderer.js?v=1.9';
import {
  drawPaintedBackdrop, drawBaySurfaceBack,
  drawUnderwaterCutawayFront, drawWeatherEffects, invalidateBackdropCache,
} from '../backdrop.js?v=5.0';
import {
  drawCastleTower, drawCatapultAndDefender,
  drawEnemyEntity, drawSinkingShips, drawRollingStones,
  drawRagdolls, drawProjectiles,
  drawSkillsAndFX, drawPopups,
} from '../renderer.js?v=5.2';

// Fixed Stress-Relief Mode Constants (Matched to User Screenshots)
const FIXED_DAY = 80;
const ENEMY_COUNT_MULT = 3;
const ENEMY_SPEED_MULT = 1;
const FIXED_TOWER_TIER = 14;         // 黃金傳奇要塞
const FIXED_LAUNCHER = 'tricannon';  // 三聯皇家艦砲
const FIXED_TRIPLE_LEVEL = 11;       // 散射三石 Lv.11 (威力 10.1K)
const FIXED_FORGE = { power: 31, reload: 20, greed: 25, plating: 21 };
const FIXED_ADDONS = { ballista: 0, aa: 0, magnet: 0, repairbot: 0, mortar: 0, stabilizer: 0 };
const BOSS_CYCLE_SEC = 120; // Every 2 minutes -> Aircraft Carrier Boss Time!
const ALL_ENEMY_TYPES = { ...ENEMY_TYPES, ...INF_EXTRA_ENEMIES };

function distSq(x1, y1, x2, y2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return dx * dx + dy * dy;
}
function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// ============================================================
// CANVAS, LAYOUT & DOM REFERENCES
// ============================================================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const dom = {
  projectileDock: document.getElementById('projectileDock'),
  dayIcon: document.getElementById('dayIcon'),
  dayText: document.getElementById('dayText'),
  enemyCapText: document.getElementById('enemyCapText'),
  firepowerBadge: document.getElementById('firepowerBadge'),
  bossProgressBar: document.getElementById('bossProgressBar'),
  bossBarLabel: document.getElementById('bossBarLabel'),
  bossBarValue: document.getElementById('bossBarValue'),
  bossBarFill: document.getElementById('bossBarFill'),
  bossShieldTrack: document.getElementById('bossShieldTrack'),
  bossShieldFill: document.getElementById('bossShieldFill'),
  towerTierIcon: document.getElementById('towerTierIcon'),
  towerTierBadge: document.getElementById('towerTierBadge'),
  weatherIcon: document.getElementById('weatherIcon'),
  weatherText: document.getElementById('weatherText'),
  killText: document.getElementById('killText'),
  timeText: document.getElementById('timeText'),
  speedBtn: document.getElementById('speedBtn'),
  speedText: document.getElementById('speedText'),
  pauseBtn: document.getElementById('pauseBtn'),
  soundBtn: document.getElementById('soundBtn'),
  comboBanner: document.getElementById('comboBanner'),
  comboText: document.getElementById('comboText'),
  comboFill: document.getElementById('comboFill'),
  rushBanner: document.getElementById('rushBanner'),
  rushFill: document.getElementById('rushFill'),
  controlHint: document.getElementById('controlHint'),
  pauseModal: document.getElementById('pauseModal'),
  resumeBtn: document.getElementById('resumeBtn'),
  pauseRestartBtn: document.getElementById('pauseRestartBtn'),
  gameOverModal: document.getElementById('gameOverModal'),
  gameOverReason: document.getElementById('gameOverReason'),
  finalTime: document.getElementById('finalTime'),
  finalIntensity: document.getElementById('finalIntensity'),
  finalKills: document.getElementById('finalKills'),
  finalCombo: document.getElementById('finalCombo'),
  restartBtn: document.getElementById('restartBtn'),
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
let nextEntityId = 1;
const hudCache = Object.create(null);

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
    const { minY, maxY } = getRushAirBand(L);
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.cfg.air && !e.crashing) {
        e.cruiseY = clamp(e.cruiseY || e.y, minY, maxY);
        e.y = clamp(e.y, minY, maxY);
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

function getInfiniteCaps() {
  const base = getEnemyCaps(FIXED_DAY, L.isPortrait);
  return {
    totalMax: base.totalMax * ENEMY_COUNT_MULT + 20,
    airMax: base.airMax * ENEMY_COUNT_MULT + 10,
    seaMax: base.seaMax * ENEMY_COUNT_MULT + 15,
    bossMax: 1,
  };
}

// ============================================================
// STATE INITIALIZATION (FIXED DAY 80 CONFIG)
// ============================================================
function createInitialState() {
  const projectiles = {};
  PROJECTILE_DEFS.forEach((def) => {
    projectiles[def.id] = {
      unlocked: def.id === 'triple',
      level: def.id === 'triple' ? FIXED_TRIPLE_LEVEL : 1,
      charges: 99,
      timer: 0,
    };
  });

  const castle = createCastleStructure(FIXED_TOWER_TIER);
  const startWeather = WEATHER_STATES[1]; // 晨霧 (matches screenshot)

  const st = {
    elapsed: 0,
    day: FIXED_DAY,
    coins: 0,
    kills: 0,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    towerTier: FIXED_TOWER_TIER,
    towerHp: TOWER_TIERS[FIXED_TOWER_TIER].maxHp,
    towerMaxHp: TOWER_TIERS[FIXED_TOWER_TIER].maxHp,
    towerArmor: TOWER_TIERS[FIXED_TOWER_TIER].armor,
    castle,
    towerDents: [],
    towerCracks: [],
    collapsing: false,
    collapseTimer: 0,
    collapseBlocks: [],
    shieldTimer: 0,
    slowmoTimer: 0,
    overdriveTimer: 0,
    selectedProj: 'triple',
    projectiles,
    skills: {},
    addons: { ...FIXED_ADDONS },
    forge: { ...FIXED_FORGE },
    launcher: FIXED_LAUNCHER,
    unlockedLaunchers: { [FIXED_LAUNCHER]: true },
    gameSpeed: 1,
    // Weather & Clouds
    weatherIdx: 1, // 晨霧
    weatherTimer: 36,
    windX: startWeather.wind,
    targetWindX: startWeather.wind,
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
    // Entities
    enemies: [],
    enemyMap: new Map(),
    sinking: [],
    ragdolls: [],
    playerProjs: [],
    rollingStones: [],
    enemyProjs: [],
    mines: [],
    crates: [],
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
    clickPings: [],
    // Spawning & 2-Minute Boss Cycle
    spawnTimer: 0.15,
    bossCycleElapsed: 0,
    bossActive: false,
    bossEntityId: null,
    bossCannonsAnim: 0,
    preBossWeatherIdx: 1,
    firepowerMult: 1,
    hasSpawnedAny: false,
    rushTimer: 0,
    rushMax: 2.2,
    // UI State
    paused: false,
    gameOver: false,
    shake: 0,
    towerFlash: 0,
    catapultRecoil: 0,
    hintDismissed: false,
    // Point-and-Click Auto-Ballistic Aiming (Single Active Pointer Only!)
    aiming: false,
    activePointerId: null,
    pointerHeld: false,
    pointerInside: false,
    holdFireTimer: 0,
    aimVx: 520,
    aimVy: -260,
    pointerWorldX: L.worldW * 0.62,
    pointerWorldY: L.seaY - 40,
  };
  syncCastleTotalHp(st);
  return st;
}

// ============================================================
// HELPERS & AUTO-BALLISTIC SOLVER
// ============================================================
function getWaveY(x) {
  const w = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[0];
  return L.seaY + Math.sin(x * 0.017 - state.elapsed * 2.4) * w.waveAmp;
}
function registerComboHit() {
  state.combo += 1;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  state.comboTimer = 5.5;
}
function resetCombo() {
  state.combo = 0;
  state.comboTimer = 0;
}
function getActiveLauncher() {
  return LAUNCHER_DEFS.find((l) => l.id === state.launcher) || LAUNCHER_DEFS[5];
}
function getTripleDef() {
  return PROJECTILE_DEFS.find((d) => d.id === 'triple') || PROJECTILE_DEFS[1];
}
function getEffectiveGravity() {
  return GRAVITY * getActiveLauncher().gravMult;
}
function getEffectiveWind() {
  // Tower defenses (including wind stabilizer) are disabled; auto-ballistic solver compensates!
  return state.windX * getActiveLauncher().windMult;
}
function getProjectileDamage(def, level) {
  return Math.round(
    def.damage *
    getProjectileLevelMult(level) *
    getForgePowerMult(state.forge.power) *
    getActiveLauncher().dmgMult
  );
}
function getHoldFireInterval() {
  const def = getTripleDef();
  const baseReload = def.reload * getForgeReloadMult(state.forge.reload); // ~0.279s at Lv.20
  const base = Math.max(0.14, baseReload * 0.62); // Snappy ~0.17s continuous barrage while held
  return state.bossActive ? Math.max(0.065, base * 0.5) : base; // 2x fire rate during Boss Time!
}
// 3-Stage Sea Firepower Escalation (Real-time, applies to both clicks & auto-fire!)
function computeLiveFirepowerMult() {
  // Boss Time: force maximum 3x parallel firepower!
  if (state.bossActive) return 3;
  const seaLeft = L.towerX + L.towerW * 0.5 + 10;
  const seaW = Math.max(120, L.worldW - seaLeft);
  const z1Boundary = seaLeft + seaW / 3;
  const z2Boundary = seaLeft + (seaW * 2) / 3;

  let minX = Infinity;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead || e.crashing || e.cfg.isEscort || e.cfg.isBossCarrier) continue;
    const frontX = e.x - e.cfg.width * 0.42;
    if (frontX < minX) minX = frontX;
  }
  if (minX === Infinity || minX >= z2Boundary) return 1;
  if (minX >= z1Boundary) return 2;
  return 3;
}

// High-precision shooting-method ballistic solver (converges < 0.5px under drag + wind + gravity,
// including steep downward shots right in front of the tower!)
function getBossAuxCannonOrigins() {
  const towerH = L.towerBaseY - L.towerTopY;
  const mx = L.towerX + L.towerW * 0.45 + 34;
  return [
    { x: mx, y: L.towerTopY + towerH * 0.28 },
    { x: mx, y: L.towerTopY + towerH * 0.68 },
  ];
}

function solveAutoBallistic(tx, ty, originX = null, originY = null) {
  const sx = originX !== null ? originX : (L.catapultX + 12);
  const sy = originY !== null ? originY : (L.catapultY - 12);
  const clampedTx = Math.max(sx + 26, tx);
  const clampedTy = clamp(ty, 40, L.seaY + 26);

  const def = getTripleDef();
  const ln = getActiveLauncher();
  const mass = def.mass || 0.78;
  const drag = def.drag || 0.00024;
  const windX = getEffectiveWind();
  const gravity = getEffectiveGravity();

  const dist = Math.hypot(clampedTx - sx, clampedTy - sy);
  // Dynamic flight time: fast & crisp for close threats, smooth arc for far targets
  const flightT = clamp(dist / (L.isPortrait ? 600 : 780), 0.16, 1.32);

  const invM = 1 / Math.max(0.55, mass);
  let vx = (clampedTx - sx - 0.5 * (windX * 0.62 * invM) * flightT * flightT) / flightT;
  let vy = (clampedTy - sy - 0.5 * gravity * flightT * flightT) / flightT;

  const subSteps = Math.max(10, Math.ceil(flightT * 60));
  const h = flightT / subSteps;

  for (let iter = 0; iter < 5; iter++) {
    const sim = { x: sx, y: sy, vx, vy, mass, drag };
    for (let s = 0; s < subSteps; s++) {
      stepBallistic(sim, windX, gravity, h);
    }
    const errX = clampedTx - sim.x;
    const errY = clampedTy - sim.y;
    if (errX * errX + errY * errY < 0.5) break;
    vx += (errX / flightT) * 1.03;
    vy += (errY / flightT) * 1.03;
  }

  return {
    vx: clamp(vx / ln.speedMult, 35, 1450),
    vy: clamp(vy / ln.speedMult, -1250, 950),
    targetX: clampedTx,
    targetY: clampedTy,
  };
}

function addPopup() {
  // Floating text popups disabled in Infinite 3-Stone mode for an uncluttered stress-relief view
}
function spawnParticles(x, y, count, opts = {}) {
  const { color = '#ffffff', speed = 150, gravity = 360, size = 3.2, life = 0.58, spread = Math.PI * 2, angle = -Math.PI / 2 } = opts;
  const cap = 180;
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
  const cap = 75;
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
      life: 1.35,
    });
  }
}
function spawnClothShreds(x, y, count, isDirigible = false, vxBias = 0, vyBias = -45) {
  const cap = 84;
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
  if (popupText) addPopup(bx, by - 16, popupText, '#ffe066', 15);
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
  if (state.ripples.length >= 20) state.ripples.shift();
  state.ripples.push({ x, y: sy + 6, r: 6, maxR: 26 + 22 * power, life: 0.7, maxLife: 0.7 });
  if (power >= 0.75) {
    if (state.plumes.length >= 14) state.plumes.shift();
    state.plumes.push({ x, y: sy + 6, h: 10, maxH: 26 + 34 * power, w: 7 + 6 * power, life: 0.45, maxLife: 0.45 });
  }
  spawnParticles(x, sy, Math.round(8 * power), {
    color: 'rgba(235, 253, 255, 0.92)', speed: 155 * power, gravity: 470,
    size: 3.2, life: 0.52, spread: Math.PI * 0.65, angle: -Math.PI / 2,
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
  spawnParticles(x, y, isFire ? 18 : 14, {
    color: isFire ? '#ff7043' : '#ffd54f', speed: 225, gravity: 210, size: 4.2, life: 0.58,
  });
  spawnParticles(x, y, 7, {
    color: 'rgba(65, 60, 56, 0.72)', speed: 110, gravity: -60, size: 6.5, life: 0.72,
  });
}
function spawnRagdoll(x, y, vx, vy, bandana = null) {
  if (state.ragdolls.length >= 20) state.ragdolls.shift();
  state.ragdolls.push({
    x, y, vx, vy, bandana, rot: 0,
    vrot: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 7),
    life: 1.9,
  });
}
function spawnClickPing(x, y) {
  if (state.clickPings.length >= 16) state.clickPings.shift();
  state.clickPings.push({ x, y, life: 0.32, maxLife: 0.32 });
}

// ============================================================
// CASTLE COLLAPSE SEQUENCE (TRIGGERED WHEN ANY ENEMY ARRIVES)
// ============================================================
function startTowerCollapse(mode = 'over_tilt', reason = '海盜衝抵塔樓！防線淪陷！') {
  if (state.collapsing) return;
  state.collapsing = true;
  state.pointerHeld = false;
  state.collapseTimer = 1.65;
  state.shake = 18;
  state.castle.collapseMode = mode;
  state.castle.collapseReason = reason;
  sound.playExplosion();

  const tier = TOWER_TIERS[state.towerTier];
  const towerH = L.towerBaseY - L.towerTopY;
  const rows = 5;
  const segH = towerH / rows;
  state.collapseBlocks = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 2; c++) {
      state.collapseBlocks.push({
        x: L.towerX - L.towerW * 0.25 + c * (L.towerW * 0.5),
        y: L.towerTopY + r * segH + segH * 0.5,
        w: L.towerW * 0.48,
        h: segH * 0.92,
        vx: -80 - (rows - r) * 35 + (c === 1 ? 40 : -30),
        vy: -55 - Math.random() * 90,
        rot: 0,
        vrot: -(2.4 + Math.random() * 2.2),
        color: r === 4 ? '#9aa4ae' : tier.primary,
      });
    }
  }
  spawnRagdoll(L.catapultX - 28, L.towerTopY - 24, -120, -260, '#29b6f6');
  spawnParticles(L.towerX, L.towerTopY + towerH * 0.5, 32, {
    color: '#ffe6b0', speed: 215, gravity: 280, size: 4.5, life: 0.95,
  });
  addPopup(L.towerX + 75, L.towerTopY - 20, '塔樓遭突破！', '#ff5252', 20);
}

function openGameOverModal() {
  state.gameOver = true;
  if (dom.gameOverReason) {
    dom.gameOverReason.textContent = state.castle.collapseReason || '海盜衝抵塔樓，防線淪陷！';
  }
  dom.finalTime.textContent = formatTime(state.elapsed);
  dom.finalIntensity.textContent = `Day ${FIXED_DAY} ×${ENEMY_COUNT_MULT}`;
  dom.finalKills.textContent = state.kills;
  dom.finalCombo.textContent = state.maxCombo;
  dom.gameOverModal.classList.remove('hidden');
}

// ============================================================
// ENEMY SPAWNING (CONSTANT DAY 80, 3x COUNT & 3x SPEED)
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

function spawnEnemy(forceType = null, originX = null, originY = null, bypassCap = false) {
  const day = FIXED_DAY;
  const caps = getInfiniteCaps();
  const counts = getActiveDomainCounts();

  if (!bypassCap) {
    if (!forceType && counts.total >= caps.totalMax) return null;
    if (forceType && counts.total >= caps.totalMax) return null;
  }

  let typeKey = forceType;
  if (!typeKey) {
    const pool = [];
    let totalW = 0;
    for (const [k, cfg] of Object.entries(ALL_ENEMY_TYPES)) {
      if (cfg.boss || cfg.weight <= 0 || day < cfg.minDay) continue;
      if (cfg.air && counts.air >= caps.airMax) continue;
      if (!cfg.air && counts.sea >= caps.seaMax) continue;
      // Boost iron-cage canopy ship ratio (鐵骨架罩船) in Infinite 3-Stone mode!
      let w = cfg.weight;
      if (k === 'shieldGalley') w = 5.0;
      else if (k === 'ironclad') w = 4.0;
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

  const cfg = ALL_ENEMY_TYPES[typeKey];
  if (!cfg) return null;
  const hpScale = getEnemyHpScale(day);
  const dmgScale = getEnemyDmgScale(day);
  const bountyScale = getBountyScale(day);
  const baseSpeedScale = (1 + Math.min(0.45, (day - 1) * 0.025)) * (L.isPortrait ? 0.76 : 1.0);

  const maxHp = Math.round(cfg.hp * hpScale);
  const spawnY = originY !== null ? originY : pickRushSpawnY(cfg, L);
  const maxBalloonHp = cfg.hasBalloon ? Math.round(cfg.balloonHp * hpScale) : 0;

  const weapons = (cfg.weapons || []).map((w) => ({
    ...w,
    hp: Math.round(w.hp * hpScale),
    maxHp: Math.round(w.hp * hpScale),
    cdTimer: 999,
    windup: 0,
    recoil: 0,
    destroyed: false,
  }));

  const crew = (cfg.crewSlots || []).map((s) => ({
    ...s,
    alive: true,
    cdTimer: 999,
    windup: 0,
  }));

  const enemy = {
    id: nextEntityId++,
    type: typeKey,
    cfg,
    dead: false,
    x: originX !== null ? originX : (L.worldW + cfg.width * 0.65 + Math.random() * 90),
    y: cfg.air ? spawnY : L.seaY,
    cruiseY: spawnY,
    hp: maxHp,
    maxHp,
    armor: Math.round(cfg.armor * (1 + (day - 1) * 0.14)),
    speed: cfg.speed * baseSpeedScale * ENEMY_SPEED_MULT, // 1x normal Day 80 speed
    damage: Math.round(cfg.damage * dmgScale),
    bounty: Math.round(cfg.bounty * bountyScale),
    stopX: L.towerX,
    stopped: false,
    heaveVel: 0,
    pitchVel: 0,
    surgeVx: 0,
    listAngle: 0,
    listDir: Math.random() < 0.5 ? -1 : 1,
    floodLevel: 0,
    floodRate: 0,
    balloonHp: maxBalloonHp,
    maxBalloonHp,
    sailHp: cfg.hasSail ? Math.round(cfg.sailHp * hpScale) : 0,
    shieldHp: cfg.hasShield ? Math.round(cfg.shieldHp * hpScale) : 0,
    maxShieldHp: cfg.hasShield ? Math.round(cfg.shieldHp * hpScale) : 0,
    crashing: false,
    descendingToTower: false,
    // Aircraft Carrier Boss mechanisms & Escort state
    carrierArrived: false,
    carrierLaunchTimer: 0,
    carrierLaunchCooldown: 12.0,
    carrierShieldRetracted: false,
    carrierShieldAnim: 1.0,
    carrierHasLaunchedOnce: false,
    sqReleasedCount: 0,
    escortReachedFront: false,
    balloonTears: [],
    brokenRopes: [false, false, false, false],
    gasPressure: 1.0,
    deflateAnim: 0,
    ruptureWhipTimer: 0,
    gondolaSwing: 0,
    gondolaSwingVel: 0,
    passDir: -1,
    healTimer: 999,
    healBeamTargetId: null,
    bossPhase: 1,
    staggerTimer: 0,
    deployed: true,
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
// MULTI-PART KINETIC DAMAGE & CCD COLLISION
// ============================================================
function killCrewMember(enemy, crewObj, kickVx, kickVy, isHeadshot = false) {
  if (!crewObj.alive || enemy.dead) return;
  crewObj.alive = false;
  registerComboHit();
  const cx = enemy.x + crewObj.ox;
  const cy = enemy.y + crewObj.oy - 12;
  spawnRagdoll(cx, cy, kickVx, kickVy, crewObj.bandana);
  spawnParticles(cx, cy, isHeadshot ? 10 : 7, { color: isHeadshot ? '#ffd54f' : '#fff3d6', speed: 155, life: 0.42 });
  addPopup(cx, cy - 28, isHeadshot ? '精準爆頭！' : '擊飛海盜！', isHeadshot ? '#ffab40' : '#ffe066', isHeadshot ? 15 : 13);
  sound.playHit(isHeadshot);
}

function damageEnemyWeapon(enemy, wObj, rawDmg) {
  if (wObj.destroyed || enemy.dead) return false;
  wObj.hp -= rawDmg;
  enemy.hitFlash = 0.12;
  const wx = enemy.x + wObj.ox;
  const wy = enemy.y + wObj.oy - 8;
  spawnParticles(wx, wy, 6, { color: '#ffd54f', speed: 150, life: 0.38 });
  if (wObj.hp <= 0) {
    wObj.destroyed = true;
    sound.playExplosion();
    spawnDebris(wx, wy, 5, '#5a636e', 20);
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

  if (!enemy.cfg.air && (isHeavy || dmg >= enemy.maxHp * 0.34)) {
    const floodAdd = clamp((dmg / Math.max(40, enemy.maxHp)) * 0.24, 0.04, 0.22);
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
  spawnDebris(hitX, hitY, isHeavy ? 4 : 2, enemy.cfg.wood ? '#b87634' : '#7b8794', 28);

  if (burnDps > 0) {
    const woodBonus = enemy.cfg.wood ? 1.55 : 0.85;
    enemy.burnDps = Math.max(enemy.burnDps, burnDps * woodBonus);
    enemy.burnTimer = Math.max(enemy.burnTimer, burnDur);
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

  if (enemy.cfg.explosive) {
    spawnExplosion(enemy.x, enemy.y - 12, 168, true);
    addPopup(enemy.x, enemy.y - 54, '火藥艙連鎖大爆炸！', '#ffab40', 16);
    const blastDmg = Math.round(72 * Math.sqrt(getEnemyHpScale(FIXED_DAY)));
    for (let i = 0; i < state.enemies.length; i++) {
      const other = state.enemies[i];
      if (other.dead || other === enemy) continue;
      const rad = 168 + other.cfg.width * 0.42;
      if (distSq(other.x, other.y, enemy.x, enemy.y) <= rad * rad) {
        applyShipImpactImpulse(other, enemy.x, enemy.y, (other.x - enemy.x) * 3.5, -240, 2.2);
        if (other.cfg.air && other.balloonHp > 0) {
          onBalloonRupture(other, enemy.x, enemy.y, (other.x - enemy.x) * 2.5, -180, '衝擊波撕裂氣球！');
        }
        damageEnemyHull(other, blastDmg, {
          ignoreArmor: true, dmgType: 'explosive', burnDps: 20, burnDur: 3.8, breachForce: true,
        });
      }
    }
  } else if (splitSnap && !enemy.cfg.air) {
    addPopup(enemy.x, enemy.y - enemy.cfg.height - 40, '龍骨砸斷沉沒！', '#fff7d6', 14);
    spawnDebris(enemy.x, enemy.y - 12, 8, enemy.cfg.wood ? '#b87634' : '#7b8794', 0);
  } else if (enemy.cfg.isBossCarrier) {
    spawnExplosion(enemy.x, enemy.y - 36, 210, true);
    spawnDebris(enemy.x, enemy.y - 24, 18, '#4a5562', 0);
    // End Boss Time & restore weather + reset 2-minute cycle!
    state.bossActive = false;
    state.bossEntityId = null;
    state.bossCycleElapsed = 0;
    state.weatherIdx = state.preBossWeatherIdx !== undefined ? state.preBossWeatherIdx : 1;
    const w = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[1];
    state.targetWindX = w.wind;
    state.weatherTimer = 32;
    state.spawnTimer = 0.8;
  } else if (enemy.cfg.boss) {
    spawnExplosion(enemy.x, enemy.y - 24, 155, true);
  }

  if (!INF_EXTRA_ENEMIES[enemy.type]) {
    if (state.sinking.length >= 16) state.sinking.shift();
    state.sinking.push({
      x: enemy.x, y: enemy.y, cfg: enemy.cfg, type: enemy.type,
      split: splitSnap && !enemy.cfg.air, splitGap: 0,
      tilt: enemy.listAngle, tiltDir: enemy.listDir || 1,
      vy: enemy.cfg.air ? 95 : 24, alpha: 1, life: 1.45,
    });
  }

  if (!enemy.cfg.air) {
    spawnWaterSplash(enemy.x, splitSnap ? 1.4 : 0.85);
  } else if (enemy.cfg.isAircraft) {
    spawnDebris(enemy.x, enemy.y, enemy.type === 'droneUnit' ? 4 : 9, '#5a6673', 0);
    spawnExplosion(enemy.x, enemy.y, enemy.type === 'heavyBomber' ? 110 : enemy.type === 'droneUnit' ? 38 : 68, true);
  } else {
    spawnClothShreds(enemy.x, enemy.y + (enemy.cfg.balloonOy || -44), 10, enemy.type === 'bomberBalloon', 0, -55);
    spawnDebris(enemy.x, enemy.y + 6, 8, '#8b5a2b', 0);
    spawnExplosion(enemy.x, enemy.y, 75, true);
  }

  let anyAlive = false;
  for (let i = 0; i < state.enemies.length; i++) {
    if (!state.enemies[i].dead) { anyAlive = true; break; }
  }
  if (state.hasSpawnedAny && !anyAlive && !state.bossActive) {
    state.rushTimer = state.rushMax;
    state.spawnTimer = Math.min(state.spawnTimer, 0.15);
  }
}

function resolveSweptProjectileEnemy(p, enemy) {
  const x0 = p.prevX, y0 = p.prevY, x1 = p.x, y1 = p.y;

  // 1. AIRSHIP BALLOON PUNCTURE
  if (enemy.cfg.air && enemy.cfg.hasBalloon && enemy.balloonHp > 0) {
    const bx = enemy.x;
    const by = enemy.y + (enemy.cfg.balloonOy || -44);
    const hit = sweepSegmentEllipse(x0, y0, x1, y1, bx, by, enemy.cfg.balloonRx || 44, enemy.cfg.balloonRy || 26, p.r);
    if (hit) {
      p.x = hit.ix; p.y = hit.iy;
      p.hasHitAnything = true;
      registerComboHit();
      applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass);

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
      return 'remove';
    }
  }

  // 2. CREW HEADSHOT / BODY SNIPE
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
      killCrewMember(enemy, c, p.vx * 0.44, -225, !!headHit);
      p.vx *= 0.8; p.vy *= 0.8;
      break;
    }
  }

  // 3. IRON-SHIELD CANOPY (including Carrier Boss Retractable Special Iron Cage!)
  const carrierShieldActive = enemy.cfg.isBossCarrier ? (!enemy.carrierShieldRetracted && (enemy.carrierShieldAnim ?? 1) > 0.25) : true;
  if (enemy.cfg.hasShield && enemy.shieldHp > 0 && carrierShieldActive) {
    const isCarrier = !!enemy.cfg.isBossCarrier;
    const minX = isCarrier ? (enemy.x - enemy.cfg.width * 0.5 - 22) : (enemy.x - enemy.cfg.width * 0.5);
    const maxX = isCarrier ? (enemy.x + enemy.cfg.width * 0.5 + 22) : (enemy.x + enemy.cfg.width * 0.26);
    const minY = isCarrier ? (enemy.y - enemy.cfg.height - 76) : (enemy.y - enemy.cfg.height - 42);
    const maxY = isCarrier ? (enemy.y + 8) : (enemy.y - enemy.cfg.height - 6);
    const hit = sweepSegmentAABB(x0, y0, x1, y1, minX, minY, maxX, maxY, p.r);
    if (hit) {
      p.x = hit.ix; p.y = hit.iy;
      p.hasHitAnything = true;
      registerComboHit();
      applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass * 0.7);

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
        spawnDebris(hit.ix, hit.iy, 8, '#586573', 35);
        addPopup(enemy.x, minY - 12, '粉碎鐵盾！', '#ffd54f', 15);
      } else if (kin.cosTheta < 0.65 || p.dmgType === 'blunt') {
        sound.playArmorClang();
        spawnParticles(hit.ix, hit.iy, 7, { color: '#ffe066', speed: 190, life: 0.34 });
        addPopup(hit.ix, hit.iy - 16, '鐵盾物理彈開！', '#cfd8e0', 12);
        reflectProjectile(p, hit.nx, hit.ny, 0.58, 0.15);
        p.bounces = (p.bounces || 0) + 1;
        p.hitIds.add(enemy.id);
        return p.bounces > 2 ? 'remove' : 'continue';
      } else {
        sound.playArmorClang();
      }
      if (enemy.shieldHp > 0) return 'remove';
    }
  }

  // 4. SAIL TEARING
  if (enemy.cfg.hasSail && enemy.sailHp > 0 && !enemy.cfg.air) {
    const sx = enemy.x - 10;
    const sy = enemy.y - enemy.cfg.height - 34;
    const hit = sweepSegmentAABB(x0, y0, x1, y1, sx - 24, sy - 24, sx + 24, sy + 24, p.r);
    if (hit) {
      p.hasHitAnything = true;
      registerComboHit();
      const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
      const calc = calculateKineticDamage({
        baseDamage: p.damage, dmgType: p.dmgType, armorPen: 1,
        targetMaterial: 'sail', targetArmor: 0, keNorm: kin.keNorm, cosTheta: 0.9,
      });
      enemy.sailHp = Math.max(0, enemy.sailHp - calc.finalDmg);
      spawnParticles(hit.ix, hit.iy, 6, { color: '#f2e1c4', speed: 130, life: 0.38 });
      if (enemy.sailHp <= 0) {
        addPopup(sx, sy - 14, '船帆撕裂減速！', '#fff3d6', 13);
        sound.playHit(false);
      }
      p.hitIds.add(`sail_${enemy.id}`);
      return 'continue';
    }
  }

  // 5. POWDER KEG WEAK-SPOT ON FIRESHIP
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

  // 6. DECK WEAPON STATION KNOCKOUT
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
      const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
      const calc = calculateKineticDamage({
        baseDamage: p.damage, dmgType: p.dmgType, armorPen: p.armorPen,
        targetMaterial: 'iron', targetArmor: enemy.armor * 0.5, keNorm: kin.keNorm, cosTheta: kin.cosTheta,
      });
      damageEnemyWeapon(enemy, wObj, calc.finalDmg);
      damageEnemyHull(enemy, calc.finalDmg * 0.5, { isRawFinal: true, hitX: hit.ix, hitY: hit.iy });
      return 'remove';
    }
  }

  // 7. MAIN HULL / GONDOLA COLLISION
  const halfW = enemy.cfg.width * 0.5;
  const minY = enemy.cfg.isAircraft
    ? (enemy.y - enemy.cfg.height * 0.65)
    : (enemy.cfg.air ? (enemy.y - 6) : (enemy.y - enemy.cfg.height - 14));
  const maxY = enemy.cfg.isAircraft
    ? (enemy.y + enemy.cfg.height * 0.65)
    : (enemy.cfg.air ? (enemy.y + 28) : (enemy.y + 8));
  const hit = sweepSegmentAABB(x0, y0, x1, y1, enemy.x - halfW, minY, enemy.x + halfW, maxY, p.r);
  if (!hit) return 'miss';

  p.x = hit.ix; p.y = hit.iy;
  p.hitIds.add(enemy.id);
  p.hasHitAnything = true;
  registerComboHit();

  applyShipImpactImpulse(enemy, hit.ix, hit.iy, p.vx, p.vy, p.mass);

  const kin = computeImpactKinematics(p.vx, p.vy, hit.nx, hit.ny, p.mass);
  const strongBreach = (kin.cosTheta > 0.72 && kin.keNorm > 1.15) || p.damage >= enemy.hp;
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

  // Kinetic Stone Outcome: High-Energy Shatter / Deck Roll / Glancing Bounce
  if (!p.isShard && !enemy.cfg.air) {
    if (kin.keNorm > 1.25 && kin.cosTheta > 0.65) {
      addPopup(hit.ix, hit.iy - 18, '高動能碎石！', '#ffffff', 13);
      spawnParticles(hit.ix, hit.iy, 8, { color: '#cfd8e0', speed: 185, life: 0.4 });
      for (let s = 0; s < 3; s++) {
        if (state.playerProjs.length < 180) {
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
      }
      for (let cIdx = 0; cIdx < enemy.crew.length; cIdx++) {
        const c = enemy.crew[cIdx];
        if (c.alive && Math.abs((enemy.x + c.ox) - hit.ix) < 38) {
          killCrewMember(enemy, c, (Math.random() - 0.5) * 195, -180, false);
        }
      }
      return 'remove';
    }

    if (hit.ny < -0.5) {
      if (state.rollingStones.length < 36) {
        state.rollingStones.push({
          shipId: enemy.id,
          ox: clamp(hit.ix - enemy.x, -enemy.cfg.width * 0.42, enemy.cfg.width * 0.42),
          vx: clamp(p.vx * 0.4, -190, 220) || 115,
          r: p.r * 0.9, rot: p.rot,
          damage: Math.round(p.damage * 0.5), life: 2.0,
        });
      }
      return 'remove';
    }

    if ((p.bounces || 0) < 1 && kin.cosTheta < 0.55) {
      reflectProjectile(p, hit.nx, hit.ny, p.restitution || 0.52, 0.2);
      p.bounces = (p.bounces || 0) + 1;
      p.damage = Math.round(p.damage * 0.72);
      return 'continue';
    }
  }

  return 'remove';
}

function launchCarrierSquadron(carrier, sqNum) {
  const { minY, maxY } = getRushAirBand(L);
  const deckX = carrier.x - carrier.cfg.width * 0.38;
  const deckY = carrier.y - carrier.cfg.height - 14;
  let hasRadarAlive = state.enemies.some((o) => !o.dead && o.cfg.isRadar);

  // Each squadron contains 3 random aircraft types (max 1 radarPlane alive at once!)
  for (let slot = 0; slot < 3; slot++) {
    const pool = hasRadarAlive
      ? CARRIER_SQUADRON_POOL.filter((k) => k !== 'radarPlane')
      : CARRIER_SQUADRON_POOL;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const targetCruiseY = minY + Math.random() * (maxY - minY);
    if (pick === 'droneUnit') {
      // 10 scattered drones count as 1 aircraft type, dispersed across sky altitude & horizontal spacing!
      for (let d = 0; d < 10; d++) {
        const dx = (Math.random() - 0.2) * 165;
        const dy = (Math.random() - 0.5) * 140;
        const unit = spawnEnemy('droneUnit', deckX + dx, clamp(deckY + dy, minY, L.seaY - 60), true);
        if (unit) {
          unit.cruiseY = clamp(minY + Math.random() * (maxY - minY), minY, maxY);
        }
      }
    } else if (pick === 'escortJet') {
      // 3 medium-high HP ultra-fast escort jets count as 1 aircraft type!
      for (let eIdx = 0; eIdx < 3; eIdx++) {
        const dx = eIdx * 22 + (Math.random() - 0.5) * 14;
        const dy = (eIdx - 1) * 24;
        const unit = spawnEnemy('escortJet', deckX + dx, clamp(deckY + dy, minY, L.seaY - 65), true);
        if (unit) {
          unit.cruiseY = clamp(minY + ((eIdx + 0.5) / 3) * (maxY - minY), minY, maxY);
        }
      }
    } else {
      const unit = spawnEnemy(pick, deckX + slot * 16, deckY - slot * 8, true);
      if (unit) unit.cruiseY = targetCruiseY;
      if (pick === 'radarPlane' && unit) hasRadarAlive = true;
    }
  }
  spawnParticles(deckX, deckY, 10, { color: '#ffe082', speed: 120, gravity: -40, size: 3.8, life: 0.36 });
}

const aiFx = {
  spawnParticles,
  spawnClothShreds,
  spawnWaterSplash,
  addPopup,
  playBalloonPop: () => sound.playBalloonPop(),
  onBalloonRupture,
  launchCarrierSquadron,
  damageEnemyHull,
  sinkEnemyShip,
  onEnemyReachedTower: (enemy) => {
    startTowerCollapse('over_tilt', `${enemy.cfg.name} 衝抵塔樓！防線淪陷！`);
  },
};

// ============================================================
// INFINITE SCATTER 3-STONE FIRING (ZERO AMMO LIMIT!)
// ============================================================
function fireAtPoint(tx, ty) {
  if (state.paused || state.gameOver || state.collapsing) return false;
  const sol = solveAutoBallistic(tx, ty);
  state.aimVx = sol.vx;
  state.aimVy = sol.vy;
  spawnClickPing(sol.targetX, sol.targetY);

  const def = getTripleDef();
  const ln = getActiveLauncher();

  state.catapultRecoil = 1.0;
  sound.playThrow('triple');

  if (!state.hintDismissed) {
    state.hintDismissed = true;
    dom.controlHint.classList.add('fade-out');
  }

  const dmg = getProjectileDamage(def, FIXED_TRIPLE_LEVEL);
  // Real-time 3-Stage Sea Firepower Escalation: 1x (Right) -> 2x (Mid) -> 3x (Left)!
  const fpMult = computeLiveFirepowerMult();
  state.firepowerMult = fpMult;
  const baseVolley = 3 + ln.extraShots; // 5 stones base
  const totalVolley = baseVolley * fpMult; // 5 / 10 / 15 parallel stones per cannon!

  // During Boss Time, upper & lower tower auxiliary cannons sprout and fire in sync with identical firepower!
  const cannons = [
    { x: L.catapultX + 12, y: L.catapultY - 12, sol },
  ];
  if (state.bossActive) {
    const auxOrigins = getBossAuxCannonOrigins();
    for (let a = 0; a < auxOrigins.length; a++) {
      const o = auxOrigins[a];
      cannons.push({ x: o.x, y: o.y, sol: solveAutoBallistic(tx, ty, o.x, o.y) });
    }
  }

  const grandTotal = totalVolley * cannons.length;
  const maxPool = state.bossActive ? 640 : 320;
  if (state.playerProjs.length + grandTotal > maxPool) {
    state.playerProjs.splice(0, state.playerProjs.length + grandTotal - maxPool);
  }

  for (let c = 0; c < cannons.length; c++) {
    const cn = cannons[c];
    const baseVx = cn.sol.vx * ln.speedMult;
    const baseVy = cn.sol.vy * ln.speedMult;
    for (let k = 0; k < totalVolley; k++) {
      const frac = totalVolley > 1 ? (k / (totalVolley - 1) - 0.5) : 0;
      const isCenter = Math.abs(frac) < 0.001;
      const jitterVx = isCenter ? 0 : (Math.random() - 0.5) * (24 + (fpMult - 1) * 14);
      const jitterVy = isCenter ? 0 : (Math.random() - 0.5) * (28 + (fpMult - 1) * 14);
      const spreadVx = baseVx * (1 + frac * 0.26) + jitterVx;
      const spreadVy = baseVy * (1 + frac * 0.18) + frac * 145 + jitterVy;
      state.playerProjs.push({
        type: 'triple',
        x: cn.x, y: cn.y, prevX: cn.x, prevY: cn.y,
        vx: spreadVx, vy: spreadVy,
        r: def.radius,
        mass: def.mass || 0.78,
        drag: def.drag || 0.00024,
        restitution: def.restitution || 0.52,
        dmgType: def.dmgType || 'blunt',
        armorPen: def.armorPen || 0.08,
        canSkip: true,
        skipCount: 0,
        bounces: 0,
        damage: dmg,
        aoe: 0,
        pierceLeft: 1,
        hitIds: new Set(),
        burnDps: 0,
        burnDur: 0,
        freezeDur: 0,
        splitDone: false,
        rot: 0,
        omega: 8.5,
        trail: [],
        hasHitAnything: false,
        isShard: false,
      });
    }
  }
  return true;
}

// ============================================================
// 120Hz SUB-STEPPED PROJECTILE PHYSICS & CCD COLLISION LOOP
// ============================================================
function stepProjectilesPhysics(dt) {
  const effWind = getEffectiveWind();
  const effGrav = getEffectiveGravity();
  const subCount = Math.max(1, Math.min(6, Math.ceil(dt / FIXED_DT)));
  const subDt = dt / subCount;

  for (let sub = 0; sub < subCount; sub++) {
    for (let i = state.playerProjs.length - 1; i >= 0; i--) {
      const p = state.playerProjs[i];
      p.prevX = p.x;
      p.prevY = p.y;
      stepBallistic(p, effWind, effGrav, subDt);

      let removed = false;
      // Check Escort Jets first so they can actively body-block projectiles for allied aircraft!
      for (let pass = 0; pass < 2 && !removed; pass++) {
        const wantEscort = pass === 0;
        for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
          const e = state.enemies[eIdx];
          if (e.dead || p.hitIds.has(e.id) || (!!e.cfg.isEscort) !== wantEscort) continue;
          const res = resolveSweptProjectileEnemy(p, e);
          if (res === 'remove') {
            state.playerProjs.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;

      const waterY = getWaveY(p.x);
      if (p.y >= waterY) {
        if (tryWaterSkip(p, waterY)) {
          spawnWaterSplash(p.x, 0.52);
          if (p.skipCount === 1) addPopup(p.x, waterY - 22, '打水漂！', '#7ce5ff', 12);
        } else {
          spawnWaterSplash(p.x, p.isShard ? 0.4 : 0.68);
          if (!p.hasHitAnything && !p.isShard) resetCombo();
          state.playerProjs.splice(i, 1);
        }
      } else if (p.x > L.worldW + 160 || p.x < -160 || p.y > L.worldH + 160) {
        state.playerProjs.splice(i, 1);
      }
    }
  }

  for (let i = 0; i < state.playerProjs.length; i++) {
    const p = state.playerProjs[i];
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 8) p.trail.shift();
  }
}

// ============================================================
// MAIN SIMULATION UPDATE
// ============================================================
function enterBossTime() {
  if (!state || state.bossActive || state.paused || state.gameOver || state.collapsing) return;
  state.bossActive = true;
  state.bossCycleElapsed = BOSS_CYCLE_SEC;
  state.preBossWeatherIdx = state.weatherIdx;
  // Force Storm Weather (暴雨) during Boss Time!
  state.weatherIdx = 3;
  state.targetWindX = WEATHER_STATES[3].wind;
  state.lightningFlash = 0.3;
  const boss = spawnEnemy('aircraftCarrier', L.worldW + 135, L.seaY, true);
  if (boss) state.bossEntityId = boss.id;
  updateHudDirty();
}

function update(dt) {
  if (state.paused || state.gameOver) return;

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

  // Real-time 3-Stage Sea Firepower Tier
  state.firepowerMult = computeLiveFirepowerMult();

  // Strict single-channel fire cooldown (prevents multi-finger/tap concurrency exploits)
  if (state.holdFireTimer > 0) {
    state.holdFireTimer = Math.max(0, state.holdFireTimer - dt);
  }
  if (state.pointerHeld && state.holdFireTimer <= 0) {
    state.holdFireTimer = getHoldFireInterval();
    fireAtPoint(state.pointerWorldX, state.pointerWorldY);
  }

  // 2-Minute Boss Cycle -> Aircraft Carrier Boss Time (Forced Storm, Zero Natural Spawns!)
  if (!state.bossActive) {
    state.bossCycleElapsed += dt;
    if (state.bossCycleElapsed >= BOSS_CYCLE_SEC) {
      enterBossTime();
    }
  } else {
    // Keep Storm Weather locked throughout Boss Time
    if (state.weatherIdx !== 3) {
      state.weatherIdx = 3;
      state.targetWindX = WEATHER_STATES[3].wind;
    }
    const boss = state.bossEntityId ? state.enemyMap.get(state.bossEntityId) : null;
    if (!boss || boss.dead) {
      state.bossActive = false;
      state.bossEntityId = null;
      state.bossCycleElapsed = 0;
      state.weatherIdx = state.preBossWeatherIdx !== undefined ? state.preBossWeatherIdx : 1;
      state.targetWindX = (WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[1]).wind;
    }
  }

  // Weather & Wind Cycle (paused & forced to Storm during Boss Time!)
  if (!state.bossActive) {
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weatherIdx = (state.weatherIdx + 1) % WEATHER_STATES.length;
      const w = WEATHER_STATES[state.weatherIdx];
      const dir = w.id === 'wind' && Math.random() < 0.35 ? -1 : 1;
      state.targetWindX = w.wind * dir;
      state.weatherTimer = 36;
    }
  }
  state.windX += (state.targetWindX - state.windX) * Math.min(1, dt * 1.4);
  const isRaining = WEATHER_STATES[state.weatherIdx].rain > 0;
  if (isRaining && Math.random() < dt * 0.14) state.lightningFlash = 0.24;
  if (state.lightningFlash > 0) state.lightningFlash = Math.max(0, state.lightningFlash - dt);

  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) resetCombo(); }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.catapultRecoil > 0) state.catapultRecoil = Math.max(0, state.catapultRecoil - dt * 5.2);
  if (state.bossActive) {
    state.bossCannonsAnim = Math.min(1, (state.bossCannonsAnim || 0) + dt * 3.2);
  } else if ((state.bossCannonsAnim || 0) > 0) {
    state.bossCannonsAnim = Math.max(0, state.bossCannonsAnim - dt * 3.2);
  }

  const rushMult = state.rushTimer > 0 ? 2.5 : 1.0;
  if (state.rushTimer > 0) state.rushTimer = Math.max(0, state.rushTimer - dt);

  // Natural 3x Wave Spawner (PAUSED during Boss Time!)
  if (!state.bossActive) {
    const baseInterval = 1.25 / ENEMY_COUNT_MULT; // ~0.417s
    state.spawnTimer -= dt * rushMult;
    if (state.spawnTimer <= 0) {
      const caps = getInfiniteCaps();
      const counts = getActiveDomainCounts();
      if (counts.total < caps.totalMax) {
        const burst = Math.random() < 0.5 ? 2 : 1;
        for (let b = 0; b < burst; b++) spawnEnemy();
        state.spawnTimer = baseInterval * (0.72 + Math.random() * 0.48);
      } else {
        state.spawnTimer = 0.25;
      }
    }
  }

  stepProjectilesPhysics(dt);

  // Rolling Stones on Decks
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
      spawnParticles(ship.x + rs.ox, ship.y + yPrev, 3, { color: '#e6d6bc', speed: 75, life: 0.28 });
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

    if (Math.abs(rs.vx) < 14 && rs.life < 1.4) {
      state.rollingStones.splice(i, 1);
    } else if (Math.abs(rs.ox) > ship.cfg.width * 0.52) {
      const rx = ship.x + rs.ox;
      const ry = ship.y - ship.cfg.height;
      if (state.playerProjs.length < 180) {
        state.playerProjs.push({
          type: 'stone', isShard: true,
          x: rx, y: ry, prevX: rx, prevY: ry,
          vx: rs.vx * 1.1, vy: -40, r: rs.r, mass: 0.85, drag: 0.0002, restitution: 0.35,
          dmgType: 'blunt', armorPen: 0.1, canSkip: false,
          damage: rs.damage, aoe: 0, pierceLeft: 1, hitIds: new Set([ship.id]),
          burnDps: 0, burnDur: 0, freezeDur: 0, splitDone: true,
          rot: rs.rot, omega: 8, trail: [], hasHitAnything: true,
        });
      }
      state.rollingStones.splice(i, 1);
    }
  }

  // Nonstop Rush Enemy AI (Never stops to attack; reaching tower = defeat!)
  stepRushEnemiesAI(state, L, dt, dt, getWaveY, aiFx);
  if (state.collapsing) return;

  // Compact dead enemies
  let writeIdx = 0;
  for (let i = 0; i < state.enemies.length; i++) {
    if (!state.enemies[i].dead) state.enemies[writeIdx++] = state.enemies[i];
  }
  state.enemies.length = writeIdx;

  updateVisualSubsystems(dt);
}

function updateVisualSubsystems(dt) {
  for (let i = state.clickPings.length - 1; i >= 0; i--) {
    state.clickPings[i].life -= dt;
    if (state.clickPings[i].life <= 0) state.clickPings.splice(i, 1);
  }
  for (let i = state.ragdolls.length - 1; i >= 0; i--) {
    const rg = state.ragdolls[i];
    rg.life -= dt;
    rg.vy += GRAVITY * 0.85 * dt;
    rg.x += rg.vx * dt;
    rg.y += rg.vy * dt;
    rg.rot += rg.vrot * dt;
    if (rg.y >= getWaveY(rg.x)) { spawnWaterSplash(rg.x, 0.4); state.ragdolls.splice(i, 1); }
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
    s.alpha = clamp(s.life / 1.45, 0, 1);
    if (s.life <= 0) state.sinking.splice(i, 1);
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
// RENDER PIPELINE + AUTO-AIM RETICLE & TRAJECTORY PREVIEW
// ============================================================
function drawPointAimOverlay() {
  if (state.paused || state.gameOver || state.collapsing) return;

  // Click impact pings
  ctx.save();
  for (let i = 0; i < state.clickPings.length; i++) {
    const pg = state.clickPings[i];
    const t = 1 - pg.life / pg.maxLife;
    const r = 8 + t * 24;
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(pg.x, pg.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  if (!state.pointerInside && !state.pointerHeld) return;

  const sol = solveAutoBallistic(state.pointerWorldX, state.pointerWorldY);
  const def = getTripleDef();
  const ln = getActiveLauncher();
  const sx = L.catapultX + 12;
  const sy = L.catapultY - 12;

  const dots = predictTrajectoryPoints(
    sx, sy,
    sol.vx * ln.speedMult,
    sol.vy * ln.speedMult,
    def.mass || 0.78,
    def.drag || 0.00024,
    getEffectiveWind(),
    getEffectiveGravity(),
    L.seaY + 24,
    L.worldW,
    24,
    0.048
  );

  ctx.save();
  // Subtle dotted auto-calculated trajectory arc up to target
  ctx.lineWidth = 1.5;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    if (d.x > sol.targetX + 14) break;
    const alpha = Math.max(0.18, 0.62 - i * 0.02);
    const dotR = Math.max(2.0, 3.6 - i * 0.07);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff9d6';
    ctx.strokeStyle = '#1d1a17';
    ctx.beginPath();
    ctx.arc(d.x, d.y, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crisp target landing crosshair at cursor
  const tx = sol.targetX;
  const ty = sol.targetY;
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#1d1a17';
  ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.arc(tx, ty, 13, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 2.0;
  ctx.beginPath(); ctx.arc(tx, ty, 13, 0, Math.PI * 2); ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(tx - 18, ty); ctx.lineTo(tx - 7, ty);
  ctx.moveTo(tx + 7, ty); ctx.lineTo(tx + 18, ty);
  ctx.moveTo(tx, ty - 18); ctx.lineTo(tx, ty - 7);
  ctx.moveTo(tx, ty + 7); ctx.lineTo(tx, ty + 18);
  ctx.stroke();

  ctx.fillStyle = '#ff5252';
  ctx.beginPath(); ctx.arc(tx, ty, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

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
  if (!state.collapsing) {
    drawCatapultAndDefender(ctx, L, state);
    drawBossTowerAuxCannons(ctx, L, state);
  }

  drawSeaFirepowerZones(ctx, L, state, getWaveY);
  drawSinkingShips(ctx, state, state.windX);
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;
    if (INF_EXTRA_ENEMIES[e.type]) {
      drawInfSpecialEntity(ctx, e, state.elapsed);
    } else {
      drawEnemyEntity(ctx, e, state.elapsed, state.windX);
    }
  }
  drawRollingStones(ctx, state);
  drawRagdolls(ctx, state);

  drawUnderwaterCutawayFront(ctx, L, state, getWaveY);

  drawProjectiles(ctx, state);
  drawSkillsAndFX(ctx, L, state);
  drawWeatherEffects(ctx, L, state);
  drawPointAimOverlay();

  if (state.lightningFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${state.lightningFlash * 0.45})`;
    ctx.fillRect(-160, -120, L.worldW + 320, L.worldH + 240);
  }

  ctx.restore();
}

// ============================================================
// HUD RENDERING (ONLY INFINITE SCATTER 3-STONE ORB)
// ============================================================
function renderInfiniteAmmoOrb() {
  const def = getTripleDef();
  dom.projectileDock.innerHTML = '';
  const btn = document.createElement('button');
  btn.className = 'ammo-orb active infinite-only';
  btn.title = `${def.name} Lv.${FIXED_TRIPLE_LEVEL} · 無限彈藥`;
  btn.innerHTML = `
    <span class="orb-clip">
      <span class="orb-ico">${ICONS[def.icon]}</span>
      <span class="orb-fill" style="height:0%"></span>
    </span>
    <span class="orb-badge">∞</span>
    <span class="orb-key">Lv.${FIXED_TRIPLE_LEVEL}</span>
  `;
  dom.projectileDock.appendChild(btn);
}

function updateHudDirty() {
  const tier = TOWER_TIERS[state.towerTier];
  if (hudCache.towerTier !== state.towerTier) {
    hudCache.towerTier = state.towerTier;
    dom.towerTierBadge.textContent = tier.name;
    dom.towerTierIcon.innerHTML = getTowerTierIcon(tier);
  }

  const caps = getInfiniteCaps();
  const enemyStr = `${state.enemies.length}/${caps.totalMax}`;
  if (hudCache.enemyStr !== enemyStr && dom.enemyCapText) {
    hudCache.enemyStr = enemyStr;
    dom.enemyCapText.textContent = enemyStr;
  }

  // Live 3-Stage Firepower Multiplier Badge (Boss Time: 3x Firepower + 2x Fire Rate!)
  const fp = state.firepowerMult || 1;
  const fpKey = `${fp}_${state.bossActive ? 1 : 0}`;
  if (hudCache.fpKey !== fpKey && dom.firepowerBadge) {
    hudCache.fpKey = fpKey;
    dom.firepowerBadge.textContent = state.bossActive ? `火力 ×${fp} · 2×速` : `火力 ×${fp}`;
    dom.firepowerBadge.classList.toggle('lv2', fp === 2);
    dom.firepowerBadge.classList.toggle('lv3', fp === 3);
  }

  // 2-Minute Boss Progress Bar / Aircraft Carrier Boss HP & Special Iron Cage
  if (dom.bossProgressBar) {
    if (state.bossActive) {
      const boss = state.bossEntityId ? state.enemyMap.get(state.bossEntityId) : null;
      if (hudCache.bossActive !== true) {
        hudCache.bossActive = true;
        dom.bossProgressBar.classList.add('boss-active');
        dom.bossShieldTrack.classList.remove('hidden');
      }
      if (boss && !boss.dead) {
        const hpPct = Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)));
        const shPct = Math.max(0, Math.min(100, Math.round((boss.shieldHp / Math.max(1, boss.maxShieldHp || 1)) * 100)));
        const retracted = !!boss.carrierShieldRetracted;
        const lbl = retracted ? '航空母艦 · 骨架罩收縮中（快集火！）' : 'BOSS · 海盜航空母艦（骨架罩展開）';
        if (hudCache.bossLbl !== lbl) { hudCache.bossLbl = lbl; dom.bossBarLabel.textContent = lbl; }
        const val = `${hpPct}%`;
        if (hudCache.bossVal !== val) { hudCache.bossVal = val; dom.bossBarValue.textContent = val; }
        if (hudCache.bossFill !== hpPct) { hudCache.bossFill = hpPct; dom.bossBarFill.style.width = `${hpPct}%`; }
        if (hudCache.bossShFill !== shPct) { hudCache.bossShFill = shPct; dom.bossShieldFill.style.width = `${shPct}%`; }
        dom.bossShieldTrack.classList.toggle('retracted', retracted);
      }
    } else {
      if (hudCache.bossActive !== false) {
        hudCache.bossActive = false;
        dom.bossProgressBar.classList.remove('boss-active');
        dom.bossShieldTrack.classList.add('hidden');
      }
      const rem = Math.max(0, BOSS_CYCLE_SEC - state.bossCycleElapsed);
      const pct = Math.min(100, Math.round((state.bossCycleElapsed / BOSS_CYCLE_SEC) * 100));
      const lbl = 'BOSS 進度 · 航空母艦（點擊召喚）';
      const val = formatTime(rem);
      if (hudCache.bossLbl !== lbl) { hudCache.bossLbl = lbl; dom.bossBarLabel.textContent = lbl; }
      if (hudCache.bossVal !== val) { hudCache.bossVal = val; dom.bossBarValue.textContent = val; }
      if (hudCache.bossFill !== pct) { hudCache.bossFill = pct; dom.bossBarFill.style.width = `${pct}%`; }
    }
  }

  if (hudCache.kills !== state.kills && dom.killText) {
    hudCache.kills = state.kills;
    dom.killText.textContent = String(state.kills);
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
  if (hudCache.showCombo !== showCombo) {
    hudCache.showCombo = showCombo;
    dom.comboBanner.classList.toggle('hidden', !showCombo);
  }
  if (showCombo) {
    const cTxt = `${state.combo} 連擊！`;
    if (hudCache.cTxt !== cTxt) { hudCache.cTxt = cTxt; dom.comboText.textContent = cTxt; }
    const cPct = Math.round((state.comboTimer / 5.5) * 100);
    if (hudCache.cPct !== cPct) { hudCache.cPct = cPct; dom.comboFill.style.width = `${cPct}%`; }
  }

  const showRush = state.rushTimer > 0;
  if (hudCache.showRush !== showRush) {
    hudCache.showRush = showRush;
    dom.rushBanner.classList.toggle('hidden', !showRush);
  }
  if (showRush) {
    const rPct = Math.round((state.rushTimer / state.rushMax) * 100);
    if (hudCache.rPct !== rPct) { hudCache.rPct = rPct; dom.rushFill.style.width = `${rPct}%`; }
  }
}

// ============================================================
// POINT-AND-CLICK INPUTS (ZERO DRAG SLINGSHOT!)
// ============================================================
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return;
  sound.init();
  if (state.paused || state.gameOver || state.collapsing) return;
  // Block multi-finger concurrent presses: only one active pointer at a time!
  if (state.activePointerId !== null) return;

  state.activePointerId = e.pointerId;
  const wp = screenToWorld(e.clientX, e.clientY);
  state.pointerWorldX = wp.x;
  state.pointerWorldY = wp.y;
  state.pointerInside = true;
  state.pointerHeld = true;

  // Strictly enforce fire cooldown so rapid tap/multi-touch cannot bypass fire rate!
  if (state.holdFireTimer <= 0) {
    state.holdFireTimer = getHoldFireInterval();
    fireAtPoint(wp.x, wp.y);
  }
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});

canvas.addEventListener('pointermove', (e) => {
  if (state.activePointerId !== null && e.pointerId !== state.activePointerId) return;
  const wp = screenToWorld(e.clientX, e.clientY);
  state.pointerWorldX = wp.x;
  state.pointerWorldY = wp.y;
  state.pointerInside = true;
});

canvas.addEventListener('pointerup', (e) => {
  if (state.activePointerId === e.pointerId) {
    state.activePointerId = null;
    state.pointerHeld = false;
  }
});

canvas.addEventListener('pointercancel', (e) => {
  if (state.activePointerId === e.pointerId) {
    state.activePointerId = null;
    state.pointerHeld = false;
  }
});

canvas.addEventListener('pointerleave', (e) => {
  if (state.activePointerId === null || state.activePointerId === e.pointerId) {
    state.pointerInside = false;
    state.pointerHeld = false;
    state.activePointerId = null;
  }
});

canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (state.paused) togglePause();
    return;
  }
  if (state.gameOver) return;
  const k = e.key.toLowerCase();
  if (k === 'p') togglePause();
  else if (k === 'm') toggleSound();
  else if (k === 'f') toggleSpeed();
});

function togglePause() {
  if (state.gameOver) return;
  state.paused = !state.paused;
  state.pointerHeld = false;
  state.activePointerId = null;
  dom.pauseModal.classList.toggle('hidden', !state.paused);
  dom.pauseBtn.querySelector('.ico').innerHTML = state.paused ? ICONS.play : ICONS.pause;
}
function toggleSpeed() {
  state.gameSpeed = state.gameSpeed === 1 ? 2 : state.gameSpeed === 2 ? 3 : 1;
  updateHudDirty();
}
function toggleSound() {
  const muted = sound.toggleMute();
  dom.soundBtn.querySelector('.ico').innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
}
function restartGame() {
  Object.keys(hudCache).forEach((k) => delete hudCache[k]);
  state = createInitialState();
  dom.pauseModal.classList.add('hidden');
  dom.gameOverModal.classList.add('hidden');
  dom.controlHint.classList.remove('fade-out');
  dom.pauseBtn.querySelector('.ico').innerHTML = ICONS.pause;
  renderInfiniteAmmoOrb();
  // Seed initial wave immediately for instant action!
  for (let i = 0; i < 4; i++) {
    spawnEnemy(null, L.worldW + 40 + i * 85);
  }
  updateHudDirty();
}

dom.pauseBtn.addEventListener('click', togglePause);
dom.resumeBtn.addEventListener('click', togglePause);
dom.pauseRestartBtn.addEventListener('click', restartGame);
dom.restartBtn.addEventListener('click', restartGame);
dom.soundBtn.addEventListener('click', toggleSound);
dom.speedBtn.addEventListener('click', toggleSpeed);
if (dom.bossProgressBar) {
  dom.bossProgressBar.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  dom.bossProgressBar.addEventListener('click', (e) => {
    e.stopPropagation();
    sound.init();
    enterBossTime();
  });
}

// ============================================================
// BOOTSTRAP & MAIN LOOP
// ============================================================
hydrateStaticIcons();
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

restartGame();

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
    console.error('[THROW infinite-3-stone] recovered frame error:', err);
  }
}
requestAnimationFrame(loop);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state && !state.gameOver && !state.collapsing) {
    if (!state.paused) togglePause();
  }
});
