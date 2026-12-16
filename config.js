// ============================================================
// THROW v4.0 — Balanced Progression, Entities & World Config
// ============================================================

export const GRAVITY = 820;
export const API_BASE =
  typeof location !== 'undefined' && location.hostname === 'throw.wusper.com'
    ? ''
    : 'https://throw.wusper.com';
export const SAVE_KEY = 'throw_autosave_v4';

// ============================================================
// REASONABLE INFLATION & DIFFICULTY SCALING CURVES
// ============================================================
// Smooth polynomial + gentle exponential curve so Day 1..50+ stays
// tense, readable, and rewarding without impossible brick walls.

export function getEnemyHpScale(day) {
  const d = Math.max(0, day - 1);
  return (1 + 0.22 * d + 0.016 * d * d) * Math.pow(1.042, d);
}

export function getEnemyDmgScale(day) {
  const d = Math.max(0, day - 1);
  return (1 + 0.17 * d + 0.009 * d * d) * Math.pow(1.032, d);
}

export function getBountyScale(day) {
  const d = Math.max(0, day - 1);
  return (1 + 0.24 * d + 0.015 * d * d) * Math.pow(1.038, d);
}

export function getDayDuration(day) {
  // Day 1 is 26s, gradually up to 44s so later waves feel substantial
  return Math.min(44, 26 + (day - 1) * 1.4);
}

export function getDayKillTarget(day) {
  // Number of enemies to defeat (or survive time) to advance Day
  return Math.min(28, 5 + Math.floor(day * 1.55));
}

// Dynamic Enemy Population Cap (strictly enforced for clarity + 60fps!)
export function getEnemyCaps(day, isPortrait) {
  const totalMax = isPortrait
    ? Math.min(9, 4 + Math.floor(day * 0.45))
    : Math.min(13, 5 + Math.floor(day * 0.55));
  const airMax = isPortrait
    ? Math.min(3, 1 + Math.floor(day / 3))
    : Math.min(5, 1 + Math.floor(day / 2.5));
  const seaMax = Math.max(2, totalMax - Math.min(2, Math.floor(airMax * 0.5)));
  const bossMax = day >= 15 ? 2 : 1;
  return { totalMax, airMax, seaMax, bossMax };
}

// Player multiplicative damage scaling (matches enemy HP inflation!)
export function getForgePowerMult(powerLv) {
  return Math.pow(1.135, Math.max(0, powerLv || 0));
}

export function getForgeReloadMult(reloadLv) {
  // Smooth hyperbolic reduction: never hits a wasted cap!
  return 1 / (1 + Math.max(0, reloadLv || 0) * 0.12);
}

export function getForgeGreedMult(greedLv) {
  return 1 + Math.max(0, greedLv || 0) * 0.18;
}

export function getForgePlatingMult(platingLv) {
  // Effective HP +14% per level, smooth asymptotic reduction
  return 1 / (1 + Math.max(0, platingLv || 0) * 0.14);
}

export function getMagnetGoldMult(magnetLv) {
  // Fixed v3 bug where lv >= 4 dropped back to 1.0x!
  return 1 + Math.max(0, magnetLv || 0) * 0.14;
}

export function getProjectileLevelMult(level) {
  const l = Math.max(0, (level || 1) - 1);
  return (1 + l * 0.26) * Math.pow(1.06, l);
}

export function getProjectileUpgradeCost(def, level) {
  return Math.round(def.upgradeBase * Math.pow(1.42, Math.max(0, level - 1)));
}

export function getAddonUpgradeCost(def, lv) {
  return Math.round(def.baseCost * Math.pow(1.48, Math.max(0, lv)));
}

export function getForgeUpgradeCost(def, lv) {
  return Math.round(def.baseCost * Math.pow(1.44, Math.max(0, lv)));
}

export function getSkillCost(def, day) {
  const d = Math.max(0, (day || 1) - 1);
  return Math.round(def.cost * (1 + d * 0.11));
}

