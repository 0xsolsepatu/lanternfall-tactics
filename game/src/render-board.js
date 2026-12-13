// Canvas rendering for Lanternfall: terrain tiles, movement/attack
// overlays, class silhouettes, HP bars, floating combat text and
// particles. Everything is drawn with vector shapes — no image assets,
// so the board stays crisp at any screenshot size.

import { BOARD_WIDTH, BOARD_HEIGHT, terrainAt } from './maps.js';
import { tileKey } from './pathfinding.js';

export const TILE_SIZE = 70;

const TERRAIN_COLORS = {
  plain: ['#7fae56', '#74a34e'],
  forest: ['#3e6b35', '#38622f'],
  hill: ['#c2a15c', '#b69550'],
  water: ['#2e6fb7', '#2a66a8'],
  fort: ['#9a8f7a', '#8f8470'],
  rock: ['#6e6e7a', '#63636f'],
};

export function drawBoard(ctx, state, nowMs) {
  ctx.clearRect(0, 0, BOARD_WIDTH * TILE_SIZE, BOARD_HEIGHT * TILE_SIZE);
  drawTerrainTiles(ctx, state, nowMs);
  drawRangeOverlays(ctx, state);
  drawPathPreview(ctx, state);
  drawTargetMarkers(ctx, state, nowMs);
  const sortedUnits = [...state.units]
    .filter((unit) => unit.alive)
    .sort((a, b) => a.drawY - b.drawY);
  for (const unit of sortedUnits) drawUnitFigure(ctx, state, unit, nowMs);
  drawCursorFrame(ctx, state, nowMs);
  drawParticles(ctx, state, nowMs);
  drawFloatingTexts(ctx, state, nowMs);
  if (state.phaseBannerText && nowMs < state.phaseBannerUntil) {
    drawPhaseBanner(ctx, state.phaseBannerText);
  }
}

function drawTerrainTiles(ctx, state, nowMs) {
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      const terrain = terrainAt(state.map, x, y);
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      ctx.fillStyle = TERRAIN_COLORS[terrain.key][(x + y) % 2];
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = 'rgba(20,30,15,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
      drawTerrainDecoration(ctx, terrain.key, px, py, x, y, nowMs);
    }
  }
}

