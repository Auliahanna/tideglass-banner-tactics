// render.js — painting the isle and everyone on it, in canvas shapes only.
// No image files: terrain, trees, water and ten unit silhouettes are drawn
// from code each frame, so the board can shimmer, pulse and shake.

import { BOARD_W, BOARD_H, TILE, terrainCodeAt } from './data.js';

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const MEADOW = ['#4d7a45', '#527f49', '#48703f', '#57854d'];

function drawMeadow(ctx, x, y) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = MEADOW[Math.floor(hash(x, y) * MEADOW.length)];
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(24,44,26,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const gx = px + 6 + hash(x, y, i + 1) * (TILE - 12);
    const gy = py + 8 + hash(x, y, i + 21) * (TILE - 14);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2, gy - 5);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 5, gy - 6);
    ctx.stroke();
  }
  if (hash(x, y, 77) > 0.82) {
    ctx.fillStyle = '#e9d98a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + 12 + hash(x, y, i + 40) * 40, py + 14 + hash(x, y, i + 50) * 36, 2, 0, 7);
      ctx.fill();
    }
  }
}

function drawPine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 7 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.4) * s, top = cy - (16 - i * 7) * s, base = cy + (6 - i * 6) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w, base);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w, base);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16 * s);
  ctx.lineTo(cx + 4 * s, cy - 4 * s);
  ctx.lineTo(cx, cy - 4 * s);
  ctx.closePath();
  ctx.fill();
}

function drawForest(ctx, x, y) {
  drawMeadow(ctx, x, y);
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = 'rgba(20,48,30,0.35)';
  ctx.fillRect(px, py, TILE, TILE);
  drawPine(ctx, px + 18, py + 30, 1.05, '#1f4d2e');
  drawPine(ctx, px + 45, py + 24, 0.85, '#27603a');
  drawPine(ctx, px + 34, py + 46, 1.15, '#1a4228');
}

function drawHill(ctx, x, y) {
  drawMeadow(ctx, x, y);
  const px = x * TILE, py = y * TILE;
  const grad = ctx.createRadialGradient(px + 26, py + 22, 6, px + 32, py + 36, 42);
  grad.addColorStop(0, '#b3a06b');
  grad.addColorStop(0.55, '#8f9455');
  grad.addColorStop(1, 'rgba(120,130,80,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(px + 32, py + 36, 31, 24, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,72,40,0.55)';
  ctx.lineWidth = 1.6;
  for (const r of [10, 18, 26]) {
    ctx.beginPath();
    ctx.ellipse(px + 32, py + 34, r, r * 0.62, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(px + 46, py + 44); ctx.lineTo(px + 54, py + 34); ctx.lineTo(px + 58, py + 46);
  ctx.closePath(); ctx.fill();
}

function drawWater(ctx, x, y, time) {
  const px = x * TILE, py = y * TILE;
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, '#2a6d9e');
  grad.addColorStop(1, '#1d4f78');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(190,233,255,0.5)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let row = 0; row < 3; row++) {
    const wy = py + 14 + row * 19;
    const drift = Math.sin(time / 700 + row * 1.7 + y) * 4;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const wx = px + 8 + i * 20 + drift;
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 6, wy - 4, wx + 12, wy);
    }
    ctx.stroke();
  }
}

function drawCauseway(ctx, x, y) {
  drawMeadow(ctx, x, y);
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = '#8a6f4d';
  ctx.fillRect(px, py + 10, TILE, TILE - 20);
  ctx.fillStyle = '#9c7f58';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 16, py + 13, 12, TILE - 26);
  ctx.strokeStyle = 'rgba(70,50,28,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 11, TILE - 2, TILE - 22);
  ctx.fillStyle = '#6d543a';
  for (const [nx, ny] of [[8, 16], [56, 16], [8, 48], [56, 48]]) {
    ctx.beginPath(); ctx.arc(px + nx, py + ny, 2.4, 0, 7); ctx.fill();
  }
}