// ============================================================
// TOWER TIERS (15 Tiers — Warm Cartoon Medieval to Royal Bastion)
// ============================================================
export const TOWER_TIERS = [
  {
    id: 0, name: '原木哨塔', maxHp: 180, armor: 2, cost: 0,
    style: 'wood', primary: '#c78c46', secondary: '#9f682b', trim: '#6f4219', debris: '#b87d3b',
    desc: '溫潤原木搭建的海岸哨塔，設有基礎木門與防禦木刺。',
  },
  {
    id: 1, name: '加固橡木塔', maxHp: 230, armor: 3, cost: 95,
    style: 'wood_reinforced', primary: '#b57b3a', secondary: '#895623', trim: '#525a66', debris: '#a87032',
    desc: '厚實橡木樑柱配鍛鐵包角，顯著減少砲彈凹痕。',
  },
  {
    id: 2, name: '石基木堡', maxHp: 350, armor: 6, cost: 185,
    style: 'hybrid', primary: '#ba8342', secondary: '#8c949e', trim: '#67707a', debris: '#9aa2ac',
    desc: '下層厚石基座搭配上層木造箭樓，攻守兼備。',
  },
  {
    id: 3, name: '花崗岩箭塔', maxHp: 520, armor: 10, cost: 310,
    style: 'stone', primary: '#9aa4b0', secondary: '#77818d', trim: '#555e68', debris: '#96a0ac',
    desc: '整塊切石砌築的經典城堡高塔，耐火且結構堅固。',
  },
  {
    id: 4, name: '紅磚城塞', maxHp: 750, armor: 15, cost: 480,
    style: 'brick', primary: '#b85c48', secondary: '#8e4032', trim: '#c7b89e', debris: '#b55b46',
    desc: '窯燒紅磚與石砌垛口，抵禦連綿海盜重砲。',
  },
  {
    id: 5, name: '鐵甲哨堡', maxHp: 1080, armor: 22, cost: 720,
    style: 'iron', primary: '#6f7c8a', secondary: '#515c68', trim: '#39414a', debris: '#7d8a98',
    desc: '鉚接厚熟鐵甲板覆蓋外牆，有效偏折箭矢與輕砲。',
  },
  {
    id: 6, name: '重木鋼架塔', maxHp: 1520, armor: 31, cost: 1060,
    style: 'truss', primary: '#7e8892', secondary: '#8e6237', trim: '#3e4752', debris: '#8c96a0',
    desc: '外部鋼鐵桁架環抱厚實城牆，分散高爆衝擊。',
  },
  {
    id: 7, name: '海防石砲壘', maxHp: 2150, armor: 42, cost: 1520,
    style: 'bastion', primary: '#8e98a2', secondary: '#68737e', trim: '#b48a48', debris: '#9aa4ae',
    desc: '寬闊海防要塞與黃銅裝飾，屹立於重型艦隊齊射。',
  },
  {
    id: 8, name: '精鋼海防塔', maxHp: 3000, armor: 56, cost: 2180,
    style: 'steel', primary: '#5c6c7c', secondary: '#3f4d5b', trim: '#9db0c4', debris: '#6d7e90',
    desc: '精煉海軍艦鋼裝甲牆體，砲彈難以鑿穿。',
  },
  {
    id: 9, name: '皇家白石塔', maxHp: 4200, armor: 74, cost: 3100,
    style: 'royal', primary: '#d8d2c3', secondary: '#b5ad9c', trim: '#d4a137', debris: '#d4cec0',
    desc: '鑲金白大理石王國要塞，威懾四海海盜艦隊。',
  },
  {
    id: 10, name: '黑鐵巨堡', maxHp: 5850, armor: 96, cost: 4400,
    style: 'obsidian_iron', primary: '#48505a', secondary: '#323840', trim: '#c78c38', debris: '#5a636e',
    desc: '鑄造黑鐵與銅鉚強化結構，專抗鐵甲旗艦齊射。',
  },
  {
    id: 11, name: '緋紅帝國堡', maxHp: 8100, armor: 124, cost: 6200,
    style: 'imperial', primary: '#963c38', secondary: '#6d2724', trim: '#e0b44c', debris: '#a84844',
    desc: '帝國禁衛軍紅金裝甲要塞，極致抗爆與防護。',
  },
  {
    id: 12, name: '秘銀壁壘', maxHp: 11200, armor: 160, cost: 8700,
    style: 'mithril', primary: '#789bb0', secondary: '#527387', trim: '#c6ecf7', debris: '#8fb4c9',
    desc: '閃耀銀藍光澤的秘銀合金堡壘，削弱一切重砲動能。',
  },
  {
    id: 13, name: '黑曜石神殿塔', maxHp: 15500, armor: 205, cost: 12200,
    style: 'obsidian', primary: '#373b46', secondary: '#242730', trim: '#e6a540', debris: '#4a505e',
    desc: '火山黑曜石與赤金鑄造的巨型海崖神碑。',
  },
  {
    id: 14, name: '黃金傳奇要塞', maxHp: 21500, armor: 260, cost: 17000,
    style: 'legendary', primary: '#d8a63c', secondary: '#a8781e', trim: '#fff1b8', debris: '#e8bd5a',
    desc: '傳說級黃金白石要塞，無盡海盜狂潮無法撼動的終極防線。',
  },
];

