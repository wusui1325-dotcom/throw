// ============================================================
// THROW v5.0 — Unified Kinetic Damage & 3-Section Castle Failure Engine
// 1. Physics-driven Kinetic Energy + Incidence Angle + Material Matrix
// 2. Smooth Non-Linear Armor Penetration & Active Hull Flooding
// 3. 3-Section Structural Castle (Base / Mid / Parapet), Fire, Lean &
//    3 Authentic Structural Failure Modes (Shear / Parapet / Over-Tilt)
// ============================================================

import {
  TOWER_TIERS, CASTLE_SECTIONS, ENEMY_PROJ_PROFILES,
  getTowerFireResist, getForgePlatingMult,
} from './config.js?v=5.0';
import { clamp } from './physics.js?v=5.0';

// ============================================================
// 1. MATERIAL EFFECTIVENESS MATRIX & ARMOR PENETRATION
// ============================================================
const MATERIAL_MATRIX = {
  blunt:     { wood: 1.05, iron: 0.72, shield: 0.52, sail: 0.85, balloon: 1.25, crew: 1.25 },
  pierce:    { wood: 1.15, iron: 1.35, shield: 1.85, sail: 1.25, balloon: 1.75, crew: 1.45 },
  explosive: { wood: 1.30, iron: 1.15, shield: 1.45, sail: 1.60, balloon: 1.65, crew: 1.35 },
  fire:      { wood: 1.60, iron: 0.68, shield: 0.75, sail: 2.10, balloon: 2.05, crew: 1.25 },
  slash:     { wood: 0.90, iron: 0.62, shield: 0.55, sail: 2.30, balloon: 2.10, crew: 1.50 },
  frost:     { wood: 1.00, iron: 1.10, shield: 1.10, sail: 1.20, balloon: 1.20, crew: 1.15 },
};

export function getMaterialMultiplier(dmgType, material) {
  const row = MATERIAL_MATRIX[dmgType] || MATERIAL_MATRIX.blunt;
  return row[material] ?? 1.0;
}

// Smooth non-linear armor mitigation (never produces 0-damage brick walls!)
export function applyArmorMitigation(rawDmg, armor, armorPen = 0) {
  const effArmor = Math.max(0, armor * (1 - clamp(armorPen, 0, 1)));
  if (effArmor <= 0) return Math.max(1, Math.round(rawDmg));
  const reduction = effArmor / (effArmor + 34 + rawDmg * 0.25);
  return Math.max(3, Math.round(rawDmg * (1 - reduction)));
}

// Physics-driven player projectile damage calculator
export function calculateKineticDamage({
  baseDamage,
  dmgType = 'blunt',
  armorPen = 0,
  targetMaterial = 'wood',
  targetArmor = 0,
  keNorm = 1.0,
  cosTheta = 1.0,
}) {
  // High-speed plunging shots genuinely hit harder than weak flat taps!
  const keMult = clamp(Math.pow(Math.max(0.15, keNorm), 0.52), 0.55, 1.95);
  // Direct perpendicular strikes deliver 100%+ energy; shallow grazes glance off
  const angleMult = 0.48 + 0.62 * clamp(cosTheta, 0, 1);
  const matMult = getMaterialMultiplier(dmgType, targetMaterial);

  const raw = baseDamage * keMult * angleMult * matMult;
  const finalDmg = applyArmorMitigation(raw, targetArmor, armorPen);

  return {
    finalDmg,
    keMult,
    angleMult,
    matMult,
    isHeavyHit: keMult * angleMult >= 1.22,
    isGlancing: cosTheta < 0.38,
  };
}

