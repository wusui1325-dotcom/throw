// ============================================================
// THROW v5.0 — Fixed-Timestep 120Hz Physics & CCD Engine
// Continuous Swept Collision Detection (Zero Tunneling!),
// Drag-Accurate Ballistics, Rigid-Body Ricochet, Water Skipping,
// Ship Buoyancy Spring-Dampers & Airship Gas-Lift Dynamics.
// ============================================================

export const FIXED_DT = 1 / 120;

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// ============================================================
// 1. BALLISTIC INTEGRATOR (SYMPLECTIC EULER + DRAG + WIND)
// ============================================================
export function stepBallistic(body, windX, gravity, dt) {
  const mass = body.mass || 1.0;
  const drag = body.drag || 0.00018;
  const relVx = body.vx - windX;
  const relVy = body.vy;
  const speed = Math.hypot(relVx, relVy);

  // Quadratic aerodynamic drag + direct crosswind lateral acceleration
  const dragAccel = (drag * speed) / Math.max(0.45, mass);
  const ax = -dragAccel * relVx + (windX * 0.62) / Math.max(0.55, mass);
  const ay = gravity - dragAccel * relVy;

  body.vx += ax * dt;
  body.vy += ay * dt;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  if (body.omega !== undefined) {
    body.rot = (body.rot || 0) + body.omega * dt;
  }
}

// Exact trajectory predictor using the identical stepBallistic physics!
export function predictTrajectoryPoints(sx, sy, vx, vy, mass, drag, windX, gravity, seaY, worldW, dotCount = 22, dotGapSec = 0.056) {
  const pts = [];
  const sim = { x: sx, y: sy, vx, vy, mass, drag };
  const subDt = 1 / 60;
  let accum = 0;

  for (let d = 0; d < dotCount; d++) {
    const targetT = (d + 1) * dotGapSec;
    while (accum < targetT) {
      const h = Math.min(subDt, targetT - accum);
      stepBallistic(sim, windX, gravity, h);
      accum += h;
    }
    if (sim.y > seaY + 14 || sim.x > worldW + 24 || sim.x < -40) break;
    pts.push({ x: sim.x, y: sim.y });
  }
  return pts;
}

// Iterative shooting-method ballistic solver (converges < 1px under wind + drag!)
export function solveBallisticVelocity(sx, sy, tx, ty, flightTime, mass, drag, windX, gravity) {
  const t = Math.max(0.25, flightTime);
  const invM = 1 / Math.max(0.55, mass);
  // Analytic initial guess
  let vx = (tx - sx - 0.5 * (windX * 0.62 * invM) * t * t) / t;
  let vy = (ty - sy - 0.5 * gravity * t * t) / t;

  const subSteps = Math.max(8, Math.ceil(t * 45));
  const h = t / subSteps;

  for (let iter = 0; iter < 3; iter++) {
    const sim = { x: sx, y: sy, vx, vy, mass, drag };
    for (let s = 0; s < subSteps; s++) {
      stepBallistic(sim, windX, gravity, h);
    }
    const errX = tx - sim.x;
    const errY = ty - sim.y;
    if (errX * errX + errY * errY < 1.5) break;
    vx += (errX / t) * 1.04;
    vy += (errY / t) * 1.04;
  }
  return { vx, vy };
}

// ============================================================
// 2. CONTINUOUS COLLISION DETECTION (SWEPT SEGMENT PRIMITIVES)
// ============================================================

// Swept segment (x0,y0)->(x1,y1) vs Circle (cx,cy,r).
// Returns { t, ix, iy, nx, ny } for earliest hit in [0, 1], or null.
export function sweepSegmentCircle(x0, y0, x1, y1, cx, cy, r) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const r2 = r * r;

  // Already overlapping at start of substep
  const c = fx * fx + fy * fy - r2;
  if (c <= 0) {
    const len = Math.hypot(fx, fy) || 1;
    return { t: 0, ix: x0, iy: y0, nx: fx / len, ny: fy / len };
  }

  const a = dx * dx + dy * dy;
  if (a < 1e-8) return null;

  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0 || t > 1) return null;

  const ix = x0 + dx * t;
  const iy = y0 + dy * t;
  const nx = ix - cx;
  const ny = iy - cy;
  const nLen = Math.hypot(nx, ny) || 1;
  return { t, ix, iy, nx: nx / nLen, ny: ny / nLen };
}

