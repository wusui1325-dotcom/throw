// ============================================================
// Hand-Illustrated Cartoon Landscape & Turquoise Bay Renderer
// Heavily optimized via offscreen canvas caching (1 drawImage/frame!)
// ============================================================

import { WEATHER_STATES } from './config.js?v=4.0';

const INK = '#24201c';

let cachedBackCanvas = null;
let cachedKey = '';
let cachedSeaGrad = null;
let cachedSeaGradKey = '';

// Deterministic pseudo-random helper so trees/rocks/pebbles never jitter on resize
function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawCartoonPine(c, x, y, scale, tone = 0) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);

  // Trunk
  c.fillStyle = '#6d4423';
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  c.fillRect(-4, -10, 8, 13);
  c.strokeRect(-4, -10, 8, 13);

  const greens = tone === 0
    ? ['#287d4c', '#359c5b', '#4cb86b']
    : tone === 1
      ? ['#236f4a', '#2e8a59', '#41a66a']
      : ['#2f894b', '#42aa5b', '#5bc46d'];

  // 4 layered conical bough tiers
  const tiers = [
    { ty: -10, h: 24, w: 28 },
    { ty: -24, h: 22, w: 23 },
    { ty: -37, h: 20, w: 18 },
    { ty: -49, h: 18, w: 12 },
  ];

  tiers.forEach((tr, idx) => {
    // Full tier shadow side
    c.beginPath();
    c.moveTo(0, tr.ty - tr.h);
    c.lineTo(tr.w, tr.ty);
    c.quadraticCurveTo(tr.w * 0.45, tr.ty + 4, 0, tr.ty + 1.5);
    c.quadraticCurveTo(-tr.w * 0.45, tr.ty + 4, -tr.w, tr.ty);
    c.closePath();
    c.fillStyle = greens[Math.min(2, idx > 1 ? 1 : 0)];
    c.fill();

    // Sunlit left facet
    c.beginPath();
    c.moveTo(0, tr.ty - tr.h);
    c.lineTo(-tr.w * 0.12, tr.ty + 1);
    c.quadraticCurveTo(-tr.w * 0.5, tr.ty + 3.5, -tr.w, tr.ty);
    c.closePath();
    c.fillStyle = greens[2];
    c.fill();

    // Crisp cartoon ink outline
    c.beginPath();
    c.moveTo(0, tr.ty - tr.h);
    c.lineTo(tr.w, tr.ty);
    c.quadraticCurveTo(tr.w * 0.45, tr.ty + 4, 0, tr.ty + 1.5);
    c.quadraticCurveTo(-tr.w * 0.45, tr.ty + 4, -tr.w, tr.ty);
    c.closePath();
    c.strokeStyle = '#1b3d2b';
    c.lineWidth = 1.65;
    c.stroke();
  });
  c.restore();
}

function drawRuinedCastle(c, x, y, s = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);

  // Sandy rubble base patch
  c.fillStyle = '#dec999';
  c.beginPath();
  c.ellipse(0, 8, 48, 12, 0, 0, Math.PI * 2);
  c.fill();

  // Tilted ruined stone watchtower
  c.save();
  c.rotate(-0.07);
  c.fillStyle = '#9aa6b0';
  c.strokeStyle = '#4d5863';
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

  // Stone block seams
  c.strokeStyle = 'rgba(70,82,92,0.45)';
  c.lineWidth = 1.1;
  for (let ry = -40; ry <= -6; ry += 10) {
    c.beginPath();
    c.moveTo(-16, ry);
    c.lineTo(16, ry);
    c.stroke();
  }

  // Dark arched fireplace / doorway
  c.fillStyle = '#474f57';
  c.beginPath();
  c.arc(2, -4, 9, Math.PI, 0);
  c.lineTo(11, 6);
  c.lineTo(-7, 6);
  c.closePath();
  c.fill();
  c.stroke();

  // Broken wooden windmill/crane arm protruding from top
  c.strokeStyle = '#755333';
  c.lineWidth = 3.2;
  c.beginPath();
  c.moveTo(-14, -42);
  c.lineTo(22, -46);
  c.moveTo(4, -56);
  c.lineTo(2, -32);
  c.stroke();
  c.restore();

  // Scattered rubble stones & wooden planks
  c.fillStyle = '#b4bec7';
  c.strokeStyle = '#535e69';
  c.lineWidth = 1.3;
  [[-26, 6, 7], [-15, 11, 5], [24, 7, 8], [33, 10, 5]].forEach(([rx, ry, rr]) => {
    c.beginPath();
    c.arc(rx, ry, rr, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  });

  // Fallen planks
  c.fillStyle = '#bd8342';
  c.strokeStyle = '#5c3816';
  c.save(); c.translate(-8, 12); c.rotate(0.2); c.fillRect(-10, -2, 20, 4); c.strokeRect(-10, -2, 20, 4); c.restore();
  c.save(); c.translate(14, 13); c.rotate(-0.3); c.fillRect(-9, -2, 18, 4); c.strokeRect(-9, -2, 18, 4); c.restore();

  c.restore();
}