// ============================================================
// 2. 3-SECTION CASTLE STRUCTURE, CRATERS, FIRE & FAILURE LOGIC
// ============================================================
export function createCastleStructure(tierId = 0) {
  const tier = TOWER_TIERS[clamp(tierId, 0, TOWER_TIERS.length - 1)];
  const sections = {};
  for (let i = 0; i < CASTLE_SECTIONS.length; i++) {
    const def = CASTLE_SECTIONS[i];
    const maxHp = Math.max(20, Math.round(tier.maxHp * def.hpShare));
    sections[def.id] = {
      id: def.id,
      name: def.name,
      hp: maxHp,
      maxHp,
      burnTimer: 0,
      burnDps: 0,
      craterDepth: 0,
      flash: 0,
    };
  }
  return {
    sections,
    leanAngle: 0,           // radians, >0 leans seaward (right)
    maxSafeLean: 0.24 + tierId * 0.006, // ~13.8° to ~18.5° tipping point
    stakesHp: Math.round(35 + tierId * 28),
    stakesMaxHp: Math.round(35 + tierId * 28),
    defenderStagger: 0,
    collapseMode: null,
    collapseReason: '',
  };
}

export function syncCastleTotalHp(state) {
  const s = state.castle.sections;
  state.towerHp = Math.max(0, Math.round(s.base.hp + s.mid.hp + s.parapet.hp));
  state.towerMaxHp = Math.round(s.base.maxHp + s.mid.maxHp + s.parapet.maxHp);
}

export function getSectionAtY(hitY, L) {
  const towerH = Math.max(1, L.towerBaseY - L.towerTopY);
  const yRel = clamp((hitY - L.towerTopY) / towerH, 0, 1);
  if (yRel < 0.30) return { id: 'parapet', yRel };
  if (yRel < 0.66) return { id: 'mid', yRel };
  return { id: 'base', yRel };
}

export function getWeakestCastleSection(state) {
  const s = state.castle.sections;
  const list = [s.base, s.mid, s.parapet];
  let worst = list[0];
  let worstRatio = worst.hp / Math.max(1, worst.maxHp);
  for (let i = 1; i < list.length; i++) {
    const r = list[i].hp / Math.max(1, list[i].maxHp);
    if (r < worstRatio) {
      worstRatio = r;
      worst = list[i];
    }
  }
  return worst;
}

export function computeCastleLean(state) {
  const s = state.castle.sections;
  const baseDmg = 1 - clamp(s.base.hp / Math.max(1, s.base.maxHp), 0, 1);
  const midDmg = 1 - clamp(s.mid.hp / Math.max(1, s.mid.maxHp), 0, 1);
  const craterStress = clamp((s.base.craterDepth * 1.15 + s.mid.craterDepth * 0.95) / 145, 0, 0.14);
  // Load-bearing damage below upper stories induces realistic seaward lean!
  const loadLean = Math.max(0, baseDmg - 0.32) * 0.19 + Math.max(0, midDmg - 0.38) * 0.12;
  const targetLean = clamp(loadLean + craterStress, 0, state.castle.maxSafeLean + 0.04);
  return targetLean;
}

// Evaluate all 3 distinct structural collapse failure conditions!
export function checkCastleFailure(state) {
  const c = state.castle;
  const s = c.sections;

  if (s.base.hp <= 0) {
    c.collapseMode = 'base_shear';
    c.collapseReason = '地基城門遭重砲擊穿斷裂，整座城堡向海灣崩塌！';
    return true;
  }
  if (s.mid.hp <= 0) {
    c.collapseMode = 'mid_snap';
    c.collapseReason = '中段承重城牆折斷，上半座塔樓傾頹墜海！';
    return true;
  }
  if (s.parapet.hp <= 0) {
    c.collapseMode = 'parapet_collapse';
    c.collapseReason = '頂層堞口平台崩毀，投石機與守衛滑落海崖！';
    return true;
  }
  if (c.leanAngle >= c.maxSafeLean && (s.base.hp / s.base.maxHp < 0.45 || s.mid.hp / s.mid.maxHp < 0.45)) {
    c.collapseMode = 'over_tilt';
    c.collapseReason = '右側城牆砲坑過深，城堡重心失衡向海灣傾覆！';
    return true;
  }
  return false;
}