function drawShrine(ctx, x, y, time) {
  drawMeadow(ctx, x, y);
  const px = x * TILE, py = y * TILE;
  const glow = 0.35 + Math.sin(time / 500) * 0.12;
  const grad = ctx.createRadialGradient(px + 32, py + 32, 4, px + 32, py + 32, 34);
  grad.addColorStop(0, `rgba(63,184,166,${glow + 0.25})`);
  grad.addColorStop(1, 'rgba(63,184,166,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = '#3fb8a6';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px + 32, py + 34, 17, 0, 7); ctx.stroke();
  ctx.fillStyle = '#7d8a94';
  for (const [sx, sy, h] of [[14, 40, 18], [46, 40, 18], [30, 44, 24]]) {
    ctx.fillRect(px + sx, py + sy - h, 6, h);
    ctx.fillStyle = '#98a5ae';
    ctx.fillRect(px + sx, py + sy - h, 6, 4);
    ctx.fillStyle = '#7d8a94';
  }
  ctx.fillStyle = '#bff3e8';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦', px + 32, py + 26 + Math.sin(time / 450) * 2);
}

function drawTerrainTile(ctx, x, y, time) {
  const code = terrainCodeAt(x, y);
  if (code === '~') drawWater(ctx, x, y, time);
  else if (code === 'F') drawForest(ctx, x, y);
  else if (code === 'H') drawHill(ctx, x, y);
  else if (code === '=') drawCauseway(ctx, x, y);
  else if (code === 'S') drawShrine(ctx, x, y, time);
  else drawMeadow(ctx, x, y);
  ctx.strokeStyle = 'rgba(16,30,22,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
}

// ---- unit figures -------------------------------------------------------
// Each class is a small silhouette built from shapes: cloak, head, and the
// one piece of gear that names the class at a glance.

function figureBase(ctx, u, cx, cy, scale = 1) {
  const p = u.palette;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // cloak
  ctx.fillStyle = p.cloth;
  ctx.beginPath();
  ctx.moveTo(-11, 16);
  ctx.quadraticCurveTo(-12, -4, -6, -12);
  ctx.lineTo(6, -12);
  ctx.quadraticCurveTo(12, -4, 11, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(2, -12); ctx.lineTo(6, -12);
  ctx.quadraticCurveTo(12, -4, 11, 16); ctx.lineTo(2, 16);
  ctx.closePath(); ctx.fill();
  // belt + trim
  ctx.fillStyle = p.trim;
  ctx.fillRect(-8, 4, 16, 3);
  // head
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(0, -18, 7, 0, 7); ctx.fill();
  ctx.restore();
  return p;
}

function drawFigure(ctx, u, cx, cy) {
  const p = u.palette;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';

  if (u.cls === 'warhound') {
    ctx.fillStyle = p.cloth;
    ctx.beginPath(); ctx.ellipse(0, 4, 17, 9, 0, 0, 7); ctx.fill();      // body
    ctx.beginPath(); ctx.ellipse(16, -3, 8, 6.5, -0.3, 0, 7); ctx.fill(); // head
    ctx.fillStyle = p.trim;
    ctx.beginPath(); ctx.moveTo(11, -9); ctx.lineTo(14, -17); ctx.lineTo(17, -8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(17, -9); ctx.lineTo(21, -16); ctx.lineTo(23, -7); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = p.cloth; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.quadraticCurveTo(-24, -8, -21, -15); ctx.stroke(); // tail
    ctx.lineWidth = 4.5;
    for (const lx of [-11, -4, 7, 13]) {
      ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx + (lx < 0 ? -2 : 2), 19); ctx.stroke();
    }
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.arc(18, -5, 1.8, 0, 7); ctx.fill();              // eye
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(21, 1); ctx.lineTo(23, 5); ctx.lineTo(19, 3); ctx.closePath(); ctx.fill(); // fang
    ctx.restore();
    return;
  }

  if (u.cls === 'rider') {
    ctx.fillStyle = '#7a5a3d';
    ctx.beginPath(); ctx.ellipse(-1, 8, 18, 9, 0, 0, 7); ctx.fill();       // horse body
    ctx.beginPath(); ctx.ellipse(16, -2, 8, 5.5, -0.6, 0, 7); ctx.fill();  // horse head
    ctx.strokeStyle = '#7a5a3d'; ctx.lineWidth = 4.5;
    for (const lx of [-13, -6, 8, 14]) {
      ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx + 2, 22); ctx.stroke();
    }
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-18, 4); ctx.quadraticCurveTo(-25, 10, -23, 19); ctx.stroke();
    ctx.fillStyle = '#3d2c1a';
    ctx.beginPath(); ctx.ellipse(11, -6, 6, 3.4, -0.7, 0, 7); ctx.fill();  // mane
    ctx.restore();
    figureBase(ctx, u, cx - 2, cy - 12, 0.88);
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, -22); ctx.lineTo(22, -30); ctx.stroke(); // lance
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.moveTo(22, -30); ctx.lineTo(15, -28); ctx.lineTo(18, -23); ctx.closePath(); ctx.fill();
    ctx.restore();
    return;
  }

  figureBase(ctx, u, cx, cy, u.cls === 'stonehand' || u.cls === 'captain' ? 1.12 : 1);
  ctx.strokeStyle = '#e6e6e6';
  ctx.fillStyle = p.trim;

  switch (u.cls) {
    case 'warden': {
      ctx.fillStyle = '#3f6d5e';
      ctx.beginPath(); // shield
      ctx.moveTo(-17, -10); ctx.lineTo(-6, -13); ctx.lineTo(-6, 4);
      ctx.quadraticCurveTo(-11, 13, -17, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath(); ctx.arc(-11.5, -3, 3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 16); ctx.lineTo(16, -26); ctx.stroke(); // spear
      ctx.fillStyle = '#dfe6ea';
      ctx.beginPath(); ctx.moveTo(16, -34); ctx.lineTo(12.5, -24); ctx.lineTo(19.5, -24); ctx.closePath(); ctx.fill();
      break;
    }
    case 'longbow': {
      ctx.strokeStyle = '#6d4a2a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(13, -6, 17, -1.25, 1.25); ctx.stroke();       // bow
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2;
      const bx = 13 + 17 * Math.cos(1.25), by = 17 * Math.sin(1.25);
      ctx.beginPath(); ctx.moveTo(bx, -6 - by); ctx.lineTo(bx, -6 + by); ctx.stroke();
      ctx.strokeStyle = '#d9c27a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(24, -6); ctx.stroke();  // arrow
      ctx.fillStyle = '#4a7d3a';
      ctx.beginPath(); ctx.arc(0, -20, 7.5, Math.PI, 0); ctx.fill();         // hood
      break;
    }
    case 'tidecaller': {
      ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(14, 17); ctx.lineTo(17, -24); ctx.stroke(); // staff
      const orb = ctx.createRadialGradient(17, -29, 1, 17, -29, 9);
      orb.addColorStop(0, '#eafffb'); orb.addColorStop(0.5, '#3fb8a6'); orb.addColorStop(1, 'rgba(63,184,166,0)');
      ctx.fillStyle = orb;
      ctx.beginPath(); ctx.arc(17, -29, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath(); ctx.arc(0, -21, 7.5, Math.PI, 0); ctx.fill();         // circlet hood
      break;
    }
    case 'stonehand': {
      ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(21, -14); ctx.stroke();   // hammer haft
      ctx.fillStyle = '#9aa3ab';
      ctx.save(); ctx.translate(21, -19); ctx.rotate(0.5);
      ctx.fillRect(-12, -7, 24, 13);
      ctx.fillStyle = '#c3ccd3'; ctx.fillRect(-12, -7, 24, 4.5);
      ctx.restore();
      ctx.fillStyle = '#6e6a80';
      ctx.beginPath(); ctx.ellipse(-11, -8, 7.5, 5.5, 0.4, 0, 7); ctx.fill(); // pauldrons
      ctx.beginPath(); ctx.ellipse(11, -8, 7.5, 5.5, -0.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfc9e8';
      ctx.fillRect(-4, -27, 8, 4);                                            // brow band
      break;
    }
    case 'raider': {
      ctx.fillStyle = '#3a2326';
      ctx.beginPath(); ctx.arc(0, -19, 8, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); // hood
      ctx.strokeStyle = '#dfe6ea'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-20, -8); ctx.stroke(); // daggers
      ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(20, -8); ctx.stroke();
      break;
    }
    case 'crossbow': {
      ctx.strokeStyle = '#6d4a2a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(24, -2); ctx.stroke();   // stock
      ctx.beginPath(); ctx.arc(24, -2, 11, -1.35, 1.35); ctx.stroke();        // prod
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(26.4, -12.7); ctx.lineTo(26.4, 8.7); ctx.stroke();
      ctx.fillStyle = '#8c5a3a';
      ctx.fillRect(-8, -27, 16, 5);                                          // cap brim
      break;
    }
    case 'hexer': {
      ctx.fillStyle = '#33203f';
      ctx.beginPath(); // tall hat
      ctx.moveTo(-9, -23); ctx.lineTo(3, -42); ctx.lineTo(9, -23); ctx.closePath(); ctx.fill();
      ctx.fillRect(-12, -25, 24, 4);
      const flame = ctx.createRadialGradient(17, -14, 1, 17, -14, 10);
      flame.addColorStop(0, '#ffe9b0'); flame.addColorStop(0.5, '#e07a4f'); flame.addColorStop(1, 'rgba(224,122,79,0)');
      ctx.fillStyle = flame;
      ctx.beginPath(); ctx.arc(17, -14, 10, 0, 7); ctx.fill();
      break;
    }
    case 'captain': {
      ctx.fillStyle = '#5d1420'; // cape
      ctx.beginPath();
      ctx.moveTo(-12, -12); ctx.quadraticCurveTo(-20, 6, -16, 19);
      ctx.lineTo(-6, 16); ctx.quadraticCurveTo(-9, 0, -7, -12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#dfe6ea'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(23, -18); ctx.stroke();  // sword
      ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(16, 5); ctx.stroke();    // guard
      ctx.fillStyle = '#c9ccd3';
      ctx.beginPath(); ctx.arc(0, -20, 8, Math.PI, 0); ctx.fill();            // helm
      ctx.fillStyle = '#e05d4f';
      ctx.beginPath(); // plume
      ctx.moveTo(-2, -27); ctx.quadraticCurveTo(8, -36, 15, -30);
      ctx.quadraticCurveTo(7, -27, 2, -24); ctx.closePath(); ctx.fill();
      break;
    }
    default: break;
  }
  ctx.restore();
}

function drawUnit(ctx, view, u) {
  const anim = view.anims.get(u.id) || {};
  const cx = u.x * TILE + TILE / 2 + (anim.dx || 0);
  const cy = u.y * TILE + TILE / 2 + 4 + (anim.dy || 0);
  const done = view.doneIds.has(u.id);
  ctx.save();
  if (anim.alpha !== undefined) ctx.globalAlpha = anim.alpha;
  else if (done && u.side === 'player') ctx.globalAlpha = 0.62;

  // shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 19, 6, 0, 0, 7); ctx.fill();
  const ringColour = u.side === 'player' ? '#3fb8a6' : '#e05d4f';
  ctx.strokeStyle = ringColour;
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + 19, 20, 7, 0, 0, 7); ctx.stroke();

  if (u.id === view.activeId) {
    const pulse = 1 + Math.sin(view.time / 240) * 0.07;
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(cx, cy + 19, 24 * pulse, 8.6 * pulse, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e8b64c';
    const bob = Math.sin(view.time / 300) * 3;
    ctx.beginPath(); // bouncing marker overhead
    ctx.moveTo(cx - 7, cy - 52 + bob); ctx.lineTo(cx + 7, cy - 52 + bob); ctx.lineTo(cx, cy - 42 + bob);
    ctx.closePath(); ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, cy + 16);
  ctx.scale(1.16, 1.16);
  ctx.translate(-cx, -(cy + 16));
  drawFigure(ctx, u, cx, cy);
  ctx.restore();
  if (anim.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, anim.flash);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(cx, cy - 6, 18, 26, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // name + health bar
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,16,22,0.72)';
  const label = u.name;
  const w = Math.max(40, ctx.measureText(label).width + 10);
  ctx.beginPath(); ctx.roundRect(cx - w / 2, cy + 24, w, 22, 5); ctx.fill();
  ctx.fillStyle = '#f3ead8';
  ctx.fillText(label, cx, cy + 34);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = '#101a24';
  ctx.fillRect(cx - 18, cy + 38, 36, 5);
  ctx.fillStyle = frac > 0.55 ? '#57c785' : frac > 0.28 ? '#e0b84f' : '#e05d4f';
  ctx.fillRect(cx - 17, cy + 39, 34 * frac, 3);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9.5px Georgia, serif';
  ctx.fillText(u.hp + '', cx + 24, cy + 43);

  if (u.cls === 'captain') {
    ctx.fillStyle = '#e8b64c';
    ctx.font = '15px Georgia, serif';
    ctx.fillText('♜', cx + 22, cy - 30);
  }
  if (u.braced) {
    ctx.fillStyle = '#bfe9ff';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('🛡', cx - 23, cy - 26);
  }
  ctx.restore();
}

function tileOverlay(ctx, x, y, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.fillRect(x * TILE + 1.5, y * TILE + 1.5, TILE - 3, TILE - 3);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(x * TILE + 2.5, y * TILE + 2.5, TILE - 5, TILE - 5);
  }
}

// view: { units, activeId, doneIds, moveTiles, attackTiles, healTiles,
//         hover, cursor, pathPreview, anims, floaters, particles, time, shake }
export function drawBoard(ctx, view) {
  ctx.save();
  if (view.shake > 0) {
    ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  }
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) drawTerrainTile(ctx, x, y, view.time);
  }

  // soft vignette so the edges of the isle fall away
  const vig = ctx.createRadialGradient(384, 288, 240, 384, 288, 560);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(6,12,18,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, BOARD_W * TILE, BOARD_H * TILE);

  const pulse = 0.16 + Math.sin(view.time / 320) * 0.05;
  for (const t of view.threatTiles || []) {
    tileOverlay(ctx, t.x, t.y, 'rgba(224,122,79,0.13)', null);
  }
  for (const t of view.moveTiles) {
    // A light wash plus a bright rim and centre dot: the range reads at a
    // glance without hiding the terrain or the fighters standing on it.
    tileOverlay(ctx, t.x, t.y, `rgba(84,178,255,${pulse - 0.02})`, 'rgba(150,215,255,0.85)');
    ctx.fillStyle = 'rgba(190,233,255,0.8)';
    ctx.beginPath(); ctx.arc(t.x * TILE + 32, t.y * TILE + 32, 3, 0, 7); ctx.fill();
  }
  for (const t of view.attackTiles) {
    tileOverlay(ctx, t.x, t.y, `rgba(224,93,79,${pulse + 0.14})`, 'rgba(255,150,135,0.95)');
    ctx.strokeStyle = 'rgba(255,220,210,0.9)';
    ctx.lineWidth = 2;
    const cx = t.x * TILE + 32, cy = t.y * TILE + 32;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy); ctx.lineTo(cx - 8, cy);
    ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 18, cy);
    ctx.moveTo(cx, cy - 18); ctx.lineTo(cx, cy - 8);
    ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy + 18);
    ctx.stroke();
  }
  for (const t of view.healTiles) {
    tileOverlay(ctx, t.x, t.y, `rgba(87,199,133,${pulse + 0.14})`, 'rgba(160,240,190,0.95)');
    ctx.fillStyle = '#d8ffe6';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('✚', t.x * TILE + 32, t.y * TILE + 22);
  }

  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,200,0.95)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.pathPreview.forEach((p, i) => {
      const cx = p.x * TILE + 32, cy = p.y * TILE + 36;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const sorted = [...view.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, view, u);

  for (const p of view.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const f of view.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    ctx.font = `bold ${f.size || 21}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,14,18,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    ctx.strokeStyle = '#e8b64c';
    ctx.lineWidth = 3;
    const px = view.cursor.x * TILE, py = view.cursor.y * TILE, c = 15;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + c, py + 3);
    ctx.moveTo(px + TILE - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + c);
    ctx.moveTo(px + TILE - 3, py + TILE - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - c, py + TILE - 3);
    ctx.moveTo(px + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - c);
    ctx.stroke();
  }
  ctx.restore();
}