// ============================================================
// LAUNCHERS (6 Tactile Siege Machines matching Cartoon Style)
// ============================================================
export const LAUNCHER_DEFS = [
  {
    id: 'catapult', name: '木製投石機', icon: 'launcher_catapult', cost: 0,
    dmgMult: 1.0, speedMult: 1.0, gravMult: 1.0, windMult: 1.0, extraShots: 0,
    desc: '經典原木滾輪投石機，操作靈敏、拋物線手感最純粹。',
  },
  {
    id: 'trebuchet', name: '配重巨型投石機', icon: 'launcher_trebuchet', cost: 260,
    dmgMult: 1.34, speedMult: 1.12, gravMult: 0.94, windMult: 0.82, extraShots: 0,
    desc: '巨石配重槓桿大幅增強動能，傷害 +34%、彈道更穩健。',
  },
  {
    id: 'twin', name: '雙臂連拋機', icon: 'launcher_twin', cost: 580,
    dmgMult: 1.12, speedMult: 1.06, gravMult: 0.94, windMult: 0.85, extraShots: 1,
    desc: '雙拋臂同步開火，每次發射額外拋出 1 發副彈！',
  },
  {
    id: 'cannon', name: '青銅岸防巨砲', icon: 'launcher_cannon', cost: 1050,
    dmgMult: 1.54, speedMult: 1.24, gravMult: 0.72, windMult: 0.45, extraShots: 0,
    desc: '鑄銅海軍重砲，彈道低伸高速、大幅減少側風干擾。',
  },
  {
    id: 'heavyballista', name: '重型精鋼弩砲', icon: 'launcher_railgun', cost: 1850,
    dmgMult: 1.88, speedMult: 1.38, gravMult: 0.54, windMult: 0.14, extraShots: 0,
    desc: '超高張力精鋼絞盤巨弩，近直線超高速貫穿，幾乎無視強風。',
  },
  {
    id: 'tricannon', name: '三聯皇家艦砲', icon: 'launcher_tricannon', cost: 3200,
    dmgMult: 1.62, speedMult: 1.28, gravMult: 0.68, windMult: 0.3, extraShots: 2,
    desc: '三門鑄銅巨砲齊鳴，單次開火同時轟出 3 發主彈藥！',
  },
];

// ============================================================
// CASTLE 3-SECTION STRUCTURAL ARCHITECTURE & MATERIAL METADATA
// ============================================================
export const CASTLE_SECTIONS = [
  { id: 'base', name: '地基城門', yStart: 0.66, yEnd: 1.0, hpShare: 0.38, armorMult: 1.25, loadBearing: true },
  { id: 'mid', name: '中段城牆', yStart: 0.30, yEnd: 0.66, hpShare: 0.34, armorMult: 1.0, loadBearing: true },
  { id: 'parapet', name: '頂層堞口', yStart: 0.0, yEnd: 0.30, hpShare: 0.28, armorMult: 0.85, loadBearing: false },
];

export function getTowerFireResist(tierId) {
  if (tierId === 0) return 0.0;   // Wood burns easily
  if (tierId === 1) return 0.15;  // Reinforced oak
  if (tierId === 2) return 0.35;  // Hybrid stone base
  if (tierId <= 4) return 0.65;   // Granite / Brick
  return Math.min(0.88, 0.72 + (tierId - 5) * 0.02); // Iron / Steel / Royal
}

