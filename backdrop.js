// ============================================================
// THROW v5.0 — Multi-Plane Hand-Illustrated Cartoon Backdrop
// Rich atmospheric perspective, 4-plane snow mountains & valley
// mist, cast shadows, layered meadows, bay depth reflections,
// volumetric 2-tone clouds & underwater sunlit god-rays!
// All static layers cached to offscreen canvas (1 drawImage/frame!)
// ============================================================

import { WEATHER_STATES } from './config.js?v=5.0';

const INK = '#24201c';

let cachedBackCanvas = null;
let cachedKey = '';
let cachedSeaGrad = null;
let cachedSeaGradKey = '';

function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawCartoonPine(c, x, y, scale, tone = 0) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  // Soft cast ground shadow (huge depth cue!)
  c.fillStyle = 'rgba(24, 58, 18, 0.28)';
  c.beginPath();
  c.ellipse(6, 4, 24, 6.5, 0, 0, Math.PI * 2);
  c.fill();

  // Trunk with shaded right half
  c.fillStyle = '#7b4c26';
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.fillRect(-4.5, -10, 9, 14);
  c.fillStyle = '#573216';
  c.fillRect(0.5, -10, 4, 14);
  c.strokeRect(-4.5, -10, 9, 14);

  const palettes = [
    ['#1f6c41', '#2f9253', '#54c46c'],
    ['#1b6245', '#298359', '#46b26f'],
    ['#267540', '#3ca055', '#68cf6c'],
  ];
  const greens = palettes[tone % palettes.length];

  const tiers = [
    { ty: -10, h: 25, w: 29 },
    { ty: -24, h: 23, w: 24 },
    { ty: -38, h: 20, w: 18 },
    { ty: -50, h: 18, w: 12 },
  ];

  tiers.forEach((tr, idx) => {
    // Deep cast underside shadow on lower bough
    if (idx > 0) {
      c.fillStyle = 'rgba(12, 42, 24, 0.25)';
      c.beginPath();
      c.ellipse(2, tr.ty + 4, tr.w * 0.72, 4.5, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Shadowed right body
    c.beginPath();
    c.moveTo(0, tr.ty - tr.h);
    c.lineTo(tr.w, tr.ty);
    c.quadraticCurveTo(tr.w * 0.45, tr.ty + 4.5, 0, tr.ty + 1.8);
    c.quadraticCurveTo(-tr.w * 0.45, tr.ty + 4.5, -tr.w, tr.ty);
    c.closePath();
    c.fillStyle = greens[idx > 1 ? 1 : 0];
    c.fill();

    // Sunlit left foliage facet (directional top-left sun!)
    c.beginPath();
    c.moveTo(0, tr.ty - tr.h);
    c.lineTo(-tr.w * 0.08, tr.ty + 1.5);
    c.quadraticCurveTo(-tr.w * 0.52, tr.ty + 4, -tr.w, tr.ty);
    c.closePath();
    c.fillStyle = greens[2];
    c.fill();

    // Crisp dark forest outline
    c.beginPath();
    c.moveTo(0, tr.ty - tr.h);
    c.lineTo(tr.w, tr.ty);
    c.quadraticCurveTo(tr.w * 0.45, tr.ty + 4.5, 0, tr.ty + 1.8);
    c.quadraticCurveTo(-tr.w * 0.45, tr.ty + 4.5, -tr.w, tr.ty);
    c.closePath();
    c.strokeStyle = '#183826';
    c.lineWidth = 1.65;
    c.stroke();
  });

  c.restore();
}

function drawRuinedCastle(c, x, y, s = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);

  // Sandy rubble terrace + drop shadow
  c.fillStyle = '#dec999';
  c.beginPath();
  c.ellipse(0, 8, 52, 13, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(55, 42, 24, 0.22)';
  c.beginPath();
  c.ellipse(8, 9, 32, 7.5, 0, 0, Math.PI * 2);
  c.fill();

  c.save();
  c.rotate(-0.07);
  const stGrad = c.createLinearGradient(-20, 0, 24, 0);
  stGrad.addColorStop(0, '#c0ccd4');
  stGrad.addColorStop(0.55, '#9aa6b0');
  stGrad.addColorStop(1, '#788590');
  c.fillStyle = stGrad;
  c.strokeStyle = '#424d57';
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(-20, 6);
  c.lineTo(-16, -46);
  c.lineTo(-22, -48);
  c.lineTo(-22, -56);
  c.lineTo(-10, -56);
  c.lineTo(-10, -50);
  c.lineTo(-2, -50);
  c.lineTo(-2, -58);
  c.lineTo(10, -58);
  c.lineTo(10, -49);
  c.lineTo(19, -49);
  c.lineTo(15, -24);
  c.lineTo(24, 6);
  c.closePath();
  c.fill();
  c.stroke();

  // Masonry joints
  c.strokeStyle = 'rgba(58, 68, 78, 0.45)';
  c.lineWidth = 1.1;
  for (let ry = -40; ry <= -6; ry += 10) {
    c.beginPath(); c.moveTo(-16, ry); c.lineTo(16, ry); c.stroke();
  }

  // Deep recessed archway
  c.fillStyle = '#384047';
  c.beginPath();
  c.arc(2, -4, 9, Math.PI, 0);
  c.lineTo(11, 6);
  c.lineTo(-7, 6);
  c.closePath();
  c.fill();
  c.stroke();

  // Weathered windmill timber arm
  c.strokeStyle = '#734f2e';
  c.lineWidth = 3.2;
  c.beginPath();
  c.moveTo(-14, -42); c.lineTo(23, -46);
  c.moveTo(4, -56); c.lineTo(2, -31);
  c.stroke();
  c.restore();

  // Scattered rubble stones & planks
  c.fillStyle = '#b4bec7';
  c.strokeStyle = '#4a5560';
  c.lineWidth = 1.3;
  [[-26, 6, 7], [-15, 11, 5], [24, 7, 8], [34, 10, 5]].forEach(([rx, ry, rr]) => {
    c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill(); c.stroke();
  });
  c.fillStyle = '#bd8342';
  c.strokeStyle = '#5c3816';
  c.save(); c.translate(-8, 12); c.rotate(0.2); c.fillRect(-10, -2, 20, 4); c.strokeRect(-10, -2, 20, 4); c.restore();
  c.save(); c.translate(15, 13); c.rotate(-0.3); c.fillRect(-9, -2, 18, 4); c.strokeRect(-9, -2, 18, 4); c.restore();

  c.restore();
}

function drawFallenLogWithArrow(c, x, y, s = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);

  c.fillStyle = 'rgba(24, 58, 18, 0.34)';
  c.beginPath();
  c.ellipse(2, 10, 34, 7.5, 0, 0, Math.PI * 2);
  c.fill();

  const logGrad = c.createLinearGradient(0, -8, 0, 12);
  logGrad.addColorStop(0, '#c47c3e');
  logGrad.addColorStop(0.5, '#9c5a27');
  logGrad.addColorStop(1, '#663612');
  c.fillStyle = logGrad;
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(-26, -7);
  c.lineTo(24, -1);
  c.lineTo(22, 11);
  c.lineTo(-28, 7);
  c.closePath();
  c.fill();
  c.stroke();

  c.fillStyle = '#3f200b';
  c.beginPath();
  c.ellipse(23, 5, 4.5, 6.5, 0.15, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Stuck red-fletched arrow
  c.strokeStyle = '#4d2c10';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(2, -3); c.lineTo(4, -23); c.stroke();
  c.fillStyle = '#d93829';
  c.strokeStyle = '#59120c';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(4, -25); c.lineTo(10, -29); c.lineTo(8, -19); c.lineTo(4, -17);
  c.lineTo(-1, -19); c.lineTo(-3, -29);
  c.closePath();
  c.fill(); c.stroke();

  c.restore();
}

function drawBoulder(c, x, y, rx, ry) {
  c.save();
  c.translate(x, y);
  // Cast ground shadow
  c.fillStyle = 'rgba(24, 58, 18, 0.28)';
  c.beginPath();
  c.ellipse(4, ry * 0.45, rx * 1.08, ry * 0.35, 0, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#8b96a0';
  c.strokeStyle = '#343b42';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-rx, ry * 0.4);
  c.lineTo(-rx * 0.72, -ry * 0.72);
  c.lineTo(rx * 0.12, -ry);
  c.lineTo(rx * 0.85, -ry * 0.42);
  c.lineTo(rx, ry * 0.45);
  c.closePath();
  c.fill();
  // Sunlit top-left facet
  c.fillStyle = '#c4cfd8';
  c.beginPath();
  c.moveTo(-rx * 0.72, -ry * 0.72);
  c.lineTo(rx * 0.12, -ry);
  c.lineTo(rx * 0.38, -ry * 0.22);
  c.lineTo(-rx * 0.35, -ry * 0.12);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

function drawLookoutPost(c, x, y) {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(24, 58, 18, 0.22)';
  c.beginPath(); c.ellipse(4, 12, 13, 3.8, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#634122';
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-8, 12); c.lineTo(-5, -24);
  c.moveTo(8, 12); c.lineTo(5, -24);
  c.moveTo(-7, -8); c.lineTo(7, -8);
  c.moveTo(-7, 2); c.lineTo(6, -10);
  c.moveTo(7, 2); c.lineTo(-6, -10);
  c.stroke();
  c.fillStyle = '#a46e38';
  c.fillRect(-10, -28, 20, 6);
  c.strokeRect(-10, -28, 20, 6);
  c.strokeStyle = '#4a3625';
  c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(7, -28); c.lineTo(7, -42); c.stroke();
  c.fillStyle = '#424c54';
  c.beginPath(); c.moveTo(7, -42); c.lineTo(20, -37); c.lineTo(7, -32); c.closePath(); c.fill();
  c.restore();
}

function buildStaticBackdrop(L, weatherIdx) {
  const w = WEATHER_STATES[weatherIdx] || WEATHER_STATES[0];
  const off = document.createElement('canvas');
  const padX = 160;
  const padY = 120;
  const cw = Math.ceil(L.worldW + padX * 2);
  const ch = Math.ceil(L.worldH + padY * 2);
  off.width = cw;
  off.height = ch;

  const c = off.getContext('2d');
  c.translate(padX, padY);

  const W = L.worldW;
  const H = L.worldH;
  const seaY = L.seaY;
  const shoreBaseY = seaY - (L.isPortrait ? 92 : 112);
  const scaleX = W / 1280;

  // ========================================================
  // LAYER 1: SKY & WARM MORNING SUNLIGHT HALO
  // ========================================================
  const skyGrad = c.createLinearGradient(0, -padY, 0, seaY);
  skyGrad.addColorStop(0, w.skyTop);
  skyGrad.addColorStop(0.55, w.skyMid);
  skyGrad.addColorStop(1, w.skyBot);
  c.fillStyle = skyGrad;
  c.fillRect(-padX, -padY, cw, ch);

  if (weatherIdx !== 3) {
    // Soft warm sun glow in upper-left sky (creates directional lighting across scene!)
    const sunX = W * 0.22;
    const sunY = 82;
    const sunGlow = c.createRadialGradient(sunX, sunY, 12, sunX, sunY, 310);
    sunGlow.addColorStop(0, 'rgba(255, 252, 224, 0.52)');
    sunGlow.addColorStop(0.35, 'rgba(255, 248, 212, 0.18)');
    sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = sunGlow;
    c.fillRect(-padX, -padY, cw, seaY + padY);
  }

  // ========================================================
  // LAYER 2: DISTANT SNOW-CAPPED ALPS (ATMOSPHERIC PLANE)
  // ========================================================
  const mBase = shoreBaseY - 46;
  const peaks = [
    [-160, mBase + 22],
    [-40, mBase - 148],
    [130, mBase - 72],
    [290, mBase - 142],
    [435, mBase - 182],
    [560, mBase - 104],
    [670, mBase - 148],
    [815, mBase - 88],
    [990, mBase - 196],
    [1140, mBase - 152],
    [1245, mBase - 180],
    [W + 180, mBase - 50],
  ];

  // Sunlit snow-blue base fill
  c.beginPath();
  c.moveTo(-padX, mBase + 85);
  peaks.forEach(([px, py]) => c.lineTo(px * scaleX, py));
  c.lineTo(W + padX, mBase + 85);
  c.closePath();
  const mtnGrad = c.createLinearGradient(0, mBase - 205, 0, mBase + 35);
  mtnGrad.addColorStop(0, '#f5fafc');
  mtnGrad.addColorStop(0.42, '#dce9f0');
  mtnGrad.addColorStop(1, '#b8ccd8');
  c.fillStyle = mtnGrad;
  c.fill();

  // Deep glacier-blue shadow facets on right-facing mountain slopes!
  for (let i = 1; i < peaks.length - 1; i += 2) {
    const [px, py] = peaks[i];
    const [nx, ny] = peaks[i + 1];
    c.beginPath();
    c.moveTo(px * scaleX, py);
    c.lineTo(nx * scaleX, ny);
    c.lineTo(nx * scaleX - 10 * scaleX, mBase + 45);
    c.lineTo(px * scaleX - 18 * scaleX, mBase + 45);
    c.closePath();
    const shGrad = c.createLinearGradient(px * scaleX, py, nx * scaleX, mBase);
    shGrad.addColorStop(0, 'rgba(122, 152, 174, 0.34)');
    shGrad.addColorStop(1, 'rgba(136, 166, 186, 0.12)');
    c.fillStyle = shGrad;
    c.fill();

    // Crisp sunlit snow highlight edge on left peak slope
    const [lx, ly] = peaks[i - 1];
    c.beginPath();
    c.moveTo(px * scaleX, py);
    c.lineTo((px + lx) * 0.5 * scaleX, (py + ly) * 0.5);
    c.lineTo(px * scaleX - 12 * scaleX, py + 42);
    c.closePath();
    c.fillStyle = 'rgba(255, 255, 255, 0.5)';
    c.fill();
  }

  // Atmospheric ridge stroke
  c.beginPath();
  peaks.forEach(([px, py], idx) => (idx === 0 ? c.moveTo(px * scaleX, py) : c.lineTo(px * scaleX, py)));
  c.strokeStyle = 'rgba(116, 144, 162, 0.52)';
  c.lineWidth = 1.9;
  c.stroke();

  // Mid-distance valley mist layer #1 separating tall alps from foothills
  const haze1 = c.createLinearGradient(0, mBase - 110, 0, mBase + 25);
  haze1.addColorStop(0, 'rgba(232, 248, 254, 0)');
  haze1.addColorStop(0.55, 'rgba(228, 246, 252, 0.65)');
  haze1.addColorStop(1, 'rgba(218, 242, 248, 0.25)');
  c.fillStyle = haze1;
  c.fillRect(-padX, mBase - 110, cw, 140);

  // ========================================================
  // LAYER 3: MIDGROUND SLATE FOOTHILLS & VALLEY MIST #2
  // ========================================================
  const footPts = [
    [-40, mBase - 38], [215, mBase - 118], [485, mBase - 58],
    [665, mBase - 122], [930, mBase - 48], [1160, mBase - 105], [1360, mBase - 32],
  ];
  c.beginPath();
  c.moveTo(-padX, mBase + 85);
  footPts.forEach(([fx, fy]) => c.lineTo(fx * scaleX, fy));
  c.lineTo(W + padX, mBase + 85);
  c.closePath();
  const footGrad = c.createLinearGradient(0, mBase - 125, 0, mBase + 35);
  footGrad.addColorStop(0, '#c2d5de');
  footGrad.addColorStop(1, '#9ab4c2');
  c.fillStyle = footGrad;
  c.fill();

  // Shaded right slopes on foothills
  for (let i = 1; i < footPts.length - 1; i += 2) {
    const [fx, fy] = footPts[i];
    const [nx, ny] = footPts[i + 1];
    c.beginPath();
    c.moveTo(fx * scaleX, fy);
    c.lineTo(nx * scaleX, ny);
    c.lineTo(nx * scaleX, mBase + 40);
    c.lineTo(fx * scaleX - 10 * scaleX, mBase + 40);
    c.closePath();
    c.fillStyle = 'rgba(86, 118, 136, 0.22)';
    c.fill();
  }

  // Soft billowing valley mist puffs along forest horizon
  c.fillStyle = 'rgba(235, 250, 254, 0.48)';
  for (let mx = -80; mx <= W + 120; mx += 110) {
    const mr = 48 + seeded(mx * 0.13) * 34;
    c.beginPath();
    c.ellipse(mx, shoreBaseY - 46 + seeded(mx) * 14, mr * 1.4, mr * 0.42, 0, 0, Math.PI * 2);
    c.fill();
  }

  // ========================================================
  // LAYER 4: 2-PLANE DISTANT CONIFER FOREST HORIZON
  // ========================================================
  // Far misty teal pines
  c.fillStyle = '#73a397';
  c.beginPath();
  c.moveTo(-padX, shoreBaseY + 24);
  for (let fx = -padX; fx <= W + padX; fx += 13) {
    const th = 26 + seeded(fx * 0.17) * 34;
    c.lineTo(fx, shoreBaseY - 40 - th);
    c.lineTo(fx + 6.5, shoreBaseY - 40 - th * 0.35);
  }
  c.lineTo(W + padX, shoreBaseY + 24);
  c.closePath();
  c.fill();

  // Closer rich pine tree line
  c.fillStyle = '#478469';
  c.beginPath();
  c.moveTo(-padX, shoreBaseY + 24);
  for (let fx = -padX; fx <= W + padX; fx += 17) {
    const th = 16 + seeded(fx * 0.31 + 9) * 26;
    c.lineTo(fx, shoreBaseY - 30 - th);
    c.lineTo(fx + 8.5, shoreBaseY - 30 - th * 0.4);
  }
  c.lineTo(W + padX, shoreBaseY + 24);
  c.closePath();
  c.fill();

  // ========================================================
  // LAYER 5: VIVID TURQUOISE BAY BASE + SHORELINE DEPTH SHADOWS
  // ========================================================
  const bayGrad = c.createLinearGradient(0, shoreBaseY - 10, 0, H + padY);
  bayGrad.addColorStop(0, '#1aa8cf');
  bayGrad.addColorStop(0.22, '#2ec8e8');
  bayGrad.addColorStop(0.6, '#1eb4da');
  bayGrad.addColorStop(1, '#148cb8');
  c.fillStyle = bayGrad;
  c.fillRect(-padX, shoreBaseY - 14, cw, H - shoreBaseY + padY + 40);

  // Subtle reflected emerald pine tint in top water near shore!
  const refGrad = c.createLinearGradient(0, shoreBaseY + 12, 0, shoreBaseY + 75);
  refGrad.addColorStop(0, 'rgba(32, 118, 92, 0.22)');
  refGrad.addColorStop(1, 'rgba(32, 118, 92, 0)');
  c.fillStyle = refGrad;
  c.fillRect(-padX, shoreBaseY + 12, cw, 65);

  // Sunlit aqua bay wave ribbons
  c.fillStyle = 'rgba(220, 252, 255, 0.16)';
  for (let b = 0; b < 5; b++) {
    const by = shoreBaseY + 34 + b * 22;
    c.beginPath();
    c.ellipse(W * (0.34 + (b % 2) * 0.28), by, W * 0.36, 7 + b * 2, 0, 0, Math.PI * 2);
    c.fill();
  }

  // ========================================================
  // LAYER 6: ERODING TAN CLIFF SHORELINE + LAYERED GREEN HILLS
  // ========================================================
  const shorePts = [];
  const segCount = 48;
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const x = -padX + t * cw;
    const normX = x / W;
    const bayIndent = Math.sin(Math.max(0, Math.min(1, normX)) * Math.PI * 1.12) * 44;
    const wobble = Math.sin(normX * 19) * 7 + Math.cos(normX * 33) * 4;
    const y = shoreBaseY + 48 - bayIndent + wobble;
    shorePts.push({ x, y });
  }

  const cliffDepth = L.isPortrait ? 25 : 32;

  // Ambient occlusion water shadow right beneath cliff base!
  c.beginPath();
  shorePts.forEach((p, i) => {
    const fy = p.y + cliffDepth + (seeded(i * 3.7) - 0.5) * 6 + 6;
    if (i === 0) c.moveTo(p.x, fy); else c.lineTo(p.x, fy);
  });
  c.strokeStyle = 'rgba(12, 86, 116, 0.36)';
  c.lineWidth = 10;
  c.stroke();

  // Eroding tan vertical cliff face
  c.beginPath();
  c.moveTo(shorePts[0].x, shorePts[0].y);
  shorePts.forEach((p) => c.lineTo(p.x, p.y));
  for (let i = shorePts.length - 1; i >= 0; i--) {
    const p = shorePts[i];
    const jag = (seeded(i * 3.7) - 0.5) * 6;
    c.lineTo(p.x, p.y + cliffDepth + jag);
  }
  c.closePath();
  const cliffGrad = c.createLinearGradient(0, shoreBaseY, 0, shoreBaseY + 92);
  cliffGrad.addColorStop(0, '#eac27e');
  cliffGrad.addColorStop(0.45, '#cc944c');
  cliffGrad.addColorStop(1, '#9c632a');
  c.fillStyle = cliffGrad;
  c.fill();

  // Shaded overhang cast by grass lip onto upper cliff face!
  c.beginPath();
  shorePts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y + 3) : c.lineTo(p.x, p.y + 3)));
  c.strokeStyle = 'rgba(72, 38, 12, 0.38)';
  c.lineWidth = 5;
  c.stroke();

  // Vertical cliff rocky striations & highlight faces
  for (let i = 1; i < shorePts.length - 1; i++) {
    const p = shorePts[i];
    c.strokeStyle = i % 3 === 0 ? 'rgba(255, 232, 184, 0.45)' : 'rgba(94, 54, 18, 0.48)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(p.x, p.y + 2);
    c.lineTo(p.x + (seeded(i) - 0.5) * 5, p.y + cliffDepth - 1);
    c.stroke();
  }

  // Pale coastal foam ribbon hugging cliff waterline
  c.beginPath();
  shorePts.forEach((p, i) => {
    const fy = p.y + cliffDepth + (seeded(i * 3.7) - 0.5) * 6 + 2;
    if (i === 0) c.moveTo(p.x, fy); else c.lineTo(p.x, fy);
  });
  c.strokeStyle = 'rgba(205, 250, 255, 0.8)';
  c.lineWidth = 3;
  c.stroke();

  // Rolling Sunlit Green Meadow (2 layered hill bands for rich contour depth!)
  c.beginPath();
  c.moveTo(-padX, shoreBaseY - 36);
  c.quadraticCurveTo(W * 0.16, shoreBaseY - 68, W * 0.34, shoreBaseY - 40);
  c.quadraticCurveTo(W * 0.56, shoreBaseY - 72, W * 0.77, shoreBaseY - 44);
  c.quadraticCurveTo(W * 0.92, shoreBaseY - 66, W + padX, shoreBaseY - 36);
  for (let i = shorePts.length - 1; i >= 0; i--) c.lineTo(shorePts[i].x, shorePts[i].y);
  c.closePath();
  const grassGrad = c.createLinearGradient(0, shoreBaseY - 70, 0, shoreBaseY + 56);
  grassGrad.addColorStop(0, '#96de62');
  grassGrad.addColorStop(0.45, '#6ec047');
  grassGrad.addColorStop(1, '#4c9632');
  c.fillStyle = grassGrad;
  c.fill();

  // Secondary sunlit meadow terrace contour wave across center hills
  c.fillStyle = 'rgba(176, 238, 108, 0.28)';
  c.beginPath();
  c.moveTo(-padX, shoreBaseY - 12);
  c.quadraticCurveTo(W * 0.25, shoreBaseY - 38, W * 0.52, shoreBaseY - 16);
  c.quadraticCurveTo(W * 0.78, shoreBaseY - 40, W + padX, shoreBaseY - 14);
  c.lineTo(W + padX, shoreBaseY - 5);
  c.quadraticCurveTo(W * 0.78, shoreBaseY - 24, W * 0.52, shoreBaseY - 2);
  c.quadraticCurveTo(W * 0.25, shoreBaseY - 22, -padX, shoreBaseY + 2);
  c.closePath();
  c.fill();

  // Crisp grass-cliff border rim
  c.beginPath();
  shorePts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
  c.strokeStyle = '#2d5c1e';
  c.lineWidth = 2.1;
  c.stroke();

  // Winding sandy dirt road with shaded bank edges
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(72, 108, 34, 0.45)';
  c.lineWidth = L.isPortrait ? 16 : 20;
  c.beginPath();
  c.moveTo(L.towerX + 32, shoreBaseY + 26);
  c.bezierCurveTo(W * 0.24, shoreBaseY + 8, W * 0.33, shoreBaseY - 12, W * 0.51, shoreBaseY - 26);
  c.stroke();

  c.strokeStyle = '#d8bc80';
  c.lineWidth = L.isPortrait ? 12 : 16;
  c.stroke();
  c.strokeStyle = '#efe0b4';
  c.lineWidth = L.isPortrait ? 5 : 7;
  c.stroke();
  c.restore();

  // Tiny scattered meadow grass tufts & golden wildflowers for storybook richness!
  for (let tIdx = 0; tIdx < 24; tIdx++) {
    const gx = W * (0.18 + seeded(tIdx * 7.3) * 0.78);
    const gy = shoreBaseY - 26 + seeded(tIdx * 11.7) * 40;
    c.strokeStyle = '#387a24';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(gx, gy); c.lineTo(gx - 3, gy - 5);
    c.moveTo(gx, gy); c.lineTo(gx + 2, gy - 6);
    c.stroke();
    if (tIdx % 4 === 0) {
      c.fillStyle = tIdx % 8 === 0 ? '#fff59d' : '#ffffff';
      c.beginPath(); c.arc(gx + 1, gy - 5, 1.8, 0, Math.PI * 2); c.fill();
    }
  }

  // Midground scenic landmarks & props
  drawLookoutPost(c, W * 0.225, shoreBaseY - 42);
  drawRuinedCastle(c, W * 0.51, shoreBaseY - 28, L.isPortrait ? 0.78 : 0.96);
  drawFallenLogWithArrow(c, W * 0.315, shoreBaseY + 8, L.isPortrait ? 0.8 : 0.98);
  drawBoulder(c, W * 0.42, shoreBaseY + 26, 17, 13);
  drawBoulder(c, W * 0.925, shoreBaseY - 12, 16, 11);
  drawBoulder(c, W * 0.66, shoreBaseY - 24, 10, 7);

  // Foreground Multi-Tiered Cartoon Pine Trees (back-to-front sorted!)
  const treeSpecs = [
    [0.195, -24, 0.95, 0],
    [0.265, -28, 0.88, 1],
    [0.325, -26, 0.72, 2],
    [0.372, -22, 0.92, 0],
    [0.618, -32, 0.68, 1],
    [0.665, -22, 0.88, 0],
    [0.695, -26, 0.72, 2],
    [0.77, -24, 1.02, 1],
    [0.84, -18, 1.38, 0],
    [0.895, -26, 0.78, 2],
    [0.965, -20, 0.92, 1],
  ];
  treeSpecs.forEach(([fx, dy, sc, tone]) => {
    drawCartoonPine(c, W * fx, shoreBaseY + dy, sc * (L.isPortrait ? 0.82 : 1.0), tone);
  });

  // ========================================================
  // LAYER 7: LEFT FOREGROUND EARTHY CLIFF BLUFF (RICH STRATA!)
  // ========================================================
  const cliffRightX = L.towerX + L.towerW * 0.5 + 32;
  const cliffTopY = L.towerBaseY - 2;
  c.beginPath();
  c.moveTo(-padX, H + padY);
  c.lineTo(-padX, cliffTopY - 8);
  c.lineTo(cliffRightX - 18, cliffTopY - 4);
  c.quadraticCurveTo(cliffRightX + 18, cliffTopY + 14, cliffRightX + 58, cliffTopY + 62);
  c.lineTo(cliffRightX + 108, H + padY);
  c.closePath();

  const earthGrad = c.createLinearGradient(0, cliffTopY, cliffRightX + 60, H + 40);
  earthGrad.addColorStop(0, '#9c5624');
  earthGrad.addColorStop(0.38, '#743c16');
  earthGrad.addColorStop(1, '#3d1c08');
  c.fillStyle = earthGrad;
  c.fill();

  // Inner geological shadow strata inside earth cliff
  c.save();
  c.clip();
  c.fillStyle = 'rgba(42, 18, 5, 0.25)';
  c.beginPath();
  c.moveTo(-padX, cliffTopY + 34);
  c.quadraticCurveTo(cliffRightX * 0.5, cliffTopY + 24, cliffRightX + 95, cliffTopY + 75);
  c.lineTo(cliffRightX + 120, H + padY);
  c.lineTo(-padX, H + padY);
  c.closePath();
  c.fill();
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.stroke();

  // Embedded rounded rocks with top-left highlight
  const pebbles = [
    [0.32, 28, 7], [0.55, 44, 5], [0.76, 56, 8], [0.42, 72, 9],
    [0.86, 82, 6], [0.22, 90, 6], [0.64, 98, 7], [0.95, 114, 8],
  ];
  pebbles.forEach(([fx, dy, r]) => {
    const px = Math.max(8, cliffRightX * fx);
    const py = cliffTopY + dy;
    c.fillStyle = '#bd8042';
    c.strokeStyle = '#3c1e0a';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(px, py, r, r * 0.72, 0.25, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(255, 224, 174, 0.35)';
    c.beginPath();
    c.ellipse(px - r * 0.25, py - r * 0.2, r * 0.4, r * 0.25, 0.2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  });

  // Spiky bright cartoon grass tufts crowning top rim of foreground cliff
  c.fillStyle = '#62be3a';
  c.strokeStyle = '#1e4212';
  c.lineWidth = 1.6;
  for (let gx = -12; gx <= cliffRightX + 8; gx += 18) {
    c.beginPath();
    c.moveTo(gx - 8, cliffTopY + 6);
    c.lineTo(gx - 11, cliffTopY - 6);
    c.lineTo(gx - 3, cliffTopY + 1);
    c.lineTo(gx + 1, cliffTopY - 10);
    c.lineTo(gx + 5, cliffTopY + 1);
    c.lineTo(gx + 11, cliffTopY - 5);
    c.lineTo(gx + 9, cliffTopY + 7);
    c.closePath();
    c.fill();
    c.stroke();
  }

  // Grounded rightward cast shadow from the castle tower across the cliff top (matches upper-left sun!)
  const towerShad = c.createLinearGradient(L.towerX - L.towerW * 0.4, cliffTopY, cliffRightX + 24, cliffTopY + 8);
  towerShad.addColorStop(0, 'rgba(18, 42, 12, 0.34)');
  towerShad.addColorStop(0.75, 'rgba(18, 42, 12, 0.22)');
  towerShad.addColorStop(1, 'rgba(18, 42, 12, 0)');
  c.fillStyle = towerShad;
  c.beginPath();
  c.ellipse(L.towerX + 16, cliffTopY + 3, L.towerW * 0.72, 10, 0.04, 0, Math.PI * 2);
  c.fill();

  if (w.tint !== 'rgba(0,0,0,0)') {
    c.fillStyle = w.tint;
    c.fillRect(-padX, -padY, cw, ch);
  }

  return { canvas: off, padX, padY };
}

export function invalidateBackdropCache() {
  cachedBackCanvas = null;
  cachedKey = '';
  cachedSeaGrad = null;
  cachedSeaGradKey = '';
}

function drawVolumetricCloud(ctx, x, y, r, topColor, bellyColor) {
  // Shaded underside belly
  ctx.fillStyle = bellyColor;
  ctx.beginPath();
  ctx.arc(x, y + 4, r * 0.96, 0, Math.PI * 2);
  ctx.arc(x + r * 0.85, y + 2, r * 0.76, 0, Math.PI * 2);
  ctx.arc(x + r * 1.65, y + 5, r * 0.66, 0, Math.PI * 2);
  ctx.arc(x - r * 0.72, y + 6, r * 0.6, 0, Math.PI * 2);
  ctx.fill();

  // Sunlit cream-white upper puffs
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x + r * 0.85, y - r * 0.22, r * 0.78, 0, Math.PI * 2);
  ctx.arc(x + r * 1.65, y + r * 0.04, r * 0.68, 0, Math.PI * 2);
  ctx.arc(x - r * 0.72, y + r * 0.1, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPaintedBackdrop(ctx, L, state) {
  const key = `${L.worldW}|${L.worldH}|${L.seaY}|${L.towerX}|${state.weatherIdx}`;
  if (!cachedBackCanvas || cachedKey !== key) {
    cachedBackCanvas = buildStaticBackdrop(L, state.weatherIdx);
    cachedKey = key;
  }

  // Single blit of entire 7-layer hand-painted coastal world!
  ctx.drawImage(cachedBackCanvas.canvas, -cachedBackCanvas.padX, -cachedBackCanvas.padY);

  // Two-plane volumetric clouds (far small faint clouds + mid sunlit 2-tone clouds!)
  const w = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[0];
  const belly = state.weatherIdx === 3 ? 'rgba(130, 152, 172, 0.85)' : 'rgba(196, 229, 246, 0.85)';
  ctx.save();
  const clouds = state.clouds;
  for (let i = 0; i < clouds.length; i++) {
    const cl = clouds[i];
    if (cl.far) {
      ctx.globalAlpha = 0.55;
      drawVolumetricCloud(ctx, cl.x, cl.y, cl.r * 0.72, w.cloudColor, belly);
      ctx.globalAlpha = 1;
    } else {
      drawVolumetricCloud(ctx, cl.x, cl.y, cl.r, w.cloudColor, belly);
    }
  }

  // Gliding coastal seabirds
  ctx.strokeStyle = state.weatherIdx === 3 ? 'rgba(235,245,252,0.75)' : '#2b3b47';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < state.birds.length; i++) {
    const b = state.birds[i];
    const flap = Math.sin(b.phase) * 4.2;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, b.y - flap);
    ctx.quadraticCurveTo(b.x - 3, b.y - 4.5, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 4.5, b.x + 8, b.y - flap);
    ctx.stroke();
  }

  // Dynamic wind streaks when windy
  if (Math.abs(state.windX) > 28) {
    ctx.strokeStyle = 'rgba(255,255,255,0.36)';
    ctx.lineWidth = 1.6;
    const t = state.elapsed;
    const span = L.worldW + 240;
    for (let i = 0; i < 6; i++) {
      const wx = (((t * state.windX * 2.2 + i * 240) % span) + span) % span - 120;
      const wy = 95 + i * 58;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 58, wy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawBaySurfaceBack(ctx, L, state) {
  const t = state.elapsed;
  ctx.save();
  ctx.lineCap = 'round';

  // Animated wave shimmer highlights across turquoise bay
  const startX = L.towerX + L.towerW * 0.5 + 34;
  for (let row = 0; row < 3; row++) {
    const y = L.seaY - 52 + row * 22;
    ctx.strokeStyle = row === 0 ? 'rgba(215, 252, 255, 0.28)' : 'rgba(225, 254, 255, 0.38)';
    ctx.lineWidth = 1.8 + row * 0.35;
    for (let col = 0; col < 5; col++) {
      const rx = startX + 55 + col * ((L.worldW - startX) / 5) + Math.sin(t * 1.4 + row * 2 + col) * 18;
      const len = 34 + (col % 2) * 22;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.lineTo(rx + len, y);
      ctx.stroke();
    }
  }

  // Sunlit specular glints shimmering across the left-center bay (matches upper-left sun!)
  if (state.weatherIdx !== 3) {
    for (let s = 0; s < 6; s++) {
      const pulse = 0.25 + 0.45 * Math.max(0, Math.sin(t * 2.4 + s * 1.7));
      const sx = startX + 90 + s * 86 + Math.sin(t * 0.9 + s) * 16;
      const sy = L.seaY - 44 + (s % 3) * 18;
      ctx.fillStyle = `rgba(255, 254, 232, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 10 + (s % 2) * 6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cast shadows, shimmering reflections & bow wakes on turquoise water from ALL ships & airships!
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.dead) continue;
    if (e.cfg.air) {
      // Airship altitude shadow projected far below onto the bay surface!
      const altRatio = Math.max(0.25, Math.min(1, 1 - (L.seaY - e.y) / 480));
      ctx.fillStyle = `rgba(12, 74, 98, ${0.16 + altRatio * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(e.x + 14, L.seaY - 12, e.cfg.width * (0.34 + altRatio * 0.18), 7 + altRatio * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hw = e.cfg.width * 0.48;
      const heaveShift = (e.heave || 0) * 0.35;
      // Wavy mirrored dark-amber/teal hull reflection beneath the keel
      ctx.fillStyle = 'rgba(18, 66, 86, 0.28)';
      ctx.beginPath();
      ctx.ellipse(e.x + 5, e.y + 11 + heaveShift, hw * 0.96, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Secondary deep water reflection streaks wobbling vertically
      ctx.fillStyle = 'rgba(116, 62, 24, 0.14)';
      for (let r = 0; r < 2; r++) {
        const wob = Math.sin(t * 4.2 + e.phase + r * 2.1) * 5;
        ctx.beginPath();
        ctx.ellipse(e.x + 6 + wob, e.y + 18 + r * 5, hw * (0.72 - r * 0.18), 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp animated white bow-wake & trailing stern foam ribbon!
      const speedWake = Math.min(1, Math.abs(e.vx || 0) / 55 + 0.35);
      const wakePulse = Math.sin(t * 5.2 + e.phase) * 2.5;
      ctx.strokeStyle = `rgba(235, 254, 255, ${(0.48 + speedWake * 0.32).toFixed(2)})`;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(e.x - hw * 0.98, e.y + 6);
      ctx.quadraticCurveTo(e.x, e.y + 12 + wakePulse * 0.35, e.x + hw * 1.18 + speedWake * 18, e.y + 7);
      ctx.stroke();

      // Trailing wake ripple tail behind stern
      ctx.strokeStyle = `rgba(225, 252, 255, ${(0.24 + speedWake * 0.24).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(e.x + hw * 0.9, e.y + 11);
      ctx.lineTo(e.x + hw * 1.38 + speedWake * 22 + wakePulse, e.y + 11);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawUnderwaterCutawayFront(ctx, L, state, getWaveY) {
  const cutY = L.seaY + 12;
  const gradKey = `${cutY}|${L.worldH}`;
  if (!cachedSeaGrad || cachedSeaGradKey !== gradKey) {
    cachedSeaGrad = ctx.createLinearGradient(0, cutY, 0, L.worldH + 30);
    cachedSeaGrad.addColorStop(0, 'rgba(176, 238, 248, 0.62)');
    cachedSeaGrad.addColorStop(0.28, 'rgba(126, 214, 234, 0.7)');
    cachedSeaGrad.addColorStop(1, 'rgba(72, 174, 206, 0.82)');
    cachedSeaGradKey = gradKey;
  }

  const cliffStartX = L.towerX + L.towerW * 0.5 + 34;
  const t = state.elapsed;

  ctx.save();

  // Underwater semi-transparent cutaway body following angled earth cliff
  ctx.fillStyle = cachedSeaGrad;
  ctx.beginPath();
  ctx.moveTo(cliffStartX + 68, L.worldH + 90);
  ctx.lineTo(cliffStartX + 4, cutY);
  for (let x = Math.floor(cliffStartX + 4); x <= L.worldW + 140; x += 32) {
    ctx.lineTo(x, getWaveY(x) + 12);
  }
  ctx.lineTo(L.worldW + 140, L.worldH + 90);
  ctx.closePath();
  ctx.fill();

  // Diagonal sunlit underwater god-rays piercing downward through the water!
  if (state.weatherIdx !== 3) {
    ctx.fillStyle = 'rgba(235, 253, 255, 0.12)';
    for (let g = 0; g < 4; g++) {
      const gx = cliffStartX + 120 + g * 265 + Math.sin(t * 0.6 + g) * 18;
      ctx.beginPath();
      ctx.moveTo(gx, cutY + 2);
      ctx.lineTo(gx + 54, cutY + 2);
      ctx.lineTo(gx + 112, L.worldH + 20);
      ctx.lineTo(gx + 40, L.worldH + 20);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Secondary pale underwater meniscus caustic ribbon directly under wave crest
  ctx.strokeStyle = 'rgba(195, 248, 255, 0.42)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  let firstCaustic = true;
  for (let x = Math.floor(cliffStartX + 6); x <= L.worldW + 140; x += 32) {
    const wy = getWaveY(x) + 16;
    if (firstCaustic) { ctx.moveTo(x, wy); firstCaustic = false; }
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  // Crisp sunlit white-aqua surface foam line along cutaway top
  ctx.strokeStyle = 'rgba(240, 254, 255, 0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  let first = true;
  for (let x = Math.floor(cliffStartX + 4); x <= L.worldW + 140; x += 32) {
    const wy = getWaveY(x) + 12;
    if (first) { ctx.moveTo(x, wy); first = false; }
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  // Subtle distant deep-water fish silhouettes gliding serenely across the underwater plane
  ctx.fillStyle = 'rgba(24, 108, 138, 0.22)';
  const swimSpan = Math.max(400, L.worldW - cliffStartX);
  for (let f = 0; f < 3; f++) {
    const dir = f % 2 === 0 ? 1 : -1;
    const raw = (t * (16 + f * 5) + f * 290) % (swimSpan + 120);
    const fx = dir > 0 ? cliffStartX + 70 + raw : L.worldW + 40 - raw;
    const fy = cutY + 42 + f * 24 + Math.sin(t * 2.2 + f * 1.9) * 4;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 7.5 - f * 0.8, 3.1, 0, 0, Math.PI * 2);
    ctx.moveTo(fx - dir * 6, fy);
    ctx.lineTo(fx - dir * 12, fy - 3.5);
    ctx.lineTo(fx - dir * 12, fy + 3.5);
    ctx.closePath();
    ctx.fill();
  }

  // Layered swaying underwater kelp fronds near cliff & deep seabed rocks
  const kelpBaseX = cliffStartX + 54;
  for (let k = 0; k < 4; k++) {
    const kx = kelpBaseX + k * 14;
    const sway = Math.sin(t * 2.1 + k * 1.4) * 7.5;
    ctx.strokeStyle = k % 2 === 0 ? 'rgba(46, 128, 114, 0.52)' : 'rgba(66, 152, 128, 0.42)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(kx, L.worldH + 4);
    ctx.quadraticCurveTo(kx + sway, cutY + 52, kx - sway * 0.6, cutY + 24 + k * 9);
    ctx.stroke();
  }

  // Rising tiny translucent underwater bubbles
  ctx.strokeStyle = 'rgba(235, 254, 255, 0.52)';
  ctx.lineWidth = 1.2;
  for (let b = 0; b < 5; b++) {
    const bx = cliffStartX + 95 + b * 220 + Math.sin(t * 2.2 + b) * 8;
    const by = L.worldH - (((t * 26 + b * 47) % Math.max(40, L.worldH - cutY - 12)));
    ctx.beginPath();
    ctx.arc(bx, by, 2.2 + (b % 2) * 1.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Deep seabed silhouette contour & subtle boulders
  ctx.fillStyle = 'rgba(22, 92, 120, 0.24)';
  ctx.beginPath();
  ctx.moveTo(cliffStartX + 50, L.worldH + 10);
  ctx.quadraticCurveTo(L.worldW * 0.35, L.worldH - 24, L.worldW * 0.6, L.worldH - 12);
  ctx.quadraticCurveTo(L.worldW * 0.82, L.worldH - 30, L.worldW + 60, L.worldH - 8);
  ctx.lineTo(L.worldW + 60, L.worldH + 20);
  ctx.closePath();
  ctx.fill();

  // Horizontal shallow water light shimmer bars
  ctx.fillStyle = 'rgba(235, 252, 255, 0.16)';
  for (let r = 0; r < 5; r++) {
    const ry = cutY + 18 + r * 20;
    const rx = cliffStartX + 90 + r * 175 + Math.sin(t * 1.6 + r) * 14;
    ctx.fillRect(rx, ry, 74 - r * 6, 3);
  }

  // Vertical Water Splash Plumes
  for (let i = 0; i < state.plumes.length; i++) {
    const pl = state.plumes[i];
    const a = Math.max(0, Math.min(1, pl.life / pl.maxLife));
    ctx.fillStyle = `rgba(235, 252, 255, ${0.85 * a})`;
    ctx.strokeStyle = `rgba(38, 152, 186, ${0.48 * a})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pl.x - pl.w * 0.6, pl.y);
    ctx.quadraticCurveTo(pl.x, pl.y - pl.h * 1.45, pl.x + pl.w * 0.6, pl.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Expanding Elliptical Water Ripple Rings
  for (let i = 0; i < state.ripples.length; i++) {
    const rp = state.ripples[i];
    const a = Math.max(0, Math.min(1, rp.life / rp.maxLife));
    ctx.strokeStyle = `rgba(240, 254, 255, ${0.82 * a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawWeatherEffects(ctx, L, state) {
  const w = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[0];
  if (w.mist > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(235, 248, 252, ${w.mist * 0.34})`;
    ctx.fillRect(-100, L.seaY - 120, L.worldW + 200, 145);
    ctx.restore();
  }
  if (w.rain > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 242, 252, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const wx = state.windX * 0.065;
    for (let i = 0; i < state.rainDrops.length; i++) {
      const rd = state.rainDrops[i];
      ctx.moveTo(rd.x, rd.y);
      ctx.lineTo(rd.x + wx, rd.y + rd.len);
    }
    ctx.stroke();
    ctx.restore();
  }
}
