// Combat maths: damage forecast, hit/crit chances, counterattacks,
// mage splash and healing. Pure functions over unit + terrain data so
// the forecast panel always matches what resolution will do.

import { terrainAt } from './maps.js';
import { isInAttackRange, manhattanDistance } from './pathfinding.js';

function clampPercent(value) {
  return Math.max(5, Math.min(100, Math.round(value)));
}

// One strike of attacker -> defender, standing on the given tiles.
export function forecastStrike(map, attacker, attackerX, attackerY, defender) {
  const attackerTerrain = terrainAt(map, attackerX, attackerY);
  const defenderTerrain = terrainAt(map, defender.x, defender.y);
  const rawDamage = attacker.attack + attackerTerrain.attackBonus -
    (defender.defense + defenderTerrain.defenseBonus);
  const damage = Math.max(1, rawDamage);
  const hitChance = clampPercent(attacker.hit - defenderTerrain.evasionBonus);
  const critChance = attacker.crit;
  const critDamage = Math.max(1, Math.floor(damage * 1.6));
  return {
    damage,
    critDamage,
    hitChance,
    critChance,
    defenderTerrainName: defenderTerrain.name,
    coverNote: defenderTerrain.evasionBonus > 0
      ? defenderTerrain.name + ' cover: −' + defenderTerrain.evasionBonus + '% hit'
      : '',
  };
}

// Full exchange forecast shown before the player commits: the attack,
// the defender's counterattack (if the attacker is inside its range),
// and splash victims for area attacks.
export function forecastExchange(map, units, attacker, attackerX, attackerY, defender) {
  const strike = forecastStrike(map, attacker, attackerX, attackerY, defender);
  // Counterattack depends on the resolved outcome, not the lethal
  // estimate: a missed (or non-lethal crit-short) strike leaves the
  // defender alive to counter. Resolution gates on defender.alive.
  const defenderCanCounter =
    isInAttackRange(map, defender, defender.x, defender.y,
      { x: attackerX, y: attackerY });
  const counter = defenderCanCounter
    ? forecastStrike(map, defender, defender.x, defender.y,
        { ...attacker, x: attackerX, y: attackerY })
    : null;
  const splashVictims = attacker.splash
    ? units.filter((other) => other.alive && other.side !== attacker.side &&
        other.id !== defender.id &&
        manhattanDistance(defender.x, defender.y, other.x, other.y) === 1)
    : [];
  return {
    strike,
    counter,
    splashVictims,
    splashDamage: Math.max(1, Math.floor(strike.damage / 2)),
    lethal: strike.damage >= defender.hp,
    // A crit can kill where the base hit cannot, so the counter is
    // conditional whenever either outcome is lethal — not base alone.
    counterOnlyIfSurvives: Boolean(counter) &&
      Math.max(strike.damage, strike.critDamage) >= defender.hp,
  };
}

// Rolls one strike. `random` is injectable so screenshot staging can use
// a fixed seed and always show the same numbers.
export function resolveStrike(forecast, random) {
  const hitRoll = random() * 100;
  if (hitRoll >= forecast.hitChance) {
    return { hit: false, crit: false, damage: 0, missReason: missReasonFor(forecast) };
  }
  const crit = random() * 100 < forecast.critChance;
  return {
    hit: true,
    crit,
    damage: crit ? forecast.critDamage : forecast.damage,
    missReason: '',
  };
}

function missReasonFor(forecast) {
  if (forecast.coverNote) return 'MISS — ' + forecast.coverNote;
  return 'MISS — dodged!';
}

export function forecastHeal(healer, ally) {
  const amount = Math.min(healer.healPower, ally.maxHp - ally.hp);
  return { amount, resultingHp: ally.hp + amount };
}

// Deterministic pseudo-random generator (mulberry32) for staged scenes.
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
