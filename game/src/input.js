// Mouse and keyboard input for Lanternfall. This module only translates
// raw events into board intents (hover tile, confirm tile, cancel, cycle
// unit, end turn); all game rules live in main.js.

import { TILE_SIZE } from './render-board.js';
import { BOARD_WIDTH, BOARD_HEIGHT } from './maps.js';

function tileFromMouseEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const pixelX = (event.clientX - rect.left) * scaleX;
  const pixelY = (event.clientY - rect.top) * scaleY;
  const tileX = Math.floor(pixelX / TILE_SIZE);
  const tileY = Math.floor(pixelY / TILE_SIZE);
  if (tileX < 0 || tileY < 0 || tileX >= BOARD_WIDTH || tileY >= BOARD_HEIGHT) return null;
  return { x: tileX, y: tileY };
}

export function bindBoardInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const tile = tileFromMouseEvent(canvas, event);
    if (tile) handlers.onHoverTile(tile.x, tile.y);
  });
  canvas.addEventListener('click', (event) => {
    const tile = tileFromMouseEvent(canvas, event);
    if (tile) handlers.onConfirmTile(tile.x, tile.y);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const cursorMoves = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    if (cursorMoves[key]) {
      event.preventDefault();
      const [dx, dy] = cursorMoves[key];
      handlers.onMoveCursor(dx, dy);
    } else if (key === 'enter' || key === ' ') {
      event.preventDefault();
      handlers.onConfirmCursor();
    } else if (key === 'escape') {
      handlers.onCancel();
    } else if (key === 'tab') {
      event.preventDefault();
      handlers.onCycleUnit();
    } else if (key === 'e') {
      handlers.onEndTurn();
    }
  });
}