// Resolve an enemy attack hitting the castle with full enemy-damage-type physics!
export function applyEnemyHitToCastle(state, L, opts, fx) {
  if (state.collapsing || state.gameOver) return;

  const {
    rawDmg,
    hitY = L.towerTopY + 80,
    projType = 'cannonball',
    impactSpeed = 420,
  } = opts;

  const profile = ENEMY_PROJ_PROFILES[projType] || ENEMY_PROJ_PROFILES.cannonball;
  const tier = TOWER_TIERS[state.towerTier] || TOWER_TIERS[0];
  const isWoodTower = state.towerTier <= 2;

  // 1. Shield Dome deflection (physical reflection feedback!)
  if (state.shieldTimer > 0) {
    fx.spawnParticles(L.towerX + L.towerW * 0.5 + 16, hitY, 10, {
      color: '#7ce5ff', speed: 155, gravity: 0, size: 3.4, life: 0.4,
    });
    fx.addPopup(L.towerX + 42, hitY - 12, '聖光護盾彈開！', '#7ce5ff', 13);
    fx.playClang();
    return;
  }

  // 2. Locate impacted structural section (Parapet / Mid-Wall / Base)
  const { id: secId, yRel } = getSectionAtY(hitY, L);
  const secDef = CASTLE_SECTIONS.find((d) => d.id === secId) || CASTLE_SECTIONS[1];
  const sec = state.castle.sections[secId];

  // 3. Base Defensive Stakes counter-absorption against ramming fireships!
  let dmgAfterStakes = rawDmg;
  if (projType === 'ram' && state.castle.stakesHp > 0) {
    const absorbed = Math.min(state.castle.stakesHp, Math.round(rawDmg * 0.38));
    state.castle.stakesHp = Math.max(0, state.castle.stakesHp - absorbed);
    dmgAfterStakes = Math.max(6, rawDmg - absorbed);
    fx.spawnDebris(L.towerX + L.towerW * 0.5 + 12, L.towerBaseY - 10, 6, '#b87d3b', 95);
    fx.addPopup(L.towerX + 58, L.towerBaseY - 38, '防禦木刺緩衝撞擊！', '#ffe066', 13);
  }

  // 4. Material vs Enemy Projectile Type + Forge Plating + Section Armor
  const matMult = isWoodTower ? profile.woodMult : profile.stoneMult;
  const speedMult = clamp(impactSpeed / 430, 0.78, 1.35);
  const platingMult = getForgePlatingMult(state.forge.plating);
  const secArmor = state.towerArmor * secDef.armorMult;
  const mitigated = applyArmorMitigation(dmgAfterStakes * matMult * speedMult, secArmor, profile.dmgType === 'explosive' ? 0.45 : 0.1);
  const finalDmg = Math.max(2, Math.round(mitigated * platingMult));

  sec.hp = Math.max(0, sec.hp - finalDmg);
  sec.flash = 0.24;
  state.towerFlash = 0.2;
  state.shake = Math.min(16, state.shake + clamp(finalDmg * 0.28 * profile.craterScale, 2.5, 11));
  fx.playTowerHit();

  // 5. Structural Shock Spread to adjacent section (boulders, airbombs, rams)
  if (profile.shockSpread > 0) {
    const shockDmg = Math.max(1, Math.round(finalDmg * profile.shockSpread));
    const adjId = secId === 'parapet' ? 'mid' : secId === 'base' ? 'mid' : 'base';
    state.castle.sections[adjId].hp = Math.max(0, state.castle.sections[adjId].hp - shockDmg);
    state.castle.sections[adjId].flash = 0.16;
  }

  // 6. Fire Ignition on Castle Section (wood burns fast, stone/iron resists!)
  if (profile.burnDur > 0) {
    const fireRes = getTowerFireResist(state.towerTier);
    const effBurnDur = profile.burnDur * (1 - fireRes * 0.72);
    if (effBurnDur > 0.8) {
      sec.burnTimer = Math.max(sec.burnTimer, effBurnDur);
      sec.burnDps = Math.max(sec.burnDps, finalDmg * profile.burnDps * (1 - fireRes * 0.75));
      fx.addPopup(L.towerX + 36, hitY - 16, `${sec.name}起火！`, '#ff7043', 13);
    }
  }

  // 7. Parapet Defender Stagger (arrows/boulders hitting top parapet briefly jar reload!)
  if (secId === 'parapet' && profile.staggerSec > 0) {
    state.castle.defenderStagger = Math.max(state.castle.defenderStagger, profile.staggerSec);
    if (projType === 'arrow') {
      fx.addPopup(L.towerX + 18, L.towerTopY - 38, '箭矢壓制堞口！', '#ffd54f', 12);
    }
  }

  // 8. Carve Real Physical Crater & Structural Cracks proportional to craterScale!
  const impactScale = clamp((finalDmg / Math.max(18, sec.maxHp * 0.26)) * profile.craterScale, 0.2, 1.55);
  if (profile.craterScale >= 0.35) {
    const depth = clamp(4 + impactScale * 11, 4, 22);
    sec.craterDepth = Math.min(85, sec.craterDepth + depth * 0.75);
    if (state.towerDents.length < 18) {
      state.towerDents.push({
        yRel,
        secId,
        depth,
        radius: clamp(8 + impactScale * 11, 7, 25),
      });
      state.towerDents.sort((a, b) => a.yRel - b.yRel);
    }
    if (state.towerCracks.length < 22) {
      state.towerCracks.push({
        xRel: 0.42 + Math.random() * 0.48,
        yRel,
        secId,
        len: 14 + impactScale * 22,
        ang: Math.PI + (Math.random() - 0.5) * 1.4,
      });
    }
  }

  // Visual debris splinters + urgent section warning if dropping below 32%
  fx.spawnDebris(L.towerX + L.towerW * 0.46, hitY, Math.max(2, Math.round(2 + impactScale * 4)), tier.debris, 85);
  fx.spawnParticles(L.towerX + L.towerW * 0.46, hitY, 8, { color: '#fff3d6', speed: 135, gravity: 350, size: 3.1, life: 0.46 });

  if (sec.hp > 0 && sec.hp / sec.maxHp < 0.32 && Math.random() < 0.55) {
    fx.addPopup(L.towerX + 32, hitY - 22, `警告：${sec.name}瀕臨崩毀！`, '#ff5252', 14);
  }

  syncCastleTotalHp(state);
  const targetLean = computeCastleLean(state);
  state.castle.leanAngle = Math.max(state.castle.leanAngle, targetLean);

  if (checkCastleFailure(state)) {
    fx.triggerCollapse(state.castle.collapseMode, state.castle.collapseReason);
  }
}