// ============================================================
// PROJECTILES (8 Tactical Ammo Types with Real Physics Specs!)
// ============================================================
export const PROJECTILE_DEFS = [
  {
    id: 'stone', name: '巨石', short: '巨石', icon: 'proj_stone', key: '1',
    unlockCost: 0, upgradeBase: 75, reload: 0.55, maxCharges: 2,
    damage: 28, radius: 11, infinite: true,
    mass: 1.25, drag: 0.00018, restitution: 0.44, dmgType: 'blunt', armorPen: 0.12, canSkip: true,
    desc: '無限重質巨石。依撞擊動能與入射角觸發破甲重擊、斜角反彈滾壓甲板或水面打水漂。',
  },
  {
    id: 'triple', name: '散射三石', short: '三石', icon: 'proj_triple', key: '2',
    unlockCost: 95, upgradeBase: 115, reload: 0.95, maxCharges: 2,
    damage: 19, radius: 8.5,
    mass: 0.78, drag: 0.00024, restitution: 0.52, dmgType: 'blunt', armorPen: 0.08, canSkip: true,
    desc: '單次拋出 3 顆輕盈散射石塊，高彈跳性，專克高空熱氣球與甲板船員。',
  },
  {
    id: 'bomb', name: '黑火藥炸彈', short: '炸彈', icon: 'proj_bomb', key: '3',
    unlockCost: 180, upgradeBase: 145, reload: 1.35, maxCharges: 2,
    damage: 64, aoe: 122, radius: 13,
    mass: 1.45, drag: 0.00022, restitution: 0.15, dmgType: 'explosive', armorPen: 0.72, canSkip: false,
    desc: '重型黑火藥炸彈，命中引爆強大衝擊波、破甲震飛敵艦並可打斷周圍敵軍蓄力。',
  },
  {
    id: 'spike', name: '破甲鐵刺球', short: '刺球', icon: 'proj_spike', key: '4',
    unlockCost: 250, upgradeBase: 170, reload: 1.1, maxCharges: 2,
    damage: 50, pierce: 3, radius: 12.5,
    mass: 1.85, drag: 0.00012, restitution: 0.12, dmgType: 'pierce', armorPen: 0.92, canSkip: false,
    desc: '超高動能鑄鐵釘球，無視絕大多數護甲並粉碎鐵盾罩，極易貫穿船底引發進水斷裂。',
  },
  {
    id: 'fire', name: '希臘烈焰罐', short: '火罐', icon: 'proj_fire', key: '5',
    unlockCost: 330, upgradeBase: 195, reload: 1.25, maxCharges: 2,
    damage: 42, aoe: 102, burnDps: 20, burnDur: 5.0, radius: 12,
    mass: 1.0, drag: 0.00026, restitution: 0.05, dmgType: 'fire', armorPen: 0.45, canSkip: false,
    desc: '烈焰燃燒陶罐，對木造船體、船帆與熱氣球造成 1.6×–2.0× 劇烈燃燒與引爆火藥桶效果。',
  },
  {
    id: 'chain', name: '雙球鎖鏈彈', short: '鎖鏈', icon: 'proj_chain', key: '6',
    unlockCost: 420, upgradeBase: 225, reload: 1.2, maxCharges: 2,
    damage: 40, pierce: 4, radius: 22,
    mass: 1.5, drag: 0.00028, restitution: 0.2, dmgType: 'slash', armorPen: 0.35, canSkip: false,
    desc: '旋轉雙鐵球鎖鏈，對帆布船帆與麻布氣球造成 2.2× 撕裂傷害並橫掃甲板海盜。',
  },
  {
    id: 'cluster', name: '分裂母子彈', short: '集束', icon: 'proj_cluster', key: '7',
    unlockCost: 520, upgradeBase: 260, reload: 1.55, maxCharges: 2,
    damage: 36, aoe: 80, radius: 13.5,
    mass: 1.4, drag: 0.00022, restitution: 0.1, dmgType: 'explosive', armorPen: 0.65, canSkip: false,
    desc: '越過彈道頂點下落時分裂為 5 顆高爆子彈，覆蓋整片海灣艦隊。',
  },
  {
    id: 'frost', name: '寒冰晶石', short: '冰石', icon: 'proj_frost', key: '8',
    unlockCost: 620, upgradeBase: 290, reload: 1.45, maxCharges: 2,
    damage: 44, aoe: 126, freezeDur: 4.6, radius: 13,
    mass: 1.35, drag: 0.0002, restitution: 0.25, dmgType: 'frost', armorPen: 0.5, canSkip: false,
    desc: '極寒晶石，命中冰封範圍敵艦與飛艇 4.6 秒並立刻打斷所有蓄力與搶修。',
  },
];

// ============================================================
// ENEMY PROJECTILE DAMAGE PROFILES (Distinct Castle Interactions!)
// ============================================================
export const ENEMY_PROJ_PROFILES = {
  arrow: {
    dmgType: 'pierce', mass: 0.22, drag: 0.00032, gravity: 340, radius: 5,
    craterScale: 0.08, shockSpread: 0.0, woodMult: 1.0, stoneMult: 0.48,
    burnDur: 0, burnDps: 0, staggerSec: 0.35, targetPref: 'parapet',
  },
  cannonball: {
    dmgType: 'blunt', mass: 1.35, drag: 0.00016, gravity: 520, radius: 8,
    craterScale: 1.15, shockSpread: 0.12, woodMult: 1.1, stoneMult: 0.95,
    burnDur: 0, burnDps: 0, staggerSec: 0.0, targetPref: 'weakest',
  },
  boulder: {
    dmgType: 'blunt', mass: 2.1, drag: 0.00014, gravity: 560, radius: 10,
    craterScale: 1.45, shockSpread: 0.32, woodMult: 1.2, stoneMult: 1.15,
    burnDur: 0, burnDps: 0, staggerSec: 0.25, targetPref: 'parapet',
  },
  firebomb: {
    dmgType: 'fire', mass: 1.2, drag: 0.00022, gravity: 640, radius: 9,
    craterScale: 0.65, shockSpread: 0.18, woodMult: 1.45, stoneMult: 0.72,
    burnDur: 5.5, burnDps: 0.32, staggerSec: 0.0, targetPref: 'mid',
  },
  airbomb: {
    dmgType: 'explosive', mass: 1.5, drag: 0.00024, gravity: 470, radius: 9.5,
    craterScale: 1.35, shockSpread: 0.36, woodMult: 1.25, stoneMult: 1.0,
    burnDur: 2.5, burnDps: 0.18, staggerSec: 0.3, targetPref: 'parapet',
  },
  ram: {
    dmgType: 'explosive', mass: 3.5, drag: 0, gravity: 0, radius: 24,
    craterScale: 1.8, shockSpread: 0.35, woodMult: 1.35, stoneMult: 1.0,
    burnDur: 4.5, burnDps: 0.28, staggerSec: 0.0, targetPref: 'base',
  },
};