function drawFallenLogWithArrow(c, x, y, s = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);

  // Shadow
  c.fillStyle = 'rgba(30,65,20,0.28)';
  c.beginPath();
  c.ellipse(0, 9, 32, 7, 0, 0, Math.PI * 2);
  c.fill();

  // Hollow brown log
  c.fillStyle = '#9c5a27';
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

  // Wood bark highlight & lines
  c.fillStyle = '#ba7338';
  c.fillRect(-24, -5, 44, 4);
  c.fillStyle = '#47250e';
  c.beginPath();
  c.ellipse(23, 5, 4.5, 6.5, 0.15, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Stuck arrow with crimson fletching!
  c.strokeStyle = '#4d2c10';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(2, -3);
  c.lineTo(4, -23);
  c.stroke();
  c.fillStyle = '#d93829';
  c.strokeStyle = '#59120c';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(4, -25);
  c.lineTo(10, -29);
  c.lineTo(8, -19);
  c.lineTo(4, -17);
  c.lineTo(-1, -19);
  c.lineTo(-3, -29);
  c.closePath();
  c.fill();
  c.stroke();

  c.restore();
}

function drawBoulder(c, x, y, rx, ry) {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#97a1ab';
  c.strokeStyle = '#363d45';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-rx, ry * 0.4);
  c.lineTo(-rx * 0.72, -ry * 0.72);
  c.lineTo(rx * 0.12, -ry);
  c.lineTo(rx * 0.85, -ry * 0.42);
  c.lineTo(rx, ry * 0.45);
  c.closePath();
  c.fill();
  // Highlight top facet
  c.fillStyle = '#bcc6cf';
  c.beginPath();
  c.moveTo(-rx * 0.72, -ry * 0.72);
  c.lineTo(rx * 0.12, -ry);
  c.lineTo(rx * 0.4, -ry * 0.25);
  c.lineTo(-rx * 0.35, -ry * 0.15);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