// Per-frame update for castle fires, rain extinguishing, lean physics & stagger recovery!
export function stepCastleStructure(state, L, dt, isRaining, fx) {
  if (state.collapsing || state.gameOver) return;
  const c = state.castle;
  if (c.defenderStagger > 0) c.defenderStagger = Math.max(0, c.defenderStagger - dt);

  const secs = [c.sections.base, c.sections.mid, c.sections.parapet];
  const towerH = L.towerBaseY - L.towerTopY;

  for (let i = 0; i < secs.length; i++) {
    const sec = secs[i];
    if (sec.flash > 0) sec.flash = Math.max(0, sec.flash - dt);

    if (sec.burnTimer > 0) {
      // Storm rain naturally helps extinguish castle fires 2.5x faster!
      sec.burnTimer = Math.max(0, sec.burnTimer - dt * (isRaining ? 2.5 : 1.0));
      sec.hp = Math.max(0, sec.hp - sec.burnDps * dt);
      sec.craterDepth = Math.min(85, sec.craterDepth + dt * 1.1);

      // Flame & smoke particles from burning section
      if (Math.random() < dt * 12) {
        const def = CASTLE_SECTIONS.find((d) => d.id === sec.id);
        const py = L.towerTopY + ((def.yStart + def.yEnd) * 0.5 + (Math.random() - 0.5) * 0.16) * towerH;
        fx.spawnParticles(L.towerX + (Math.random() - 0.3) * L.towerW * 0.5, py, 1, {
          color: Math.random() < 0.6 ? '#ff7043' : '#ffd54f',
          speed: 45, gravity: -95, size: 3.8, life: 0.42,
        });
      }
    }
  }

  // Smoothly approach structural equilibrium lean angle
  const desiredLean = computeCastleLean(state);
  c.leanAngle += (desiredLean - c.leanAngle) * Math.min(1, dt * 3.5);

  // Dust & pebbles crumble off a dangerously leaning tower!
  if (c.leanAngle > c.maxSafeLean * 0.65 && Math.random() < dt * 5) {
    const tier = TOWER_TIERS[state.towerTier];
    fx.spawnDebris(L.towerX + L.towerW * 0.4, L.towerTopY + Math.random() * towerH, 1, tier.debris, 30);
  }

  syncCastleTotalHp(state);
  if (checkCastleFailure(state)) {
    fx.triggerCollapse(c.collapseMode, c.collapseReason);
  }
}