// ============================================================
// SKILLS (8 Active Battlefield Abilities)
// ============================================================
export const SKILL_DEFS = [
  {
    id: 'repair', name: '緊急修繕', short: '修塔', icon: 'skill_repair',
    cost: 65, cooldown: 5, targeted: false,
    desc: '優先修補最受創城牆段、撲滅城火、填補砲坑並校正塔身傾斜（恢復 38% 總結構）。',
  },
  {
    id: 'arrows', name: '箭雨齊射', short: '箭雨', icon: 'skill_arrows',
    cost: 90, cooldown: 6, targeted: true, targetType: 'air',
    desc: '指定區域傾瀉 26 支羽箭，精準清空甲板海盜與刺穿氣球。',
  },
  {
    id: 'shield', name: '聖光護盾', short: '護盾', icon: 'skill_shield',
    cost: 110, cooldown: 9, targeted: false,
    desc: '展開 5.5 秒無敵防護罩，真實物理彈開一切砲火、箭矢與撞擊。',
  },
  {
    id: 'meteor', name: '烈焰火雨', short: '火雨', icon: 'skill_meteor',
    cost: 145, cooldown: 8, targeted: true, targetType: 'air',
    desc: '召喚 7 顆燃燒隕石轟擊目標海域並引燃敵艦。',
  },
  {
    id: 'mine', name: '漂浮水雷', short: '水雷', icon: 'skill_mine',
    cost: 75, cooldown: 2.5, targeted: true, targetType: 'sea',
    desc: '於海面投放刺球水雷，敵船觸碰立即自船底炸裂引發劇烈進水。',
  },
  {
    id: 'wave', name: '海嘯巨浪', short: '巨浪', icon: 'skill_wave',
    cost: 135, cooldown: 10, targeted: false,
    desc: '自崖岸掀起滔天碧浪向右橫掃，強力衝退敵艦、打斷蓄力並清空砲彈。',
  },
  {
    id: 'lightning', name: '天譴落雷', short: '落雷', icon: 'skill_lightning',
    cost: 125, cooldown: 6, targeted: true, targetType: 'air',
    desc: '對指定座標劈下巨雷，直接粉碎裝甲與鐵盾（暴風雨傷害 +50%）。',
  },
  {
    id: 'slowmo', name: '時光沙漏', short: '緩速', icon: 'skill_slowmo',
    cost: 140, cooldown: 12, targeted: false,
    desc: '6 秒內所有海盜船、氣球與飛來砲彈動作減緩至 30%，從容反擊。',
  },
];

// ============================================================
// TOWER ADDONS (6 Visual Automated Fortress Upgrades)
// ============================================================
export const ADDON_DEFS = [
  {
    id: 'ballista', name: '塔樓連弩手', icon: 'addon_ballista',
    baseCost: 140, maxLv: 15,
    desc: '於塔身窗口架設自動連弩，持續點殺逼近的海盜船員與快艇（隨鍛造威力成長）。',
  },
  {
    id: 'aa', name: '防空哨砲', icon: 'addon_aa',
    baseCost: 175, maxLv: 15,
    desc: '自動攔截來襲砲彈與箭矢，並優先射穿天空中的海盜熱氣球。',
  },
  {
    id: 'magnet', name: '聚寶風鈴', icon: 'addon_magnet',
    baseCost: 120, maxLv: 10,
    desc: '快速吸取戰場掉落金幣，每級永久提升 +14% 金幣收穫倍率。',
  },
  {
    id: 'repairbot', name: '駐塔木匠隊', icon: 'addon_repairbot',
    baseCost: 165, maxLv: 15,
    desc: '持續搶修受創最重城牆段、協助撲滅城火並穩定高塔重心。',
  },
  {
    id: 'mortar', name: '崖岸迫擊砲', icon: 'addon_mortar',
    baseCost: 230, maxLv: 15,
    desc: '架設於塔身中段的青銅迫擊砲，定時朝敵艦拋射高爆砲彈。',
  },
  {
    id: 'stabilizer', name: '風向儀校準', icon: 'addon_stabilizer',
    baseCost: 145, maxLv: 8,
    desc: '每級抵消 12.5% 側風對投石的干擾，滿級（Lv.8）完全無視強風。',
  },
];

