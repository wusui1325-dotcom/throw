// ============================================================
// THROW — Infinite 3-Stone Stress-Relief Mode Rush AI
// Enemies NEVER stop to attack or heal; they charge straight
// toward the tower at normal speed. Sea ships reaching the
// tower trigger defeat immediately; air enemies descend to the
// mid-section of the tower before triggering defeat!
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

export function stepRushEnemiesAI(state, L, dt, enemyDt, getWaveY, fx) {
  const towerRightEdge = L.towerX + L.towerW * 0.5;
  const defeatLineX = towerRightEdge + 10;
  const towerMidY = L.towerTopY + (L.towerBaseY - L.towerTopY) * 0.52;

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;

    e.bobPhase += dt * 3.4;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);

    // 1. Physics Integration: Buoyancy (Sea) vs Gas-Lift (Air)
    if (e.cfg.air) {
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
            fx.addPopup(other.x, other.y - 58, '飛艇墜毀砸船！', '#ffab40', 16);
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
          fx.addPopup(e.x, e.y - e.cfg.height - 34, '船艙進水沉沒！', '#7ce5ff', 14);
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
        e.y - (e.cfg.air ? 10 : e.cfg.height),
        1,
        { color: 'rgba(65, 60, 56, 0.58)', speed: 32, gravity: -54, size: 5, life: 0.72 }
      );
    }
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      e.hp -= e.burnDps * dt;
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
      if (e.hp <= 0) {
        fx.sinkEnemyShip(e, false);
        continue;
      }
    }

    // 3. Unmanned Ship Founders & Sinks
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

    // 4. Nonstop Charge Straight to the Tower (NEVER stops to attack!)
    e.stopped = false;
    const sailSlow = (e.cfg.hasSail && e.sailHp <= 0) ? 0.45 : 1.0;
    const moveSpeed = e.speed * sailSlow * (state.rushTimer > 0 ? 1.55 : 1.0);
    const bowX = e.x - e.cfg.width * 0.42;

    if (e.cfg.air) {
      // Air enemies arriving at the tower enter a descending approach down to the tower mid-section!
      if (e.descendingToTower || bowX <= defeatLineX + 14) {
        if (!e.descendingToTower) {
          e.descendingToTower = true;
          fx.addPopup(e.x, e.y - 54, '飛艇降高逼近塔樓！', '#ffab40', 14);
        }
        // Gently hold beside the tower wall while descending
        const holdX = towerRightEdge + e.cfg.width * 0.34;
        if (e.x > holdX) {
          e.x = Math.max(holdX, e.x - moveSpeed * 0.35 * enemyDt);
        } else if (e.x < holdX - 6) {
          e.x = Math.min(holdX, e.x + 28 * enemyDt);
        }
        // Descend smoothly toward tower mid-section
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

      // Sea ships: Instant Defeat upon Reaching the Tower!
      if (bowX <= defeatLineX) {
        fx.onEnemyReachedTower(e);
        return;
      }
    }
  }
}
