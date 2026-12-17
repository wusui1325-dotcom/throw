// ============================================================
// THROW — Infinite 3-Stone Exclusive Vector Renderer
// Detailed Aircraft Carrier Boss (Retractable Special Cage),
// Light Helicopter, Fighter, Enlarged Drone, Heavy Bomber,
// Escort Interceptor, AWACS Radar Plane & 3-Stage Sea Zones
// ============================================================

import { clamp } from '../physics.js?v=5.2';

const INK = '#1b1d20';

function drawMiniBar(ctx, x, y, w, h, ratio, fillColor) {
  ctx.fillStyle = 'rgba(18, 22, 28, 0.72)';
  ctx.fillRect(x - w * 0.5, y, w, h);
  ctx.fillStyle = fillColor;
  ctx.fillRect(x - w * 0.5 + 1, y + 1, Math.max(0, (w - 2) * clamp(ratio, 0, 1)), h - 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w * 0.5, y, w, h);
}

export function drawInfSpecialEntity(ctx, e, elapsed) {
  const cfg = e.cfg;
  const flash = e.hitFlash > 0;
  const bobY = cfg.air ? Math.sin(e.bobPhase) * 3.5 : 0;

  ctx.save();
  ctx.globalAlpha = e.alpha !== undefined ? e.alpha : 1;
  ctx.translate(e.x, e.y + bobY);
  ctx.rotate(e.listAngle || 0);

  if (e.type === 'aircraftCarrier') {
    drawAircraftCarrier(ctx, e, elapsed, flash);
  } else if (e.type === 'lightHeli') {
    drawLightHelicopter(ctx, e, elapsed, flash);
  } else if (e.type === 'fighterJet') {
    drawFighterJet(ctx, e, elapsed, flash);
  } else if (e.type === 'droneUnit') {
    drawDroneUnit(ctx, e, elapsed, flash);
  } else if (e.type === 'heavyBomber') {
    drawHeavyBomber(ctx, e, elapsed, flash);
  } else if (e.type === 'escortJet') {
    drawEscortJet(ctx, e, elapsed, flash);
  } else if (e.type === 'radarPlane') {
    drawRadarPlane(ctx, e, elapsed, flash);
  }

  ctx.restore();
}

