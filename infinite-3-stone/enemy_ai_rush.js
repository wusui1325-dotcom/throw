// ============================================================
// THROW — Infinite 3-Stone Stress-Relief Mode Rush AI
// Handles Rush Sea/Air Units, Light Helicopter, Aircraft Carrier
// Boss (Retractable Special Cage + 2s 5-Squadron Launch Window),
// Escort Jet Interception, and AWACS Radar Plane Guidance Evasion!
// ============================================================

import { clamp, stepShipBuoyancy, stepAirshipPhysics } from '../physics.js?v=5.2';

export function getRushAirBand(L) {
  if (L.isPortrait) {
    const maxY = L.seaY - 185;
    const minY = Math.max(150, L.seaY - 375);
    return { minY, maxY: Math.max(minY + 40, maxY) };
  }
  const minY = 118;
  const maxY = L.seaY - 230;
  return { minY, maxY: Math.max(minY + 40, maxY) };
}

export function pickRushSpawnY(cfg, L) {
  if (!cfg.air) return L.seaY;
  const { minY, maxY } = getRushAirBand(L);
  return minY + Math.random() * (maxY - minY);
}

function startCarrierLaunchWindow(e) {
  e.carrierLaunchTimer = 5.0;
  e.carrierShieldRetracted = true;
  e.sqReleasedCount = 0;
  e.carrierHasLaunchedOnce = true;
}

