// ============================================================
// THROW — Infinite 3-Stone Stress-Relief Mode Rush AI
// Enemies NEVER stop to attack or heal; they charge straight
// toward the tower at normal speed. Reaching the tower = defeat!
// ============================================================

import { clamp, stepShipBuoyancy, stepAirshipPhysics } from '../physics.js?v=5.0';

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

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;

    e.bobPhase += dt * 3.4;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);

    // 1. Physics Integration: Buoyancy (Sea) vs Gas-Lift (Air)
    if (e.cfg.air) {
      stepAirshipPhysics(e, e.cruiseY, dt, towerRightEdge - 40, L.worldW + 220);

      // Crashing airship spiral dive & mid-air ship-crush collision!
      if (e.crashing) {
        if (Math.random() < dt * 14) {
          fx.spawnParticles(e.x, e.y - 26, 1, {
            color: 'rgba(55,50,46,0.72)', speed: 42, gravity: -60, size: 5.5, life: 0.62,
          });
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
          e.crashing = true;
          fx.playBalloonPop();
          fx.addPopup(e.x, e.y - 46, '火焰燒穿氣球！', '#ffab40', 15);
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
    e.x -= moveSpeed * enemyDt;

    if (!e.cfg.air && Math.random() < dt * 5.5) {
      fx.spawnParticles(e.x - e.cfg.width * 0.42, getWaveY(e.x) + 3, 1, {
        color: 'rgba(235, 253, 255, 0.85)', speed: 56, gravity: 185, size: 2.5, life: 0.32, spread: 1.0, angle: -0.9,
      });
    }

    // 5. Instant Defeat upon Reaching the Tower!
    const bowX = e.x - e.cfg.width * 0.42;
    if (bowX <= defeatLineX) {
      fx.onEnemyReachedTower(e);
      return;
    }
  }
}