// ============================================================
// 1. DETAILED AIRCRAFT CARRIER BOSS (WITH RETRACTABLE CAGE)
// ============================================================
function drawAircraftCarrier(ctx, e, elapsed, flash) {
  const w = e.cfg.width;
  const h = e.cfg.height;
  const halfW = w * 0.5;
  const deckY = -h - 6;
  const launching = (e.carrierLaunchTimer || 0) > 0;
  const shieldAnim = e.carrierShieldAnim !== undefined ? e.carrierShieldAnim : 1;
  const shieldAlive = (e.shieldHp || 0) > 0;

  // --- A. STARBOARD ISLAND SUPERSTRUCTURE (Multi-Deck Naval Bridge) ---
  const islX = halfW - 76;
  const islW = 50;
  ctx.save();
  // Exhaust funnel behind bridge
  ctx.fillStyle = flash ? '#fff0d4' : '#3a434e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(islX + 28, deckY);
  ctx.lineTo(islX + 32, deckY - 36);
  ctx.lineTo(islX + 46, deckY - 36);
  ctx.lineTo(islX + 48, deckY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f252b';
  ctx.fillRect(islX + 32, deckY - 36, 14, 6);

  // Lower island deckhouse
  const islGrad = ctx.createLinearGradient(islX, deckY - 48, islX, deckY);
  islGrad.addColorStop(0, flash ? '#fff2d6' : '#647282');
  islGrad.addColorStop(1, '#3d4754');
  ctx.fillStyle = islGrad;
  ctx.fillRect(islX, deckY - 26, islW - 8, 26);
  ctx.strokeRect(islX, deckY - 26, islW - 8, 26);

  // Upper command bridge overhang
  ctx.fillStyle = flash ? '#fff2d6' : '#586675';
  ctx.fillRect(islX - 4, deckY - 46, islW - 6, 20);
  ctx.strokeRect(islX - 4, deckY - 46, islW - 6, 20);

  // Panoramic cyan bridge windows (2 tiers!)
  ctx.fillStyle = '#7ce5ff';
  ctx.fillRect(islX - 1, deckY - 42, 34, 7);
  ctx.strokeRect(islX - 1, deckY - 42, 34, 7);
  // Window mullions
  ctx.strokeStyle = '#25313d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(islX + 10, deckY - 42); ctx.lineTo(islX + 10, deckY - 35);
  ctx.moveTo(islX + 21, deckY - 42); ctx.lineTo(islX + 21, deckY - 35);
  ctx.stroke();

  // Lower flight-control observation window
  ctx.fillStyle = '#ffe082';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.fillRect(islX + 3, deckY - 20, 18, 6);
  ctx.strokeRect(islX + 3, deckY - 20, 18, 6);

  // Lattice mast, dual whip antennas & rotating 3D radar array
  const mastX = islX + 14;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(mastX, deckY - 46);
  ctx.lineTo(mastX, deckY - 72);
  ctx.moveTo(mastX - 7, deckY - 56);
  ctx.lineTo(mastX + 7, deckY - 56);
  ctx.stroke();

  // Whip antennas
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(islX + 34, deckY - 46); ctx.lineTo(islX + 40, deckY - 68);
  ctx.moveTo(islX + 42, deckY - 36); ctx.lineTo(islX + 48, deckY - 58);
  ctx.stroke();

  // Rotating primary radar dish
  const radW = Math.max(3, 16 * Math.abs(Math.cos(elapsed * 4.2)));
  ctx.fillStyle = '#dfe7ef';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(mastX - radW, deckY - 75, radW * 2, 8);
  ctx.strokeRect(mastX - radW, deckY - 75, radW * 2, 8);
  // Red aviation beacon light
  const beaconAlpha = 0.45 + Math.sin(elapsed * 9) * 0.55;
  ctx.fillStyle = `rgba(255, 61, 61, ${beaconAlpha})`;
  ctx.beginPath();
  ctx.arc(mastX, deckY - 77, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- B. FLARED ARMORED HULL, SPONSONS & HANGAR BAYS ---
  const hullGrad = ctx.createLinearGradient(0, -h, 0, 12);
  hullGrad.addColorStop(0, flash ? '#ffe8cc' : '#637180');
  hullGrad.addColorStop(0.45, '#434e5b');
  hullGrad.addColorStop(0.85, '#2b333d');
  hullGrad.addColorStop(1, '#1e242b');
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-halfW - 14, -h + 5);
  ctx.lineTo(halfW + 10, -h + 5);
  ctx.lineTo(halfW + 2, 9);
  ctx.lineTo(-halfW + 20, 9);
  ctx.lineTo(-halfW + 6, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Structural deck overhang support struts under bow & stern
  ctx.strokeStyle = '#252c34';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let s = -4; s <= 4; s++) {
    const sx = s * 24;
    ctx.moveTo(sx, -h + 5);
    ctx.lineTo(sx - 6, -h + 15);
  }
  ctx.stroke();

  // Recessed illuminated hangar-bay openings along the hull side!
  const bays = [-58, -10, 38];
  for (let i = 0; i < bays.length; i++) {
    const bx = bays[i];
    ctx.fillStyle = '#1b2026';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.fillRect(bx, -32, 32, 18);
    ctx.strokeRect(bx, -32, 32, 18);
    // Warm amber hangar interior lighting glow
    const hGlow = ctx.createLinearGradient(bx, -32, bx, -14);
    hGlow.addColorStop(0, 'rgba(255, 202, 40, 0.55)');
    hGlow.addColorStop(1, 'rgba(255, 112, 67, 0.12)');
    ctx.fillStyle = hGlow;
    ctx.fillRect(bx + 2, -30, 28, 14);
    // Hangar shutter slats
    ctx.fillStyle = '#363f4a';
    ctx.fillRect(bx + 1, -31, 29, 4);
  }

  // Side sponson catwalk & defensive CIWS white radome pods
  ctx.fillStyle = '#4c5764';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillRect(-halfW + 8, -40, 28, 7);
  ctx.strokeRect(-halfW + 8, -40, 28, 7);
  ctx.fillStyle = '#e6edf5';
  ctx.beginPath();
  ctx.arc(-halfW + 20, -43, 5.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hull pennant number "80" on the bow
  ctx.fillStyle = 'rgba(240, 246, 252, 0.88)';
  ctx.font = '900 13px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('80', -halfW + 30, -18);

  // Crimson anti-fouling waterline stripe
  ctx.fillStyle = '#a83428';
  ctx.fillRect(-halfW + 16, 1, w - 16, 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-halfW + 16, 1, w - 16, 7);

  // --- C. ANGLED OVERHANGING FLIGHT DECK & CATAPULT RUNWAY ---
  ctx.fillStyle = flash ? '#fff3d6' : '#2f3640';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.fillRect(-halfW - 20, deckY, w + 34, 14);
  ctx.strokeRect(-halfW - 20, deckY, w + 34, 14);

  // Yellow safety edge border stripes along flight deck
  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(-halfW - 18, deckY + 1, w + 30, 2.2);
  ctx.fillRect(-halfW - 18, deckY + 10.5, w + 30, 2.2);

  // White dashed runway centerline & twin catapult tracks
  ctx.strokeStyle = launching ? '#ffd54f' : '#e0e6ed';
  ctx.lineWidth = 2.0;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(-halfW - 12, deckY + 6.5);
  ctx.lineTo(halfW - 72, deckY + 6.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arresting wires near stern
  ctx.strokeStyle = '#9aa8b8';
  ctx.lineWidth = 1.4;
  for (let a = 0; a < 3; a++) {
    const ax = halfW - 18 - a * 9;
    ctx.beginPath();
    ctx.moveTo(ax, deckY + 2);
    ctx.lineTo(ax, deckY + 12);
    ctx.stroke();
  }

  // Glowing catapult launch strip & emitter pylons during Mechanism 2!
  if (launching) {
    const pulse = 0.55 + Math.sin(elapsed * 24) * 0.45;
    ctx.fillStyle = `rgba(255, 202, 40, ${pulse})`;
    for (let i = 0; i < 6; i++) {
      const lx = -halfW - 8 + i * 24;
      ctx.beginPath();
      ctx.arc(lx, deckY + 1, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Damage cracks on hull
  if (e.cracks && e.cracks.length > 0) {
    ctx.strokeStyle = '#14171a';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < e.cracks.length; i++) {
      const cr = e.cracks[i];
      const cx = clamp(cr.ox, -halfW + 24, halfW - 24);
      const cy = clamp(cr.oy, -h + 10, -6);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(cr.ang) * 14, cy + Math.sin(cr.ang) * 10);
      ctx.stroke();
    }
  }

  // --- D. SPECIAL MECHANISM 1: RETRACTABLE REINFORCED IRON CAGE ---
  // Deck-mounted cage emitter pylons (always visible on bow & stern)
  ctx.fillStyle = shieldAnim < 0.3 ? '#ffab40' : '#4fc3f7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-halfW - 18, deckY - 6, 8, 8);
  ctx.strokeRect(-halfW - 18, deckY - 6, 8, 8);
  ctx.fillRect(halfW + 6, deckY - 6, 8, 8);
  ctx.strokeRect(halfW + 6, deckY - 6, 8, 8);

  if (shieldAlive && shieldAnim > 0.03) {
    const cageH = (h + 84) * shieldAnim;
    const cageRx = halfW + 26;
    const cageRy = Math.max(12, cageH * 0.62);

    ctx.save();
    // Armored energy-steel translucent dome
    const sGrad = ctx.createLinearGradient(0, -14 - cageRy, 0, 10);
    sGrad.addColorStop(0, `rgba(124, 229, 255, ${0.24 * shieldAnim})`);
    sGrad.addColorStop(0.65, `rgba(60, 92, 118, ${0.16 * shieldAnim})`);
    sGrad.addColorStop(1, `rgba(38, 56, 72, ${0.1 * shieldAnim})`);
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.ellipse(0, -14, cageRx, cageRy, 0, Math.PI, 0);
    ctx.lineTo(cageRx, 9);
    ctx.lineTo(-cageRx, 9);
    ctx.closePath();
    ctx.fill();

    // Outer heavy iron truss arch
    ctx.strokeStyle = flash ? '#fff3d6' : '#9eb3c7';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.ellipse(0, -14, cageRx, cageRy, 0, Math.PI, 0);
    ctx.stroke();

    // Inner cross-braced iron ribs
    ctx.strokeStyle = '#24303c';
    ctx.lineWidth = 2.2;
    for (let r = -4; r <= 4; r++) {
      const ang = Math.PI + ((r + 4.5) / 9) * Math.PI;
      const rx = Math.cos(ang) * cageRx;
      const ry = -14 + Math.sin(ang) * cageRy;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx * 0.9, 8);
      ctx.stroke();
    }
    // Dual horizontal steel ring beams
    ctx.strokeStyle = '#758a9e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-cageRx * 0.94, -14 - cageRy * 0.36);
    ctx.lineTo(cageRx * 0.94, -14 - cageRy * 0.36);
    ctx.moveTo(-cageRx * 0.74, -14 - cageRy * 0.7);
    ctx.lineTo(cageRx * 0.74, -14 - cageRy * 0.7);
    ctx.stroke();
    ctx.restore();
  }
}

// ============================================================
// 2. LIGHT ARMORED HELICOPTER (輕甲直升機)
// ============================================================
function drawLightHelicopter(ctx, e, elapsed, flash) {
  ctx.fillStyle = flash ? '#fff0d4' : '#5f7358';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(10, -4);
  ctx.lineTo(38, -7);
  ctx.lineTo(42, -16);
  ctx.lineTo(34, -16);
  ctx.lineTo(31, -3);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tSpin = Math.sin(elapsed * 55 + e.id) * 7;
  ctx.strokeStyle = '#23282e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(38, -11 - tSpin);
  ctx.lineTo(38, -11 + tSpin);
  ctx.stroke();

  ctx.strokeStyle = '#2c333a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, 13); ctx.lineTo(16, 13);
  ctx.moveTo(-18, 11); ctx.lineTo(-16, 13);
  ctx.moveTo(-8, 7); ctx.lineTo(-10, 13);
  ctx.moveTo(8, 7); ctx.lineTo(10, 13);
  ctx.stroke();

  ctx.fillStyle = flash ? '#fff3d6' : '#6c8264';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#7ce5ff';
  ctx.beginPath();
  ctx.ellipse(-15, -2, 9, 6.5, -0.15, Math.PI * 0.65, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-2, -11); ctx.lineTo(-2, -18);
  ctx.stroke();

  const rSpan = 30 + Math.sin(elapsed * 64 + e.id) * 6;
  ctx.strokeStyle = 'rgba(30, 35, 40, 0.85)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-2 - rSpan, -18);
  ctx.lineTo(-2 + rSpan, -18);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 232, 240, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2 - rSpan * 0.75, -19.5);
  ctx.lineTo(-2 + rSpan * 0.75, -19.5);
  ctx.stroke();

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -28, 36, 4.5, e.hp / e.maxHp, '#8bc34a');
}

// ============================================================
// 3. FIGHTER JET (戰鬥機)
// ============================================================
function drawFighterJet(ctx, e, elapsed, flash) {
  const flameLen = 10 + Math.sin(elapsed * 48 + e.id) * 4;
  ctx.fillStyle = '#ff9800';
  ctx.beginPath();
  ctx.moveTo(28, -3);
  ctx.lineTo(28 + flameLen, 0);
  ctx.lineTo(28, 3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = flash ? '#fff2d6' : '#7b8a99';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-32, 2);
  ctx.lineTo(-8, -5);
  ctx.lineTo(20, -5);
  ctx.lineTo(28, -14);
  ctx.lineTo(31, -14);
  ctx.lineTo(28, 4);
  ctx.lineTo(-20, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#c94332';
  ctx.beginPath();
  ctx.moveTo(-4, 1);
  ctx.lineTo(14, 1);
  ctx.lineTo(20, 10);
  ctx.lineTo(4, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.ellipse(-10, -4.5, 8, 3.5, -0.08, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -21, 36, 4.5, e.hp / e.maxHp, '#ff7043');
}

// ============================================================
// 4. ENLARGED DRONE UNIT (放大版蜂群無人機 — 3 個為一機種)
// ============================================================
function drawDroneUnit(ctx, e, elapsed, flash) {
  ctx.save();
  ctx.scale(1.38, 1.38);
  // Sleek enlarged dark-carbon delta-wing UAV
  ctx.fillStyle = flash ? '#fff3d6' : '#3a4450';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-25, 0);
  ctx.lineTo(-4, -9);
  ctx.lineTo(16, -12);
  ctx.lineTo(21, -7);
  ctx.lineTo(18, 0);
  ctx.lineTo(21, 7);
  ctx.lineTo(16, 12);
  ctx.lineTo(-4, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner armored fuselage spine
  ctx.fillStyle = '#536170';
  ctx.beginPath();
  ctx.ellipse(-3, 0, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wingtip crimson LED strobes
  ctx.fillStyle = '#ff5252';
  ctx.beginPath();
  ctx.arc(16, -10, 2.2, 0, Math.PI * 2);
  ctx.arc(16, 10, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Prominent glowing crimson optic sensor pod
  ctx.fillStyle = '#ff2a2a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-14, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning rear pusher propeller
  const pH = 5.5 + Math.sin(elapsed * 70 + e.id) * 3;
  ctx.strokeStyle = '#cfd8e0';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(22, -pH);
  ctx.lineTo(22, pH);
  ctx.stroke();
  ctx.restore();
}

// ============================================================
// 5. HEAVY BOMBER (轟炸機 — 極慢高血量)
// ============================================================
function drawHeavyBomber(ctx, e, elapsed, flash) {
  ctx.fillStyle = flash ? '#fff2d6' : '#4f5a66';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-48, 2);
  ctx.quadraticCurveTo(-46, -11, -24, -12);
  ctx.lineTo(36, -10);
  ctx.lineTo(48, -22);
  ctx.lineTo(52, -22);
  ctx.lineTo(48, 4);
  ctx.lineTo(30, 10);
  ctx.lineTo(-34, 11);
  ctx.quadraticCurveTo(-48, 10, -48, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#80d8ff';
  ctx.beginPath();
  ctx.ellipse(-34, -4, 9, 5, -0.1, Math.PI * 0.7, Math.PI * 1.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2f3740';
  ctx.fillRect(-14, 4, 24, 9);
  ctx.strokeRect(-14, 4, 24, 9);
  const pH = 7 + Math.sin(elapsed * 46 + e.id) * 3;
  ctx.strokeStyle = '#d6c19e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, 8.5 - pH);
  ctx.lineTo(-16, 8.5 + pH);
  ctx.stroke();

  ctx.fillStyle = '#b5392a';
  ctx.fillRect(-8, -5, 32, 6);
  ctx.strokeRect(-8, -5, 32, 6);

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -28, 56, 5, e.hp / e.maxHp, '#ffab40');
}

// ============================================================
// 6. ESCORT INTERCEPTOR JET (護衛機 — 2 個為一機種)
// ============================================================
function drawEscortJet(ctx, e, elapsed, flash) {
  const pulse = 0.55 + Math.sin(elapsed * 14 + e.id) * 0.25;
  ctx.strokeStyle = `rgba(100, 232, 255, ${pulse})`;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(-14, 0, 22, Math.PI * 0.68, Math.PI * 1.32);
  ctx.stroke();

  ctx.fillStyle = flash ? '#ffffff' : '#e3f4fc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(18, -7);
  ctx.lineTo(24, -14);
  ctx.lineTo(28, -14);
  ctx.lineTo(25, 6);
  ctx.lineTo(-12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#29b6f6';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(14, 0);
  ctx.lineTo(18, 9);
  ctx.lineTo(2, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0288d1';
  ctx.beginPath();
  ctx.ellipse(-8, -4, 7, 3.2, -0.05, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -22, 34, 4.5, e.hp / e.maxHp, '#29b6f6');
}

// ============================================================
// 7. AWACS RADAR PLANE (預警雷達機 — 懸停中場提供閃避指引)
// ============================================================
function drawRadarPlane(ctx, e, elapsed, flash) {
  // Expanding translucent emerald-cyan radar guidance scan pulses!
  for (let r = 0; r < 2; r++) {
    const phase = (elapsed * 0.85 + r * 0.5) % 1;
    const rad = 22 + phase * 68;
    const alpha = (1 - phase) * 0.42;
    ctx.strokeStyle = `rgba(0, 230, 118, ${alpha})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -14, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Twin-tail AWACS fuselage
  ctx.fillStyle = flash ? '#ffffff' : '#cfdbe6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-40, 2);
  ctx.quadraticCurveTo(-36, -9, -16, -9);
  ctx.lineTo(30, -7);
  ctx.lineTo(40, -18);
  ctx.lineTo(44, -18);
  ctx.lineTo(40, 4);
  ctx.lineTo(24, 9);
  ctx.lineTo(-26, 9);
  ctx.quadraticCurveTo(-40, 8, -40, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Emerald tactical trim stripe
  ctx.fillStyle = '#00c853';
  ctx.fillRect(-20, -1, 48, 4.5);

  // Cockpit windows
  ctx.fillStyle = '#69f0ae';
  ctx.beginPath();
  ctx.ellipse(-28, -3, 8, 4, -0.1, Math.PI * 0.7, Math.PI * 1.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dorsal pylon & iconic rotating AWACS saucer radome!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, -9); ctx.lineTo(-6, -19);
  ctx.moveTo(8, -8); ctx.lineTo(10, -19);
  ctx.stroke();

  ctx.fillStyle = '#263238';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(2, -20, 22, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating bright emerald scan stripe across the radome saucer
  const stripeX = Math.sin(elapsed * 6.5) * 16;
  ctx.fillStyle = '#00e676';
  ctx.fillRect(2 + stripeX - 3, -24, 6, 8);

  // Spinning wing turboprop
  const pH = 6 + Math.sin(elapsed * 52 + e.id) * 3;
  ctx.strokeStyle = '#37474f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, 6 - pH);
  ctx.lineTo(-10, 6 + pH);
  ctx.stroke();

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -34, 52, 5, e.hp / e.maxHp, '#00e676');
}

// ============================================================
// 8. 3-STAGE SEA FIREPOWER ZONE DIVIDERS (海面三階段火力分區標示)
// ============================================================
export function drawSeaFirepowerZones(ctx, L, state, getWaveY) {
  const seaLeft = L.towerX + L.towerW * 0.5 + 10;
  const seaW = Math.max(120, L.worldW - seaLeft);
  const z1X = seaLeft + seaW / 3;
  const z2X = seaLeft + (seaW * 2) / 3;
  const mult = state.firepowerMult || 1;

  ctx.save();
  if (mult >= 2) {
    const bandX = mult === 3 ? seaLeft : z1X;
    const bandW = seaW / 3;
    const g = ctx.createLinearGradient(0, L.seaY - 12, 0, L.seaY + 42);
    g.addColorStop(0, mult === 3 ? 'rgba(255, 82, 82, 0.16)' : 'rgba(255, 193, 7, 0.13)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bandX, L.seaY - 10, bandW, 52);
  }

  const markers = [
    { x: z1X, active: mult === 3 },
    { x: z2X, active: mult === 2 },
  ];
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    const wy = getWaveY(m.x);
    ctx.strokeStyle = m.active ? 'rgba(255, 224, 102, 0.55)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(m.x, wy - 18);
    ctx.lineTo(m.x, wy + 26);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = m.active ? '#ffca28' : '#e57373';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(m.x, wy - 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
// ============================================================
// 9. BOSS TIME AUXILIARY TOWER CANNONS (塔身上下雙機砲)
// ============================================================
export function drawBossTowerAuxCannons(ctx, L, state) {
  const anim = state.bossCannonsAnim || 0;
  if (anim <= 0.02 || state.collapsing) return;

  const towerH = L.towerBaseY - L.towerTopY;
  const wallX = L.towerX + L.towerW * 0.45;
  const mounts = [
    { x: wallX, y: L.towerTopY + towerH * 0.28 },
    { x: wallX, y: L.towerTopY + towerH * 0.68 },
  ];
  const recoil = (state.catapultRecoil || 0) * 6.5;

  ctx.save();
  for (let i = 0; i < mounts.length; i++) {
    const m = mounts[i];
    const ext = anim * 18;
    const tx = state.pointerWorldX || (L.worldW * 0.65);
    const ty = state.pointerWorldY || (L.seaY - 60);
    const rawAng = Math.atan2(ty - m.y, Math.max(40, tx - (m.x + ext)));
    const aimAng = Math.max(-1.05, Math.min(0.65, rawAng));

    ctx.save();
    ctx.translate(m.x, m.y);

    // Armored wall hatch & golden-bronze hydraulic bracket
    ctx.fillStyle = '#3c454f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.fillRect(-5, -13, 10, 26);
    ctx.strokeRect(-5, -13, 10, 26);

    // Sliding extension arm
    ctx.fillStyle = '#c89b3c';
    ctx.fillRect(2, -5.5, ext, 11);
    ctx.strokeRect(2, -5.5, ext, 11);

    // Rotating triple-barrel naval turret
    ctx.translate(ext, 0);
    ctx.rotate(aimAng);

    // Three parallel bronze barrels matching the Triple Royal Naval Cannon
    const barrelY = [-5.5, 0, 5.5];
    for (let b = 0; b < barrelY.length; b++) {
      const by = barrelY[b];
      ctx.fillStyle = b === 1 ? '#6b5332' : '#4f3d26';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(2 - recoil, by - 2.4, 24, 4.8);
      ctx.strokeRect(2 - recoil, by - 2.4, 24, 4.8);
      // Flared muzzle ring
      ctx.fillStyle = '#d4a64a';
      ctx.fillRect(23 - recoil, by - 3.1, 4, 6.2);
      ctx.strokeRect(23 - recoil, by - 3.1, 4, 6.2);
    }

    // Turret breech housing & glowing boss-overdrive core
    ctx.fillStyle = '#363d46';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff7043';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Muzzle flash burst on firing
    if ((state.catapultRecoil || 0) > 0.55) {
      ctx.fillStyle = 'rgba(255, 224, 102, 0.85)';
      ctx.beginPath();
      ctx.arc(30 - recoil, 0, 7 * state.catapultRecoil, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
  ctx.restore();
}
