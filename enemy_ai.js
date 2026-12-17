// ============================================================
// THROW v5.0 — Tactical Pirate Fleet AI & Attack Logic
// Role-based bay range bands, intelligent castle weak-zone
// targeting, drag/wind-aware ballistic solver, interruptible
// telegraph windows, bomber passes, mechanic tracking & Boss phases!
// ============================================================

import { ENEMY_PROJ_PROFILES, CASTLE_SECTIONS } from './config.js?v=5.0';
import { clamp, solveBallisticVelocity, stepShipBuoyancy, stepAirshipPhysics } from './physics.js?v=5.2';
import { getWeakestCastleSection } from './damage.js?v=5.0';

// ============================================================
// 1. ROLE-BASED RANGE BAND SLOT SELECTION (ANTI-OVERLAP)
// ============================================================
export function pickTacticalSlot(cfg, state, L) {
  const towerEdge = L.towerX + L.towerW * 0.5 + 54;
  const bayW = Math.max(220, L.worldW - towerEdge - 72);

  if (cfg.rangeBand === 'rush' || cfg.kamikaze) {
    return { x: towerEdge + 6, y: L.seaY };
  }

  let fMin = 0.25, fMax = 0.85;
  if (cfg.rangeBand === 'front') { fMin = 0.14; fMax = 0.42; }
  else if (cfg.rangeBand === 'mid') { fMin = 0.30; fMax = 0.68; }
  else if (cfg.rangeBand === 'support') { fMin = 0.42; fMax = 0.78; }
  else if (cfg.rangeBand === 'back') { fMin = 0.56; fMax = 0.90; }
  else if (cfg.rangeBand === 'skyMid') { fMin = 0.32; fMax = 0.76; }
  else if (cfg.rangeBand === 'skyPass') { fMin = 0.18; fMax = 0.34; }

  const minX = towerEdge + bayW * fMin;
  const maxX = towerEdge + bayW * fMax;
  const minY = L.isPortrait ? Math.max(150, L.seaY - 375) : 122;
  const maxY = L.seaY - (L.isPortrait ? 185 : 275);

  let bestX = minX + Math.random() * (maxX - minX);
  let bestY = cfg.air ? (minY + Math.random() * (maxY - minY)) : L.seaY;
  let bestScore = -1;

  for (let s = 0; s < 10; s++) {
    const cx = minX + ((s + 0.2 + Math.random() * 0.6) / 10) * (maxX - minX);
    const cy = cfg.air ? (minY + Math.random() * (maxY - minY)) : L.seaY;
    let nearest = 999999;
    for (let i = 0; i < state.enemies.length; i++) {
      const other = state.enemies[i];
      if (other.dead || other.cfg.air !== cfg.air) continue;
      const dx = Math.abs(other.stopX - cx);
      const dy = cfg.air ? Math.abs(other.y - cy) * 1.45 : 0;
      const d = dx + dy;
      if (d < nearest) nearest = d;
    }
    if (nearest > bestScore) {
      bestScore = nearest;
      bestX = cx;
      bestY = cy;
    }
  }
  return { x: bestX, y: bestY };
}

// ============================================================
// 2. SMART TARGETING & WIND-AWARE BALLISTIC SOLVER FOR ENEMIES
// ============================================================
function pickCastleTargetY(projType, state, L) {
  const profile = ENEMY_PROJ_PROFILES[projType] || ENEMY_PROJ_PROFILES.cannonball;
  const towerH = L.towerBaseY - L.towerTopY;

  let chosenSec = profile.targetPref || 'mid';
  if (chosenSec === 'weakest') {
    if (state.day >= 2) {
      // Smart pirate gunners focus-fire the most damaged castle section!
      chosenSec = getWeakestCastleSection(state).id;
    } else {
      chosenSec = Math.random() < 0.5 ? 'mid' : 'base';
    }
  }

  const def = CASTLE_SECTIONS.find((d) => d.id === chosenSec) || CASTLE_SECTIONS[1];
  const centerRel = (def.yStart + def.yEnd) * 0.5;
  // Day 1-2 pirates have wider aim spread (dramatic near-misses!), veterans tighten up
  const spreadRel = Math.max(0.06, 0.16 - (state.day - 1) * 0.012);
  const rel = clamp(centerRel + (Math.random() - 0.5) * spreadRel * 2, 0.04, 0.94);
  return L.towerTopY + rel * towerH;
}