export function stepRushEnemiesAI(state, L, dt, enemyDt, getWaveY, fx) {
  const towerRightEdge = L.towerX + L.towerW * 0.5;
  const defeatLineX = towerRightEdge + 10;
  const towerMidY = L.towerTopY + (L.towerBaseY - L.towerTopY) * 0.52;
  const airBand = getRushAirBand(L);

  // Pre-check carrier attacking squadrons and active AWACS Radar Plane
  let aliveCarrierAttackers = 0;
  let hasAliveRadar = false;
  for (let i = 0; i < state.enemies.length; i++) {
    const o = state.enemies[i];
    if (o.dead) continue;
    if (o.cfg.isAttackSquadron) aliveCarrierAttackers++;
    if (o.cfg.isRadar) hasAliveRadar = true;
  }

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;

    e.bobPhase += dt * 3.4;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);

    // ========================================================
    // A. AIRCRAFT CARRIER BOSS AI (PARKS AT FAR RIGHT + 2 MECHANISMS)
    // ========================================================
    if (e.cfg.isBossCarrier) {
      const waveY = getWaveY(e.x);
      const waveSlope = (getWaveY(e.x + 18) - getWaveY(e.x - 18)) / 36;
      const parkX = L.isPortrait ? (L.worldW - 122) : (L.worldW - 142);
      stepShipBuoyancy(e, waveY, waveSlope, dt, parkX - 18, L.worldW + 280);

      if (!e.carrierArrived) {
        e.x -= e.speed * enemyDt;
        if (e.x <= parkX) {
          e.x = parkX;
          e.carrierArrived = true;
          startCarrierLaunchWindow(e);
        }
      } else {
        // Hold steady at far-right boss station
        e.x += (parkX - e.x) * Math.min(1, dt * 3.5);

        if ((e.carrierLaunchTimer || 0) > 0) {
          // Mechanism 2 active (5.0s window): Retract Special Iron Cage & release 5 squadrons!
          e.carrierLaunchTimer = Math.max(0, e.carrierLaunchTimer - dt);
          e.carrierShieldRetracted = true;
          e.carrierShieldAnim = Math.max(0, (e.carrierShieldAnim ?? 1) - dt * 4.8);

          e.sqReleasedCount = e.sqReleasedCount || 0;
          while (e.sqReleasedCount < 15 && e.carrierLaunchTimer <= 4.92 - e.sqReleasedCount * 0.32) {
            e.sqReleasedCount += 1;
            if (fx.launchCarrierSquadron) fx.launchCarrierSquadron(e, e.sqReleasedCount);
          }

          if (e.carrierLaunchTimer <= 0) {
            e.carrierShieldRetracted = false;
            e.carrierLaunchCooldown = 12.0;
          }
        } else {
          // Mechanism 1 active: Deploy Special Iron Cage & count down 12s (or squad wipe!)
          e.carrierShieldRetracted = false;
          e.carrierShieldAnim = Math.min(1, (e.carrierShieldAnim ?? 1) + dt * 4.2);
          e.carrierLaunchCooldown = Math.max(0, (e.carrierLaunchCooldown ?? 12.0) - dt);

          const squadWiped = e.carrierHasLaunchedOnce && aliveCarrierAttackers === 0;
          if (e.carrierLaunchCooldown <= 0 || squadWiped) {
            startCarrierLaunchWindow(e);
          }
        }
      }

      // Structural damage smoke
      if (e.hp < e.maxHp * 0.65 && Math.random() < dt * 7) {
        fx.spawnParticles(
          e.x + (Math.random() - 0.5) * e.cfg.width * 0.5,
          e.y - e.cfg.height,
          1,
          { color: 'rgba(52, 48, 46, 0.68)', speed: 40, gravity: -60, size: 6, life: 0.75 }
        );
      }
      continue;
    }

    // ========================================================
    // B. AWACS RADAR PLANE AI (HOVERS MID-FIELD + GUIDES EVASION!)
    // ========================================================
    if (e.cfg.isRadar) {
      const hoverX = towerRightEdge + (L.worldW - towerRightEdge) * 0.5;
      const hoverY = clamp(airBand.minY + (airBand.maxY - airBand.minY) * 0.34, airBand.minY + 10, airBand.maxY - 20);
      const orbitX = hoverX + Math.cos(e.bobPhase * 0.45) * (L.isPortrait ? 26 : 42);
      const orbitY = hoverY + Math.sin(e.bobPhase * 0.72) * 14;

      if (Math.abs(e.surgeVx || 0) > 0.5) {
        e.x = clamp(e.x + e.surgeVx * dt, towerRightEdge + 60, L.worldW + 200);
        e.surgeVx *= Math.exp(-4.0 * dt);
      } else {
        e.surgeVx = 0;
      }

      const dx = orbitX - e.x;
      const dy = orbitY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const move = Math.min(dist, e.speed * 1.15 * enemyDt);
      e.x += (dx / dist) * move;
      e.y += (dy / dist) * move;
      e.cruiseY = e.y;
      e.listAngle = clamp((dy / Math.max(40, dist)) * 0.22, -0.22, 0.22);

      const dmgRatioR = 1 - clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
      if (dmgRatioR > 0.45 && Math.random() < dt * 4.5) {
        fx.spawnParticles(e.x, e.y - 4, 1, {
          color: 'rgba(65, 60, 56, 0.58)', speed: 32, gravity: -54, size: 5, life: 0.72,
        });
      }
      continue;
    }

    // ========================================================
    // C. ESCORT INTERCEPTOR JET AI (NON-ATTACKING BODYGUARD!)
    // ========================================================
    if (e.cfg.isEscort) {
      const patrolX = towerRightEdge + (L.isPortrait ? 76 : 104) + ((e.id % 4) * 24);
      const patrolY = clamp(airBand.minY + ((e.id % 7) / 6) * (airBand.maxY - airBand.minY), 108, L.seaY - 125);

      // Phase 1: Sprint rapidly to front of tower first!
      if (!e.escortReachedFront) {
        const dx = patrolX - e.x;
        const dy = patrolY - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = e.speed * 1.45 * enemyDt;
        if (dist <= step + 8) {
          e.x = patrolX;
          e.y = patrolY;
          e.escortReachedFront = true;
        } else {
          e.x += (dx / dist) * step;
          e.y += (dy / dist) * step;
        }
        e.listAngle = clamp(dy * 0.003, -0.35, 0.35);
        continue;
      }

      // Phase 2: Actively intercept incoming player projectiles heading toward other aircraft!
      let targetX = patrolX;
      let targetY = patrolY + Math.sin(e.bobPhase * 1.3) * 14;
      let bestScore = Infinity;

      const projs = state.playerProjs || [];
      for (let pIdx = 0; pIdx < projs.length; pIdx++) {
        const p = projs[pIdx];
        if (p.vx <= 40 || p.x < towerRightEdge + 20) continue;
        for (let aIdx = 0; aIdx < state.enemies.length; aIdx++) {
          const ally = state.enemies[aIdx];
          if (ally.dead || ally === e || !ally.cfg.air || ally.cfg.isEscort) continue;
          if (ally.x < p.x - 10) continue;
          const dxA = ally.x - p.x;
          const dyA = ally.y - p.y;
          const distA = Math.hypot(dxA, dyA);
          if (distA > 290) continue;
          const leadT = clamp(distA / Math.max(240, Math.hypot(p.vx, p.vy)), 0.06, 0.28);
          const ix = clamp(p.x + p.vx * leadT * 0.72, towerRightEdge + 52, L.worldW - 45);
          const iy = clamp(p.y + p.vy * leadT * 0.72, 95, L.seaY - 95);
          const myDist = Math.hypot(ix - e.x, iy - e.y);
          const score = myDist + distA * 0.45;
          if (score < bestScore) {
            bestScore = score;
            targetX = ix;
            targetY = iy;
          }
        }
      }

      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dashSpeed = bestScore < Infinity ? (e.speed * 2.15) : (e.speed * 1.05);
      const move = Math.min(dist, dashSpeed * enemyDt);
      e.x += (dx / dist) * move;
      e.y += (dy / dist) * move;
      e.listAngle = clamp((dy / Math.max(40, dist)) * 0.45, -0.45, 0.45);
      continue;
    }

    // ========================================================
    // D. AIR UNITS PHYSICS (BALLOONS vs POWERED AIRCRAFT)
    // ========================================================
    if (e.cfg.air) {
      let radarJukeDir = 0;
      // Enhanced Radar Plane Guidance: agile multi-projectile threat evasion for all aircraft!
      if (hasAliveRadar && !e.crashing && !e.descendingToTower) {
        const projs = state.playerProjs || [];
        let threatCount = 0;
        let upRisk = 0;
        let downRisk = 0;
        let nearestDist = Infinity;
        let nearestPredY = e.y;

        for (let pIdx = 0; pIdx < projs.length; pIdx++) {
          const p = projs[pIdx];
          if (p.vx <= 30) continue;
          const dxP = e.x - p.x;
          if (dxP < 8 || dxP > 340) continue;
          const tHit = dxP / Math.max(120, p.vx);
          const predY = p.y + p.vy * tHit + 0.5 * 520 * tHit * tHit;
          const dy = predY - e.y;
          if (Math.abs(dy) < 66) {
            threatCount++;
            const w = (1 - dxP / 350) * (1 - Math.abs(dy) / 72);
            if (dy <= 0) upRisk += w;
            else downRisk += w;
            if (dxP < nearestDist) {
              nearestDist = dxP;
              nearestPredY = predY;
            }
          }
        }
        if (threatCount > 0) {
          // Pick the clearer vertical lane, respecting sky-band margins so units never pin to edges
          const nearTop = e.cruiseY <= airBand.minY + 28;
          const nearBot = e.cruiseY >= airBand.maxY - 28;
          if (nearTop) radarJukeDir = 1;
          else if (nearBot) radarJukeDir = -1;
          else if (Math.abs(upRisk - downRisk) > 0.08) radarJukeDir = upRisk > downRisk ? 1 : -1;
          else radarJukeDir = (e.y <= nearestPredY) ? -1 : 1;

          const jukeSpeed = e.cfg.isAircraft ? 235 : 125;
          e.cruiseY = clamp(e.cruiseY + radarJukeDir * jukeSpeed * dt, airBand.minY, airBand.maxY);
          // Slight evasive micro-brake/weave on imminent impact
          if (e.cfg.isAircraft && nearestDist < 150) {
            e.x = Math.min(L.worldW - 20, e.x + 36 * dt);
          }
        }
      }

      if (e.cfg.isAircraft) {
        // Powered aircraft (Heli / Fighter / Drone / Heavy Bomber): crisp flight & smooth altitude tracking
        if (Math.abs(e.surgeVx || 0) > 0.5) {
          e.x = clamp(e.x + e.surgeVx * dt, towerRightEdge - 40, L.worldW + 240);
          e.surgeVx *= Math.exp(-4.0 * dt);
        } else {
          e.surgeVx = 0;
        }
        const desiredY = e.cruiseY + Math.sin(e.bobPhase) * 4;
        e.y += (desiredY - e.y) * Math.min(1, dt * (radarJukeDir !== 0 ? 15.0 : 6.5));
        const targetPitch = e.descendingToTower
          ? -0.18
          : (radarJukeDir !== 0 ? radarJukeDir * 0.28 : Math.cos(e.bobPhase) * 0.04);
        e.listAngle = (e.listAngle || 0) + (targetPitch - (e.listAngle || 0)) * Math.min(1, dt * 10);
      } else {
        stepAirshipPhysics(e, e.cruiseY, dt, towerRightEdge - 40, L.worldW + 220, state.windX || 0);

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
          if (Math.random() < dt * 14) {
            fx.spawnParticles(e.x, e.y - 26, 1, {
              color: 'rgba(55,50,46,0.72)', speed: 42, gravity: -60, size: 5.5, life: 0.62,
            });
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
            if (
              Math.abs(other.x - e.x) < (other.cfg.width + e.cfg.width) * 0.42 &&
              e.y >= other.y - other.cfg.height - 8
            ) {
              fx.damageEnemyHull(other, Math.round(e.maxHp * 0.9), {
                ignoreArmor: true, burnDps: 20, burnDur: 3.5, breachForce: true,
              });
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
      }
    } else {
      const waveY = getWaveY(e.x);
      const waveSlope = (getWaveY(e.x + 12) - getWaveY(e.x - 12)) / 24;
      stepShipBuoyancy(e, waveY, waveSlope, dt, towerRightEdge - 40, L.worldW + 220);

      // Active Hull Flooding
      if (e.floodRate > 0) {
        e.floodLevel = clamp((e.floodLevel || 0) + e.floodRate * dt, 0, 1);
        e.hp -= e.maxHp * e.floodRate * 0.42 * dt;
        if (Math.random() < dt * 5) {
          fx.spawnParticles(e.x + (Math.random() - 0.5) * e.cfg.width * 0.4, e.y, 1, {
            color: 'rgba(215, 248, 255, 0.85)', speed: 45, gravity: 240, size: 2.5, life: 0.35,
          });
        }
        if (e.hp <= 0 || e.floodLevel >= 0.98) {
          fx.sinkEnemyShip(e, false);
          continue;
        }
      }
    }

    // 2. Structural Damage Smoke & Burn DoT
    const dmgRatio = 1 - clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
    if (dmgRatio > 0.45 && Math.random() < dt * 4.5) {
      fx.spawnParticles(
        e.x + (Math.random() - 0.5) * e.cfg.width * 0.35,
        e.y - (e.cfg.air ? 6 : e.cfg.height),
        1,
        { color: 'rgba(65, 60, 56, 0.58)', speed: 32, gravity: -54, size: 5, life: 0.72 }
      );
    }
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      e.hp -= e.burnDps * dt;
      if (e.cfg.air && e.cfg.hasBalloon && e.balloonHp > 0) {
        e.balloonHp -= e.burnDps * 0.55 * dt;
        if (e.balloonHp <= 0) {
          e.balloonHp = 0;
          if (fx.onBalloonRupture) {
            fx.onBalloonRupture(e, e.x, e.y + (e.cfg.balloonOy || -44), 0, -80);
          } else {
            e.crashing = true;
            fx.playBalloonPop();
          }
        }
      }
      if (e.hp <= 0) {
        fx.sinkEnemyShip(e, false);
        continue;
      }
    }

    // 3. Unmanned Ship Founders & Sinks (skip for unmanned aircraft like drones!)
    if (e.crew && e.crew.length > 0 && !e.cfg.isAircraft) {
      let aliveCrew = 0;
      for (let cIdx = 0; cIdx < e.crew.length; cIdx++) {
        if (e.crew[cIdx].alive) aliveCrew++;
      }
      if (aliveCrew === 0) {
        e.unmannedTimer += dt;
        e.floodRate = Math.max(e.floodRate || 0, 0.28);
        e.hp -= e.maxHp * 0.34 * dt;
        if (e.unmannedTimer > 1.8 || e.hp <= 0) {
          fx.sinkEnemyShip(e, false);
          continue;
        }
        continue;
      }
    }

    // 4. Nonstop Charge Straight to the Tower (NEVER stops to attack!)
    e.stopped = false;
    const sailSlow = (e.cfg.hasSail && e.sailHp <= 0) ? 0.45 : 1.0;
    const moveSpeed = e.speed * sailSlow * (state.rushTimer > 0 ? 1.55 : 1.0);
    const bowX = e.x - e.cfg.width * 0.42;

    if (e.cfg.air) {
      // Air enemies arriving at the tower enter a descending approach down to the tower mid-section!
      if (e.descendingToTower || bowX <= defeatLineX + 14) {
        e.descendingToTower = true;
        const holdX = towerRightEdge + e.cfg.width * 0.34;
        if (e.x > holdX) {
          e.x = Math.max(holdX, e.x - moveSpeed * 0.35 * enemyDt);
        } else if (e.x < holdX - 6) {
          e.x = Math.min(holdX, e.x + 28 * enemyDt);
        }
        const descendSpeed = Math.max(52, moveSpeed * 0.85);
        e.cruiseY = Math.min(towerMidY, e.cruiseY + descendSpeed * enemyDt);

        if (e.y >= towerMidY - 10) {
          fx.onEnemyReachedTower(e);
          return;
        }
      } else {
        e.x -= moveSpeed * enemyDt;
      }
    } else {
      e.x -= moveSpeed * enemyDt;

      if (Math.random() < dt * 5.5) {
        fx.spawnParticles(e.x - e.cfg.width * 0.42, getWaveY(e.x) + 3, 1, {
          color: 'rgba(235, 253, 255, 0.85)', speed: 56, gravity: 185, size: 2.5, life: 0.32, spread: 1.0, angle: -0.9,
        });
      }

      if (bowX <= defeatLineX) {
        fx.onEnemyReachedTower(e);
        return;
      }
    }
  }
}
