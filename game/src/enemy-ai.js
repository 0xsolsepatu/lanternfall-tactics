// Enemy decision-making. Each shade scores every tile it can reach:
// prefer a tile where it can strike (best expected damage, bonus for a
// kill, bonus for standing in cover), otherwise advance toward the
// nearest Beacon Guard so the pressure never stalls.

import { terrainAt } from './maps.js';
import {
  computeMoveRange, findAttackableTargets, manhattanDistance, tileKey,
} from './pathfinding.js';
import { forecastStrike } from './combat.js';

export function chooseEnemyAction(map, units, enemy) {
  const moveRange = computeMoveRange(map, units, enemy);
  const guards = units.filter((unit) => unit.alive && unit.side === 'player');
  let bestAttackPlan = null;
  let bestAdvancePlan = null;

  for (const tile of moveRange.values()) {
    const targets = findAttackableTargets(map, units, enemy, tile.x, tile.y);
    const coverScore = terrainAt(map, tile.x, tile.y).evasionBonus / 10 +
      terrainAt(map, tile.x, tile.y).defenseBonus;
    for (const target of targets) {
      const forecast = forecastStrike(map, enemy, tile.x, tile.y, target);
      const expectedDamage = forecast.damage * forecast.hitChance / 100;
      const killBonus = forecast.damage >= target.hp ? 30 : 0;
      const weakTargetBonus = (target.maxHp - target.hp) / 4;
      const score = expectedDamage * 3 + killBonus + weakTargetBonus + coverScore;
      if (!bestAttackPlan || score > bestAttackPlan.score) {
        bestAttackPlan = {
          kind: 'attack', moveTo: { x: tile.x, y: tile.y }, target, score,
        };
      }
    }
    const nearestGuardDistance = Math.min(
      ...guards.map((guard) => manhattanDistance(tile.x, tile.y, guard.x, guard.y)));
    const advanceScore = -nearestGuardDistance * 10 + coverScore;
    if (!bestAdvancePlan || advanceScore > bestAdvancePlan.score) {
      bestAdvancePlan = {
        kind: 'advance', moveTo: { x: tile.x, y: tile.y }, target: null,
        score: advanceScore,
      };
    }
  }

  if (bestAttackPlan) return bestAttackPlan;
  if (bestAdvancePlan &&
      tileKey(bestAdvancePlan.moveTo.x, bestAdvancePlan.moveTo.y) !== tileKey(enemy.x, enemy.y)) {
    return bestAdvancePlan;
  }
  return { kind: 'wait', moveTo: { x: enemy.x, y: enemy.y }, target: null, score: 0 };
}

export function sortEnemiesForPhase(units) {
  return units
    .filter((unit) => unit.alive && unit.side === 'enemy')
    .sort((a, b) => a.y - b.y || a.x - b.x);
}
