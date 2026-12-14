// Regression tests for the forecast counterattack flag and the
// Dusk Stalker campaign spawns. Run: node game/src/combat.test.js
import assert from 'node:assert/strict';
import { forecastExchange } from './combat.js';
import { CAMPAIGN_MAPS } from './maps.js';

// Crit-kill case: base damage 7 cannot kill a 9 HP defender, but the
// crit (floor(7 * 1.6) = 11) can — so the counterattack must be
// flagged as happening only if the defender survives.
const map = CAMPAIGN_MAPS[0];
const attacker = {
  id: 1, side: 'player', classKey: 'knight', x: 0, y: 0,
  hp: 20, attack: 9, defense: 5, hit: 92, crit: 25,
  minRange: 1, maxRange: 1, splash: false, alive: true,
};
const defender = {
  id: 2, side: 'enemy', classKey: 'shade', x: 1, y: 0,
  hp: 9, attack: 7, defense: 2, hit: 86, crit: 8,
  minRange: 1, maxRange: 1, splash: false, alive: true,
};
const critKill = forecastExchange(map, [attacker, defender], attacker, 0, 0, defender);
assert.equal(critKill.strike.damage, 7);
assert.equal(critKill.strike.critDamage, 11);
assert.equal(critKill.lethal, false);
assert.ok(critKill.counter, 'defender is in counter range');
assert.equal(critKill.counterOnlyIfSurvives, true);

// Neither outcome lethal: the counter is unconditional.
const healthy = { ...defender, hp: 20 };
const noKill = forecastExchange(map, [attacker, healthy], attacker, 0, 0, healthy);
assert.equal(noKill.counterOnlyIfSurvives, false);

// Base hit lethal: still conditional (a miss draws the counter).
const frail = { ...defender, hp: 7 };
const baseKill = forecastExchange(map, [attacker, frail], attacker, 0, 0, frail);
assert.equal(baseKill.lethal, true);
assert.equal(baseKill.counterOnlyIfSurvives, true);

// The Dusk Stalker (4th shade type) spawns on every campaign map,
// including map 2, The Sunken Causeway.
for (const campaignMap of CAMPAIGN_MAPS) {
  const stalkers = campaignMap.enemySpawns.filter(([key]) => key === 'stalker');
  assert.equal(stalkers.length, 1, 'map ' + campaignMap.id + ' has one Dusk Stalker');
}
console.log('combat.test.js: all assertions passed ' +
  '(crit-kill base 7 / crit 11 vs HP 9 -> counterOnlyIfSurvives=true; ' +
  'Dusk Stalker on maps 1, 2 and 3)');
