// ============================================================
// THROW — Infinite 3-Stone Exclusive Vector Renderer
// Draws Light Helicopter, Aircraft Carrier Boss (with Special
// Retractable Iron Cage), 4 Squadron Aircraft & 3-Stage Sea Zones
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
  }

  ctx.restore();
}

// ============================================================
// 1. AIRCRAFT CARRIER BOSS (WITH RETRACTABLE SPECIAL IRON CAGE)
// ============================================================
function drawAircraftCarrier(ctx, e, elapsed, flash) {
  const w = e.cfg.width;
  const h = e.cfg.height;
  const halfW = w * 0.5;
  const launching = (e.carrierLaunchTimer || 0) > 0;
  const shieldAnim = e.carrierShieldAnim !== undefined ? e.carrierShieldAnim : 1;
  const shieldAlive = (e.shieldHp || 0) > 0;

  // Starboard command island tower (rear-right of flight deck)
  ctx.fillStyle = flash ? '#fff0d4' : '#4a5562';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillRect(halfW - 64, -h - 38, 40, 38);
  ctx.strokeRect(halfW - 64, -h - 38, 40, 38);
  // Bridge windows
  ctx.fillStyle = '#7ce5ff';
  ctx.fillRect(halfW - 58, -h - 30, 26, 8);
  ctx.strokeRect(halfW - 58, -h - 30, 26, 8);
  // Rotating radar mast
  const radX = halfW - 44;
  const radY = -h - 54;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(radX, -h - 38);
  ctx.lineTo(radX, radY);
  ctx.stroke();
  const radW = 14 * Math.abs(Math.cos(elapsed * 4.5));
  ctx.fillStyle = '#cfd8e3';
  ctx.fillRect(radX - radW, radY - 4, radW * 2, 7);
  ctx.strokeRect(radX - radW, radY - 4, radW * 2, 7);

  // Main armored steel hull
  const hullGrad = ctx.createLinearGradient(0, -h, 0, 12);
  hullGrad.addColorStop(0, flash ? '#ffe8cc' : '#586472');
  hullGrad.addColorStop(0.55, '#3b444f');
  hullGrad.addColorStop(1, '#252b33');
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-halfW - 10, -h + 4);
  ctx.lineTo(halfW + 6, -h + 4);
  ctx.lineTo(halfW, 8);
  ctx.lineTo(-halfW + 16, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Overhanging flat flight deck
  ctx.fillStyle = flash ? '#fff3d6' : '#323942';
  ctx.fillRect(-halfW - 14, -h - 6, w + 24, 13);
  ctx.strokeRect(-halfW - 14, -h - 6, w + 24, 13);

  // Runway center markings & glowing catapult lights during Mechanism 2!
  ctx.strokeStyle = launching ? '#ffd54f' : '#e0e6ed';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(-halfW - 4, -h);
  ctx.lineTo(halfW - 68, -h);
  ctx.stroke();
  ctx.setLineDash([]);

  if (launching) {
    const pulse = 0.55 + Math.sin(elapsed * 22) * 0.45;
    ctx.fillStyle = `rgba(255, 202, 40, ${pulse})`;
    for (let i = 0; i < 4; i++) {
      const lx = -halfW + 8 + i * 28;
      ctx.beginPath();
      ctx.arc(lx, -h - 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Red waterline stripe + hull rivets
  ctx.fillStyle = '#a83428';
  ctx.fillRect(-halfW + 10, 0, w - 12, 7);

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

  // SPECIAL MECHANISM 1: Retractable Ultra-Heavy Iron Cage Shield!
  if (shieldAlive && shieldAnim > 0.03) {
    const cageH = (h + 68) * shieldAnim;
    const cageTopY = -h - 4 - cageH * 0.56;
    const cageRx = halfW + 22;
    const cageRy = Math.max(12, cageH * 0.62);

    ctx.save();
    // Translucent armored energy-steel tint
    const sGrad = ctx.createLinearGradient(0, cageTopY - cageRy * 0.5, 0, 8);
    sGrad.addColorStop(0, `rgba(124, 229, 255, ${0.22 * shieldAnim})`);
    sGrad.addColorStop(1, `rgba(55, 78, 98, ${0.14 * shieldAnim})`);
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.ellipse(0, -14, cageRx, cageRy, 0, Math.PI, 0);
    ctx.lineTo(cageRx, 8);
    ctx.lineTo(-cageRx, 8);
    ctx.closePath();
    ctx.fill();

    // Heavy iron truss arch & cross-ribs
    ctx.strokeStyle = flash ? '#fff3d6' : '#8fa3b5';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(0, -14, cageRx, cageRy, 0, Math.PI, 0);
    ctx.stroke();

    ctx.strokeStyle = '#26303b';
    ctx.lineWidth = 2.0;
    for (let r = -3; r <= 3; r++) {
      const ang = Math.PI + ((r + 3.5) / 7) * Math.PI;
      const rx = Math.cos(ang) * cageRx;
      const ry = -14 + Math.sin(ang) * cageRy;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx * 0.88, 6);
      ctx.stroke();
    }
    // Horizontal reinforcement bar
    ctx.strokeStyle = '#6c7e8f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-cageRx * 0.92, -14 - cageRy * 0.42);
    ctx.lineTo(cageRx * 0.92, -14 - cageRy * 0.42);
    ctx.stroke();
    ctx.restore();
  }
}

// ============================================================
// 2. LIGHT ARMORED HELICOPTER (輕甲直升機)
// ============================================================
function drawLightHelicopter(ctx, e, elapsed, flash) {
  // Tail boom & tail fin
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

  // Spinning tail rotor
  const tSpin = Math.sin(elapsed * 55 + e.id) * 7;
  ctx.strokeStyle = '#23282e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(38, -11 - tSpin);
  ctx.lineTo(38, -11 + tSpin);
  ctx.stroke();

  // Landing skids
  ctx.strokeStyle = '#2c333a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, 13); ctx.lineTo(16, 13);
  ctx.moveTo(-18, 11); ctx.lineTo(-16, 13);
  ctx.moveTo(-8, 7); ctx.lineTo(-10, 13);
  ctx.moveTo(8, 7); ctx.lineTo(10, 13);
  ctx.stroke();

  // Fuselage pod
  ctx.fillStyle = flash ? '#fff3d6' : '#6c8264';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-4, 0, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tinted front cockpit canopy
  ctx.fillStyle = '#7ce5ff';
  ctx.beginPath();
  ctx.ellipse(-15, -2, 9, 6.5, -0.15, Math.PI * 0.65, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main rotor mast & high-speed spinning blades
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
  // Afterburner flame behind tail
  const flameLen = 10 + Math.sin(elapsed * 48 + e.id) * 4;
  ctx.fillStyle = '#ff9800';
  ctx.beginPath();
  ctx.moveTo(28, -3);
  ctx.lineTo(28 + flameLen, 0);
  ctx.lineTo(28, 3);
  ctx.closePath();
  ctx.fill();

  // Swept fuselage & delta wing
  ctx.fillStyle = flash ? '#fff2d6' : '#7b8a99';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-32, 2);
  ctx.lineTo(-8, -5);
  ctx.lineTo(20, -5);
  ctx.lineTo(28, -14); // vertical tail fin
  ctx.lineTo(31, -14);
  ctx.lineTo(28, 4);
  ctx.lineTo(-20, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swept wing accent (crimson stripe)
  ctx.fillStyle = '#c94332';
  ctx.beginPath();
  ctx.moveTo(-4, 1);
  ctx.lineTo(14, 1);
  ctx.lineTo(20, 10);
  ctx.lineTo(4, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sleek cockpit canopy
  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.ellipse(-10, -4.5, 8, 3.5, -0.08, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -21, 36, 4.5, e.hp / e.maxHp, '#ff7043');
}

// ============================================================
// 4. DRONE UNIT (無人機 — 3 個為一機種)
// ============================================================
function drawDroneUnit(ctx, e, elapsed, flash) {
  // Compact dark delta-wing UAV
  ctx.fillStyle = flash ? '#fff3d6' : '#3a424d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(10, -7);
  ctx.lineTo(14, 0);
  ctx.lineTo(10, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing crimson optic sensor
  ctx.fillStyle = '#ff3d3d';
  ctx.beginPath();
  ctx.arc(-9, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Tiny rear pusher prop
  const pH = 3.5 + Math.sin(elapsed * 70 + e.id) * 2;
  ctx.strokeStyle = '#cfd8e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(15, -pH);
  ctx.lineTo(15, pH);
  ctx.stroke();
}

// ============================================================
// 5. HEAVY BOMBER (轟炸機 — 極慢高血量)
// ============================================================
function drawHeavyBomber(ctx, e, elapsed, flash) {
  // Heavy twin-tail wide fuselage
  ctx.fillStyle = flash ? '#fff2d6' : '#4f5a66';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-48, 2);
  ctx.quadraticCurveTo(-46, -11, -24, -12);
  ctx.lineTo(36, -10);
  ctx.lineTo(48, -22); // tall tail fin
  ctx.lineTo(52, -22);
  ctx.lineTo(48, 4);
  ctx.lineTo(30, 10);
  ctx.lineTo(-34, 11);
  ctx.quadraticCurveTo(-48, 10, -48, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored nose cockpit glass
  ctx.fillStyle = '#80d8ff';
  ctx.beginPath();
  ctx.ellipse(-34, -4, 9, 5, -0.1, Math.PI * 0.7, Math.PI * 1.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Heavy engine nacelle + spinning twin prop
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

  // Red bomb-bay stripes
  ctx.fillStyle = '#b5392a';
  ctx.fillRect(-8, -5, 32, 6);
  ctx.strokeRect(-8, -5, 32, 6);

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -28, 56, 5, e.hp / e.maxHp, '#ffab40');
}

// ============================================================
// 6. ESCORT INTERCEPTOR JET (護衛機 — 塔前攔截保護其他機種)
// ============================================================
function drawEscortJet(ctx, e, elapsed, flash) {
  // Glowing forward cyan deflector shield arc!
  const pulse = 0.55 + Math.sin(elapsed * 14 + e.id) * 0.25;
  ctx.strokeStyle = `rgba(100, 232, 255, ${pulse})`;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(-14, 0, 22, Math.PI * 0.68, Math.PI * 1.32);
  ctx.stroke();

  // Crisp cyan-white armored interceptor body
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

  // Cyan wing trim
  ctx.fillStyle = '#29b6f6';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(14, 0);
  ctx.lineTo(18, 9);
  ctx.lineTo(2, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Visor cockpit
  ctx.fillStyle = '#0288d1';
  ctx.beginPath();
  ctx.ellipse(-8, -4, 7, 3.2, -0.05, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (e.hp < e.maxHp) drawMiniBar(ctx, 0, -22, 34, 4.5, e.hp / e.maxHp, '#29b6f6');
}

// ============================================================
// 7. 3-STAGE SEA FIREPOWER ZONE DIVIDERS (海面三階段火力分區標示)
// ============================================================
export function drawSeaFirepowerZones(ctx, L, state, getWaveY) {
  const seaLeft = L.towerX + L.towerW * 0.5 + 10;
  const seaW = Math.max(120, L.worldW - seaLeft);
  const z1X = seaLeft + seaW / 3;
  const z2X = seaLeft + (seaW * 2) / 3;
  const mult = state.firepowerMult || 1;

  ctx.save();
  // Subtle translucent highlight band on the active threat zone
  if (mult >= 2) {
    const bandX = mult === 3 ? seaLeft : z1X;
    const bandW = seaW / 3;
    const g = ctx.createLinearGradient(0, L.seaY - 12, 0, L.seaY + 42);
    g.addColorStop(0, mult === 3 ? 'rgba(255, 82, 82, 0.16)' : 'rgba(255, 193, 7, 0.13)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bandX, L.seaY - 10, bandW, 52);
  }

  // Two floating water buoys marking the 1/3 and 2/3 bay dividers
  const markers = [
    { x: z1X, label: '×3 | ×2', active: mult === 3 },
    { x: z2X, label: '×2 | ×1', active: mult === 2 },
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

    // Small floating buoy bobbing on the wave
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