export function fireTacticalEnemyShot(enemy, sx, sy, projType, rawDmg, state, L, fx) {
  const profile = ENEMY_PROJ_PROFILES[projType] || ENEMY_PROJ_PROFILES.cannonball;
  const tx = L.towerX + (Math.random() - 0.5) * 26;
  const ty = pickCastleTargetY(projType, state, L);

  // Skill-based horizontal aim inaccuracy (tightens with Day)
  const scatter = Math.max(8, 34 - state.day * 2.5);
  const aimX = tx + (Math.random() - 0.5) * scatter;
  const aimY = ty + (Math.random() - 0.5) * (scatter * 0.6);

  // Airship Bomb Drop: forward lob onto top parapet
  if (projType === 'airbomb') {
    const dist = Math.max(60, Math.abs(sx - aimX));
    const flightT = clamp(dist / 240, 0.72, 1.35);
    const vel = solveBallisticVelocity(
      sx, sy, aimX, aimY, flightT,
      profile.mass, profile.drag, state.windX * 0.45, profile.gravity
    );
    state.enemyProjs.push({
      type: 'airbomb',
      x: sx, y: sy, prevX: sx, prevY: sy,
      vx: vel.vx, vy: Math.max(-60, vel.vy),
      mass: profile.mass, drag: profile.drag, gravity: profile.gravity,
      r: profile.radius, damage: rawDmg, rot: 0, omega: -6,
    });
    return;
  }

  // Muzzle smoke & flash for gun/mortar/catapult shots
  if (projType !== 'arrow') {
    fx.spawnParticles(sx, sy, 7, {
      color: projType === 'firebomb' ? '#ff9800' : '#f2ede4',
      speed: 120, gravity: -38, size: 3.8, life: 0.42, spread: 0.85, angle: Math.PI,
    });
  }

  const dx = Math.max(80, Math.abs(sx - aimX));
  let speedHint = L.isPortrait ? 300 : 385;
  if (projType === 'arrow') speedHint = L.isPortrait ? 345 : 450;
  else if (projType === 'boulder') speedHint = 285;   // High dramatic lob!
  else if (projType === 'firebomb') speedHint = 270;  // Steep mortar arc!

  const flightT = clamp(dx / speedHint, 0.68, 2.05);
  // Veteran pirates partially compensate for wind; rookies get pushed more by gales!
  const windComp = clamp(0.35 + state.day * 0.06, 0.35, 0.88);
  const vel = solveBallisticVelocity(
    sx, sy, aimX, aimY, flightT,
    profile.mass, profile.drag, state.windX * 0.45 * windComp, profile.gravity
  );

  state.enemyProjs.push({
    type: projType,
    x: sx, y: sy, prevX: sx, prevY: sy,
    vx: vel.vx, vy: vel.vy,
    mass: profile.mass, drag: profile.drag, gravity: profile.gravity,
    r: profile.radius,
    damage: projType === 'arrow' ? Math.round(rawDmg * 0.78) : rawDmg,
    rot: 0,
    omega: projType === 'boulder' ? -6 : 0,
  });
}