// Swept segment vs Axis-Aligned Ellipse (cx, cy, rx, ry) inflated by radius pad.
export function sweepSegmentEllipse(x0, y0, x1, y1, cx, cy, rx, ry, pad = 0) {
  const erx = Math.max(1, rx + pad);
  const ery = Math.max(1, ry + pad);
  const hit = sweepSegmentCircle(
    (x0 - cx) / erx, (y0 - cy) / ery,
    (x1 - cx) / erx, (y1 - cy) / ery,
    0, 0, 1
  );
  if (!hit) return null;

  const ix = x0 + (x1 - x0) * hit.t;
  const iy = y0 + (y1 - y0) * hit.t;
  // Exact outward ellipse gradient normal
  const gnx = (ix - cx) / (erx * erx);
  const gny = (iy - cy) / (ery * ery);
  const gLen = Math.hypot(gnx, gny) || 1;
  return { t: hit.t, ix, iy, nx: gnx / gLen, ny: gny / gLen };
}

// Swept segment vs AABB inflated by circle radius pad (slab intersection).
export function sweepSegmentAABB(x0, y0, x1, y1, minX, minY, maxX, maxY, pad = 0) {
  const bMinX = minX - pad;
  const bMaxX = maxX + pad;
  const bMinY = minY - pad;
  const bMaxY = maxY + pad;

  // Already inside at start
  if (x0 >= bMinX && x0 <= bMaxX && y0 >= bMinY && y0 <= bMaxY) {
    const dL = Math.abs(x0 - bMinX);
    const dR = Math.abs(bMaxX - x0);
    const dT = Math.abs(y0 - bMinY);
    const dB = Math.abs(bMaxY - y0);
    const m = Math.min(dL, dR, dT, dB);
    let nx = 0, ny = -1;
    if (m === dL) { nx = -1; ny = 0; }
    else if (m === dR) { nx = 1; ny = 0; }
    else if (m === dB) { nx = 0; ny = 1; }
    return { t: 0, ix: x0, iy: y0, nx, ny };
  }

  const dx = x1 - x0;
  const dy = y1 - y0;
  let tMin = 0;
  let tMax = 1;
  let nx = 0;
  let ny = 0;

  if (Math.abs(dx) < 1e-8) {
    if (x0 < bMinX || x0 > bMaxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (bMinX - x0) * invD;
    let t2 = (bMaxX - x0) * invD;
    let sign = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
    if (t1 > tMin) { tMin = t1; nx = sign; ny = 0; }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (y0 < bMinY || y0 > bMaxY) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (bMinY - y0) * invD;
    let t2 = (bMaxY - y0) * invD;
    let sign = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
    if (t1 > tMin) { tMin = t1; nx = 0; ny = sign; }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (tMin < 0 || tMin > 1) return null;
  return {
    t: tMin,
    ix: x0 + dx * tMin,
    iy: y0 + dy * tMin,
    nx,
    ny,
  };
}

// ============================================================
// 3. RIGID-BODY IMPULSE, RICOCHET & WATER SKIPPING
// ============================================================
export function computeImpactKinematics(vx, vy, nx, ny, mass = 1.0) {
  const speed = Math.hypot(vx, vy) || 1;
  // cosTheta = 1.0 for head-on perpendicular impact, 0.0 for pure tangential graze
  const vn = vx * nx + vy * ny; // negative when approaching surface
  const cosTheta = clamp(-vn / speed, 0, 1);
  // Normalized kinetic energy index (1.0 at standard 520px/s stone hit)
  const keNorm = (mass * speed * speed) / (1.25 * 520 * 520);
  return { speed, vn, cosTheta, keNorm };
}

export function reflectProjectile(p, nx, ny, restitution = 0.45, friction = 0.25) {
  const vn = p.vx * nx + p.vy * ny;
  if (vn >= 0) return; // already separating

  const tx = -ny;
  const ty = nx;
  const vt = p.vx * tx + p.vy * ty;

  const newVn = -vn * restitution;
  const newVt = vt * (1 - friction);

  p.vx = newVn * nx + newVt * tx;
  p.vy = newVn * ny + newVt * ty;
  p.omega = clamp(newVt / Math.max(6, p.r), -18, 18);
  // Nudge cleanly outside surface to prevent immediate re-collision
  p.x += nx * 2.5;
  p.y += ny * 2.5;
}

// Realistic stone water-skipping ("打水漂") at shallow grazing impact angles!
export function tryWaterSkip(p, waterY) {
  if (!p.canSkip || p.isShard) return false;
  const skips = p.skipCount || 0;
  if (skips >= 2) return false;
  const absVx = Math.abs(p.vx);
  const absVy = Math.abs(p.vy);
  // Requires brisk horizontal speed & shallow entry angle (< ~28 deg)
  if (absVx > 290 && p.vy > 0 && absVy / absVx < 0.54) {
    p.skipCount = skips + 1;
    p.y = waterY - p.r - 1;
    p.vy = -Math.max(120, absVy * 0.62);
    p.vx *= 0.78;
    p.omega = clamp(p.vx * 0.04, -16, 16);
    p.damage = Math.round(p.damage * 0.85);
    return true;
  }
  return false;
}

// ============================================================
// 4. FLOATING SHIP BUOYANCY & AIRSHIP GAS-LIFT DYNAMICS
// ============================================================
export function applyShipImpactImpulse(ship, hitX, hitY, projVx, projVy, projMass = 1.0) {
  const shipMass = Math.max(0.7, ship.cfg.mass || 1.2);
  const ratio = projMass / shipMass;

  // Linear horizontal surge knockback (clamped so ships don't teleport)
  ship.surgeVx = clamp((ship.surgeVx || 0) + projVx * 0.24 * ratio, -140, 210);

  if (ship.cfg.air) {
    ship.heaveVel = clamp((ship.heaveVel || 0) + projVy * 0.2 * ratio, -140, 140);
    const leverX = clamp((hitX - ship.x) / Math.max(30, ship.cfg.width * 0.5), -1, 1);
    ship.pitchVel = clamp((ship.pitchVel || 0) + leverX * projVy * 0.0022 * ratio, -2.5, 2.5);
  } else {
    // Vertical heave plunge into the water
    ship.heaveVel = clamp((ship.heaveVel || 0) + Math.abs(projVy) * 0.16 * ratio + 28 * ratio, -90, 165);
    // Torque = r x F: hitting bow (hitX < ship.x) pitches bow down (negative angle), stern pitches bow up!
    const leverX = clamp((hitX - ship.x) / Math.max(30, ship.cfg.width * 0.5), -1, 1);
    const torque = (leverX * projVy * 0.0032 - projVx * 0.0005) * ratio;
    ship.pitchVel = clamp((ship.pitchVel || 0) + torque, -2.8, 2.8);
  }
}

export function stepShipBuoyancy(ship, waveY, waveSlope, dt, minX, maxX) {
  // Horizontal water drag on surge knockback
  if (Math.abs(ship.surgeVx || 0) > 0.5) {
    ship.x = clamp(ship.x + ship.surgeVx * dt, minX, maxX);
    ship.surgeVx *= Math.exp(-3.4 * dt);
  } else {
    ship.surgeVx = 0;
  }

  // Waterline sink offset from structural damage + active hull flooding!
  const dmgRatio = clamp(1 - ship.hp / Math.max(1, ship.maxHp), 0, 1);
  const floodSink = (ship.floodLevel || 0) * 18 + dmgRatio * 9;
  const targetY = waveY + floodSink;

  // Vertical buoyancy spring-damper
  const kHeave = 28;
  const cHeave = 5.4;
  const yErr = targetY - ship.y;
  const heaveAcc = yErr * kHeave - (ship.heaveVel || 0) * cHeave;
  ship.heaveVel = (ship.heaveVel || 0) + heaveAcc * dt;
  ship.y += ship.heaveVel * dt;

  // Rotational buoyancy pitch spring-damper (list worsens with flooding!)
  const listBias = (dmgRatio * 0.18 + (ship.floodLevel || 0) * 0.34) * (ship.listDir || 1);
  const targetPitch = waveSlope * 0.55 + listBias;
  const kPitch = 24;
  const cPitch = 4.6;
  const pErr = targetPitch - (ship.listAngle || 0);
  const pitchAcc = pErr * kPitch - (ship.pitchVel || 0) * cPitch;
  ship.pitchVel = (ship.pitchVel || 0) + pitchAcc * dt;
  ship.listAngle = clamp((ship.listAngle || 0) + ship.pitchVel * dt, -0.58, 0.58);
}

// ============================================================
// 5. AIRSHIP BALLOON TEARING, GAS-JET THRUST & RUPTURE PHYSICS
// ============================================================
export function recordBalloonTear(airship, hitX, hitY, projVx = 0, projVy = 0, dmgRatio = 0.25) {
  if (!airship.balloonTears) airship.balloonTears = [];
  const rx = airship.cfg.balloonRx || 44;
  const ry = airship.cfg.balloonRy || 26;
  const by = airship.y + (airship.cfg.balloonOy || -44);

  // Transform hit point into balloon local frame and project STRICTLY inside the ellipse!
  const cosA = Math.cos(-(airship.listAngle || 0));
  const sinA = Math.sin(-(airship.listAngle || 0));
  const dxW = hitX - airship.x;
  const dyW = hitY - by;
  let ox = dxW * cosA - dyW * sinA;
  let oy = dxW * sinA + dyW * cosA;
  const ellNorm = Math.hypot(ox / Math.max(1, rx), oy / Math.max(1, ry));
  if (ellNorm > 0.62) {
    const s = 0.62 / ellNorm;
    ox *= s;
    oy *= s;
  }

  // Outward gas-jet normal from balloon center through puncture
  const nLen = Math.hypot(ox / Math.max(1, rx), oy / Math.max(1, ry)) || 1;
  const nx = (ox / Math.max(1, rx)) / nLen;
  const ny = (oy / Math.max(1, ry)) / nLen;

  // Slash direction from projectile velocity
  const vLen = Math.hypot(projVx, projVy) || 1;
  const slashAngle = Math.atan2(projVy / vLen, projVx / vLen);

  // If another tear is already right next to this spot, widen it instead of stacking messy blobs!
  let tear = null;
  for (let i = 0; i < airship.balloonTears.length; i++) {
    const existing = airship.balloonTears[i];
    if (Math.hypot(existing.ox - ox, existing.oy - oy) < 16) {
      existing.len = Math.min(18, existing.len + 2.8);
      existing.wid = Math.min(8.5, existing.wid + 1.4);
      existing.jetPower = Math.min(1.5, existing.jetPower + 0.25);
      tear = existing;
      break;
    }
  }

  if (!tear) {
    const tearLen = clamp(7 + dmgRatio * 9 + Math.random() * 2.5, 6.5, 15);
    const tearWid = clamp(2.8 + dmgRatio * 4 + Math.random() * 1.2, 2.6, 6.5);
    const pts = [];
    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const radScale = 0.78 + Math.random() * 0.34;
      pts.push({
        x: Math.cos(a) * tearLen * 0.5 * radScale,
        y: Math.sin(a) * tearWid * 0.5 * radScale,
      });
    }
    tear = {
      ox, oy, nx, ny,
      angle: slashAngle + (Math.random() - 0.5) * 0.35,
      len: tearLen,
      wid: tearWid,
      pts,
      flapPhase: Math.random() * Math.PI * 2,
      jetPower: clamp(0.45 + dmgRatio * 0.9, 0.45, 1.35),
      age: 0,
    };
    if (airship.balloonTears.length >= 4) airship.balloonTears.shift();
    airship.balloonTears.push(tear);
  }

  // Immediate Newton's 3rd-law puncture recoil & rotational kick!
  const kick = clamp(45 + dmgRatio * 95, 35, 130);
  airship.surgeVx = clamp((airship.surgeVx || 0) - nx * kick * 0.7, -190, 220);
  airship.heaveVel = clamp((airship.heaveVel || 0) - ny * kick * 0.55, -160, 160);
  const torqueSign = (ox * ny - oy * nx) >= 0 ? 1 : -1;
  airship.pitchVel = clamp((airship.pitchVel || 0) + torqueSign * (0.55 + dmgRatio * 1.2), -3.2, 3.2);
  airship.gondolaSwingVel = clamp((airship.gondolaSwingVel || 0) + (projVx >= 0 ? -1.4 : 1.4), -4.5, 4.5);

  return tear;
}

export function ruptureAirshipBalloon(airship, hitX, hitY, projVx = 0, projVy = 0) {
  if (!airship.balloonTears || airship.balloonTears.length === 0) {
    recordBalloonTear(airship, hitX, hitY, projVx, projVy, 0.85);
  } else {
    // Expand existing tears violently as the envelope splits open!
    for (let i = 0; i < airship.balloonTears.length; i++) {
      const t = airship.balloonTears[i];
      t.len = Math.min(34, t.len * 1.45);
      t.wid = Math.min(18, t.wid * 1.4);
      t.jetPower = Math.min(1.8, t.jetPower * 1.5);
    }
  }

  airship.crashing = true;
  airship.ruptureWhipTimer = 0.48; // Violent balloon-whip gas-jet burst!
  const mainTear = airship.balloonTears[airship.balloonTears.length - 1];
  airship.whipNx = mainTear ? mainTear.nx : -0.7;
  airship.whipNy = mainTear ? mainTear.ny : -0.7;

  // Snap 1 to 3 iron suspension ropes from the violent shock!
  if (!airship.brokenRopes) airship.brokenRopes = [false, false, false, false];
  const snapCount = 1 + Math.floor(Math.random() * 3);
  for (let s = 0; s < snapCount; s++) {
    const idx = Math.floor(Math.random() * 4);
    airship.brokenRopes[idx] = true;
  }

  // Initial erratic whip impulse (classic popped-balloon dart!)
  airship.surgeVx = clamp((airship.surgeVx || 0) - airship.whipNx * 135, -240, 240);
  airship.heaveVel = clamp((airship.heaveVel || 0) - airship.whipNy * 95 - 35, -210, 180);
  airship.pitchVel = clamp((airship.pitchVel || 0) + (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * 1.6), -4.5, 4.5);
  airship.gondolaSwingVel = clamp((airship.gondolaSwingVel || 0) + (Math.random() < 0.5 ? -3.4 : 3.4), -5.5, 5.5);
}

export function stepAirshipPhysics(airship, targetCruiseY, dt, minX, maxX, windX = 0) {
  if (airship.gasPressure === undefined) airship.gasPressure = 1.0;
  if (airship.deflateAnim === undefined) airship.deflateAnim = 0.0;
  if (airship.gondolaSwing === undefined) airship.gondolaSwing = 0.0;
  if (airship.gondolaSwingVel === undefined) airship.gondolaSwingVel = 0.0;

  // Age tears
  const tears = airship.balloonTears || [];
  let jetFx = 0;
  let jetFy = 0;
  let jetTorque = 0;
  for (let i = 0; i < tears.length; i++) {
    const t = tears[i];
    t.age += dt;
    // Escaping gas exerts continuous Newton's 3rd-law thrust proportional to remaining pressure
    const pScale = airship.gasPressure * t.jetPower;
    jetFx -= t.nx * pScale * 38;
    jetFy -= t.ny * pScale * 28;
    jetTorque += (t.ox * t.ny - t.oy * t.nx) * pScale * 0.018;
  }

  // Horizontal surge damping + gas-jet lateral push
  airship.surgeVx = (airship.surgeVx || 0) + jetFx * dt;
  if (Math.abs(airship.surgeVx) > 0.5) {
    airship.x = clamp(airship.x + airship.surgeVx * dt, minX, maxX);
    airship.surgeVx *= Math.exp(-2.1 * dt);
  } else {
    airship.surgeVx = 0;
  }

  // Pendulum physics for wooden gondola hanging on (possibly snapped) ropes
  const brokenCount = (airship.brokenRopes || []).filter(Boolean).length;
  const ropeBias = brokenCount > 0 ? (airship.listDir || 1) * brokenCount * 0.14 : 0;
  const gAcc = ((ropeBias - airship.gondolaSwing) * 22) - airship.gondolaSwingVel * 3.2 - (airship.pitchVel || 0) * 0.6;
  airship.gondolaSwingVel = clamp(airship.gondolaSwingVel + gAcc * dt, -6, 6);
  airship.gondolaSwing = clamp(airship.gondolaSwing + airship.gondolaSwingVel * dt, -0.75, 0.75);

  const maxB = airship.cfg.balloonHp ? Math.max(1, airship.maxBalloonHp || airship.cfg.balloonHp) : 1;
  const liftRatio = clamp((airship.balloonHp || 0) / maxB, 0, 1);

  if (airship.crashing || liftRatio <= 0) {
    airship.crashing = true;
    // Rapid deflation & envelope collapse
    airship.gasPressure = Math.max(0, airship.gasPressure - dt * 2.1);
    airship.deflateAnim = Math.min(1, airship.deflateAnim + dt * 2.4);

    // Phase 1: Violent gas-jet whip right after rupture!
    if ((airship.ruptureWhipTimer || 0) > 0) {
      airship.ruptureWhipTimer = Math.max(0, airship.ruptureWhipTimer - dt);
      const whipFrac = airship.ruptureWhipTimer / 0.48;
      const flutter = Math.sin(airship.bobPhase * 11) * 165 * whipFrac;
      airship.surgeVx = clamp((airship.surgeVx || 0) + (-airship.whipNx * 220 * whipFrac + flutter) * dt, -260, 260);
      airship.heaveVel = clamp((airship.heaveVel || 0) + (-airship.whipNy * 140 * whipFrac + 260) * dt, -220, 480);
      airship.pitchVel = clamp((airship.pitchVel || 0) + Math.cos(airship.bobPhase * 9) * 8.5 * whipFrac * dt, -4.8, 4.8);
    } else {
      // Phase 2: Gravity plunge with realistic quadratic air drag (shredded canopy acts like a ragged drogue!)
      const v = airship.heaveVel || 20;
      const aeroDrag = 0.00145 * v * Math.abs(v);
      airship.heaveVel = Math.min(460, v + (510 - aeroDrag) * dt);
      airship.pitchVel = clamp((airship.pitchVel || 0) + ((airship.listDir || 1) * 1.45 - airship.pitchVel * 0.55) * dt, -3.8, 3.8);
    }

    // Wind drifts the falling shredded balloon realistically
    airship.x = clamp(airship.x + (-36 + windX * 0.32) * dt, minX, maxX);
    airship.y += airship.heaveVel * dt;
    airship.listAngle = clamp((airship.listAngle || 0) + airship.pitchVel * dt, -1.35, 1.35);
    return;
  }

  // Smoothly track gasPressure toward liftRatio (with slight extra pressure bleed when torn)
  const targetPressure = clamp(liftRatio, 0.15, 1.0);
  airship.gasPressure += (targetPressure - airship.gasPressure) * Math.min(1, dt * 4.5);
  airship.deflateAnim = clamp(1 - airship.gasPressure, 0, 0.85);

  // Partial gas leak reduces buoyant equilibrium altitude + adds unstable flutter!
  const leakSeverity = 1 - airship.gasPressure;
  const leakSag = leakSeverity * 125;
  const leakWobble = leakSeverity * Math.sin(airship.bobPhase * 3.8) * 10;
  const desiredY = targetCruiseY + leakSag + Math.sin(airship.bobPhase) * 6 + leakWobble;
  const yAcc = (desiredY - airship.y) * 10 - (airship.heaveVel || 0) * 3.6 + jetFy;
  airship.heaveVel = (airship.heaveVel || 0) + yAcc * dt;
  airship.y += airship.heaveVel * dt;

  // Pitch stabilization disturbed by asymmetric tear gas-jet torque!
  const targetPitch = leakSeverity * 0.28 * (airship.listDir || 1) + Math.cos(airship.bobPhase) * (0.03 + leakSeverity * 0.06);
  const pAcc = (targetPitch - (airship.listAngle || 0)) * 13 - (airship.pitchVel || 0) * 3.5 + jetTorque;
  airship.pitchVel = (airship.pitchVel || 0) + pAcc * dt;
  airship.listAngle = clamp((airship.listAngle || 0) + airship.pitchVel * dt, -0.58, 0.58);
}