// ============================================================
// FORGE PASSIVE UPGRADES (4 Bounded, High-Impact Core Passives)
// ============================================================
export const FORGE_DEFS = [
  {
    id: 'power', name: '重型絞盤', icon: 'forge_power',
    baseCost: 110, maxLv: 40,
    desc: '大幅增強投石扭力，每級複利提升 +13.5% 全部投擲與掛件威力。',
  },
  {
    id: 'reload', name: '快速裝填軸', icon: 'forge_reload',
    baseCost: 130, maxLv: 20,
    desc: '優化拋射裝填機構，每級穩定提升 +12% 裝填速度，無浪費上限。',
  },
  {
    id: 'greed', name: '海盜懸賞令', icon: 'forge_greed',
    baseCost: 125, maxLv: 25,
    desc: '擊倒海盜與擊沉敵艦的懸賞金幣每級提升 +18%。',
  },
  {
    id: 'plating', name: '厚重防砲板', icon: 'forge_plating',
    baseCost: 145, maxLv: 25,
    desc: '強化三段城牆抗震吸能，每級令高塔有效耐久提升 +14% 並減少凹陷傾角。',
  },
];

// ============================================================
// DAYTIME COASTAL WEATHER STATES (Rich Cartoon Palette!)
// ============================================================
export const WEATHER_STATES = [
  {
    id: 'clear', name: '晴空', icon: 'weather_clear',
    wind: 0, waveAmp: 3.6, rain: 0, mist: 0,
    skyTop: '#58c3f2', skyMid: '#98def9', skyBot: '#d6f4fd',
    cloudColor: 'rgba(255,255,255,0.92)', tint: 'rgba(0,0,0,0)',
  },
  {
    id: 'mist', name: '晨霧', icon: 'weather_mist',
    wind: -34, waveAmp: 5.0, rain: 0, mist: 0.36,
    skyTop: '#7eb7ce', skyMid: '#b7dae6', skyBot: '#e3f1f5',
    cloudColor: 'rgba(245,252,255,0.85)', tint: 'rgba(220,242,248,0.12)',
  },
  {
    id: 'wind', name: '海風', icon: 'weather_wind',
    wind: -98, waveAmp: 7.4, rain: 0, mist: 0.08,
    skyTop: '#4da7d9', skyMid: '#86c8e8', skyBot: '#c7e7f5',
    cloudColor: 'rgba(242,248,252,0.9)', tint: 'rgba(25,75,110,0.05)',
  },
  {
    id: 'storm', name: '驟雨', icon: 'weather_storm',
    wind: -130, waveAmp: 11.2, rain: 1.0, mist: 0.22,
    skyTop: '#3e5e78', skyMid: '#5c819c', skyBot: '#8db0c4',
    cloudColor: 'rgba(180,198,214,0.88)', tint: 'rgba(20,45,68,0.18)',
  },
];