// ============================================================
// 3. INTERRUPT / STAGGER MECHANIC (REWARDS REACTIVE AIMING!)
// ============================================================
export function interruptEnemyTelegraph(enemy, fx, isHeavy = false) {
  if (enemy.dead) return false;
  let interrupted = false;

  // Cancel any weapon station currently in telegraph windup!
  for (let i = 0; i < enemy.weapons.length; i++) {
    const w = enemy.weapons[i];
    if (!w.destroyed && w.windup > 0.22) {
      w.windup = 0;
      w.cdTimer = Math.max(w.cdTimer, 1.55 + (isHeavy ? 0.65 : 0));
      interrupted = true;
    }
  }

  // Cancel any archer drawing bow!
  for (let i = 0; i < enemy.crew.length; i++) {
    const c = enemy.crew[i];
    if (c.alive && c.windup > 0.25) {
      c.windup = 0;
      c.cdTimer = Math.max(c.cdTimer, 1.4 + (isHeavy ? 0.55 : 0));
      interrupted = true;
    }
  }

  // Cancel mechanic repair channel!
  if (enemy.healBeamTargetId && enemy.healTimer < 1.2) {
    enemy.healTimer = 2.4;
    enemy.healBeamTargetId = null;
    interrupted = true;
  }

  if (interrupted) {
    enemy.staggerTimer = Math.max(enemy.staggerTimer || 0, 0.45);
    fx.addPopup(enemy.x, enemy.y - (enemy.cfg.air ? 56 : enemy.cfg.height + 34), '打斷蓄力！', '#7ce5ff', 14);
  }
  return interrupted;
}