// Smart Structural Repair (prioritizes weakest section, extinguishes fire, fills craters!)
export function repairCastleStructure(state, totalHealAmount, healCraters = true) {
  const c = state.castle;
  const secs = [c.sections.base, c.sections.mid, c.sections.parapet];

  // Extinguish fires & stabilize craters
  for (let i = 0; i < secs.length; i++) {
    secs[i].burnTimer = Math.max(0, secs[i].burnTimer - (healCraters ? 10 : 0.4));
    if (healCraters) secs[i].craterDepth = Math.max(0, secs[i].craterDepth * 0.38);
  }

  // Distribute repair budget prioritizing the lowest-percentage section!
  let rem = totalHealAmount;
  for (let pass = 0; pass < 3 && rem > 0.5; pass++) {
    secs.sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)));
    const target = secs[0];
    const missing = target.maxHp - target.hp;
    if (missing <= 0) break;
    const give = Math.min(missing, pass === 0 ? rem * 0.65 : rem);
    target.hp += give;
    rem -= give;
  }

  if (healCraters) {
    state.towerDents.splice(0, Math.ceil(state.towerDents.length * 0.6));
    state.towerCracks.splice(0, Math.ceil(state.towerCracks.length * 0.6));
    c.stakesHp = Math.min(c.stakesMaxHp, c.stakesHp + Math.round(c.stakesMaxHp * 0.5));
  } else {
    c.stakesHp = Math.min(c.stakesMaxHp, c.stakesHp + totalHealAmount * 0.25);
  }

  c.leanAngle = Math.min(c.leanAngle, computeCastleLean(state));
  syncCastleTotalHp(state);
}

// Upgrade Castle Tier cleanly across all 3 structural sections!
export function upgradeCastleStructure(state, nextTierId) {
  const tier = TOWER_TIERS[nextTierId];
  const oldSections = state.castle.sections;
  const newCastle = createCastleStructure(nextTierId);

  for (const id of ['base', 'mid', 'parapet']) {
    const oldS = oldSections[id];
    const newS = newCastle.sections[id];
    const hpGain = newS.maxHp - oldS.maxHp;
    newS.hp = Math.min(newS.maxHp, oldS.hp + hpGain + Math.round(newS.maxHp * 0.28));
  }

  state.towerTier = nextTierId;
  state.towerArmor = tier.armor;
  state.castle = newCastle;
  state.towerDents = [];
  state.towerCracks = [];
  syncCastleTotalHp(state);
}