// ============================================================
// REDESIGNED PIRATE ENEMY ROSTER (Mass, Role Range Bands, Multi-Part)
// ============================================================
export const ENEMY_TYPES = {
  skiff: {
    name: '海盜輕帆舟', minDay: 1, weight: 3.2, rangeBand: 'mid', mass: 1.0,
    hp: 34, armor: 0, speed: 68, damage: 9, attackCd: 3.8,
    width: 82, height: 24, bounty: 16, air: false, wood: true,
    hasSail: true, sailHp: 18,
    crewSlots: [
      { ox: 10, oy: -22, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.5 },
    ],
    weapons: [],
  },

  gunboat: {
    name: '海盜砲艇', minDay: 1, weight: 2.9, rangeBand: 'mid', mass: 1.5,
    hp: 58, armor: 1, speed: 52, damage: 13, attackCd: 4.2,
    width: 104, height: 28, bounty: 26, air: false, wood: true,
    hasSail: true, sailHp: 26,
    crewSlots: [
      { ox: -12, oy: -22, role: 'gunner', bandana: '#9c27b0', weaponIdx: 0 },
      { ox: 34, oy: -34, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.7 },
    ],
    weapons: [
      { type: 'cannon', ox: -30, oy: -22, hp: 32, cd: 4.6, projType: 'cannonball', dmgMult: 1.0 },
    ],
  },

  balloon: {
    name: '海盜熱氣球艇', minDay: 2, weight: 2.4, rangeBand: 'skyMid', mass: 1.1,
    hp: 62, armor: 0, speed: 46, damage: 14, attackCd: 4.0,
    width: 108, height: 92, bounty: 38, air: true, wood: true,
    hasBalloon: true, balloonHp: 28, balloonOy: -46, balloonRx: 44, balloonRy: 26,
    crewSlots: [
      { ox: 2, oy: 4, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.5, weaponIdx: 0 },
    ],
    weapons: [
      { type: 'cannon', ox: -38, oy: 12, hp: 30, cd: 4.9, projType: 'cannonball', dmgMult: 1.05 },
    ],
  },

  fireship: {
    name: '烈焰火藥舟', minDay: 2, weight: 1.7, rangeBand: 'rush', mass: 1.1,
    hp: 30, armor: 0, speed: 92, damage: 34, attackCd: 99,
    width: 84, height: 24, bounty: 30, air: false, wood: true,
    kamikaze: true, explosive: true, kegOx: -10, kegOy: -24,
    crewSlots: [
      { ox: 18, oy: -22, role: 'bomber', bandana: '#ff9800', projType: null },
    ],
    weapons: [],
  },

  catapultShip: {
    name: '海盜投石船', minDay: 3, weight: 2.0, rangeBand: 'back', mass: 2.3,
    hp: 96, armor: 3, speed: 38, damage: 20, attackCd: 4.8,
    width: 122, height: 32, bounty: 48, air: false, wood: true,
    hasSail: false,
    crewSlots: [
      { ox: 26, oy: -32, role: 'catapultOp', bandana: '#fdd835', weaponIdx: 0 },
      { ox: -34, oy: -30, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 4.3 },
    ],
    weapons: [
      { type: 'catapult', ox: -4, oy: -30, hp: 46, cd: 5.0, projType: 'boulder', dmgMult: 1.15 },
    ],
  },

  bomberBalloon: {
    name: '轟炸飛艇', minDay: 3, weight: 1.7, rangeBand: 'skyPass', mass: 1.4,
    hp: 84, armor: 1, speed: 58, damage: 19, attackCd: 4.2,
    width: 124, height: 84, bounty: 54, air: true, wood: true,
    hasBalloon: true, balloonHp: 38, balloonOy: -36, balloonRx: 56, balloonRy: 24,
    bomberRun: true,
    crewSlots: [
      { ox: -6, oy: 12, role: 'bomber', bandana: '#1e88e5', weaponIdx: 0 },
    ],
    weapons: [
      { type: 'bombBay', ox: -16, oy: 18, hp: 38, cd: 3.6, projType: 'airbomb', dmgMult: 1.1 },
    ],
  },

  shieldGalley: {
    name: '鐵盾裝甲艦', minDay: 4, weight: 1.8, rangeBand: 'front', mass: 2.8,
    hp: 128, armor: 7, speed: 42, damage: 17, attackCd: 4.4,
    width: 120, height: 34, bounty: 58, air: false, wood: false,
    hasShield: true, shieldHp: 64,
    crewSlots: [
      { ox: -12, oy: -32, role: 'gunner', bandana: '#9c27b0', weaponIdx: 0 },
      { ox: 28, oy: -34, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 4.0 },
    ],
    weapons: [
      { type: 'cannon', ox: -36, oy: -32, hp: 52, cd: 4.5, projType: 'cannonball', dmgMult: 1.05 },
    ],
  },

  mortarGalleon: {
    name: '雙層重砲艦', minDay: 4, weight: 1.8, rangeBand: 'back', mass: 3.0,
    hp: 138, armor: 4, speed: 35, damage: 18, attackCd: 4.5,
    width: 132, height: 38, bounty: 66, air: false, wood: true,
    hasSail: true, sailHp: 42,
    crewSlots: [
      { ox: -22, oy: -36, role: 'gunner', bandana: '#9c27b0', weaponIdx: 0 },
      { ox: 34, oy: -46, role: 'gunner', bandana: '#9c27b0', weaponIdx: 1 },
      { ox: 2, oy: -94, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.6 },
    ],
    weapons: [
      { type: 'cannon', ox: -44, oy: -36, hp: 46, cd: 4.6, projType: 'cannonball', dmgMult: 0.9 },
      { type: 'cannon', ox: 18, oy: -46, hp: 46, cd: 5.2, projType: 'cannonball', dmgMult: 0.9 },
    ],
  },

  repairBarge: {
    name: '海盜修理工匠船', minDay: 5, weight: 1.3, rangeBand: 'support', mass: 1.9,
    hp: 105, armor: 3, speed: 48, damage: 12, attackCd: 5.0,
    width: 112, height: 32, bounty: 64, air: false, wood: true,
    healer: true, healCd: 4.4,
    crewSlots: [
      { ox: -6, oy: -30, role: 'mechanic', bandana: '#fdd835', projType: null },
      { ox: 28, oy: -32, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 4.2 },
    ],
    weapons: [],
  },

  carrier: {
    name: '海盜登陸母艦', minDay: 6, weight: 1.2, rangeBand: 'back', mass: 3.8,
    hp: 185, armor: 6, speed: 30, damage: 17, attackCd: 4.8,
    width: 150, height: 40, bounty: 88, air: false, wood: true,
    carrier: true,
    crewSlots: [
      { ox: -40, oy: -42, role: 'gunner', bandana: '#9c27b0', weaponIdx: 0 },
      { ox: 42, oy: -46, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.9 },
    ],
    weapons: [
      { type: 'cannon', ox: -58, oy: -42, hp: 56, cd: 4.8, projType: 'cannonball', dmgMult: 1.0 },
    ],
  },

  ironclad: {
    name: '蒸汽鐵甲迫擊艦', minDay: 7, weight: 1.35, rangeBand: 'back', mass: 4.2,
    hp: 215, armor: 11, speed: 34, damage: 24, attackCd: 4.9,
    width: 140, height: 38, bounty: 98, air: false, wood: false,
    hasShield: true, shieldHp: 85,
    crewSlots: [
      { ox: -16, oy: -42, role: 'gunner', bandana: '#ff7043', weaponIdx: 0 },
      { ox: 30, oy: -44, role: 'gunner', bandana: '#9c27b0', weaponIdx: 1 },
    ],
    weapons: [
      { type: 'mortar', ox: -36, oy: -42, hp: 62, cd: 5.1, projType: 'firebomb', dmgMult: 1.15 },
      { type: 'cannon', ox: 12, oy: -44, hp: 58, cd: 4.7, projType: 'cannonball', dmgMult: 0.9 },
    ],
  },

  miniRaider: {
    name: '海盜突擊小艇', minDay: 999, weight: 0, rangeBand: 'front', mass: 0.75,
    hp: 26, armor: 0, speed: 78, damage: 9, attackCd: 4.0,
    width: 64, height: 20, bounty: 14, air: false, wood: true,
    crewSlots: [
      { ox: 6, oy: -18, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.6 },
    ],
    weapons: [],
  },

  dreadnought: {
    name: '黑鬍子海盜旗艦', minDay: 5, weight: 0, boss: true, rangeBand: 'back', mass: 6.5,
    hp: 360, armor: 10, speed: 24, damage: 24, attackCd: 4.2,
    width: 186, height: 50, bounty: 185, air: false, wood: true,
    hasSail: true, sailHp: 90,
    crewSlots: [
      { ox: -54, oy: -54, role: 'gunner', bandana: '#9c27b0', weaponIdx: 0 },
      { ox: -6, oy: -44, role: 'gunner', bandana: '#ff7043', weaponIdx: 1 },
      { ox: 56, oy: -64, role: 'captain', bandana: '#fdd835', weaponIdx: 2 },
      { ox: 10, oy: -116, role: 'archer', bandana: '#e53935', projType: 'arrow', cd: 3.3 },
    ],
    weapons: [
      { type: 'cannon', ox: -72, oy: -54, hp: 78, cd: 4.5, projType: 'cannonball', dmgMult: 0.9 },
      { type: 'mortar', ox: -22, oy: -44, hp: 78, cd: 5.4, projType: 'firebomb', dmgMult: 1.05 },
      { type: 'cannon', ox: 36, oy: -64, hp: 78, cd: 4.9, projType: 'cannonball', dmgMult: 0.9 },
    ],
  },
};

// Returns deck Y offset (relative to ship.y) at horizontal offset ox
export function getShipDeckY(type, cfg, ox) {
  const w = cfg.width;
  const h = cfg.height;
  if (type === 'skiff' || type === 'fireship' || type === 'miniRaider') {
    const t = Math.max(-1, Math.min(1, ox / (w * 0.5)));
    return -h + 4 - t * t * 9;
  }
  if (type === 'gunboat') {
    return ox > 16 ? -h - 8 : -h + 4;
  }
  if (type === 'catapultShip' || type === 'repairBarge') {
    return -h + 2;
  }
  if (type === 'shieldGalley' || type === 'ironclad') {
    return -h - 2;
  }
  if (type === 'mortarGalleon' || type === 'carrier') {
    if (ox < -28) return -h - 4;
    if (ox > 20) return -h - 10;
    return -h + 2;
  }
  if (type === 'dreadnought') {
    if (ox < -38) return -h - 8;
    if (ox > 32) return -h - 16;
    return -h + 4;
  }
  return -h + 4;
}