function drawLookoutPost(c, x, y) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#6c4928';
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-8, 12); c.lineTo(-5, -24);
  c.moveTo(8, 12); c.lineTo(5, -24);
  c.moveTo(-7, -8); c.lineTo(7, -8);
  c.moveTo(-7, 2); c.lineTo(6, -10);
  c.moveTo(7, 2); c.lineTo(-6, -10);
  c.stroke();
  c.fillStyle = '#9e6c3b';
  c.fillRect(-10, -28, 20, 6);
  c.strokeRect(-10, -28, 20, 6);
  // Little banner
  c.strokeStyle = '#4a3625';
  c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(7, -28); c.lineTo(7, -42); c.stroke();
  c.fillStyle = '#475159';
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

  // 1. Bright Daytime Sky Gradient
  const skyGrad = c.createLinearGradient(0, -padY, 0, seaY);
  skyGrad.addColorStop(0, w.skyTop);
  skyGrad.addColorStop(0.55, w.skyMid);
  skyGrad.addColorStop(1, w.skyBot);
  c.fillStyle = skyGrad;
  c.fillRect(-padX, -padY, cw, ch);

  // 2. Distant Snowy Mountain Range (Faceted Cartoon Illustration)
  const mBase = shoreBaseY - 46;
  const peaks = [
    [-160, mBase + 20],
    [-40, mBase - 140],
    [130, mBase - 68],
    [290, mBase - 135],
    [430, mBase - 172],
    [560, mBase - 98],
    [665, mBase - 142],
    [810, mBase - 86],
    [985, mBase - 190],
    [1135, mBase - 148],
    [1240, mBase - 176],
    [W + 180, mBase - 50],
  ];
  const scaleX = W / 1280;

  // Far ridge fill
  c.beginPath();
  c.moveTo(-padX, mBase + 80);
  peaks.forEach(([px, py]) => c.lineTo(px * scaleX, py));
  c.lineTo(W + padX, mBase + 80);
  c.closePath();
  const mtnGrad = c.createLinearGradient(0, mBase - 200, 0, mBase + 30);
  mtnGrad.addColorStop(0, '#eef5f8');
  mtnGrad.addColorStop(0.45, '#d6e3ea');
  mtnGrad.addColorStop(1, '#baccd6');
  c.fillStyle = mtnGrad;
  c.fill();

  // Mountain facet shadows on right slopes
  for (let i = 1; i < peaks.length - 1; i += 2) {
    const [px, py] = peaks[i];
    const [nx, ny] = peaks[i + 1];
    c.beginPath();
    c.moveTo(px * scaleX, py);
    c.lineTo(nx * scaleX, ny);
    c.lineTo(nx * scaleX - 18 * scaleX, mBase + 35);
    c.lineTo(px * scaleX - 12 * scaleX, mBase + 35);
    c.closePath();
    c.fillStyle = 'rgba(130, 155, 172, 0.24)';
    c.fill();
  }

  // Soft ridge outline
  c.beginPath();
  peaks.forEach(([px, py], idx) => {
    if (idx === 0) c.moveTo(px * scaleX, py);
    else c.lineTo(px * scaleX, py);
  });
  c.strokeStyle = 'rgba(124, 149, 165, 0.55)';
  c.lineWidth = 2;
  c.stroke();

  // Midground grey foothills
  c.beginPath();
  c.moveTo(-padX, mBase + 80);
  c.lineTo(-40, mBase - 40);
  c.lineTo(220 * scaleX, mBase - 115);
  c.lineTo(490 * scaleX, mBase - 55);
  c.lineTo(660 * scaleX, mBase - 118);
  c.lineTo(930 * scaleX, mBase - 48);
  c.lineTo(1160 * scaleX, mBase - 102);
  c.lineTo(W + padX, mBase - 32);
  c.lineTo(W + padX, mBase + 80);
  c.closePath();
  c.fillStyle = '#c8d6dc';
  c.fill();
  c.strokeStyle = 'rgba(118,142,155,0.45)';
  c.lineWidth = 1.6;
  c.stroke();

  // Dreamy atmospheric mist along mountain base
  const hazeGrad = c.createLinearGradient(0, mBase - 90, 0, mBase + 35);
  hazeGrad.addColorStop(0, 'rgba(230,246,252,0)');
  hazeGrad.addColorStop(0.55, 'rgba(225,244,250,0.62)');
  hazeGrad.addColorStop(1, 'rgba(215,240,246,0.18)');
  c.fillStyle = hazeGrad;
  c.fillRect(-padX, mBase - 90, cw, 130);

  // 3. Distant Dense Pine Forest Silhouette Band
  c.fillStyle = '#6f9e8f';
  c.beginPath();
  c.moveTo(-padX, shoreBaseY + 20);
  for (let fx = -padX; fx <= W + padX; fx += 14) {
    const th = 22 + seeded(fx * 0.17) * 34;
    c.lineTo(fx, shoreBaseY - 40 - th);
    c.lineTo(fx + 7, shoreBaseY - 40 - th * 0.35);
  }
  c.lineTo(W + padX, shoreBaseY + 20);
  c.closePath();
  c.fill();

  // Closer slightly darker forest silhouette
  c.fillStyle = '#548c73';
  c.beginPath();
  c.moveTo(-padX, shoreBaseY + 20);
  for (let fx = -padX; fx <= W + padX; fx += 18) {
    const th = 14 + seeded(fx * 0.31 + 9) * 26;
    c.lineTo(fx, shoreBaseY - 30 - th);
    c.lineTo(fx + 9, shoreBaseY - 30 - th * 0.4);
  }
  c.lineTo(W + padX, shoreBaseY + 20);
  c.closePath();
  c.fill();

  // 4. Vivid Turquoise Bay Water Base (behind shoreline cliff overhang)
  const bayGrad = c.createLinearGradient(0, shoreBaseY - 10, 0, H + padY);
  bayGrad.addColorStop(0, '#32cce8');
  bayGrad.addColorStop(0.5, '#1fb7dc');
  bayGrad.addColorStop(1, '#189bc4');
  c.fillStyle = bayGrad;
  c.fillRect(-padX, shoreBaseY - 14, cw, H - shoreBaseY + padY + 40);

  // Subtle painted turquoise bay color bands (like the screenshot's stylized sea shading!)
  c.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let b = 0; b < 5; b++) {
    const by = shoreBaseY + 24 + b * 24;
    c.beginPath();
    c.ellipse(W * (0.35 + (b % 2) * 0.25), by, W * 0.38, 9 + b * 2, 0, 0, Math.PI * 2);
    c.fill();
  }

  // 5. Rolling Sunlit Green Meadow + Eroding Tan Shoreline Cliff!
  // Compute scalloped shoreline curve
  const shorePts = [];
  const segCount = 46;
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const x = -padX + t * cw;
    const normX = x / W;
    // Curves down on the left toward tower, rises into a scenic cove bay across center-right
    const bayIndent = Math.sin(Math.max(0, Math.min(1, normX)) * Math.PI * 1.12) * 42;
    const wobble = Math.sin(normX * 19) * 7 + Math.cos(normX * 33) * 4;
    const y = shoreBaseY + 48 - bayIndent + wobble;
    shorePts.push({ x, y });
  }

  // Eroding tan vertical cliff face below grass lip
  const cliffDepth = L.isPortrait ? 24 : 30;
  c.beginPath();
  c.moveTo(shorePts[0].x, shorePts[0].y);
  shorePts.forEach((p) => c.lineTo(p.x, p.y));
  for (let i = shorePts.length - 1; i >= 0; i--) {
    const p = shorePts[i];
    const jag = (seeded(i * 3.7) - 0.5) * 6;
    c.lineTo(p.x, p.y + cliffDepth + jag);
  }
  c.closePath();
  const cliffGrad = c.createLinearGradient(0, shoreBaseY, 0, shoreBaseY + 90);
  cliffGrad.addColorStop(0, '#e5bc78');
  cliffGrad.addColorStop(0.5, '#cc954e');
  cliffGrad.addColorStop(1, '#a66e32');
  c.fillStyle = cliffGrad;
  c.fill();

  // Vertical rocky cliff striations
  c.strokeStyle = 'rgba(104, 62, 22, 0.45)';
  c.lineWidth = 1.4;
  for (let i = 1; i < shorePts.length - 1; i++) {
    const p = shorePts[i];
    c.beginPath();
    c.moveTo(p.x, p.y + 1);
    c.lineTo(p.x + (seeded(i) - 0.5) * 5, p.y + cliffDepth - 1);
    c.stroke();
  }

  // Pale foam line hugging the base of the cliff shoreline
  c.beginPath();
  shorePts.forEach((p, i) => {
    const fy = p.y + cliffDepth + (seeded(i * 3.7) - 0.5) * 6 + 2;
    if (i === 0) c.moveTo(p.x, fy);
    else c.lineTo(p.x, fy);
  });
  c.strokeStyle = 'rgba(195, 247, 255, 0.72)';
  c.lineWidth = 3.2;
  c.stroke();

  // Rolling lush green grass hills above the shoreline!
  c.beginPath();
  c.moveTo(-padX, shoreBaseY - 35);
  c.quadraticCurveTo(W * 0.16, shoreBaseY - 65, W * 0.34, shoreBaseY - 40);
  c.quadraticCurveTo(W * 0.55, shoreBaseY - 68, W * 0.76, shoreBaseY - 44);
  c.quadraticCurveTo(W * 0.92, shoreBaseY - 64, W + padX, shoreBaseY - 36);
  for (let i = shorePts.length - 1; i >= 0; i--) {
    c.lineTo(shorePts[i].x, shorePts[i].y);
  }
  c.closePath();
  const grassGrad = c.createLinearGradient(0, shoreBaseY - 68, 0, shoreBaseY + 55);
  grassGrad.addColorStop(0, '#8ad45b');
  grassGrad.addColorStop(0.5, '#68b745');
  grassGrad.addColorStop(1, '#519d36');
  c.fillStyle = grassGrad;
  c.fill();

  // Crisp grass-cliff border edge
  c.beginPath();
  shorePts.forEach((p, i) => {
    if (i === 0) c.moveTo(p.x, p.y);
    else c.lineTo(p.x, p.y);
  });
  c.strokeStyle = '#366824';
  c.lineWidth = 2;
  c.stroke();

  // Winding sandy dirt path across the meadow (from tower past fallen log to ruined castle!)
  c.save();
  c.strokeStyle = '#d9be83';
  c.lineWidth = L.isPortrait ? 12 : 16;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(L.towerX + 32, shoreBaseY + 26);
  c.bezierCurveTo(
    W * 0.24, shoreBaseY + 8,
    W * 0.33, shoreBaseY - 12,
    W * 0.51, shoreBaseY - 26
  );
  c.stroke();
  c.strokeStyle = '#ead7a7';
  c.lineWidth = L.isPortrait ? 5 : 7;
  c.stroke();
  c.restore();

  // Midground scenic props (Ruined Castle, Wooden Lookout, Fallen Log with Red Arrow, Boulders)
  drawLookoutPost(c, W * 0.225, shoreBaseY - 42);
  drawRuinedCastle(c, W * 0.51, shoreBaseY - 28, L.isPortrait ? 0.78 : 0.96);
  drawFallenLogWithArrow(c, W * 0.315, shoreBaseY + 8, L.isPortrait ? 0.8 : 0.98);
  drawBoulder(c, W * 0.42, shoreBaseY + 26, 17, 13);
  drawBoulder(c, W * 0.925, shoreBaseY - 12, 16, 11);
  drawBoulder(c, W * 0.66, shoreBaseY - 24, 10, 7);

  // Clustered Multi-Tiered Cartoon Pine Trees across the hills!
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

  // 6. Left Foreground Earthy Cliff Foundation (supports Castle Tower!)
  const cliffRightX = L.towerX + L.towerW * 0.5 + 32;
  const cliffTopY = L.towerBaseY - 2;
  c.beginPath();
  c.moveTo(-padX, H + padY);
  c.lineTo(-padX, cliffTopY - 8);
  c.lineTo(cliffRightX - 18, cliffTopY - 4);
  c.quadraticCurveTo(cliffRightX + 18, cliffTopY + 14, cliffRightX + 58, cliffTopY + 62);
  c.lineTo(cliffRightX + 108, H + padY);
  c.closePath();

  const earthGrad = c.createLinearGradient(0, cliffTopY, 0, H + 40);
  earthGrad.addColorStop(0, '#8f4d20');
  earthGrad.addColorStop(0.42, '#6b3614');
  earthGrad.addColorStop(1, '#431f0a');
  c.fillStyle = earthGrad;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.stroke();

  // Embedded stones/pebbles in foreground earth cliff
  const pebbles = [
    [0.32, 28, 7], [0.55, 44, 5], [0.76, 56, 8], [0.42, 72, 9],
    [0.86, 82, 6], [0.22, 90, 6], [0.64, 98, 7], [0.95, 114, 8],
  ];
  pebbles.forEach(([fx, dy, r]) => {
    const px = Math.max(8, cliffRightX * fx);
    const py = cliffTopY + dy;
    c.fillStyle = '#b4783e';
    c.strokeStyle = '#3f200c';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(px, py, r, r * 0.72, 0.25, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  });

  // Spiky bright cartoon grass tufts along top rim of foreground cliff
  c.fillStyle = '#5eb838';
  c.strokeStyle = '#204514';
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

  // Subtle weather tint overlay on static backdrop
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

export function drawPaintedBackdrop(ctx, L, state) {
  const key = `${L.worldW}|${L.worldH}|${L.seaY}|${L.towerX}|${state.weatherIdx}`;
  if (!cachedBackCanvas || cachedKey !== key) {
    cachedBackCanvas = buildStaticBackdrop(L, state.weatherIdx);
    cachedKey = key;
  }

  // Single blit of the entire hand-painted landscape! (< 0.2ms!)
  ctx.drawImage(cachedBackCanvas.canvas, -cachedBackCanvas.padX, -cachedBackCanvas.padY);

  // Lightweight dynamic sky clouds
  const w = WEATHER_STATES[state.weatherIdx] || WEATHER_STATES[0];
  ctx.save();
  ctx.fillStyle = w.cloudColor;
  const clouds = state.clouds;
  for (let i = 0; i < clouds.length; i++) {
    const cl = clouds[i];
    ctx.beginPath();
    ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
    ctx.arc(cl.x + cl.r * 0.85, cl.y - cl.r * 0.22, cl.r * 0.78, 0, Math.PI * 2);
    ctx.arc(cl.x + cl.r * 1.65, cl.y + cl.r * 0.04, cl.r * 0.68, 0, Math.PI * 2);
    ctx.arc(cl.x - cl.r * 0.72, cl.y + cl.r * 0.1, cl.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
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

  // Wind streaks during windy/stormy weather
  if (Math.abs(state.windX) > 28) {
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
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
  // Subtle animated shimmer ripples behind ships on the turquoise bay
  const t = state.elapsed;
  ctx.save();
  ctx.strokeStyle = 'rgba(205, 249, 255, 0.34)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const startX = L.towerX + L.towerW * 0.5 + 34;
  for (let row = 0; row < 3; row++) {
    const y = L.seaY - 52 + row * 22;
    for (let col = 0; col < 5; col++) {
      const rx = startX + 60 + col * ((L.worldW - startX) / 5) + Math.sin(t * 1.4 + row * 2 + col) * 18;
      const len = 36 + (col % 2) * 20;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.lineTo(rx + len, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawUnderwaterCutawayFront(ctx, L, state, getWaveY) {
  // Semi-transparent aquamarine underwater cross-section (matching screenshot bottom edge!)
  const cutY = L.seaY + 12;
  const gradKey = `${cutY}|${L.worldH}`;
  if (!cachedSeaGrad || cachedSeaGradKey !== gradKey) {
    cachedSeaGrad = ctx.createLinearGradient(0, cutY, 0, L.worldH + 30);
    cachedSeaGrad.addColorStop(0, 'rgba(170, 234, 246, 0.62)');
    cachedSeaGrad.addColorStop(0.28, 'rgba(128, 214, 232, 0.68)');
    cachedSeaGrad.addColorStop(1, 'rgba(84, 184, 212, 0.78)');
    cachedSeaGradKey = gradKey;
  }

  const cliffStartX = L.towerX + L.towerW * 0.5 + 34;
  const t = state.elapsed;

  ctx.save();

  // Underwater semi-transparent cutaway body (follows the foreground earthy cliff slope cleanly!)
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

  // Crisp sunlit white-aqua surface foam line along cutaway top
  ctx.strokeStyle = 'rgba(235, 253, 255, 0.85)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  let first = true;
  for (let x = Math.floor(cliffStartX + 4); x <= L.worldW + 140; x += 32) {
    const wy = getWaveY(x) + 12;
    if (first) { ctx.moveTo(x, wy); first = false; }
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  // Subtle swaying kelp/seaweed near left underwater cliff & sunken props (just like screenshot!)
  ctx.strokeStyle = 'rgba(54, 134, 118, 0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const kelpBaseX = cliffStartX + 46;
  for (let k = 0; k < 3; k++) {
    const kx = kelpBaseX + k * 14;
    const sway = Math.sin(t * 2.1 + k * 1.4) * 7;
    ctx.beginPath();
    ctx.moveTo(kx, L.worldH);
    ctx.quadraticCurveTo(kx + sway, cutY + 55, kx - sway * 0.6, cutY + 26 + k * 10);
    ctx.stroke();
  }

  // Faint underwater light shafts & horizontal shimmer lines
  ctx.fillStyle = 'rgba(235, 252, 255, 0.14)';
  for (let r = 0; r < 5; r++) {
    const ry = cutY + 18 + r * 20;
    const rx = cliffStartX + 90 + r * 175 + Math.sin(t * 1.6 + r) * 14;
    ctx.fillRect(rx, ry, 74 - r * 6, 3);
  }

  // Faint sunken anchor / wooden barrel silhouette in deep foreground water
  ctx.fillStyle = 'rgba(26, 98, 124, 0.2)';
  ctx.beginPath();
  ctx.ellipse(L.worldW * 0.58, L.worldH - 28, 34, 11, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Vertical Water Splash Plumes
  for (let i = 0; i < state.plumes.length; i++) {
    const pl = state.plumes[i];
    const a = Math.max(0, Math.min(1, pl.life / pl.maxLife));
    ctx.fillStyle = `rgba(235, 252, 255, ${0.82 * a})`;
    ctx.strokeStyle = `rgba(38, 152, 186, ${0.45 * a})`;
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
    ctx.strokeStyle = `rgba(240, 254, 255, ${0.8 * a})`;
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
    // Batched single-path rain rendering (massive perf win over per-drop stroke!)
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
