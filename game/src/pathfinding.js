// Movement-range search (Dijkstra over terrain costs) and attack-range
// geometry. Enemies block movement; allies can be passed through but not
// stopped on, exactly like classic grid tactics.

import { BOARD_WIDTH, BOARD_HEIGHT, terrainAt } from './maps.js';

export function tileKey(x, y) {
  return x + ',' + y;
}

export function manhattanDistance(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function unitAtTile(units, x, y) {
  return units.find((unit) => unit.alive && unit.x === x && unit.y === y) || null;
}

// Returns a Map of "x,y" -> { x, y, cost, parentKey } for every tile the
// unit can stop on this turn, including its starting tile at cost 0.
export function computeMoveRange(map, units, mover) {
  const visited = new Map();
  const startKey = tileKey(mover.x, mover.y);
  visited.set(startKey, { x: mover.x, y: mover.y, cost: 0, parentKey: null });
  const frontier = [{ x: mover.x, y: mover.y, cost: 0 }];
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    const currentKey = tileKey(current.x, current.y);
    if (visited.get(currentKey).cost < current.cost) continue;
    for (const [dx, dy] of directions) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= BOARD_WIDTH || ny >= BOARD_HEIGHT) continue;
      const stepCost = terrainAt(map, nx, ny).moveCost;
      if (!Number.isFinite(stepCost)) continue;
      const occupant = unitAtTile(units, nx, ny);
      if (occupant && occupant.side !== mover.side) continue;
      const totalCost = current.cost + stepCost;
      if (totalCost > mover.move) continue;
      const key = tileKey(nx, ny);
      const known = visited.get(key);
      if (!known || totalCost < known.cost) {
        visited.set(key, { x: nx, y: ny, cost: totalCost, parentKey: currentKey });
        frontier.push({ x: nx, y: ny, cost: totalCost });
      }
    }
  }
  // Tiles occupied by allies are pass-through only, never a destination.
  for (const [key, tile] of Array.from(visited.entries())) {
    const occupant = unitAtTile(units, tile.x, tile.y);
    if (occupant && occupant.id !== mover.id) visited.delete(key);
  }
  return visited;
}

// Rebuilds the step-by-step path from the mover to a destination tile,
// for the dotted path preview drawn under the cursor.
export function reconstructPath(moveRange, destinationX, destinationY) {
  const path = [];
  let key = tileKey(destinationX, destinationY);
  while (key && moveRange.has(key)) {
    const tile = moveRange.get(key);
    path.unshift({ x: tile.x, y: tile.y });
    key = tile.parentKey;
  }
  return path;
}

// Effective attack reach: archers standing on a hill shoot one tile farther.
export function effectiveMaxRange(map, unit, fromX, fromY) {
  const onHill = terrainAt(map, fromX, fromY).key === 'hill';
  if (onHill && unit.classKey === 'archer') return unit.maxRange + 1;
  if (onHill && unit.classKey === 'spitter') return unit.maxRange + 1;
  return unit.maxRange;
}

export function isInAttackRange(map, attacker, fromX, fromY, target) {
  const distance = manhattanDistance(fromX, fromY, target.x, target.y);
  return distance >= attacker.minRange &&
    distance <= effectiveMaxRange(map, attacker, fromX, fromY);
}

// Every tile the unit could attack after moving (red overlay), plus the
// concrete list of opposing units it can hit from its current position.
export function computeThreatTiles(map, units, unit, moveRange) {
  const threat = new Set();
  const origins = moveRange ? Array.from(moveRange.values()) : [{ x: unit.x, y: unit.y }];
  for (const origin of origins) {
    const reach = effectiveMaxRange(map, unit, origin.x, origin.y);
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dy = -reach; dy <= reach; dy++) {
        const distance = Math.abs(dx) + Math.abs(dy);
        if (distance < unit.minRange || distance > reach) continue;
        const tx = origin.x + dx;
        const ty = origin.y + dy;
        if (tx < 0 || ty < 0 || tx >= BOARD_WIDTH || ty >= BOARD_HEIGHT) continue;
        threat.add(tileKey(tx, ty));
      }
    }
  }
  return threat;
}

export function findAttackableTargets(map, units, attacker, fromX, fromY) {
  return units.filter((other) =>
    other.alive && other.side !== attacker.side &&
    isInAttackRange(map, attacker, fromX, fromY, other));
}

export function findHealableAllies(map, units, healer, fromX, fromY) {
  if (healer.healPower <= 0) return [];
  return units.filter((other) =>
    other.alive && other.side === healer.side && other.id !== healer.id &&
    other.hp < other.maxHp &&
    manhattanDistance(fromX, fromY, other.x, other.y) <= healer.maxRange &&
    manhattanDistance(fromX, fromY, other.x, other.y) >= 1);
}