function drawTerrainDecoration(ctx, terrainKey, px, py, gridX, gridY, nowMs) {
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2;
  if (terrainKey === 'forest') {
    drawPineTree(ctx, px + 20, py + 46, 30);
    drawPineTree(ctx, px + 48, py + 50, 38);
    drawPineTree(ctx, px + 34, py + 34, 24);
  } else if (terrainKey === 'hill') {
    ctx.fillStyle = '#8a6d35';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 56);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(px + 62, py + 56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath();
    ctx.moveTo(cx - 9, py + 27);
    ctx.lineTo(cx, py + 14);
    ctx.lineTo(cx + 9, py + 27);
    ctx.lineTo(cx + 3, py + 23);
    ctx.lineTo(cx, py + 29);
    ctx.lineTo(cx - 4, py + 23);
    ctx.closePath();
    ctx.fill();
  } else if (terrainKey === 'water') {
    ctx.strokeStyle = 'rgba(190,230,255,0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const waveOffset = Math.sin(nowMs / 600 + gridX + gridY) * 3;
    for (const rowY of [22, 38, 54]) {
      ctx.beginPath();
      ctx.arc(px + 20 + waveOffset, py + rowY, 9, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px + 48 - waveOffset, py + rowY, 9, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
  } else if (terrainKey === 'fort') {
    ctx.fillStyle = '#7d7260';
    ctx.fillRect(px + 10, py + 26, 50, 34);
    ctx.fillStyle = '#5f5647';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 14, py + 16, 9, 12);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(cx, py + 40, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#332200';
    ctx.fillRect(cx - 4, py + 48, 8, 12);
  } else if (terrainKey === 'rock') {
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(cx - 11, py + 18, 22, 42);
    ctx.fillStyle = '#c73e3e';
    ctx.fillRect(cx - 11, py + 28, 22, 9);
    ctx.fillRect(cx - 11, py + 46, 22, 9);
    ctx.fillStyle = '#ffe97a';
    ctx.beginPath();
    ctx.arc(cx, py + 13, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5600';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,220,0.5)';
    const seed = (gridX * 31 + gridY * 17) % 5;
    ctx.beginPath();
    ctx.arc(px + 14 + seed * 9, py + 16 + (seed % 3) * 16, 2.4, 0, Math.PI * 2);
    ctx.arc(px + 52 - seed * 6, py + 54 - (seed % 2) * 14, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPineTree(ctx, baseX, baseY, height) {
  ctx.fillStyle = '#5a3d1e';
  ctx.fillRect(baseX - 2.5, baseY - 6, 5, 7);
  ctx.fillStyle = '#1e4d24';
  for (let tier = 0; tier < 3; tier++) {
    const width = height * (0.62 - tier * 0.15);
    const tierBase = baseY - 4 - tier * height * 0.26;
    ctx.beginPath();
    ctx.moveTo(baseX - width / 2, tierBase);
    ctx.lineTo(baseX, tierBase - height * 0.42);
    ctx.lineTo(baseX + width / 2, tierBase);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRangeOverlays(ctx, state) {
  if (state.threatTiles && state.selected) {
    for (const key of state.threatTiles) {
      if (state.moveRange && state.moveRange.has(key)) continue;
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = 'rgba(232, 62, 62, 0.34)';
      ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeStyle = 'rgba(255, 110, 110, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE_SIZE + 3, y * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
    }
  }
  if (state.moveRange && state.selected && !state.selected.hasMoved) {
    for (const tile of state.moveRange.values()) {
      ctx.fillStyle = 'rgba(80, 170, 255, 0.27)';
      ctx.fillRect(tile.x * TILE_SIZE + 2, tile.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeStyle = 'rgba(190, 225, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tile.x * TILE_SIZE + 3, tile.y * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
    }
  }
  if (state.splashPreviewTiles) {
    ctx.fillStyle = 'rgba(255, 140, 0, 0.55)';
    for (const tile of state.splashPreviewTiles) {
      ctx.fillRect(tile.x * TILE_SIZE + 2, tile.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    }
  }
}

function drawPathPreview(ctx, state) {
  if (!state.pathPreview || state.pathPreview.length < 2) return;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.setLineDash([1, 12]);
  ctx.beginPath();
  state.pathPreview.forEach((tile, index) => {
    const cx = tile.x * TILE_SIZE + TILE_SIZE / 2;
    const cy = tile.y * TILE_SIZE + TILE_SIZE / 2;
    if (index === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const last = state.pathPreview[state.pathPreview.length - 1];
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(last.x * TILE_SIZE + TILE_SIZE / 2, last.y * TILE_SIZE + TILE_SIZE / 2, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawTargetMarkers(ctx, state, nowMs) {
  const pulse = 3 + Math.sin(nowMs / 220) * 2;
  for (const target of state.attackableTargets || []) {
    ctx.strokeStyle = '#ff2e2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(target.x * TILE_SIZE + 35, target.y * TILE_SIZE + 36, 27 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    drawCrosshairTicks(ctx, target.x * TILE_SIZE + 35, target.y * TILE_SIZE + 36, 34 + pulse);
  }
  for (const ally of state.healableAllies || []) {
    ctx.strokeStyle = '#2ee66b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ally.x * TILE_SIZE + 35, ally.y * TILE_SIZE + 36, 27 + pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCrosshairTicks(ctx, cx, cy, radius) {
  ctx.strokeStyle = '#ff2e2e';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * (radius - 7), cy + dy * (radius - 7));
    ctx.lineTo(cx + dx * radius, cy + dy * radius);
    ctx.stroke();
  }
}

function drawCursorFrame(ctx, state, nowMs) {
  if (!state.cursor) return;
  const px = state.cursor.x * TILE_SIZE;
  const py = state.cursor.y * TILE_SIZE;
  ctx.strokeStyle = '#ffe97a';
  ctx.lineWidth = 4;
  const corner = 16;
  const inset = 3 + Math.sin(nowMs / 300) * 1.5;
  ctx.lineCap = 'round';
  const corners = [
    [px + inset, py + inset, 1, 1],
    [px + TILE_SIZE - inset, py + inset, -1, 1],
    [px + inset, py + TILE_SIZE - inset, 1, -1],
    [px + TILE_SIZE - inset, py + TILE_SIZE - inset, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * corner, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * corner);
    ctx.stroke();
  }
}

function drawUnitFigure(ctx, state, unit, nowMs) {
  const cx = unit.drawX * TILE_SIZE + TILE_SIZE / 2 + unit.lungeX;
  const baseY = unit.drawY * TILE_SIZE + TILE_SIZE - 8;
  const isSelected = state.selected && state.selected.id === unit.id;
  const isActiveEnemy = state.activeUnitId === unit.id;

  ctx.save();
  if (unit.acted && unit.side === 'player') ctx.globalAlpha = 0.55;

  // Ground shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#57b6ff' : '#ff5a5a';
  ctx.lineWidth = isSelected || isActiveEnemy ? 5 : 3;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 26, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (isSelected) {
    ctx.fillStyle = '#ffe97a';
    const bob = Math.sin(nowMs / 240) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - 9, baseY - 74 + bob);
    ctx.lineTo(cx + 9, baseY - 74 + bob);
    ctx.lineTo(cx, baseY - 60 + bob);
    ctx.closePath();
    ctx.fill();
  }

  const flashing = nowMs < unit.flashUntil;
  drawSilhouette(ctx, unit, cx, baseY, flashing);
  ctx.restore();

  drawUnitHealthBar(ctx, unit, cx, baseY);
  drawUnitNamePlate(ctx, unit, cx, baseY);
  if (unit.acted && unit.side === 'player') {
    ctx.fillStyle = '#2ee66b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + 24, baseY - 46, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#06351a';
    ctx.font = '900 14px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', cx + 24, baseY - 45);
  }
}

function drawSilhouette(ctx, unit, cx, baseY, flashing) {
  const body = flashing ? '#ffffff' : unit.color;
  const trim = flashing ? '#ffdddd' : unit.trim;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(10,10,25,0.75)';
  ctx.lineJoin = 'round';

  if (unit.silhouette === 'horse-and-lance') {
    // Horse body, neck, legs, rider with lance.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 20, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 14, baseY - 26);
    ctx.lineTo(cx + 28, baseY - 44);
    ctx.lineTo(cx + 34, baseY - 38);
    ctx.lineTo(cx + 22, baseY - 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = body;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const legX of [-16, -7, 10, 18]) {
      ctx.beginPath();
      ctx.moveTo(cx + legX, baseY - 12);
      ctx.lineTo(cx + legX + (legX < 0 ? -3 : 3), baseY - 1);
      ctx.stroke();
    }
    // Saddle blanket, tail, mane and eye so the horse reads as a horse.
    ctx.fillStyle = '#c73e3e';
    ctx.fillRect(cx - 12, baseY - 34, 20, 12);
    ctx.strokeRect(cx - 12, baseY - 34, 20, 12);
    ctx.strokeStyle = '#5a2d00';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 23, baseY - 28);
    ctx.quadraticCurveTo(cx - 32, baseY - 18, cx - 28, baseY - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 16, baseY - 30);
    ctx.lineTo(cx + 27, baseY - 46);
    ctx.stroke();
    ctx.fillStyle = '#33241a';
    ctx.beginPath();
    ctx.arc(cx + 28, baseY - 40, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath();
    ctx.arc(cx - 2, baseY - 50, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,10,25,0.75)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#3f8cff';
    ctx.beginPath();
    ctx.arc(cx - 2, baseY - 53, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3f8cff';
    ctx.fillRect(cx - 10, baseY - 44, 16, 18);
    ctx.strokeRect(cx - 10, baseY - 44, 16, 18);
    ctx.strokeStyle = '#e8e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 4, baseY - 34);
    ctx.lineTo(cx + 34, baseY - 46);
    ctx.stroke();
    return;
  }

  if (unit.silhouette === 'wisp' || unit.silhouette === 'tentacled') {
    // Floating shade: rounded blob with wavy skirt and glowing eyes.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, baseY - 34, 19, Math.PI, 0);
    ctx.lineTo(cx + 19, baseY - 12);
    for (let wave = 0; wave < 4; wave++) {
      const wx = cx + 19 - wave * 9.5;
      ctx.quadraticCurveTo(wx - 4.75, baseY - 2, wx - 9.5, baseY - 12);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (unit.silhouette === 'tentacled') {
      ctx.strokeStyle = body;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const sideSign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + sideSign * 16, baseY - 26);
        ctx.quadraticCurveTo(cx + sideSign * 30, baseY - 20, cx + sideSign * 26, baseY - 6);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#ffe97a';
    ctx.beginPath();
    ctx.arc(cx - 7, baseY - 36, 3.6, 0, Math.PI * 2);
    ctx.arc(cx + 7, baseY - 36, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, baseY - 27, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    return;
  }

  if (unit.silhouette === 'horned-bulk' || unit.silhouette === 'crowned-giant') {
    const scale = unit.silhouette === 'crowned-giant' ? 1.18 : 1.05;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 22 * scale, 21 * scale, 22 * scale, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, baseY - 48 * scale, 13 * scale, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Horns.
    ctx.fillStyle = trim;
    for (const sideSign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sideSign * 10 * scale, baseY - 56 * scale);
      ctx.quadraticCurveTo(cx + sideSign * 24 * scale, baseY - 62 * scale,
        cx + sideSign * 22 * scale, baseY - 46 * scale);
      ctx.quadraticCurveTo(cx + sideSign * 15 * scale, baseY - 50 * scale,
        cx + sideSign * 10 * scale, baseY - 48 * scale);
      ctx.closePath();
      ctx.fill();
    }
    if (unit.silhouette === 'crowned-giant') {
      ctx.fillStyle = '#ffd700';
      ctx.beginPath();
      const crownY = baseY - 66 * scale;
      ctx.moveTo(cx - 13, crownY + 10);
      ctx.lineTo(cx - 13, crownY);
      ctx.lineTo(cx - 6, crownY + 7);
      ctx.lineTo(cx, crownY - 3);
      ctx.lineTo(cx + 6, crownY + 7);
      ctx.lineTo(cx + 13, crownY);
      ctx.lineTo(cx + 13, crownY + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(cx - 5, baseY - 49 * scale, 2.8, 0, Math.PI * 2);
    ctx.arc(cx + 5, baseY - 49 * scale, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Claw arms.
    ctx.strokeStyle = body;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (const sideSign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + sideSign * 17 * scale, baseY - 30 * scale);
      ctx.lineTo(cx + sideSign * 27 * scale, baseY - 10);
      ctx.stroke();
    }
    return;
  }

  // Humanoid guards: cloak body + head, then class gear.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - 15, baseY - 2);
  ctx.quadraticCurveTo(cx - 17, baseY - 34, cx - 8, baseY - 40);
  ctx.lineTo(cx + 8, baseY - 40);
  ctx.quadraticCurveTo(cx + 17, baseY - 34, cx + 15, baseY - 2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(cx, baseY - 48, 9.5, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#33241a';
  ctx.beginPath();
  ctx.arc(cx - 3.2, baseY - 48, 1.6, 0, Math.PI * 2);
  ctx.arc(cx + 3.2, baseY - 48, 1.6, 0, Math.PI * 2);
  ctx.fill();

  if (unit.silhouette === 'sword-and-shield') {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY - 38);
    ctx.lineTo(cx - 10, baseY - 38);
    ctx.lineTo(cx - 10, baseY - 16);
    ctx.quadraticCurveTo(cx - 17, baseY - 8, cx - 24, baseY - 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = body;
    ctx.fillRect(cx - 19.5, baseY - 34, 5, 18);
    ctx.strokeStyle = '#eef2ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 14, baseY - 30);
    ctx.lineTo(cx + 30, baseY - 52);
    ctx.stroke();
    ctx.strokeStyle = '#8a5600';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 10, baseY - 36);
    ctx.lineTo(cx + 18, baseY - 27);
    ctx.stroke();
    ctx.fillStyle = trim;
    ctx.fillRect(cx - 10, baseY - 60, 20, 6);
  } else if (unit.silhouette === 'bow') {
    // Hood ring behind the face, so the archer keeps a visible head.
    ctx.fillStyle = '#2e7d46';
    ctx.beginPath();
    ctx.arc(cx, baseY - 48, 13, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath();
    ctx.arc(cx, baseY - 48, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33241a';
    ctx.beginPath();
    ctx.arc(cx - 3, baseY - 48, 1.6, 0, Math.PI * 2);
    ctx.arc(cx + 3, baseY - 48, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4d1e';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx + 18, baseY - 32, 19, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + 31, baseY - 45);
    ctx.lineTo(cx + 31, baseY - 19);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 8, baseY - 32);
    ctx.lineTo(cx + 38, baseY - 32);
    ctx.stroke();
  } else if (unit.silhouette === 'pointed-hat-and-staff') {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx - 15, baseY - 54);
    ctx.lineTo(cx + 4, baseY - 78);
    ctx.lineTo(cx + 15, baseY - 54);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim;
    ctx.fillRect(cx - 16, baseY - 57, 32, 5);
    ctx.strokeStyle = '#7a4d1e';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 20, baseY - 4);
    ctx.lineTo(cx + 20, baseY - 52);
    ctx.stroke();
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath();
    ctx.arc(cx + 20, baseY - 58, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe97a';
    ctx.beginPath();
    ctx.arc(cx + 20, baseY - 58, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.silhouette === 'cross-staff') {
    ctx.fillStyle = trim;
    ctx.fillRect(cx - 11, baseY - 62, 22, 7);
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 20, baseY - 4);
    ctx.lineTo(cx + 20, baseY - 56);
    ctx.stroke();
    ctx.fillStyle = '#2ee66b';
    ctx.fillRect(cx + 16.5, baseY - 70, 7, 20);
    ctx.fillRect(cx + 11, baseY - 63.5, 18, 7);
    ctx.fillStyle = trim;
    ctx.fillRect(cx - 3.5, baseY - 34, 7, 20);
    ctx.fillRect(cx - 9, baseY - 28.5, 18, 7);
  }
}

function drawUnitHealthBar(ctx, unit, cx, baseY) {
  const barWidth = 50;
  const barX = cx - barWidth / 2;
  const barY = baseY - 84;
  const fraction = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(20,8,14,0.85)';
  ctx.fillRect(barX - 1.5, barY - 1.5, barWidth + 3, 13);
  ctx.fillStyle = fraction > 0.35 ? '#37d67a' : '#e83e3e';
  ctx.fillRect(barX, barY, barWidth * fraction, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10.5px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 3;
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, barY + 5.5);
  ctx.shadowBlur = 0;
}

function drawUnitNamePlate(ctx, unit, cx, baseY) {
  ctx.font = '900 12.5px Trebuchet MS, sans-serif';
  const label = unit.icon + ' ' + unit.name;
  const textWidth = ctx.measureText(label).width;
  const plateY = baseY + 4;
  ctx.fillStyle = unit.side === 'player' ? 'rgba(18,52,96,0.88)' : 'rgba(84,18,30,0.88)';
  const plateWidth = textWidth + 12;
  ctx.beginPath();
  ctx.roundRect(cx - plateWidth / 2, plateY, plateWidth, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, plateY + 9);
}

function drawParticles(ctx, state, nowMs) {
  for (const particle of state.particles) {
    const age = (nowMs - particle.bornAt) / particle.lifeMs;
    if (age >= 1) continue;
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(
      particle.x * TILE_SIZE + 35 + particle.vx * age * 46,
      particle.y * TILE_SIZE + 34 + particle.vy * age * 46 - age * age * 26,
      particle.size * (1 - age * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts(ctx, state, nowMs) {
  for (const floater of state.floaters) {
    const ageMs = nowMs - floater.bornAt;
    if (ageMs > floater.lifeMs) continue;
    const rise = floater.static ? 0 : Math.min(44, ageMs / 22);
    const alpha = floater.static ? 1 : Math.max(0, 1 - ageMs / floater.lifeMs);
    ctx.globalAlpha = alpha;
    ctx.font = '900 ' + floater.fontSize + 'px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fx = floater.x * TILE_SIZE + 35;
    const fy = floater.y * TILE_SIZE - 6 - rise;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,8,20,0.9)';
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, fx, fy);
  }
  ctx.globalAlpha = 1;
}

function drawPhaseBanner(ctx, text) {
  const boardWidth = BOARD_WIDTH * TILE_SIZE;
  const boardHeight = BOARD_HEIGHT * TILE_SIZE;
  ctx.fillStyle = 'rgba(10,12,30,0.55)';
  ctx.fillRect(0, boardHeight / 2 - 52, boardWidth, 104);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 54px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 10;
  ctx.fillText(text, boardWidth / 2, boardHeight / 2);
  ctx.shadowBlur = 0;
}

export function tileKeyForOverlay(x, y) {
  return tileKey(x, y);
}