// ============================================================
// 4. PER-FRAME ENEMY AI, MOVEMENT, BUOYANCY & BOSS PHASES
// ============================================================
export function stepEnemiesAI(state, L, dt, enemyDt, getWaveY, fx) {
  const towerEdge = L.towerX + L.towerW * 0.5 + 52;
  const minBoundX = towerEdge + 68;
  const maxBoundX = L.worldW - 68;

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;

    e.bobPhase += dt * 3.1;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.fireRecoil > 0) e.fireRecoil = Math.max(0, e.fireRecoil - dt * 3.8);
    if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);

    // 1. Physics Integration: Buoyancy (Sea) vs Gas-Lift (Air)
    if (e.cfg.air) {
      stepAirshipPhysics(e, e.cruiseY, dt, towerEdge + 95, L.worldW + 140, state.windX || 0);

      // Hissing gas-jet plumes escaping from punctured balloon tears!
      if (e.balloonTears && e.balloonTears.length > 0 && ((e.gasPressure || 0) > 0.08 || (e.ruptureWhipTimer || 0) > 0)) {
        const jetRate = (e.ruptureWhipTimer || 0) > 0 ? 34 : (10 + e.balloonTears.length * 4);
        if (Math.random() < dt * jetRate) {
          const tear = e.balloonTears[Math.floor(Math.random() * e.balloonTears.length)];
          const cosA = Math.cos(e.listAngle || 0);
          const sinA = Math.sin(e.listAngle || 0);
          const by = e.y + (e.cfg.balloonOy || -44);
          const tx = e.x + tear.ox * cosA - tear.oy * sinA;
          const ty = by + tear.ox * sinA + tear.oy * cosA;
          const wnx = tear.nx * cosA - tear.ny * sinA;
          const wny = tear.nx * sinA + tear.ny * cosA;
          const jetAngle = Math.atan2(wny, wnx);
          fx.spawnParticles(tx, ty, 1, {
            color: (e.ruptureWhipTimer || 0) > 0 ? 'rgba(245, 248, 252, 0.82)' : 'rgba(232, 238, 245, 0.65)',
            speed: 115 + (e.ruptureWhipTimer || 0) * 140,
            gravity: -45,
            size: (e.ruptureWhipTimer || 0) > 0 ? 4.8 : 3.4,
            life: 0.34,
            spread: 0.42,
            angle: jetAngle,
          });
        }
      }

      // Crashing airship spiral dive & mid-air ship-crush collision!
      if (e.crashing) {
        if (Math.random() < dt * 16) {
          fx.spawnParticles(e.x, e.y - 26, 1, { color: 'rgba(55,50,46,0.72)', speed: 42, gravity: -60, size: 5.5, life: 0.62 });
        }
        if (fx.spawnClothShreds && Math.random() < dt * 6.5) {
          fx.spawnClothShreds(
            e.x + (Math.random() - 0.5) * 32,
            e.y + (e.cfg.balloonOy || -44) + (Math.random() - 0.5) * 16,
            1,
            e.type === 'bomberBalloon',
            (state.windX || 0) * 0.25,
            -35
          );
        }
        for (let j = 0; j < state.enemies.length; j++) {
          const other = state.enemies[j];
          if (other.dead || other === e || other.cfg.air) continue;
          if (Math.abs(other.x - e.x) < (other.cfg.width + e.cfg.width) * 0.42 && e.y >= other.y - other.cfg.height - 8) {
            fx.addPopup(other.x, other.y - 58, '飛艇墜毀砸船！', '#ffab40', 16);
            fx.damageEnemyHull(other, Math.round(e.maxHp * 0.9), { ignoreArmor: true, burnDps: 20, burnDur: 3.5, breachForce: true });
            fx.sinkEnemyShip(e, false);
            break;
          }
        }
        if (!e.dead && e.y >= getWaveY(e.x) - 8) {
          fx.spawnWaterSplash(e.x, 1.4);
          fx.sinkEnemyShip(e, false);
        }
        continue;
      }
    } else {
      const waveY = getWaveY(e.x);
      const waveSlope = (getWaveY(e.x + 12) - getWaveY(e.x - 12)) / 24;
      stepShipBuoyancy(e, waveY, waveSlope, dt, e.cfg.kamikaze ? towerEdge : minBoundX, L.worldW + 150);

      // Active Hull Flooding (water pours in through hull breaches!)
      if (e.floodRate > 0) {
        e.floodLevel = clamp((e.floodLevel || 0) + e.floodRate * dt, 0, 1);
        e.hp -= e.maxHp * e.floodRate * 0.42 * dt;
        if (Math.random() < dt * 6) {
          fx.spawnParticles(e.x + (Math.random() - 0.5) * e.cfg.width * 0.4, e.y, 1, {
            color: 'rgba(215, 248, 255, 0.85)', speed: 45, gravity: 240, size: 2.5, life: 0.35,
          });
        }
        if (e.hp <= 0 || e.floodLevel >= 0.98) {
          fx.addPopup(e.x, e.y - e.cfg.height - 34, '船艙進水沉沒！', '#7ce5ff', 14);
          fx.sinkEnemyShip(e, false);
          continue;
        }
      }
    }

    // 2. Structural Damage Smoke & Burn DoT
    const dmgRatio = 1 - clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
    if (dmgRatio > 0.45 && Math.random() < dt * 5.2) {
      fx.spawnParticles(e.x + (Math.random() - 0.5) * e.cfg.width * 0.35, e.y - (e.cfg.air ? 10 : e.cfg.height), 1, {
        color: 'rgba(65, 60, 56, 0.58)', speed: 32, gravity: -54, size: 5, life: 0.72,
      });
    }
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      if (Math.random() < dt * 13) {
        fx.spawnParticles(e.x + (Math.random() - 0.5) * e.cfg.width * 0.45, e.y - 18, 1, {
          color: '#ff7043', speed: 44, gravity: -88, size: 3.6, life: 0.36,
        });
      }
      e.hp -= e.burnDps * dt;
      // Fire can also burn off balloon canvas!
      if (e.cfg.air && e.balloonHp > 0) {
        e.balloonHp -= e.burnDps * 0.55 * dt;
        if (e.balloonHp <= 0) {
          e.balloonHp = 0;
          if (fx.onBalloonRupture) {
            fx.onBalloonRupture(e, e.x, e.y + (e.cfg.balloonOy || -44), 0, -80, '火焰燒穿氣球！');
          } else {
            e.crashing = true;
            fx.playBalloonPop();
            fx.addPopup(e.x, e.y - 46, '火焰燒穿氣球！', '#ffab40', 15);
          }
        }
      }
      if (e.hp <= 0) { fx.sinkEnemyShip(e, false); continue; }
    }

    // 3. Unmanned Ship Founders & Sinks
    let aliveCrew = 0;
    for (let cIdx = 0; cIdx < e.crew.length; cIdx++) if (e.crew[cIdx].alive) aliveCrew++;
    if (aliveCrew === 0) {
      e.unmannedTimer += dt;
      e.floodRate = Math.max(e.floodRate || 0, 0.25);
      e.hp -= e.maxHp * 0.28 * dt;
      if (e.unmannedTimer > 2.2 || e.hp <= 0) {
        fx.sinkEnemyShip(e, false);
        continue;
      }
      continue;
    }

    // Frozen ships cannot move or attack
    if (e.freezeTimer > 0) {
      e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      e.healBeamTargetId = null;
      continue;
    }

    // 4. Role-Specific Navigation AI!
    const sailSlow = (e.cfg.hasSail && e.sailHp <= 0) ? 0.38 : 1.0;
    const moveSpeed = e.speed * sailSlow * (state.rushTimer > 0 ? 1.7 : 1.0);

    if (e.cfg.bomberRun) {
      // BOMBER DIRIGIBLE: Dynamic Bombing Run Pass -> Drop -> Bank Out -> Loop!
      const dropX = towerEdge + (L.isPortrait ? 155 : 210);
      const turnBackX = L.worldW * 0.78;
      if (!e.passDir) e.passDir = -1; // -1 = flying in toward tower, +1 = banking out to reload

      if (e.passDir === -1) {
        e.x = Math.max(dropX, e.x - moveSpeed * enemyDt);
        if (e.x <= dropX + 26) {
          e.stopped = true;
          const bay = e.weapons[0];
          const bomber = e.crew[0];
          if (bay && !bay.destroyed && bomber && bomber.alive) {
            bay.cdTimer -= enemyDt * 1.45;
            bay.windup = bay.cdTimer <= 0.95 ? clamp(1 - bay.cdTimer / 0.95, 0, 1) : 0;
            bomber.windup = bay.windup;
            if (bay.cdTimer <= 0) {
              bay.cdTimer = bay.cd;
              bay.windup = 0;
              bomber.windup = 0;
              e.fireRecoil = 1.0;
              fireTacticalEnemyShot(e, e.x + bay.ox, e.y + bay.oy, 'airbomb', Math.round(e.damage * (bay.dmgMult || 1.1)), state, L, fx);
              // Bank back out to reload for next pass!
              e.passDir = 1;
              e.stopped = false;
            }
          }
        }
      } else {
        // Banking back right while reloading
        e.x = Math.min(turnBackX, e.x + moveSpeed * 0.85 * enemyDt);
        if (e.weapons[0]) e.weapons[0].cdTimer = Math.max(0.6, e.weapons[0].cdTimer - enemyDt * 0.5);
        if (e.x >= turnBackX - 10) e.passDir = -1;
      }
      continue;
    }

    if (e.cfg.healer) {
      // PIRATE MECHANIC SLOOP: Actively sails to stay near the most damaged allied ship!
      let patient = null;
      let worstPct = 0.94;
      for (let j = 0; j < state.enemies.length; j++) {
        const ally = state.enemies[j];
        if (ally.dead || ally === e || ally.cfg.air || ally.cfg.kamikaze) continue;
        const pct = ally.hp / Math.max(1, ally.maxHp);
        if (pct < worstPct) { worstPct = pct; patient = ally; }
      }
      if (patient) {
        e.stopX = clamp(patient.x + 88, minBoundX + 40, maxBoundX - 20);
      }
    }

    // Standard Approach & Dynamic Post-Fire Evasive Repositioning
    const dxTarget = e.stopX - e.x;
    if (Math.abs(dxTarget) > 8) {
      e.stopped = false;
      const stepX = Math.sign(dxTarget) * Math.min(Math.abs(dxTarget), moveSpeed * enemyDt);
      e.x += stepX;
      if (!e.cfg.air && stepX < 0 && Math.random() < dt * 6) {
        fx.spawnParticles(e.x - e.cfg.width * 0.42, getWaveY(e.x) + 3, 1, {
          color: 'rgba(235, 253, 255, 0.85)', speed: 48, gravity: 185, size: 2.5, life: 0.34, spread: 1.0, angle: -0.9,
        });
      }
      // Kamikaze Fireship Slam into Tower Cliff Base!
      if (e.cfg.kamikaze && e.x <= towerEdge + 14) {
        fx.hitCastle({
          rawDmg: Math.round(e.damage * 1.4),
          hitY: L.towerBaseY - 26,
          projType: 'ram',
          impactSpeed: 460,
        });
        fx.sinkEnemyShip(e, true);
        continue;
      }
    } else {
      e.stopped = true;
      // Carrier deploys mini raiders once anchored (strictly respecting enemy cap!)
      if (e.cfg.carrier && !e.deployed) {
        e.deployed = true;
        fx.deployCarrierRaiders(e);
      }
    }

    // 5. Mechanic Healing Channel (visible golden beam!)
    if (e.cfg.healer && e.stopped) {
      let patient = null;
      let worstPct = 0.95;
      for (let j = 0; j < state.enemies.length; j++) {
        const ally = state.enemies[j];
        if (ally.dead || ally === e || ally.cfg.air) continue;
        const pct = ally.hp / Math.max(1, ally.maxHp);
        if (pct < worstPct && Math.abs(ally.x - e.x) < 280) { worstPct = pct; patient = ally; }
      }
      if (patient) {
        e.healBeamTargetId = patient.id;
        e.healTimer -= enemyDt;
        if (e.healTimer <= 0) {
          e.healTimer = e.cfg.healCd || 4.4;
          patient.hp = Math.min(patient.maxHp, patient.hp + Math.round(patient.maxHp * 0.18));
          patient.floodRate = Math.max(0, (patient.floodRate || 0) - 0.12);
          patient.floodLevel = Math.max(0, (patient.floodLevel || 0) - 0.25);
          if (patient.cracks.length > 0) patient.cracks.pop();
          fx.spawnParticles(patient.x, patient.y - 26, 8, { color: '#8ef56e', speed: 95, gravity: -60, size: 3.6, life: 0.55 });
          fx.addPopup(patient.x, patient.y - 54, '工匠修復船體！', '#8ef56e', 13);
        }
      } else {
        e.healBeamTargetId = null;
      }
    }

    if (!e.stopped || e.staggerTimer > 0) continue;

    // 6. Boss 3-Phase Escalation Logic (Blackbeard Flagship!)
    let bossCdMult = 1.0;
    if (e.cfg.boss) {
      const hpPct = e.hp / Math.max(1, e.maxHp);
      const newPhase = hpPct <= 0.35 ? 3 : hpPct <= 0.65 ? 2 : 1;
      if (newPhase > (e.bossPhase || 1)) {
        e.bossPhase = newPhase;
        if (newPhase === 2) {
          fx.addPopup(e.x, e.y - 115, '旗艦二階段：同步齊射！', '#ff7043', 18);
          // Synchronize all surviving weapon stations to fire a coordinated salvo!
          for (let wIdx = 0; wIdx < e.weapons.length; wIdx++) {
            if (!e.weapons[wIdx].destroyed) e.weapons[wIdx].cdTimer = 1.25;
          }
        } else if (newPhase === 3) {
          fx.addPopup(e.x, e.y - 115, '旗艦狂暴：急速轟擊！', '#ff5252', 19);
        }
      }
      if (e.bossPhase === 3) bossCdMult = 0.72;
    }

    const dayEase = state.day === 1 ? 1.18 : 1.0;

    // 7. Weapon Station Telegraph -> Fire State Machine
    let firedThisStep = false;
    for (let wIdx = 0; wIdx < e.weapons.length; wIdx++) {
      const wObj = e.weapons[wIdx];
      if (wObj.destroyed) { wObj.windup = 0; continue; }
      if (wObj.recoil > 0) wObj.recoil = Math.max(0, wObj.recoil - dt * 3.8);

      const op = e.crew.find((c) => c.weaponIdx === wIdx && c.alive);
      if (!op) { wObj.windup = 0; continue; }

      wObj.cdTimer -= enemyDt;
      wObj.windup = wObj.cdTimer <= 1.2 ? clamp(1 - wObj.cdTimer / 1.2, 0, 1) : 0;
      op.windup = Math.max(op.windup || 0, wObj.windup);

      if (wObj.cdTimer <= 0) {
        wObj.cdTimer = wObj.cd * dayEase * bossCdMult * (0.9 + Math.random() * 0.22);
        wObj.windup = 0;
        wObj.recoil = 1.0;
        e.fireRecoil = 1.0;
        firedThisStep = true;
        fireTacticalEnemyShot(
          e,
          e.x + wObj.ox - 18,
          e.y + wObj.oy - 7,
          wObj.projType,
          Math.round(e.damage * (wObj.dmgMult || 1)),
          state, L, fx
        );
      }
    }

    // 8. Independent Archer Crew Telegraph -> Fire
    for (let cIdx = 0; cIdx < e.crew.length; cIdx++) {
      const c = e.crew[cIdx];
      if (!c.alive || !c.projType) continue;
      c.cdTimer -= enemyDt;
      c.windup = c.cdTimer <= 0.95 ? clamp(1 - c.cdTimer / 0.95, 0, 1) : 0;
      if (c.cdTimer <= 0) {
        c.cdTimer = (c.cd || 3.6) * dayEase * bossCdMult * (0.9 + Math.random() * 0.22);
        c.windup = 0;
        firedThisStep = true;
        fireTacticalEnemyShot(e, e.x + c.ox - 12, e.y + c.oy - 18, c.projType, e.damage, state, L, fx);
      }
    }

    // 9. Subtle Evasive Repositioning after firing (light/medium craft don't sit like statues!)
    if (firedThisStep && !e.cfg.boss && !e.cfg.healer && Math.random() < 0.35) {
      const drift = (Math.random() < 0.5 ? -1 : 1) * (36 + Math.random() * 44);
      e.stopX = clamp(e.stopX + drift, minBoundX + 18, maxBoundX - 18);
      if (e.cfg.air) {
        e.cruiseY = clamp(e.cruiseY + (Math.random() - 0.5) * 44, L.isPortrait ? Math.max(150, L.seaY - 375) : 125, L.seaY - (L.isPortrait ? 185 : 265));
      }
    }
  }

  // 10. Live Soft Anti-Overlap Separation across same-domain ships/airships
  for (let i = 0; i < state.enemies.length; i++) {
    const a = state.enemies[i];
    if (a.dead || a.crashing || a.cfg.kamikaze) continue;
    for (let j = i + 1; j < state.enemies.length; j++) {
      const b = state.enemies[j];
      if (b.dead || b.crashing || b.cfg.kamikaze || a.cfg.air !== b.cfg.air) continue;
      if (a.cfg.air && Math.abs(a.y - b.y) > 78) continue;
      const minGap = (a.cfg.width + b.cfg.width) * 0.56;
      const dx = b.x - a.x;
      const absDx = Math.abs(dx);
      if (absDx < minGap) {
        const push = (minGap - absDx) * Math.min(1, dt * 3.2);
        const leftShip = dx >= 0 ? a : b;
        const rightShip = dx >= 0 ? b : a;
        if (rightShip.x >= maxBoundX - 12) {
          leftShip.x = clamp(leftShip.x - push, minBoundX, maxBoundX);
        } else {
          leftShip.x = clamp(leftShip.x - push * 0.5, minBoundX, maxBoundX);
          rightShip.x = clamp(rightShip.x + push * 0.5, minBoundX, maxBoundX);
        }
      }
    }
  }
}
