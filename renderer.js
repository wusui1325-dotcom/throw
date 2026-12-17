// ============================================================
// Hand-Illustrated Cartoon 2D Model Renderer (Pirate Clash Style)
// Bold ink outlines, wood/stone/iron textures, articulated black
// stickmen with colored bandanas, multi-part destructible vessels!
// ============================================================

import { TOWER_TIERS, SKILL_DEFS, CASTLE_SECTIONS, PROJECTILE_DEFS, getShipDeckY } from './config.js?v=5.0';
import { predictTrajectoryPoints } from './physics.js?v=5.0';

const INK = '#211c17';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// ============================================================
// 1. CASTLE TOWER & DEFENSIVE STAKES
// ============================================================
export function drawCastleTower(ctx, L, state) {
  const x = L.towerX - L.towerW * 0.5;
  const w = L.towerW;
  const topY = L.towerTopY;
  const baseY = L.towerBaseY;
  const h = baseY - topY;
  const tier = TOWER_TIERS[state.towerTier] || TOWER_TIERS[0];

  ctx.save();

  // Rear wooden palisade & defensive sharpened stakes beside tower (like screenshot!)
  if (!state.collapsing) {
    // Left wooden fence behind tower
    ctx.fillStyle = '#a86b32';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    for (let px = x - 34; px < x; px += 11) {
      ctx.beginPath();
      ctx.moveTo(px, baseY - 2);
      ctx.lineTo(px, baseY - 62);
      ctx.lineTo(px + 5, baseY - 69);
      ctx.lineTo(px + 10, baseY - 62);
      ctx.lineTo(px + 10, baseY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Sharpened wooden/iron-tipped defense spikes reflecting real stakesHp durability!
    const stakeRatio = state.castle ? clamp(state.castle.stakesHp / Math.max(1, state.castle.stakesMaxHp), 0, 1) : 1;
    if (stakeRatio > 0.08) {
      const spikes = [
        [x + w - 4, baseY - 14, 0.36, 26],
        [x + w + 2, baseY - 3, 0.58, 28],
        [x + w + 10, baseY + 8, 0.78, 24],
      ];
      const ironTip = state.towerTier >= 4;
      for (let i = 0; i < spikes.length; i++) {
        const [sx, sy, ang, baseLen] = spikes[i];
        const len = baseLen * (0.45 + 0.55 * stakeRatio);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(-ang);
        ctx.fillStyle = '#9e5d28';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(len, -4);
        ctx.lineTo(len + 12, 0);
        ctx.lineTo(len, 4);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ironTip ? '#cfd8e0' : '#ebd0a2';
        ctx.beginPath();
        ctx.moveTo(len - 2, -4);
        ctx.lineTo(len + 12, 0);
        ctx.lineTo(len - 2, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Collapse state: tumbling painted masonry/timber blocks
  if (state.collapsing) {
    for (let i = 0; i < state.collapseBlocks.length; i++) {
      const b = state.collapseBlocks[i];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = b.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.strokeRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // True physics-driven structural lean from castle craters & load-bearing damage!
  const lean = state.castle ? (state.castle.leanAngle || 0) : 0;

  ctx.translate(L.towerX, baseY);
  ctx.rotate(lean);
  ctx.translate(-L.towerX, -baseY);

  // Build tower hull path with REAL PHYSICAL DENTS carved into the right wall!
  ctx.beginPath();
  ctx.moveTo(x, baseY - 12);
  ctx.lineTo(x, topY);
  ctx.lineTo(x + w, topY);

  let cursorY = topY;
  const dents = state.towerDents;
  for (let i = 0; i < dents.length; i++) {
    const d = dents[i];
    const cy = topY + d.yRel * (h - 14);
    const yStart = Math.max(cursorY + 3, cy - d.radius);
    const yEnd = Math.min(baseY - 16, cy + d.radius);
    if (yStart < yEnd) {
      ctx.lineTo(x + w, yStart);
      ctx.lineTo(x + w - d.depth, cy);
      ctx.lineTo(x + w, yEnd);
      cursorY = yEnd;
    }
  }
  ctx.lineTo(x + w, baseY - 12);
  ctx.closePath();

  // Fill with rich 3-stop sunlit directional lighting gradient (left sunlit -> right shaded!)
  const wallGrad = ctx.createLinearGradient(x, 0, x + w, 0);
  wallGrad.addColorStop(0, tier.primary);
  wallGrad.addColorStop(0.62, tier.primary);
  wallGrad.addColorStop(1, tier.secondary);
  ctx.fillStyle = wallGrad;
  ctx.fill();

  // Clip interior architectural textures cleanly inside the dented silhouette
  ctx.save();
  ctx.clip();

  const style = tier.style;
  if (style === 'wood' || style === 'wood_reinforced' || style === 'hybrid') {
    // Horizontal timber planks with staggered seams & warm wood grain
    const splitY = style === 'hybrid' ? topY + h * 0.52 : baseY;
    ctx.strokeStyle = 'rgba(65, 34, 10, 0.55)';
    ctx.lineWidth = 1.4;
    for (let y = topY + 14; y < splitY; y += 14) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      const seamX = x + ((Math.floor(y) % 28 === 0) ? w * 0.34 : w * 0.66);
      ctx.beginPath();
      ctx.moveTo(seamX, y - 14);
      ctx.lineTo(seamX, y);
      ctx.stroke();
    }
    if (style === 'hybrid') {
      // Lower stone courses
      ctx.fillStyle = '#8e97a1';
      ctx.fillRect(x, splitY, w, baseY - splitY);
      ctx.strokeStyle = 'rgba(38,44,50,0.5)';
      for (let y = splitY; y < baseY; y += 18) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
      }
    }
    // Vertical timber corner posts
    ctx.fillStyle = tier.secondary;
    ctx.fillRect(x, topY, 10, h);
    ctx.fillRect(x + w - 10, topY, 10, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, topY, 10, h);
    ctx.strokeRect(x + w - 10, topY, 10, h);
  } else if (style === 'stone' || style === 'brick' || style === 'bastion' || style === 'royal' || style === 'legendary') {
    // Ashlar masonry / brickwork courses
    const rowH = style === 'brick' ? 12 : 18;
    ctx.strokeStyle = 'rgba(32, 28, 24, 0.42)';
    ctx.lineWidth = 1.3;
    let rowIdx = 0;
    for (let y = topY + rowH; y < baseY; y += rowH) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
      const offset = (rowIdx % 2) * 16;
      for (let bx = x + 16 + offset; bx < x + w - 6; bx += 32) {
        ctx.beginPath(); ctx.moveTo(bx, y - rowH); ctx.lineTo(bx, y); ctx.stroke();
      }
      rowIdx++;
    }
    // Corner quoins
    ctx.fillStyle = tier.trim;
    for (let y = topY + 6; y < baseY - 18; y += 26) {
      ctx.fillRect(x, y, 10, 12);
      ctx.fillRect(x + w - 10, y, 10, 12);
    }
  } else {
    // Iron / Steel / Truss / Obsidian / Mithril armored plating with rivets
    ctx.strokeStyle = 'rgba(20, 24, 28, 0.52)';
    ctx.lineWidth = 1.6;
    for (let y = topY + 26; y < baseY; y += 26) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
      if (style === 'truss') {
        ctx.beginPath(); ctx.moveTo(x + 8, y - 26); ctx.lineTo(x + w - 8, y); ctx.stroke();
      }
      // Rivets
      ctx.fillStyle = tier.trim;
      ctx.beginPath();
      ctx.arc(x + 9, y - 13, 2.2, 0, Math.PI * 2);
      ctx.arc(x + w - 9, y - 13, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Reinforced vertical spine/ribs
    ctx.fillStyle = tier.trim;
    ctx.fillRect(x + 6, topY, 6, h);
    ctx.fillRect(x + w - 12, topY, 6, h);
  }

  // Mid-tower wooden/stone protruding balcony ledge (matches screenshot!)
  const midY = topY + h * 0.56;
  ctx.fillStyle = tier.trim;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.fillRect(x - 4, midY, w + 8, 10);
  ctx.strokeRect(x - 4, midY, w + 8, 10);

  // Upper story shuttered window
  const winW = 24;
  const winH = 26;
  const winX = L.towerX - winW * 0.5;
  const winY = topY + 34;
  ctx.fillStyle = '#3b2412';
  ctx.fillRect(winX, winY, winW, winH);
  ctx.fillStyle = '#75461e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(winX, winY, winW, winH);
  // Slatted shutters
  for (let sy = winY + 6; sy < winY + winH; sy += 6) {
    ctx.beginPath(); ctx.moveTo(winX + 2, sy); ctx.lineTo(winX + winW - 2, sy); ctx.stroke();
  }
  ctx.fillStyle = tier.secondary;
  ctx.fillRect(winX - 3, winY - 4, winW + 6, 5);
  ctx.strokeRect(winX - 3, winY - 4, winW + 6, 5);
  ctx.fillRect(winX - 3, winY + winH - 1, winW + 6, 5);
  ctx.strokeRect(winX - 3, winY + winH - 1, winW + 6, 5);

  // Ground-floor studded double wooden castle doors (matches screenshot!)
  const doorW = 36;
  const doorH = 44;
  const doorX = L.towerX - doorW * 0.5;
  const doorY = baseY - 14 - doorH;
  ctx.fillStyle = '#6f3e19';
  ctx.fillRect(doorX, doorY, doorW, doorH);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(doorX, doorY, doorW, doorH);
  // Door center seam & vertical boards
  ctx.beginPath();
  ctx.moveTo(L.towerX, doorY); ctx.lineTo(L.towerX, doorY + doorH);
  ctx.moveTo(doorX + 9, doorY); ctx.lineTo(doorX + 9, doorY + doorH);
  ctx.moveTo(doorX + doorW - 9, doorY); ctx.lineTo(doorX + doorW - 9, doorY + doorH);
  ctx.stroke();
  // Door iron rings
  ctx.strokeStyle = '#d6d2c8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(L.towerX - 5, doorY + doorH * 0.56, 2.8, 0, Math.PI * 2);
  ctx.arc(L.towerX + 5, doorY + doorH * 0.56, 2.8, 0, Math.PI * 2);
  ctx.stroke();
  // Heavy lintel frame
  ctx.fillStyle = tier.trim;
  ctx.strokeStyle = INK;
  ctx.fillRect(doorX - 5, doorY - 6, doorW + 10, 6);
  ctx.strokeRect(doorX - 5, doorY - 6, doorW + 10, 6);

  // Structural Cracks (jagged dark crevices)
  if (state.towerCracks.length > 0) {
    ctx.strokeStyle = '#1d140e';
    ctx.lineWidth = 2;
    for (let i = 0; i < state.towerCracks.length; i++) {
      const cr = state.towerCracks[i];
      const cx = x + cr.xRel * w;
      const cy = topY + cr.yRel * (h - 14);
      const mx = cx + Math.cos(cr.ang) * cr.len * 0.5;
      const my = cy + Math.sin(cr.ang) * cr.len * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.lineTo(mx + Math.cos(cr.ang + 0.5) * cr.len * 0.5, my + Math.sin(cr.ang + 0.5) * cr.len * 0.5);
      ctx.stroke();
    }
  }

  // Directional Sunlight Highlight (left) & Ambient Shadow (under parapet & mid-ledge!)
  ctx.fillStyle = 'rgba(255, 248, 218, 0.2)';
  ctx.fillRect(x, topY, 13, h);
  ctx.fillStyle = 'rgba(26, 14, 6, 0.28)';
  ctx.fillRect(x, topY + 8, w, 9);
  ctx.fillRect(x, midY + 9, w, 7);

  // Per-Section Localized Hit Flash & Flickering Fire Flames!
  if (state.castle) {
    const t = state.elapsed;
    for (let i = 0; i < CASTLE_SECTIONS.length; i++) {
      const def = CASTLE_SECTIONS[i];
      const sec = state.castle.sections[def.id];
      const sy0 = topY + def.yStart * (h - 14);
      const syH = (def.yEnd - def.yStart) * (h - 14);

      if (sec.flash > 0) {
        ctx.fillStyle = `rgba(255, 82, 68, ${Math.min(0.52, sec.flash * 2.1)})`;
        ctx.fillRect(x, sy0, w, syH);
      }
      if (sec.burnTimer > 0) {
        // Scorch glow & animated cartoon flame tongues on burning castle section!
        ctx.fillStyle = 'rgba(32, 16, 8, 0.25)';
        ctx.fillRect(x + w * 0.28, sy0, w * 0.72, syH);
        for (let f = 0; f < 3; f++) {
          const fx = x + w * (0.42 + f * 0.22);
          const fy = sy0 + syH * 0.68;
          const fh = 12 + Math.sin(t * 16 + f * 2.3 + i) * 4;
          ctx.fillStyle = '#ff6b1a';
          ctx.beginPath();
          ctx.moveTo(fx - 7, fy);
          ctx.quadraticCurveTo(fx - 2, fy - fh * 1.4, fx + 1, fy - fh * 1.7);
          ctx.quadraticCurveTo(fx + 5, fy - fh * 1.1, fx + 7, fy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffe047';
          ctx.beginPath();
          ctx.arc(fx, fy - 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.restore(); // end interior clip

  // Bold outer cartoon ink outline of the dented tower wall
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Top Battlement / Overhanging Parapet Deck (matches screenshot!)
  const paraX = x - 8;
  const paraW = w + 16;
  ctx.fillStyle = tier.primary;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillRect(paraX, topY - 4, paraW, 13);
  ctx.strokeRect(paraX, topY - 4, paraW, 13);
  // Corner merlon blocks
  ctx.fillStyle = tier.secondary;
  ctx.fillRect(paraX, topY - 12, 14, 10);
  ctx.strokeRect(paraX, topY - 12, 14, 10);
  ctx.fillRect(paraX + paraW - 14, topY - 12, 14, 10);
  ctx.strokeRect(paraX + paraW - 14, topY - 12, 14, 10);

  // Stone foundation & steps at bottom of tower (matching screenshot!)
  ctx.fillStyle = '#aeb7c0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(x - 10, baseY - 15, w + 20, 16);
  ctx.strokeRect(x - 10, baseY - 15, w + 20, 16);
  // 3 stepped stone stairs in front of door
  ctx.fillStyle = '#c4cdd6';
  ctx.fillRect(doorX - 4, baseY - 11, doorW + 8, 5);
  ctx.strokeRect(doorX - 4, baseY - 11, doorW + 8, 5);
  ctx.fillRect(doorX - 8, baseY - 6, doorW + 16, 5);
  ctx.strokeRect(doorX - 8, baseY - 6, doorW + 16, 5);
  ctx.fillRect(doorX - 12, baseY - 1, doorW + 24, 5);
  ctx.strokeRect(doorX - 12, baseY - 1, doorW + 24, 5);
  // Flanking foundation cobble stones
  ctx.fillStyle = '#9aa3ad';
  [[x - 14, baseY - 3, 9], [x + w + 12, baseY - 3, 10], [x + w + 22, baseY + 1, 7]].forEach(([rx, ry, rr]) => {
    ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });

  // Visual Installed Tower Addons!
  if (state.addons.ballista > 0) {
    const bx = x + w - 2;
    const by = topY + 50;
    ctx.strokeStyle = '#5c3412'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx + 20, by - 4); ctx.stroke();
    ctx.strokeStyle = '#9c622a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(bx + 7, by - 2, 10, -1.1, 1.1); ctx.stroke();
  }
  if (state.addons.aa > 0) {
    const ax = x + w - 6;
    const ay = topY + 18;
    ctx.fillStyle = '#52606d'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(ax, ay, 9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(ax, ay - 2); ctx.lineTo(ax + 12, ay - 14); ctx.stroke();
  }
  if (state.addons.magnet > 0) {
    const pulse = 0.28 + Math.sin(state.elapsed * 5) * 0.14;
    ctx.strokeStyle = `rgba(255, 213, 79, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(L.towerX, topY + 22, 24 + Math.sin(state.elapsed * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.addons.mortar > 0) {
    const mx = x + w - 2, my = midY + 4;
    ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.62);
    ctx.fillStyle = '#5a636e'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillRect(-2, -6, 22, 12); ctx.strokeRect(-2, -6, 22, 12);
    ctx.fillStyle = '#d49a38';
    ctx.fillRect(16, -7, 4, 14); ctx.strokeRect(16, -7, 4, 14);
    ctx.restore();
  }
  if (state.addons.stabilizer > 0) {
    const vx = paraX + 7, vy = topY - 12;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(vx, vy); ctx.lineTo(vx, vy - 24); ctx.stroke();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(vx, vy - 24, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Diegetic Wind Pennant Banner fluttering on left parapet
  const fx = paraX + 4, fy = topY - 12;
  ctx.strokeStyle = '#4a2b10'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 34); ctx.stroke();
  const fDir = state.windX < -12 ? -1 : 1;
  const fLen = 15 + Math.min(20, Math.abs(state.windX) * 0.15);
  const fWave = Math.sin(state.elapsed * (6 + Math.abs(state.windX) * 0.06)) * 3.5;
  ctx.fillStyle = '#d93829';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(fx, fy - 34);
  ctx.quadraticCurveTo(fx + fDir * fLen * 0.5, fy - 34 + fWave, fx + fDir * fLen, fy - 28 + fWave * 0.6);
  ctx.lineTo(fx, fy - 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// ============================================================
// 2. DEFENDER STICKMAN & CARTOON CATAPULT / LAUNCHERS
// ============================================================
export function drawCatapultAndDefender(ctx, L, state) {
  ctx.save();
  // Keep catapult & stickman physically anchored to leaning parapet!
  const lean = state.castle ? (state.castle.leanAngle || 0) : 0;
  if (Math.abs(lean) > 0.0005) {
    ctx.translate(L.towerX, L.towerBaseY);
    ctx.rotate(lean);
    ctx.translate(-L.towerX, -L.towerBaseY);
  }

  const baseX = L.catapultX;
  const baseY = L.towerTopY - 4;
  const staggered = state.castle && state.castle.defenderStagger > 0;

  // Parapet contact shadow beneath defender & siege engine
  ctx.fillStyle = 'rgba(20, 14, 8, 0.28)';
  ctx.beginPath();
  ctx.ellipse(baseX + 2, baseY + 1, 40, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Solid Black Stickman Defender (iconic The Catapult silhouette!)
  const sx = baseX - 30;
  const sy = baseY;
  const wobble = staggered ? Math.sin(state.time * 24) * 3.5 : 0;
  const pullLean = staggered ? -5 + wobble : (state.aiming ? -4.5 : state.catapultRecoil > 0 ? 3.5 : 0);

  ctx.strokeStyle = '#111111';
  ctx.fillStyle = '#111111';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Legs
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 14); ctx.lineTo(sx - 5, sy);
  ctx.moveTo(sx, sy - 14); ctx.lineTo(sx + 5, sy);
  ctx.stroke();

  // Torso (slightly thicker solid body like screenshot!)
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 13);
  ctx.lineTo(sx + pullLean * 0.5, sy - 27);
  ctx.stroke();

  // Arms reaching toward catapult crank/rope (or shielding head when staggered)
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (staggered) {
    ctx.moveTo(sx + pullLean * 0.4, sy - 24);
    ctx.lineTo(sx + pullLean * 0.6 + 8, sy - 33);
    ctx.moveTo(sx + pullLean * 0.4, sy - 24);
    ctx.lineTo(sx + pullLean * 0.6 - 7, sy - 31);
  } else {
    ctx.moveTo(sx + pullLean * 0.4, sy - 24);
    ctx.lineTo(sx + 12 + pullLean * 0.3, sy - 18 + (state.aiming ? 3 : 0));
    ctx.moveTo(sx + pullLean * 0.4, sy - 24);
    ctx.lineTo(sx - 6 + pullLean * 0.6, sy - 16);
  }
  ctx.stroke();

  // Head
  const headX = sx + pullLean * 0.6;
  const headY = sy - 33;
  ctx.beginPath();
  ctx.arc(headX, headY, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Dizzy orbiting stars when parapet hit staggers the defender
  if (staggered) {
    for (let s = 0; s < 3; s++) {
      const a = state.time * 7 + s * (Math.PI * 2 / 3);
      const ox = headX + Math.cos(a) * 11;
      const oy = headY - 9 + Math.sin(a) * 3.5;
      ctx.fillStyle = '#ffe082';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Subtle blue/gold royal headband on upgraded towers
  if (state.towerTier >= 2) {
    ctx.strokeStyle = state.towerTier >= 9 ? '#ffd54f' : '#29b6f6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(headX - 5, headY - 2);
    ctx.lineTo(headX + 5, headY - 2);
    ctx.stroke();
  }

  const lid = state.launcher || 'catapult';
  const aimAng = state.aiming ? Math.atan2(state.aimVy, Math.max(40, state.aimVx)) : -0.52;
  const recoilShift = state.catapultRecoil * 7;
  const ps = state.projectiles[state.selectedProj];
  const hasAmmo = ps && ps.charges >= 1;

  if (lid === 'cannon' || lid === 'heavyballista' || lid === 'tricannon') {
    // Brass Naval Cannon / Heavy Ballista / Triple Royal Battery
    const pivX = baseX + 8;
    const pivY = baseY - 15;

    // Wooden gun carriage
    ctx.fillStyle = '#9c5a24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(baseX - 10, baseY - 2);
    ctx.lineTo(baseX + 24, baseY - 2);
    ctx.lineTo(baseX + 18, baseY - 13);
    ctx.lineTo(baseX - 4, baseY - 13);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.translate(pivX, pivY);
    ctx.rotate(clamp(aimAng, -1.25, 0.2));
    if (lid === 'cannon') {
      ctx.fillStyle = '#474f59'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10 - recoilShift, -8);
      ctx.lineTo(28 - recoilShift, -5);
      ctx.lineTo(28 - recoilShift, 5);
      ctx.lineTo(-10 - recoilShift, 8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Brass bands
      ctx.fillStyle = '#d8a33a';
      ctx.fillRect(-4 - recoilShift, -7.5, 4, 15);
      ctx.fillRect(24 - recoilShift, -6.5, 5, 13);
      ctx.strokeRect(24 - recoilShift, -6.5, 5, 13);
    } else if (lid === 'heavyballista') {
      // Heavy Steel-Bow Crossbow Ballista
      ctx.fillStyle = '#7e481a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(-10 - recoilShift, -4, 38, 8);
      ctx.strokeRect(-10 - recoilShift, -4, 38, 8);
      ctx.strokeStyle = '#5c7285'; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(16 - recoilShift, -17);
      ctx.quadraticCurveTo(28 - recoilShift, 0, 16 - recoilShift, 17);
      ctx.stroke();
      ctx.strokeStyle = '#e5d4b0'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(16 - recoilShift, -17);
      ctx.lineTo(2 - recoilShift, 0);
      ctx.lineTo(16 - recoilShift, 17);
      ctx.stroke();
    } else {
      // Triple Royal Brass Battery
      ctx.fillStyle = '#4d5762'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(-10, -11, 22, 22); ctx.strokeRect(-10, -11, 22, 22);
      [-6, 0, 6].forEach((by) => {
        ctx.fillStyle = '#3d454e';
        ctx.fillRect(10 - recoilShift, by - 2.6, 26, 5.2);
        ctx.strokeRect(10 - recoilShift, by - 2.6, 26, 5.2);
      });
      ctx.fillStyle = '#e2af3b';
      ctx.fillRect(32 - recoilShift, -9, 4, 18);
      ctx.strokeRect(32 - recoilShift, -9, 4, 18);
    }
    ctx.restore();

    // Spoked wooden wheels
    drawWoodenWheel(ctx, baseX - 3, baseY - 6, 7);
    drawWoodenWheel(ctx, baseX + 18, baseY - 6, 7);
  } else {
    // Classic Cartoon Wooden Catapult / Trebuchet / Twin-Arm (matches screenshot!)
    const px = baseX + 14;
    const py = baseY - (lid === 'trebuchet' ? 22 : 12);
    const armLen = lid === 'trebuchet' ? 42 : 36;

    let armAngle = -2.35; // resting back slightly left-up
    if (state.aiming) {
      const pull = clamp(Math.hypot(state.aimVx, state.aimVy) / 1150, 0, 1);
      armAngle = -2.1 - pull * 0.85;
    } else if (state.catapultRecoil > 0) {
      armAngle = -0.65 - (1 - state.catapultRecoil) * 1.45;
    }

    const tx = px + Math.cos(armAngle) * armLen;
    const ty = py + Math.sin(armAngle) * armLen;

    // Throwing arm timber beam (drawn behind front upright for depth)
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#c47c34';
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.restore();

    // Twin secondary arm
    if (lid === 'twin') {
      const tx2 = px + 6 + Math.cos(armAngle + 0.16) * 32;
      const ty2 = py + Math.sin(armAngle + 0.16) * 32;
      ctx.strokeStyle = INK; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(px + 6, py); ctx.lineTo(tx2, ty2); ctx.stroke();
      ctx.strokeStyle = '#a86424'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(px + 6, py); ctx.lineTo(tx2, ty2); ctx.stroke();
    }

    // Iron spoon cup at tip of arm (matches screenshot!)
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(armAngle + Math.PI * 0.5);
    ctx.fillStyle = '#8b959e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0.15, Math.PI - 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (hasAmmo) {
      drawLoadedAmmoMini(ctx, 0, -3, state.selectedProj);
    }
    ctx.restore();

    // Counterweight box for Trebuchet
    if (lid === 'trebuchet') {
      const cx = px - Math.cos(armAngle) * 15;
      const cy = py - Math.sin(armAngle) * 15;
      ctx.fillStyle = '#7c8691'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.fillRect(cx - 6, cy - 5, 12, 11); ctx.strokeRect(cx - 6, cy - 5, 12, 11);
    }

    // Timber base chassis & A-frame upright
    const frameH = lid === 'trebuchet' ? 38 : 30;
    ctx.fillStyle = '#b56e28';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(baseX - 10, baseY - 10, 40, 7);
    ctx.strokeRect(baseX - 10, baseY - 10, 40, 7);

    // Upright crossbar & diagonal strut
    ctx.beginPath();
    ctx.moveTo(baseX + 22, baseY - 10);
    ctx.lineTo(baseX + 22, baseY - frameH);
    ctx.lineTo(baseX + 28, baseY - frameH);
    ctx.lineTo(baseX + 28, baseY - 10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(baseX + 4, baseY - 10);
    ctx.lineTo(baseX + 22, baseY - frameH + 6);
    ctx.lineTo(baseX + 22, baseY - frameH + 13);
    ctx.lineTo(baseX + 11, baseY - 10);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Tension rope coil
    ctx.strokeStyle = '#d9be83';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(baseX + 25, baseY - frameH + 5);
    ctx.stroke();

    // Spoked wooden wheels
    drawWoodenWheel(ctx, baseX - 2, baseY - 5, 6.5);
    drawWoodenWheel(ctx, baseX + 23, baseY - 5, 6.5);
  }

  ctx.restore();
}

function drawWoodenWheel(ctx, x, y, r) {
  ctx.fillStyle = '#c47b2c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7c4514';
  ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function drawLoadedAmmoMini(ctx, x, y, type) {
  if (type === 'bomb' || type === 'cluster') {
    ctx.fillStyle = '#2d3238'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffae2b'; ctx.beginPath(); ctx.arc(x + 5, y - 5, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'fire') {
    ctx.fillStyle = '#ff6b21'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe047'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'frost') {
    ctx.fillStyle = '#6ce0ff'; ctx.strokeStyle = '#18546e'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#9aa4ae'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 5.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

export function drawShieldDome(ctx, L, state) {
  if (state.shieldTimer <= 0) return;
  ctx.save();
  const pulse = 0.88 + Math.sin(state.elapsed * 9) * 0.12;
  const r = L.isPortrait ? 128 : 156;
  ctx.strokeStyle = `rgba(98, 218, 255, ${0.9 * pulse})`;
  ctx.fillStyle = `rgba(120, 228, 255, ${0.18 * pulse})`;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(L.towerX + 4, L.towerTopY + 100, r, -Math.PI * 0.68, Math.PI * 0.52);
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

// ============================================================
// 3. ARTICULATED BLACK STICKMAN PIRATES & DECK WEAPONS
// ============================================================
function drawStickmanPirate(ctx, x, y, role, bandana, windup = 0, elapsed = 0) {
  ctx.save();
  ctx.translate(x, y);
  const drawPull = windup > 0 ? Math.sin(windup * Math.PI * 0.85) : 0;

  ctx.strokeStyle = '#111111';
  ctx.fillStyle = '#111111';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Legs
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(-4.5, 0);
  ctx.moveTo(0, -10); ctx.lineTo(4.5, 0);
  ctx.stroke();

  // Solid torso
  const leanX = role === 'gunner' ? drawPull * 3 : -drawPull * 2;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(leanX, -21);
  ctx.stroke();

  // Arms + Role Weapon!
  ctx.lineWidth = 2.3;
  if (role === 'archer') {
    // Left arm holds wooden bow/crossbow forward; right arm draws bowstring!
    ctx.beginPath();
    ctx.moveTo(leanX, -18); ctx.lineTo(-10 + leanX, -19);
    ctx.moveTo(leanX, -18); ctx.lineTo(-2 + drawPull * 6, -18);
    ctx.stroke();
    // Curved bow (matches screenshot!)
    ctx.strokeStyle = '#4e2c11';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-9 + leanX, -19, 8.5, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();
    // Bowstring & nocked arrow during windup
    ctx.strokeStyle = '#e8dfc8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-12 + leanX, -26.5);
    ctx.lineTo(-10 + drawPull * 6, -19);
    ctx.lineTo(-12 + leanX, -11.5);
    ctx.stroke();
    if (windup > 0.1) {
      ctx.strokeStyle = '#6b3a16';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10 + drawPull * 6, -19);
      ctx.lineTo(-21 + drawPull * 4, -19);
      ctx.stroke();
    }
  } else if (role === 'gunner' || role === 'captain') {
    // Gunner lights cannon fuse with torch!
    const armLift = drawPull * 10;
    ctx.beginPath();
    ctx.moveTo(leanX, -18); ctx.lineTo(-9 + leanX, -15 - armLift * 0.35);
    ctx.moveTo(leanX, -18); ctx.lineTo(7 + leanX, -14 - armLift);
    ctx.stroke();
    if (windup > 0.2) {
      ctx.fillStyle = windup > 0.72 ? '#ff5722' : '#ffd94a';
      ctx.beginPath();
      ctx.arc(7 + leanX, -14 - armLift, 2.8 + windup * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111111';
    }
  } else if (role === 'bomber') {
    // Hoists lit round black bomb overhead
    ctx.beginPath();
    ctx.moveTo(leanX, -18); ctx.lineTo(-5, -28 - drawPull * 4);
    ctx.moveTo(leanX, -18); ctx.lineTo(5, -28 - drawPull * 4);
    ctx.stroke();
    ctx.fillStyle = '#24292e';
    ctx.beginPath(); ctx.arc(0, -32 - drawPull * 4, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.arc(4, -36 - drawPull * 4, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111111';
  } else if (role === 'mechanic') {
    const swing = Math.sin(elapsed * 9) * 5;
    ctx.beginPath();
    ctx.moveTo(leanX, -18); ctx.lineTo(-8, -14 + swing);
    ctx.moveTo(leanX, -18); ctx.lineTo(6, -13);
    ctx.stroke();
    ctx.strokeStyle = '#b4c0cc'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-8, -14 + swing); ctx.lineTo(-14, -19 + swing); ctx.stroke();
  } else {
    // Catapult operator cranking lever
    ctx.beginPath();
    ctx.moveTo(leanX, -18); ctx.lineTo(-9, -15 - drawPull * 6);
    ctx.moveTo(leanX, -18); ctx.lineTo(5, -12);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(leanX, -26, 4.6, 0, Math.PI * 2);
  ctx.fill();

  // Colored Pirate Bandana or Boss Captain Tricorne Hat!
  if (role === 'captain') {
    ctx.fillStyle = '#1b1f24';
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(leanX - 10, -28);
    ctx.quadraticCurveTo(leanX, -38, leanX + 10, -28);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Tiny white skull emblem on hat
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(leanX, -31.5, 2, 0, Math.PI * 2); ctx.fill();
  } else if (bandana) {
    ctx.fillStyle = bandana;
    ctx.fillRect(leanX - 4.8, -29.5, 9.6, 3.2);
    // Fluttering bandana tails behind head
    ctx.strokeStyle = bandana;
    ctx.lineWidth = 2;
    const flutter = Math.sin(elapsed * 8 + x) * 1.5;
    ctx.beginPath();
    ctx.moveTo(leanX + 4, -28);
    ctx.lineTo(leanX + 9.5, -26 + flutter);
    ctx.moveTo(leanX + 4, -27);
    ctx.lineTo(leanX + 8.5, -23.5 - flutter * 0.6);
    ctx.stroke();
  }

  ctx.restore();
}

function drawDeckWeapon(ctx, w, recoil = 0, elapsed = 0) {
  ctx.save();
  ctx.translate(w.ox, w.oy);

  if (w.destroyed) {
    // Smoking shattered weapon stump!
    ctx.fillStyle = '#3d3732';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.fillRect(-7, -5, 14, 5);
    ctx.strokeRect(-7, -5, 14, 5);
    ctx.restore();
    return;
  }

  const windup = w.windup || 0;
  const kick = (w.recoil || recoil) * 5;

  if (w.type === 'cannon') {
    // Classic Pirate Iron Cannon on wooden carriage (matching screenshot!)
    ctx.fillStyle = '#8b4e1e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillRect(-8, -6, 16, 6);
    ctx.strokeRect(-8, -6, 16, 6);

    ctx.save();
    ctx.translate(kick, -7);
    ctx.rotate(-0.24 - windup * 0.14);
    ctx.fillStyle = '#383e45';
    ctx.beginPath();
    ctx.moveTo(-20, -4.5);
    ctx.lineTo(5, -6);
    ctx.lineTo(5, 6);
    ctx.lineTo(-20, 4.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Highlight & muzzle rim
    ctx.fillStyle = '#606a75';
    ctx.fillRect(-18, -3.5, 20, 2.2);
    ctx.fillStyle = '#252a2f';
    ctx.fillRect(-23, -5.8, 4, 11.6);
    ctx.strokeRect(-23, -5.8, 4, 11.6);

    // Pre-fire fuse spark + interruptible telegraph star glint!
    if (windup > 0.2) {
      const pulse = 0.75 + Math.sin(elapsed * 26) * 0.25;
      ctx.fillStyle = windup > 0.65 ? '#ff5252' : '#ffd54f';
      ctx.beginPath();
      ctx.arc(3, -6, (2.4 + windup * 2.5) * pulse, 0, Math.PI * 2);
      ctx.fill();
      if (windup > 0.52) drawTelegraphGlint(ctx, -23, 0, windup, elapsed);
    }
    ctx.restore();
  } else if (w.type === 'mortar') {
    // Heavy Brass-Banded Siege Mortar angled steeply up-left
    ctx.fillStyle = '#7c461a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillRect(-9, -6, 18, 6); ctx.strokeRect(-9, -6, 18, 6);
    ctx.save();
    ctx.translate(kick * 0.5, -7);
    ctx.rotate(-0.85);
    ctx.fillStyle = '#404852';
    ctx.fillRect(-16, -6, 18, 12);
    ctx.strokeRect(-16, -6, 18, 12);
    ctx.fillStyle = '#d8a33a';
    ctx.fillRect(-18, -7, 4, 14);
    ctx.strokeRect(-18, -7, 4, 14);
    if (windup > 0.25) {
      ctx.fillStyle = '#ff9800';
      ctx.beginPath(); ctx.arc(-18, 0, 3.5 + windup * 3, 0, Math.PI * 2); ctx.fill();
      if (windup > 0.52) drawTelegraphGlint(ctx, -20, 0, windup, elapsed);
    }
    ctx.restore();
  } else if (w.type === 'catapult') {
    // Onboard Wooden Enemy Catapult (faces left!)
    const armAng = -0.75 + windup * 0.9 - (w.recoil || 0) * 1.1;
    ctx.fillStyle = '#a46024'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillRect(-16, -6, 32, 6); ctx.strokeRect(-16, -6, 32, 6);
    ctx.beginPath();
    ctx.moveTo(-12, -6); ctx.lineTo(-10, -24); ctx.lineTo(-5, -24); ctx.lineTo(-5, -6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Throwing arm
    const tx = 4 + Math.cos(armAng) * 28;
    const ty = -8 + Math.sin(armAng) * 28;
    ctx.strokeStyle = INK; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(4, -8); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#c47b32'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(4, -8); ctx.lineTo(tx, ty); ctx.stroke();
    // Cup & stone
    ctx.fillStyle = '#7e8891'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(tx, ty, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (windup > 0.52) drawTelegraphGlint(ctx, tx, ty, windup, elapsed);
  }
  ctx.restore();
}

function drawTelegraphGlint(ctx, x, y, windup, elapsed) {
  const r = 5 + (1 - windup) * 14;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = windup > 0.78 ? 'rgba(255, 75, 58, 0.95)' : 'rgba(255, 224, 96, 0.92)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // 4-point crisp warning glint
  const s = 5 + Math.sin(elapsed * 32) * 2;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-s, 0); ctx.lineTo(s, 0);
  ctx.moveTo(0, -s); ctx.lineTo(0, s);
  ctx.stroke();
  ctx.restore();
}

// ============================================================
// 4. CARTOON PIRATE SHIPS & AIRSHIPS (13 HANDCRAFTED MODELS!)
// ============================================================
function drawPatchedSail(ctx, mastX, topY, botY, billow, sailRatio, isBoss = false) {
  if (sailRatio <= 0.05) {
    // Broken mast stub only!
    ctx.strokeStyle = '#6f4219';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(mastX, botY + 8); ctx.lineTo(mastX, botY - 12); ctx.stroke();
    return;
  }

  // Wooden mast
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(mastX, botY + 8); ctx.lineTo(mastX, topY - 4); ctx.stroke();
  ctx.strokeStyle = '#a8672b'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(mastX, botY + 8); ctx.lineTo(mastX, topY - 4); ctx.stroke();

  // Sail cloth (billows left toward player tower!)
  const midY = (topY + botY) * 0.5;
  ctx.fillStyle = isBoss ? '#2a2f36' : '#f2e1c4';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(mastX, topY);
  ctx.quadraticCurveTo(mastX + billow * 1.15, midY - 6, mastX + billow * 0.55, botY);
  if (sailRatio < 0.65) {
    // Torn jagged bottom edge when damaged!
    ctx.lineTo(mastX + billow * 0.25, botY - 8);
    ctx.lineTo(mastX + billow * 0.1, botY - 2);
  }
  ctx.lineTo(mastX, botY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm cloth patch or skull-and-crossbones on sail (matches screenshot!)
  if (isBoss) {
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath(); ctx.arc(mastX + billow * 0.45, midY - 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f5efe2'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mastX + billow * 0.45 - 7, midY + 4); ctx.lineTo(mastX + billow * 0.45 + 7, midY + 11);
    ctx.moveTo(mastX + billow * 0.45 + 7, midY + 4); ctx.lineTo(mastX + billow * 0.45 - 7, midY + 11);
    ctx.stroke();
  } else {
    // Classic stitched patch square on cream sail
    ctx.fillStyle = '#c49664';
    ctx.fillRect(mastX + billow * 0.52, midY + 2, 8, 7);
    ctx.strokeStyle = '#5c3b1e';
    ctx.lineWidth = 1;
    ctx.strokeRect(mastX + billow * 0.52, midY + 2, 8, 7);
  }
}

export function drawEnemyEntity(ctx, e, elapsed, windX) {
  const cfg = e.cfg;
  const bobY = cfg.air ? Math.sin(e.bobPhase) * 5.5 : 0;
  const x = e.x;
  const y = e.y + bobY;

  ctx.save();
  ctx.globalAlpha = e.alpha !== undefined ? e.alpha : 1;
  ctx.translate(x, y);
  ctx.rotate(e.listAngle || 0);

  const w = cfg.width;
  const h = cfg.height;
  const flash = e.hitFlash > 0;
  const billow = -24 + windX * 0.1;

  // ========================================================
  // AIR ENEMIES: Pirate Balloon Gondola & Bomber Dirigible
  // ========================================================
  if (cfg.air) {
    const isDirigible = e.type === 'bomberBalloon';
    const bAlive = e.balloonHp > 0;
    const maxB = e.maxBalloonHp || cfg.balloonHp || 1;
    const bRatio = clamp((e.balloonHp || 0) / maxB, 0, 1);
    const pressure = e.gasPressure !== undefined ? e.gasPressure : bRatio;
    const deflate = e.deflateAnim !== undefined ? e.deflateAnim : (1 - bRatio);
    const tears = e.balloonTears || [];
    const brokenRopes = e.brokenRopes || [false, false, false, false];
    const gSwing = e.gondolaSwing || 0;

    // Iron suspension chains from balloon to gondola (individually snappable!)
    const ropeAnchors = [
      { tx: -26, ty: -24, bx: -24, by: 6 },
      { tx: -12, ty: -22, bx: -10, by: 6 },
      { tx: 12, ty: -22, bx: 10, by: 6 },
      { tx: 26, ty: -24, bx: 24, by: 6 },
    ];
    ctx.strokeStyle = '#474f57';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([3, 2]);
    for (let rIdx = 0; rIdx < ropeAnchors.length; rIdx++) {
      const rp = ropeAnchors[rIdx];
      ctx.beginPath();
      if (brokenRopes[rIdx]) {
        // Snapped chain whipping in the airstream!
        const whip = Math.sin(elapsed * 22 + rIdx * 2.1) * 9;
        ctx.moveTo(rp.tx, rp.ty);
        ctx.quadraticCurveTo(rp.tx + whip * 0.6, rp.ty + 11, rp.tx + whip + 4, rp.ty + 20);
        // Short broken stub on gondola
        ctx.moveTo(rp.bx, rp.by);
        ctx.lineTo(rp.bx - whip * 0.35, rp.by - 8);
      } else {
        ctx.moveTo(rp.tx, rp.ty + deflate * 5);
        ctx.lineTo(rp.bx + Math.sin(gSwing) * 8, rp.by);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Stitched Burlap Balloon / Striped Dirigible Canopy with Realistic Deflation & Tearing!
    ctx.save();
    const balloonDrop = deflate * (bAlive ? 5 : 11);
    ctx.translate(0, (cfg.balloonOy || -44) + balloonDrop);

    // Smooth pressure-based deflation, flutter & sag
    const flutter = (1 - pressure) * Math.sin(elapsed * 26 + e.id * 1.7) * 0.045;
    const scaleX = bAlive ? (1 + (1 - pressure) * 0.08 + flutter) : (1.14 - deflate * 0.16 + flutter * 1.6);
    const scaleY = bAlive ? (0.76 + pressure * 0.24 - flutter * 0.7) : Math.max(0.32, 0.78 - deflate * 0.44);
    ctx.scale(scaleX, scaleY);

    const clothBase = isDirigible ? '#d6c19e' : '#b28b5e';
    const clothDark = isDirigible ? '#8f7b5b' : '#6c4d2d';

    if (!bAlive && deflate > 0.35) {
      // Shredded streaming canvas ribbons trailing upward behind the plunging balloon!
      ctx.save();
      for (let s = -2; s <= 2; s++) {
        const sx = s * (isDirigible ? 18 : 14);
        const wave = Math.sin(elapsed * 28 + s * 1.9 + e.id) * 10;
        const len = 26 + ((s * s + e.id) % 3) * 11;
        ctx.fillStyle = (isDirigible && s === 0) ? '#bd4230' : (s % 2 === 0 ? clothBase : clothDark);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx - 5, -6);
        ctx.quadraticCurveTo(sx + wave * 0.6, -len * 0.65, sx + wave, -len);
        ctx.lineTo(sx + wave + 5, -len + 7);
        ctx.quadraticCurveTo(sx + wave * 0.4 + 5, -len * 0.45, sx + 5, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    const traceEnvelopePath = () => {
      ctx.beginPath();
      if (isDirigible) {
        if (!bAlive) {
          const rx = cfg.balloonRx, ry = cfg.balloonRy;
          ctx.moveTo(-rx, 2);
          ctx.quadraticCurveTo(-rx * 0.45, -ry * 0.45, -8, -ry * 0.15);
          ctx.lineTo(0, -ry * 0.55);
          ctx.lineTo(12, -ry * 0.12);
          ctx.quadraticCurveTo(rx * 0.55, -ry * 0.5, rx, 2);
          ctx.quadraticCurveTo(rx * 0.5, ry * 1.05, 0, ry * 0.95);
          ctx.quadraticCurveTo(-rx * 0.5, ry * 1.05, -rx, 2);
          ctx.closePath();
        } else {
          ctx.ellipse(0, 0, cfg.balloonRx, cfg.balloonRy, 0, 0, Math.PI * 2);
        }
      } else if (!bAlive) {
        ctx.moveTo(-40, 4);
        ctx.quadraticCurveTo(-38, -16, -16, -8);
        ctx.lineTo(-4, -22);
        ctx.lineTo(8, -6);
        ctx.lineTo(20, -18);
        ctx.quadraticCurveTo(40, -12, 40, 4);
        ctx.bezierCurveTo(44, 18, 28, 26, 0, 24);
        ctx.bezierCurveTo(-28, 26, -44, 18, -40, 4);
        ctx.closePath();
      } else {
        const sagDip = (1 - pressure) * 9;
        ctx.moveTo(-40, 2);
        ctx.bezierCurveTo(-48, -28 + sagDip, -14, -34 + sagDip * 1.35, 0, -28 + sagDip * 1.5);
        ctx.bezierCurveTo(18, -36 + sagDip * 1.25, 48, -26 + sagDip, 40, 2);
        ctx.bezierCurveTo(46, 18, 30, 28, 0, 26);
        ctx.bezierCurveTo(-30, 28, -46, 18, -40, 2);
        ctx.closePath();
      }
    };

    if (isDirigible) {
      // Tail stabilizer fins behind envelope
      ctx.fillStyle = '#b54632'; ctx.strokeStyle = INK; ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(36, -12); ctx.lineTo(58, bAlive ? -26 : -16); ctx.lineTo(54, -4);
      ctx.moveTo(36, 10); ctx.lineTo(58, bAlive ? 22 : 14); ctx.lineTo(54, 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Fill envelope base
    if (isDirigible) {
      ctx.fillStyle = flash ? '#fff2d6' : '#d6c19e';
    } else {
      const bGrad = ctx.createLinearGradient(0, -32, 0, 26);
      bGrad.addColorStop(0, flash ? '#fff3d6' : '#c49d70');
      bGrad.addColorStop(0.5, flash ? '#ffe2b0' : '#a47d52');
      bGrad.addColorStop(1, '#755433');
      ctx.fillStyle = bGrad;
    }
    traceEnvelopePath();
    ctx.fill();

    // Clip all interior stripes, deflation creases, and tear holes cleanly INSIDE the balloon!
    ctx.save();
    traceEnvelopePath();
    ctx.clip();

    if (isDirigible) {
      ctx.fillStyle = '#bd4230';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-cfg.balloonRx, -5, cfg.balloonRx * 2, bAlive ? 12 : 8);
      ctx.strokeRect(-cfg.balloonRx, -5, cfg.balloonRx * 2, bAlive ? 12 : 8);
    } else {
      ctx.fillStyle = '#c8a67c';
      ctx.strokeStyle = '#5c3f24';
      ctx.lineWidth = 1.2;
      ctx.fillRect(10, -12, 14, 9);
      ctx.strokeRect(10, -12, 14, 9);

      ctx.fillStyle = '#7e868e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-44, -1, 88, 6);
      ctx.strokeRect(-44, -1, 88, 6);
    }

    // Subtle deflation wrinkle creases when pressure drops
    if (pressure < 0.85) {
      const creaseAlpha = clamp((0.85 - pressure) * 0.75, 0.12, 0.45);
      ctx.strokeStyle = `rgba(54, 34, 16, ${creaseAlpha})`;
      ctx.lineWidth = 1.3;
      const rx = cfg.balloonRx || 44;
      const ry = cfg.balloonRy || 26;
      for (let c = -2; c <= 2; c++) {
        const cx = c * rx * 0.28;
        const wob = Math.sin(elapsed * 18 + c * 1.7) * 2 * (1 - pressure);
        ctx.beginPath();
        ctx.moveTo(cx, -ry * 0.58);
        ctx.quadraticCurveTo(cx + wob + 3, 0, cx - wob, ry * 0.58);
        ctx.stroke();
      }
    }

    // Clean cartoon jagged rip holes with subtle curled cloth lip (strictly inside balloon!)
    for (let tIdx = 0; tIdx < tears.length; tIdx++) {
      const t = tears[tIdx];
      ctx.save();
      ctx.translate(t.ox, t.oy);
      ctx.rotate(t.angle);

      // Dark hollow interior rip
      ctx.fillStyle = '#251a12';
      ctx.strokeStyle = '#4a311c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k < t.pts.length; k++) {
        const pt = t.pts[k];
        if (k === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle peeled-back corner flap hugging the tear edge
      const fOsc = Math.sin(elapsed * 24 + (t.flapPhase || tIdx)) * 1.2;
      ctx.fillStyle = isDirigible ? '#e6d5b8' : '#c9a67a';
      ctx.strokeStyle = '#4a311c';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-t.len * 0.35, -t.wid * 0.42);
      ctx.lineTo(t.len * 0.22, -t.wid * 0.48);
      ctx.lineTo(t.len * 0.05, -t.wid * 0.95 + fOsc);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fine corner fabric split lines
      ctx.strokeStyle = 'rgba(42, 26, 14, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-t.len * 0.45, 0); ctx.lineTo(-t.len * 0.72, -1.8);
      ctx.moveTo(t.len * 0.45, 0); ctx.lineTo(t.len * 0.72, 1.8);
      ctx.stroke();

      ctx.restore();
    }

    if (tears.length === 0 && bRatio < 0.75) {
      ctx.fillStyle = '#241810';
      ctx.beginPath();
      ctx.ellipse(-10, -6, 6, 3.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore(); // end interior balloon clip

    // Crisp outer cartoon ink outline on top of all interior details!
    ctx.strokeStyle = INK;
    ctx.lineWidth = isDirigible ? 2.0 : 2.2;
    traceEnvelopePath();
    ctx.stroke();

    if (isDirigible) {
      // Spinning rear wooden propeller
      const propH = bAlive ? (8 + Math.sin(elapsed * 42) * 6) : 9;
      ctx.strokeStyle = '#6f421a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cfg.balloonRx + 4, -propH); ctx.lineTo(cfg.balloonRx + 4, propH); ctx.stroke();
    }

    // Soft translucent hissing gas jet cones outside the clip
    for (let tIdx = 0; tIdx < tears.length; tIdx++) {
      const t = tears[tIdx];
      if (pressure > 0.06 || (e.ruptureWhipTimer || 0) > 0) {
        const jetStrength = Math.max(pressure, (e.ruptureWhipTimer || 0) * 1.8) * t.jetPower;
        const jetLen = (12 + Math.sin(elapsed * 40 + tIdx * 2) * 4) * jetStrength;
        const jAng = Math.atan2(t.ny, t.nx);
        ctx.save();
        ctx.translate(t.ox, t.oy);
        ctx.rotate(jAng);
        const jGrad = ctx.createLinearGradient(0, 0, jetLen, 0);
        jGrad.addColorStop(0, `rgba(255, 253, 245, ${clamp(0.42 * jetStrength, 0, 0.5)})`);
        jGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = jGrad;
        ctx.beginPath();
        ctx.moveTo(0, -1.8);
        ctx.lineTo(jetLen, -5.5 * jetStrength);
        ctx.lineTo(jetLen, 5.5 * jetStrength);
        ctx.lineTo(0, 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();

    // Gondola & Crew (rotates slightly with snapped-rope pendulum swing!)
    ctx.save();
    if (Math.abs(gSwing) > 0.005) {
      ctx.rotate(gSwing);
    }

    // Crew standing inside gondola BEFORE drawing front gunwale so legs tuck cleanly inside!
    for (let i = 0; i < e.crew.length; i++) {
      const c = e.crew[i];
      if (c.alive) drawStickmanPirate(ctx, c.ox, c.oy + 10, c.role, c.bandana, c.windup || 0, elapsed);
    }

    // Curved Wooden Boat Gondola (interior clipped so cracks stay cleanly inside!)
    const traceGondolaPath = () => {
      ctx.beginPath();
      ctx.moveTo(-36, 4);
      ctx.lineTo(36, 0);
      ctx.quadraticCurveTo(38, 22, 18, 25);
      ctx.lineTo(-20, 25);
      ctx.quadraticCurveTo(-36, 22, -36, 4);
      ctx.closePath();
    };
    const gGrad = ctx.createLinearGradient(0, 0, 0, 28);
    gGrad.addColorStop(0, flash ? '#ffe6c2' : '#c68842');
    gGrad.addColorStop(1, '#7a481a');
    ctx.fillStyle = gGrad;
    traceGondolaPath();
    ctx.fill();

    ctx.save();
    traceGondolaPath();
    ctx.clip();
    ctx.strokeStyle = 'rgba(65,35,12,0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-36, 12); ctx.lineTo(36, 10);
    ctx.moveTo(-34, 18); ctx.lineTo(34, 18);
    ctx.stroke();

    if (e.cracks && e.cracks.length > 0) {
      ctx.strokeStyle = 'rgba(44, 24, 10, 0.85)';
      ctx.lineWidth = 1.4;
      for (let c = 0; c < e.cracks.length; c++) {
        const cr = e.cracks[c];
        const cx = clamp(cr.ox, -26, 26);
        const cy = clamp(cr.oy, 6, 20);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(cr.ang) * 8, cy + Math.sin(cr.ang) * 5);
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    traceGondolaPath();
    ctx.stroke();

    // Front-mounted Iron Cannon / Bomb Bay on Gondola
    for (let i = 0; i < e.weapons.length; i++) {
      drawDeckWeapon(ctx, e.weapons[i], e.fireRecoil, elapsed);
    }
    ctx.restore();

    drawFreezeShell(ctx, e);
    ctx.restore();
    return;
  }

  // ========================================================
  // SEA VESSELS: Hand-Painted Wooden & Ironclad Pirate Ships
  // ========================================================
  const sailRatio = cfg.hasSail && cfg.sailHp ? clamp((e.sailHp || 0) / cfg.sailHp, 0, 1) : 1;

  // Draw sails behind crew & hull rim
  if (e.type === 'skiff') {
    drawPatchedSail(ctx, 8, -h - 46, -h + 2, billow * 0.85, sailRatio);
  } else if (e.type === 'gunboat') {
    // Matches screenshot bottom-right boat mast + patched cream sail!
    drawPatchedSail(ctx, 2, -h - 56, -h - 2, billow * 1.15, sailRatio);
  } else if (e.type === 'mortarGalleon') {
    drawPatchedSail(ctx, 2, -h - 76, -h - 4, billow * 1.1, sailRatio);
    // Crow's nest wooden basket
    ctx.fillStyle = '#9c5d26'; ctx.strokeStyle = INK; ctx.lineWidth = 1.7;
    ctx.fillRect(-10, -h - 60, 24, 9); ctx.strokeRect(-10, -h - 60, 24, 9);
  } else if (e.type === 'dreadnought') {
    drawPatchedSail(ctx, -22, -h - 66, -h - 4, billow * 0.95, sailRatio, true);
    drawPatchedSail(ctx, 12, -h - 92, -h - 6, billow * 1.25, sailRatio, true);
    ctx.fillStyle = '#754218'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillRect(-2, -h - 70, 28, 10); ctx.strokeRect(-2, -h - 70, 28, 10);
  } else if (e.type === 'repairBarge') {
    // Wooden repair crane boom on deck!
    ctx.strokeStyle = '#6f4018'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(8, -h); ctx.lineTo(8, -h - 38); ctx.lineTo(-22, -h - 48); ctx.stroke();
    ctx.strokeStyle = '#d9be83'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-22, -h - 48); ctx.lineTo(-22, -h - 24); ctx.stroke();
    ctx.fillStyle = '#ffd54f'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-22, -h - 22, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Crew standing on decks
  for (let i = 0; i < e.crew.length; i++) {
    const c = e.crew[i];
    if (c.alive) drawStickmanPirate(ctx, c.ox, c.oy, c.role, c.bandana, c.windup || 0, elapsed);
  }

  // Deck Weapons (Cannons, Enemy Catapult, Mortars)
  for (let i = 0; i < e.weapons.length; i++) {
    drawDeckWeapon(ctx, e.weapons[i], e.fireRecoil, elapsed);
  }

  // Hull Body!
  const isMetal = e.type === 'ironclad' || e.type === 'shieldGalley';
  const hullGrad = ctx.createLinearGradient(0, -h - 10, 0, 8);
  if (flash) {
    hullGrad.addColorStop(0, '#ffdfd0');
    hullGrad.addColorStop(1, '#e87860');
  } else if (e.type === 'dreadnought') {
    hullGrad.addColorStop(0, '#5a321a');
    hullGrad.addColorStop(0.55, '#3b1e0e');
    hullGrad.addColorStop(1, '#261108');
  } else if (isMetal) {
    hullGrad.addColorStop(0, '#727e8a');
    hullGrad.addColorStop(0.6, '#4d5762');
    hullGrad.addColorStop(1, '#343b42');
  } else {
    // Warm pirate crimson-oak & honey timber (matching screenshot!)
    hullGrad.addColorStop(0, '#c86a32');
    hullGrad.addColorStop(0.55, '#a64724');
    hullGrad.addColorStop(1, '#7a2f16');
  }

  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = cfg.boss ? 2.6 : 2.1;

  if (e.type === 'skiff' || e.type === 'fireship' || e.type === 'miniRaider') {
    ctx.beginPath();
    ctx.moveTo(-w * 0.54, -h - 6);
    ctx.quadraticCurveTo(0, -h + 8, w * 0.52, -h - 6);
    ctx.lineTo(w * 0.36, 4);
    ctx.quadraticCurveTo(0, 9, -w * 0.36, 4);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Gunwale trim stripe
    ctx.strokeStyle = '#e8b366'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h - 3);
    ctx.quadraticCurveTo(0, -h + 10, w * 0.48, -h - 3);
    ctx.stroke();

    // Powder kegs & flames on fireship!
    if (e.type === 'fireship') {
      ctx.fillStyle = '#8b4513'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      [[-14, -h - 5], [0, -h - 5]].forEach(([kx, ky]) => {
        ctx.fillRect(kx - 6, ky - 8, 12, 13);
        ctx.strokeRect(kx - 6, ky - 8, 12, 13);
        ctx.fillStyle = '#e53935';
        ctx.fillRect(kx - 6, ky - 3, 12, 3.5);
        ctx.fillStyle = '#8b4513';
      });
      // Blazing bow torch flame
      const fl = 6 + Math.sin(elapsed * 18) * 2.5;
      ctx.fillStyle = '#ff6b1a';
      ctx.beginPath(); ctx.arc(-w * 0.4, -h - 7, fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe047';
      ctx.beginPath(); ctx.arc(-w * 0.4, -h - 7, fl * 0.52, 0, Math.PI * 2); ctx.fill();
    }
  } else if (e.type === 'gunboat') {
    // Matches screenshot's classic pirate boat with raised stern wooden box!
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h - 2);
    ctx.lineTo(-w * 0.35, -h + 4);
    ctx.lineTo(18, -h + 4);
    ctx.lineTo(22, -h - 6);
    ctx.lineTo(w * 0.5, -h - 6);
    ctx.lineTo(w * 0.38, 5);
    ctx.lineTo(-w * 0.34, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Raised stern wooden crate/platform
    ctx.fillStyle = '#bd7b38'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillRect(18, -h - 8, 28, 13); ctx.strokeRect(18, -h - 8, 28, 13);
    // Warm timber trim stripe
    ctx.fillStyle = '#e3a857';
    ctx.fillRect(-w * 0.44, -h + 6, w * 0.84, 4);
  } else if (e.type === 'ironclad') {
    // Riveted Steampunk Pirate Ironclad with belching brass smokestack!
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, -h + 4);
    ctx.lineTo(-w * 0.4, -h - 6);
    ctx.lineTo(w * 0.44, -h - 6);
    ctx.lineTo(w * 0.52, 5);
    ctx.lineTo(-w * 0.42, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Brass smokestack
    ctx.fillStyle = '#474f59'; ctx.fillRect(26, -h - 32, 12, 26); ctx.strokeRect(26, -h - 32, 12, 26);
    ctx.fillStyle = '#d8a33a'; ctx.fillRect(24, -h - 32, 16, 6); ctx.strokeRect(24, -h - 32, 16, 6);

    // Porthole rivets
    ctx.fillStyle = '#ffd54f';
    for (let rx = -40; rx <= 40; rx += 20) {
      ctx.beginPath(); ctx.arc(rx, -h * 0.45, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  } else if (e.type === 'dreadnought') {
    // Towering 3-Tier Royal Pirate King Flagship!
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h - 10);
    ctx.lineTo(-36, -h - 10);
    ctx.lineTo(-30, -h + 4);
    ctx.lineTo(30, -h + 4);
    ctx.lineTo(36, -h - 18);
    ctx.lineTo(w * 0.52, -h - 20);
    ctx.lineTo(w * 0.4, 7);
    ctx.lineTo(-w * 0.38, 7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Gold trim rails & broadside cannon ports
    ctx.fillStyle = '#e5b23a';
    ctx.fillRect(-w * 0.46, -h + 8, w * 0.9, 5);
    ctx.strokeRect(-w * 0.46, -h + 8, w * 0.9, 5);
    // Bowsprit & gilded skull figurehead
    ctx.strokeStyle = '#5c3412'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-w * 0.5, -h - 6); ctx.lineTo(-w * 0.66, -h - 24); ctx.stroke();
    ctx.fillStyle = '#ffd54f'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-w * 0.53, -h + 2, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Side gunports
    ctx.fillStyle = '#1b1410';
    [-32, -10, 12, 34].forEach((px) => {
      ctx.fillRect(px - 4, -h * 0.42, 8, 8);
      ctx.strokeRect(px - 4, -h * 0.42, 8, 8);
    });
  } else {
    // Catapult Barge / Shield Galley / Mortar Galleon / Repair Barge / Carrier
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h - 4);
    ctx.lineTo(-w * 0.32, -h + 2);
    ctx.lineTo(w * 0.24, -h + 2);
    ctx.lineTo(w * 0.28, -h - 10);
    ctx.lineTo(w * 0.5, -h - 10);
    ctx.lineTo(w * 0.4, 5);
    ctx.lineTo(-w * 0.38, 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Plank trim & portholes
    ctx.fillStyle = isMetal ? '#9aa6b2' : '#d89b4e';
    ctx.fillRect(-w * 0.42, -h + 5, w * 0.84, 4);
    ctx.fillStyle = '#2d1c10';
    ctx.beginPath();
    ctx.arc(-16, -h * 0.4, 3.6, 0, Math.PI * 2);
    ctx.arc(8, -h * 0.4, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Destructible Armored Roof / Front Shield Canopy (for Shield Galley & Ironclad!)
  if (e.shieldHp > 0 && cfg.hasShield) {
    const sRatio = clamp(e.shieldHp / cfg.shieldHp, 0, 1);
    ctx.fillStyle = sRatio < 0.45 ? '#6e5c52' : '#586573';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h - 8);
    ctx.lineTo(-w * 0.38, -h - 38);
    ctx.lineTo(w * 0.14, -h - 42);
    ctx.lineTo(w * 0.24, -h - 24);
    ctx.lineTo(w * 0.16, -h - 24);
    ctx.lineTo(w * 0.1, -h - 34);
    ctx.lineTo(-w * 0.32, -h - 31);
    ctx.lineTo(-w * 0.4, -h - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rivets + shield cracks
    ctx.fillStyle = '#c4cdd6';
    ctx.beginPath(); ctx.arc(-w * 0.34, -h - 33, 2.2, 0, Math.PI * 2); ctx.arc(w * 0.08, -h - 37, 2.2, 0, Math.PI * 2); ctx.fill();
    if (sRatio < 0.65) {
      ctx.strokeStyle = '#1b1410'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-18, -h - 38); ctx.lineTo(-10, -h - 28); ctx.lineTo(-2, -h - 34); ctx.stroke();
    }
  }

  // Dynamic Hull Damage Cracks
  if (e.cracks && e.cracks.length > 0) {
    ctx.strokeStyle = '#1d120a';
    ctx.lineWidth = 2;
    for (let i = 0; i < e.cracks.length; i++) {
      const cr = e.cracks[i];
      ctx.beginPath();
      ctx.moveTo(cr.ox, cr.oy);
      ctx.lineTo(cr.ox + Math.cos(cr.ang) * cr.len, cr.oy + Math.sin(cr.ang) * cr.len);
      ctx.stroke();
    }
  }

  // Waterline foam crest hugging hull bottom
  ctx.strokeStyle = 'rgba(235, 253, 255, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, 5);
  ctx.quadraticCurveTo(0, 8, w * 0.4, 5);
  ctx.stroke();

  drawFreezeShell(ctx, e);
  ctx.restore();
}

function drawFreezeShell(ctx, e) {
  if (!(e.freezeTimer > 0)) return;
  ctx.fillStyle = 'rgba(130, 232, 255, 0.32)';
  ctx.strokeStyle = '#e0fbff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, -e.cfg.height * 0.45, e.cfg.width * 0.56, e.cfg.height * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function drawSinkingShips(ctx, state, windX) {
  for (let i = 0; i < state.sinking.length; i++) {
    const s = state.sinking[i];
    if (s.split) {
      const hw = s.cfg.width * 0.46;
      const hh = s.cfg.height;
      for (let d = -1; d <= 1; d += 2) {
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.translate(s.x + d * (hw * 0.5 + s.splitGap), s.y);
        ctx.rotate(d * (0.35 + (1 - s.alpha) * 0.95));
        ctx.fillStyle = '#9c4b24';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(-hw * 0.5, -hh + 4, hw, hh);
        ctx.strokeRect(-hw * 0.5, -hh + 4, hw, hh);
        ctx.restore();
      }
    } else {
      drawEnemyEntity(ctx, {
        x: s.x, y: s.y, cfg: s.cfg, type: s.type,
        hitFlash: 0, listAngle: s.tilt, alpha: s.alpha,
        bobPhase: 0, crew: [], weapons: [], cracks: [],
        balloonHp: 0, sailHp: 0, shieldHp: 0, fireRecoil: 0, freezeTimer: 0,
      }, state.elapsed, windX);
    }
  }
}

// ============================================================
// 5. PROJECTILES, ROLLING STONES, RAGDOLLS, CRATES, MINES
// ============================================================
export function drawRollingStones(ctx, state) {
  for (let i = 0; i < state.rollingStones.length; i++) {
    const rs = state.rollingStones[i];
    const ship = state.enemyMap.get(rs.shipId);
    if (!ship) continue;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.listAngle);
    ctx.translate(rs.ox, getShipDeckY(ship.type, ship.cfg, rs.ox) - rs.r * 0.7);
    ctx.rotate(rs.rot);
    drawBoulderShape(ctx, rs.r);
    ctx.restore();
  }
}

function drawBoulderShape(ctx, r) {
  ctx.fillStyle = '#98a3ad';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-r, -2);
  ctx.lineTo(-r * 0.35, -r);
  ctx.lineTo(r * 0.72, -r * 0.62);
  ctx.lineTo(r, r * 0.2);
  ctx.lineTo(r * 0.25, r);
  ctx.lineTo(-r * 0.78, r * 0.65);
  ctx.closePath();
  ctx.fill();
  // Highlight facet
  ctx.fillStyle = '#c5cfd8';
  ctx.beginPath();
  ctx.moveTo(-r * 0.35, -r);
  ctx.lineTo(r * 0.72, -r * 0.62);
  ctx.lineTo(0, 0);
  ctx.lineTo(-r, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawRagdolls(ctx, state) {
  for (let i = 0; i < state.ragdolls.length; i++) {
    const rg = state.ragdolls[i];
    ctx.save();
    ctx.translate(rg.x, rg.y);
    ctx.rotate(rg.rot);
    ctx.strokeStyle = '#111111';
    ctx.fillStyle = '#111111';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(0, 8);
    ctx.moveTo(-9, -3); ctx.lineTo(9, -3);
    ctx.moveTo(0, 8); ctx.lineTo(-6, 15);
    ctx.moveTo(0, 8); ctx.lineTo(6, 15);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 4.4, 0, Math.PI * 2); ctx.fill();
    if (rg.bandana) {
      ctx.fillStyle = rg.bandana;
      ctx.fillRect(-4.5, -15, 9, 2.8);
    }
    ctx.restore();
  }
}

export function drawProjectiles(ctx, state) {
  // Player Projectiles
  for (let i = 0; i < state.playerProjs.length; i++) {
    const p = state.playerProjs[i];
    // Motion trail
    if (p.trail.length > 1) {
      ctx.strokeStyle = p.type === 'fire'
        ? 'rgba(255, 130, 36, 0.65)'
        : p.type === 'frost'
          ? 'rgba(130, 232, 255, 0.65)'
          : 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = p.type === 'fire' ? 5 : 2.6;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let t = 1; t < p.trail.length; t++) ctx.lineTo(p.trail[t].x, p.trail[t].y);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);

    if (p.type === 'stone' || p.type === 'triple') {
      drawBoulderShape(ctx, p.r);
    } else if (p.type === 'bomb' || p.type === 'cluster') {
      ctx.fillStyle = '#2d3339'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#626d78';
      ctx.beginPath(); ctx.arc(-p.r * 0.3, -p.r * 0.3, p.r * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath(); ctx.arc(p.r * 0.78, -p.r * 0.78, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5a0';
      ctx.beginPath(); ctx.arc(p.r * 0.78, -p.r * 0.78, 2, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'spike') {
      ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (p.r + 5), Math.sin(a) * (p.r + 5)); ctx.stroke();
      }
      ctx.fillStyle = '#6f7b87'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 0.78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (p.type === 'fire') {
      ctx.fillStyle = '#ff5722'; ctx.strokeStyle = '#6e1b00'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe047';
      ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'chain') {
      ctx.strokeStyle = '#394047'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke();
      ctx.fillStyle = '#4e5863'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-16, 0, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(16, 0, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (p.type === 'frost') {
      ctx.fillStyle = '#63d7f5'; ctx.strokeStyle = '#18546e'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        const rx = Math.cos(ang) * p.r;
        const ry = Math.sin(ang) * p.r;
        if (a === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // Enemy Projectiles (Arrows like screenshot, Cannonballs, Boulders, Air Bombs, Firebombs)
  for (let i = 0; i < state.enemyProjs.length; i++) {
    const ep = state.enemyProjs[i];
    ctx.save();
    ctx.translate(ep.x, ep.y);
    if (ep.type === 'arrow') {
      ctx.rotate(Math.atan2(ep.vy, ep.vx));
      // Wooden arrow shaft + iron tip + yellow/red fletching (matches screenshot!)
      ctx.strokeStyle = '#5c3412'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(10, 0); ctx.stroke();
      ctx.fillStyle = '#cfd8e0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -3.5); ctx.lineTo(7, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-10, -4); ctx.lineTo(-6, 0); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    } else if (ep.type === 'boulder') {
      drawBoulderShape(ctx, ep.r);
    } else if (ep.type === 'firebomb') {
      ctx.fillStyle = '#ff5722'; ctx.strokeStyle = '#5e1400'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, ep.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe047';
      ctx.beginPath(); ctx.arc(0, 0, ep.r * 0.5, 0, Math.PI * 2); ctx.fill();
    } else {
      // Classic dark iron cannonball / air bomb with red danger rim & spark!
      ctx.fillStyle = '#252a30'; ctx.strokeStyle = '#111111'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, ep.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6c7680';
      ctx.beginPath(); ctx.arc(-ep.r * 0.3, -ep.r * 0.3, ep.r * 0.28, 0, Math.PI * 2); ctx.fill();
      if (ep.type === 'airbomb') {
        ctx.fillStyle = '#ff9f1c';
        ctx.beginPath(); ctx.arc(ep.r * 0.7, -ep.r * 0.7, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
}

export function drawSupplyCrates(ctx, state) {
  for (let i = 0; i < state.crates.length; i++) {
    const cr = state.crates[i];
    ctx.save();
    ctx.translate(cr.x, cr.y);
    if (!cr.floating) {
      // Cream cartoon parachute canopy
      ctx.fillStyle = '#fff5e0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -24, 17, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -24); ctx.lineTo(-6, -10); ctx.moveTo(14, -24); ctx.lineTo(6, -10); ctx.stroke();
    }
    const accent = cr.kind === 'gold' ? '#ffd54f' : cr.kind === 'overdrive' ? '#52d1ff' : '#76d658';
    ctx.fillStyle = '#b87634'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.fillRect(-12, -12, 24, 24); ctx.strokeRect(-12, -12, 24, 24);
    ctx.fillStyle = accent;
    ctx.fillRect(-4, -10, 8, 20);
    ctx.fillRect(-10, -4, 20, 8);
    ctx.restore();
  }
}

export function drawMines(ctx, state, getWaveY) {
  for (let i = 0; i < state.mines.length; i++) {
    const m = state.mines[i];
    const y = getWaveY(m.x) + Math.sin(m.phase) * 3;
    ctx.save();
    ctx.translate(m.x, y);
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.stroke();
    }
    ctx.fillStyle = '#4f5862'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = Math.sin(state.elapsed * 9) > 0 ? '#ff4d4f' : '#ffd54f';
    ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// 6. SKILLS, PARTICLES, COINS, AIMING TRAJECTORY & POPUPS
// ============================================================
export function drawSkillsAndFX(ctx, L, state) {
  // Tidal Waves
  for (let i = 0; i < state.waves.length; i++) {
    const wv = state.waves[i];
    ctx.save();
    ctx.fillStyle = 'rgba(56, 208, 242, 0.72)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(wv.x - wv.width, L.seaY + 24);
    ctx.quadraticCurveTo(wv.x - 10, L.seaY - wv.height, wv.x + 24, L.seaY - wv.height * 0.85);
    ctx.quadraticCurveTo(wv.x - 2, L.seaY - wv.height * 0.44, wv.x + 26, L.seaY + 24);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Lightning Bolts
  for (let i = 0; i < state.lightningBolts.length; i++) {
    const lb = state.lightningBolts[i];
    const a = clamp(lb.life / lb.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#ffe047';
    ctx.lineWidth = 6 * a;
    ctx.beginPath();
    ctx.moveTo(lb.pts[0].x, lb.pts[0].y);
    for (let p = 1; p < lb.pts.length; p++) ctx.lineTo(lb.pts[p].x, lb.pts[p].y);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4 * a;
    ctx.stroke();
    ctx.restore();
  }

  // Addon Tracers (Ballista bolts / AA Flak streaks)
  for (let i = 0; i < state.tracers.length; i++) {
    const tr = state.tracers[i];
    ctx.save();
    ctx.globalAlpha = clamp(tr.life / 0.16, 0, 1);
    ctx.strokeStyle = tr.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2); ctx.stroke();
    ctx.restore();
  }

  // Rain Arrows & Meteors
  for (let i = 0; i < state.rainArrows.length; i++) {
    const r = state.rainArrows[i];
    ctx.save();
    ctx.translate(r.x, r.y);
    if (r.type === 'arrow') {
      ctx.rotate(Math.atan2(r.vy, r.vx));
      ctx.strokeStyle = '#4a280a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#e53935';
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-11, -3.5); ctx.lineTo(-8, 0); ctx.lineTo(-11, 3.5); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#ff5722'; ctx.strokeStyle = '#5e1400'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe047';
      ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Debris: fluttering torn cloth strips + splintered wood/stone chunks
  for (let i = 0; i < state.debris.length; i++) {
    const d = state.debris[i];
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    if (d.life < 0.35) ctx.globalAlpha = clamp(d.life / 0.35, 0, 1);
    ctx.fillStyle = d.color;
    ctx.strokeStyle = INK;
    if (d.kind === 'cloth') {
      // Wavy jagged torn canvas / burlap ribbon fluttering in the wind!
      const wave = Math.sin((d.flutterPhase || 0) * 8) * 3.5;
      const hw = d.w * 0.55;
      const hh = d.h * 0.5;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.quadraticCurveTo(0, -hh + wave, hw, -hh * 0.45);
      ctx.lineTo(hw * 0.75, 0);
      ctx.lineTo(hw, hh * 0.7);
      ctx.quadraticCurveTo(0, hh + wave, -hw, hh);
      ctx.lineTo(-hw * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.lineWidth = 1.2;
      ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      ctx.strokeRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
    }
    ctx.restore();
  }

  // Physical Spinning Gold Coins
  for (let i = 0; i < state.coinDrops.length; i++) {
    const c = state.coinDrops[i];
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(Math.max(0.28, Math.abs(Math.cos(c.spin))), 1);
    ctx.fillStyle = '#ffd54f';
    ctx.strokeStyle = '#6b3e06';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Particles (fast path without excessive save/restore)
  ctx.save();
  for (let i = 0; i < state.particles.length; i++) {
    const pt = state.particles[i];
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = a;
    if (pt.type === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3.2 * a;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Slow-mo frame border glow
  if (state.slowmoTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(82, 209, 255, 0.55)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, L.worldW - 10, L.worldH - 10);
    ctx.restore();
  }
}

export function drawMechanicRepairBeams(ctx, state) {
  ctx.save();
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead || !e.healBeamTargetId) continue;
    const ally = state.enemyMap.get(e.healBeamTargetId);
    if (!ally || ally.dead) continue;
    const x1 = e.x - 22;
    const y1 = e.y - e.cfg.height - 22;
    const x2 = ally.x;
    const y2 = ally.y - ally.cfg.height * 0.55;
    const midX = (x1 + x2) * 0.5;
    const midY = Math.min(y1, y2) - 28 + Math.sin(state.elapsed * 9) * 5;

    ctx.strokeStyle = 'rgba(142, 245, 110, 0.78)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -state.elapsed * 40;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawAimTrajectory(ctx, L, state, effWind, effGrav, launcherSpeedMult = 1.0) {
  if (!state.aiming) return;
  const sx = L.catapultX + 12;
  const sy = L.catapultY - 12;

  ctx.save();

  // Subtle pull power gauge when dragging
  const pullDist = Math.hypot(state.aimStartX - state.aimCurrX, state.aimStartY - state.aimCurrY);
  if (pullDist >= 14) {
    const powerPct = clamp(Math.hypot(state.aimVx, state.aimVy) / 1150, 0.1, 1);
    ctx.strokeStyle = 'rgba(33, 28, 23, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(state.aimStartX, state.aimStartY, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd54f';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(state.aimStartX, state.aimStartY, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * powerPct); ctx.stroke();
    ctx.strokeStyle = 'rgba(33, 28, 23, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(state.aimStartX, state.aimStartY); ctx.lineTo(state.aimCurrX, state.aimCurrY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(state.aimCurrX, state.aimCurrY, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Exact physics-integrated dotted parabolic arc matching mass, aerodynamic drag & wind!
  const pDef = PROJECTILE_DEFS.find((d) => d.id === state.selectedProj) || PROJECTILE_DEFS[0];
  const dots = predictTrajectoryPoints(
    sx, sy,
    state.aimVx * launcherSpeedMult,
    state.aimVy * launcherSpeedMult,
    pDef.mass || 1.0,
    pDef.drag || 0.00018,
    effWind,
    effGrav,
    L.seaY,
    L.worldW,
    22,
    0.056
  );

  ctx.lineWidth = 1.7;
  for (let i = 0; i < dots.length; i++) {
    const step = i + 1;
    const alpha = Math.max(0.25, 1 - step / 26);
    const dotR = Math.max(2.3, 4.3 - step * 0.085);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1d1a17';
    ctx.beginPath();
    ctx.arc(dots[i].x, dots[i].y, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSkillTargetingOverlay(ctx, L, state) {
  const sid = state.activeTargetSkill || state.draggingSkill;
  if (!sid) return;
  const def = SKILL_DEFS.find((d) => d.id === sid);
  if (!def || !def.targeted) return;

  const tx = clamp(state.pointerWorldX, L.towerX + 80, L.worldW - 30);
  ctx.save();
  ctx.strokeStyle = '#ff5722';
  ctx.fillStyle = 'rgba(255, 193, 7, 0.16)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 6]);
  if (def.targetType === 'sea') {
    ctx.beginPath(); ctx.arc(tx, L.seaY, 44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    const span = L.isPortrait ? 200 : 270;
    ctx.fillRect(tx - span * 0.5, 48, span, L.seaY - 48);
    ctx.strokeRect(tx - span * 0.5, 48, span, L.seaY - 48);
  }
  ctx.restore();
}

export function drawPopups(ctx, state) {
  if (state.popups.length === 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  for (let i = 0; i < state.popups.length; i++) {
    const pp = state.popups[i];
    ctx.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
    ctx.font = `800 ${pp.size}px "Fredoka", "Noto Sans TC", system-ui, sans-serif`;
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = '#241c14';
    ctx.strokeText(pp.text, pp.x, pp.y);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.restore();
}
