// Lanternfall — Beacon Guard Tactics.
// Turn-based grid tactics: five lantern guards defend the last lighthouse
// from the shade tide across three maps. This module owns game state and
// turn flow; rendering, combat maths, pathfinding, enemy AI, audio and
// input each live in their own module.

import { CAMPAIGN_MAPS, terrainAt, BOARD_WIDTH, BOARD_HEIGHT } from './maps.js';
import { createUnit, rangeLabel, isHealer } from './units.js';
import {
  computeMoveRange, computeThreatTiles, reconstructPath, tileKey,
  unitAtTile, findAttackableTargets, findHealableAllies,
} from './pathfinding.js';
import {
  forecastExchange, forecastHeal, resolveStrike, makeSeededRandom,
} from './combat.js';
import { chooseEnemyAction, sortEnemiesForPhase } from './enemy-ai.js';
import { drawBoard } from './render-board.js';
import { bindBoardInput } from './input.js';
import * as sound from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const els = {
  mapLabel: document.getElementById('map-label'),
  turnOrder: document.getElementById('turn-order'),
  phaseBanner: document.getElementById('phase-banner'),
  turnCounter: document.getElementById('turn-counter'),
  objectiveBar: document.getElementById('objective-bar'),
  overlay: document.getElementById('overlay'),
  unitPanel: document.getElementById('unit-panel'),
  forecastPanel: document.getElementById('forecast-panel'),
  terrainPanel: document.getElementById('terrain-panel'),
  waitButton: document.getElementById('btn-wait'),
  endTurnButton: document.getElementById('btn-end-turn'),
  battleLog: document.getElementById('battle-log'),
};

const shotParam = new URLSearchParams(window.location.search).get('shot');
const shotMode = shotParam ? Number(shotParam) : 0;

const state = {
  mapIndex: 0,
  map: CAMPAIGN_MAPS[0],
  units: [],
  phase: 'player',
  turn: 1,
  selected: null,
  cursor: { x: 1, y: 4 },
  moveRange: null,
  threatTiles: null,
  attackableTargets: [],
  healableAllies: [],
  pathPreview: null,
  splashPreviewTiles: null,
  pendingAction: null,
  preMovePosition: null,
  activeUnitId: null,
  floaters: [],
  particles: [],
  logLines: [],
  busy: false,
  gameOver: false,
  phaseBannerText: '',
  phaseBannerUntil: 0,
  random: shotMode ? makeSeededRandom(20261214) : Math.random,
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, shotMode ? 0 : ms));
}

function logBattle(message) {
  state.logLines.unshift(message);
  state.logLines = state.logLines.slice(0, 5);
  els.battleLog.innerHTML = state.logLines.map((line) => '<div>' + line + '</div>').join('');
}

function livingUnits(side) {
  return state.units.filter((unit) => unit.alive && (!side || unit.side === side));
}

function loadMap(mapIndex, showIntro) {
  state.mapIndex = mapIndex;
  state.map = CAMPAIGN_MAPS[mapIndex];
  state.units = [
    ...state.map.playerSpawns.map(([cls, name, x, y]) => createUnit('player', cls, name, x, y)),
    ...state.map.enemySpawns.map(([cls, name, x, y]) => createUnit('enemy', cls, name, x, y)),
  ];
  state.phase = 'player';
  state.turn = 1;
  state.selected = null;
  state.pendingAction = null;
  state.moveRange = null;
  state.threatTiles = null;
  state.attackableTargets = [];
  state.healableAllies = [];
  state.pathPreview = null;
  state.splashPreviewTiles = null;
  state.floaters = [];
  state.particles = [];
  state.gameOver = false;
  state.busy = false;
  state.activeUnitId = null;
  const firstGuard = livingUnits('player')[0];
  state.cursor = { x: firstGuard.x, y: firstGuard.y };
  els.mapLabel.textContent = 'Map ' + state.map.id + ' of 3 · ' + state.map.name;
  els.objectiveBar.textContent = '🎯 Objective: ' + state.map.objective;
  logBattle('🏮 ' + state.map.name + ' — ' + state.map.intro);
  hideOverlay();
  refreshPanels();
  if (showIntro) showTutorialOverlay(false);
}

function showPhaseBanner(text) {
  if (shotMode) return;
  state.phaseBannerText = text;
  state.phaseBannerUntil = performance.now() + 1100;
}

// ---------- selection & overlays ----------

function selectUnit(unit) {
  state.selected = unit;
  state.pendingAction = null;
  state.splashPreviewTiles = null;
  state.preMovePosition = null;
  refreshSelectionOverlays();
  sound.playSelectSound();
  refreshPanels();
}

function deselectUnit() {
  state.selected = null;
  state.pendingAction = null;
  state.moveRange = null;
  state.threatTiles = null;
  state.attackableTargets = [];
  state.healableAllies = [];
  state.pathPreview = null;
  state.splashPreviewTiles = null;
  state.preMovePosition = null;
  refreshPanels();
}

function refreshSelectionOverlays() {
  const unit = state.selected;
  if (!unit) return;
  state.moveRange = unit.hasMoved
    ? null
    : computeMoveRange(state.map, state.units, unit);
  state.threatTiles = computeThreatTiles(state.map, state.units, unit, state.moveRange);
  state.attackableTargets = findAttackableTargets(state.map, state.units, unit, unit.x, unit.y);
  state.healableAllies = findHealableAllies(state.map, state.units, unit, unit.x, unit.y);
  updatePathPreview();
}

function updatePathPreview() {
  state.pathPreview = null;
  if (!state.selected || !state.moveRange || state.selected.hasMoved) return;
  if (state.moveRange.has(tileKey(state.cursor.x, state.cursor.y))) {
    state.pathPreview = reconstructPath(state.moveRange, state.cursor.x, state.cursor.y);
  }
}

// ---------- movement animation ----------

async function animateUnitAlongPath(unit, path) {
  for (let step = 1; step < path.length; step++) {
    const from = path[step - 1];
    const to = path[step];
    const startedAt = performance.now();
    const stepMs = shotMode ? 0 : 110;
    while (performance.now() - startedAt < stepMs) {
      const t = (performance.now() - startedAt) / stepMs;
      unit.drawX = from.x + (to.x - from.x) * t;
      unit.drawY = from.y + (to.y - from.y) * t;
      await sleep(16);
    }
    unit.drawX = to.x;
    unit.drawY = to.y;
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.drawX = unit.x;
  unit.drawY = unit.y;
}

async function moveSelectedUnitTo(x, y) {
  const unit = state.selected;
  const path = reconstructPath(state.moveRange, x, y);
  state.preMovePosition = { x: unit.x, y: unit.y };
  state.busy = true;
  state.pathPreview = null;
  sound.playMoveSound();
  await animateUnitAlongPath(unit, path);
  unit.hasMoved = true;
  state.busy = false;
  state.cursor = { x: unit.x, y: unit.y };
  refreshSelectionOverlays();
  logBattle(unit.icon + ' ' + unit.name + ' moves to ' +
    terrainAt(state.map, unit.x, unit.y).name + '. Attack, heal, or Wait.');
  refreshPanels();
}

// ---------- combat resolution ----------

function spawnFloater(x, y, text, color, fontSize, isStatic) {
  state.floaters.push({
    x, y, text, color, fontSize: fontSize || 30,
    bornAt: performance.now(), lifeMs: isStatic ? 600000 : 1500,
    static: Boolean(isStatic),
  });
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = state.random() * Math.PI * 2;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * (0.4 + state.random() * 0.8),
      vy: Math.sin(angle) * (0.4 + state.random() * 0.8),
      color, size: 3 + state.random() * 4,
      bornAt: performance.now(), lifeMs: 650,
    });
  }
}

async function lungeToward(attacker, target) {
  const dx = Math.sign(target.x - attacker.x) * 16;
  const dy = Math.sign(target.y - attacker.y) * 12;
  attacker.lungeX = dx;
  attacker.lungeY = dy;
  await sleep(170);
  attacker.lungeX = 0;
  attacker.lungeY = 0;
}

function applyDamage(target, amount) {
  target.hp = Math.max(0, target.hp - amount);
  target.flashUntil = performance.now() + 260;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    spawnParticles(target.x, target.y, target.side === 'enemy' ? '#b9a7ff' : '#ffd97a', 22);
    sound.playDeathSound();
    logBattle('💀 ' + target.name + ' (' + target.className + ') falls!');
  }
}

async function performAttack(attacker, defender) {
  const exchange = forecastExchange(
    state.map, state.units, attacker, attacker.x, attacker.y, defender);
  sound.playAttackSound();
  await lungeToward(attacker, defender);
  const result = resolveStrike(exchange.strike, state.random);
  if (result.hit) {
    applyDamage(defender, result.damage);
    spawnFloater(defender.x, defender.y,
      (result.crit ? 'CRIT −' : '−') + result.damage,
      result.crit ? '#ffe97a' : '#ffffff', result.crit ? 38 : 32);
    spawnParticles(defender.x, defender.y, '#ffb52e', 12);
    sound.playHitSound();
    logBattle(attacker.icon + ' ' + attacker.name + ' hits ' + defender.name +
      ' for ' + result.damage + (result.crit ? ' (CRITICAL!)' : '') + '.');
    if (attacker.drain && attacker.alive) {
      const drained = Math.min(attacker.maxHp - attacker.hp,
        Math.floor(result.damage / 2));
      if (drained > 0) {
        attacker.hp += drained;
        spawnFloater(attacker.x, attacker.y, '🦇 +' + drained, '#ff9ad5', 26);
        logBattle('🦇 ' + attacker.name + ' drains ' + drained + ' HP.');
      }
    }
  } else {
    spawnFloater(defender.x, defender.y, result.missReason, '#a7d8ff', 24);
    sound.playMissSound();
    logBattle(attacker.icon + ' ' + attacker.name + ' attacks ' + defender.name +
      ' — ' + result.missReason + '.');
  }
  if (attacker.splash && result.hit) {
    for (const victim of exchange.splashVictims) {
      applyDamage(victim, exchange.splashDamage);
      spawnFloater(victim.x, victim.y, '🔥 −' + exchange.splashDamage, '#ff9a3d', 26);
      logBattle('🔥 Splash burns ' + victim.name + ' for ' + exchange.splashDamage + '.');
    }
  }
  await sleep(420);
  if (defender.alive && exchange.counter) {
    sound.playAttackSound();
    await lungeToward(defender, attacker);
    const counterResult = resolveStrike(exchange.counter, state.random);
    if (counterResult.hit) {
      applyDamage(attacker, counterResult.damage);
      spawnFloater(attacker.x, attacker.y, '−' + counterResult.damage, '#ff8a8a', 30);
      spawnParticles(attacker.x, attacker.y, '#ff6b6b', 10);
      sound.playHitSound();
      logBattle('↩️ ' + defender.name + ' counterattacks ' + attacker.name +
        ' for ' + counterResult.damage + '.');
      if (defender.drain && defender.alive) {
        const drained = Math.min(defender.maxHp - defender.hp,
          Math.floor(counterResult.damage / 2));
        if (drained > 0) {
          defender.hp += drained;
          spawnFloater(defender.x, defender.y, '🦇 +' + drained, '#ff9ad5', 26);
          logBattle('🦇 ' + defender.name + ' drains ' + drained + ' HP.');
        }
      }
    } else {
      spawnFloater(attacker.x, attacker.y, counterResult.missReason, '#a7d8ff', 24);
      sound.playMissSound();
      logBattle('↩️ ' + defender.name + ' counterattacks — ' + counterResult.missReason + '.');
    }
    await sleep(420);
  }
}

async function performHeal(healer, ally) {
  const forecast = forecastHeal(healer, ally);
  ally.hp += forecast.amount;
  spawnFloater(ally.x, ally.y, '✚ +' + forecast.amount, '#2ee66b', 34);
  spawnParticles(ally.x, ally.y, '#2ee66b', 14);
  sound.playHealSound();
  logBattle('✚ ' + healer.name + ' heals ' + ally.name + ' for ' + forecast.amount + ' HP.');
  await sleep(420);
}

function finishUnitAction(unit) {
  unit.acted = true;
  unit.hasMoved = false;
  if (state.selected && state.selected.id === unit.id) deselectUnit();
  checkBattleEnd();
  refreshPanels();
}

function checkBattleEnd() {
  if (state.gameOver) return true;
  if (livingUnits('enemy').length === 0) {
    state.gameOver = true;
    sound.playVictoryFanfare();
    showVictoryOverlay();
    return true;
  }
  if (livingUnits('player').length === 0) {
    state.gameOver = true;
    sound.playDefeatSound();
    showDefeatOverlay();
    return true;
  }
  return false;
}

// ---------- forecast panel ----------

function openAttackForecast(attacker, defender) {
  const exchange = forecastExchange(
    state.map, state.units, attacker, attacker.x, attacker.y, defender);
  state.pendingAction = { kind: 'attack', attacker, target: defender, exchange };
  state.splashPreviewTiles = attacker.splash
    ? [{ x: defender.x, y: defender.y },
       ...exchange.splashVictims.map((victim) => ({ x: victim.x, y: victim.y }))]
    : null;
  refreshPanels();
}

function openHealForecast(healer, ally) {
  state.pendingAction = {
    kind: 'heal', attacker: healer, target: ally,
    heal: forecastHeal(healer, ally),
  };
  state.splashPreviewTiles = null;
  refreshPanels();
}

async function confirmPendingAction() {
  const pending = state.pendingAction;
  if (!pending || state.busy) return;
  state.pendingAction = null;
  state.splashPreviewTiles = null;
  state.busy = true;
  refreshPanels();
  if (pending.kind === 'attack') {
    await performAttack(pending.attacker, pending.target);
  } else {
    await performHeal(pending.attacker, pending.target);
  }
  state.busy = false;
  finishUnitAction(pending.attacker);
}

// ---------- enemy phase ----------

async function runEnemyPhase() {
  state.phase = 'enemy';
  deselectUnit();
  showPhaseBanner('ENEMY PHASE');
  logBattle('🌑 Enemy phase — the shades advance…');
  refreshPanels();
  await sleep(900);
  for (const enemy of sortEnemiesForPhase(state.units)) {
    if (!enemy.alive || state.gameOver) continue;
    state.activeUnitId = enemy.id;
    state.cursor = { x: enemy.x, y: enemy.y };
    refreshPanels();
    await sleep(320);
    const plan = chooseEnemyAction(state.map, state.units, enemy);
    if (plan.moveTo.x !== enemy.x || plan.moveTo.y !== enemy.y) {
      const range = computeMoveRange(state.map, state.units, enemy);
      const path = reconstructPath(range, plan.moveTo.x, plan.moveTo.y);
      if (path.length > 1) {
        sound.playMoveSound();
        await animateUnitAlongPath(enemy, path);
      }
    }
    if (plan.kind === 'attack' && plan.target && plan.target.alive) {
      await performAttack(enemy, plan.target);
    } else {
      logBattle(enemy.icon + ' ' + enemy.name + ' prowls closer…');
    }
    enemy.acted = true;
    refreshPanels();
    if (checkBattleEnd()) return;
    await sleep(260);
  }
  state.activeUnitId = null;
  startPlayerPhase();
}

function startPlayerPhase() {
  state.phase = 'player';
  state.turn += 1;
  for (const unit of livingUnits()) {
    unit.acted = false;
    unit.hasMoved = false;
  }
  for (const guard of livingUnits('player')) {
    const terrain = terrainAt(state.map, guard.x, guard.y);
    if (terrain.healsPerTurn > 0 && guard.hp < guard.maxHp) {
      const healed = Math.min(terrain.healsPerTurn, guard.maxHp - guard.hp);
      guard.hp += healed;
      spawnFloater(guard.x, guard.y, '🏰 +' + healed, '#2ee66b', 26);
      logBattle('🏰 ' + guard.name + ' recovers ' + healed + ' HP in the fort.');
    }
  }
  showPhaseBanner('PLAYER PHASE');
  logBattle('☀️ Player phase — turn ' + state.turn + '.');
  const readyGuard = livingUnits('player').find((unit) => !unit.acted);
  if (readyGuard) state.cursor = { x: readyGuard.x, y: readyGuard.y };
  refreshPanels();
}

async function endPlayerTurn() {
  if (state.phase !== 'player' || state.busy || state.gameOver) return;
  deselectUnit();
  await runEnemyPhase();
}

// ---------- input handling ----------

function onHoverTile(x, y) {
  if (state.cursor.x === x && state.cursor.y === y) return;
  state.cursor = { x, y };
  updatePathPreview();
  refreshPanels();
}

async function onConfirmTile(x, y) {
  sound.unlockAudioOnFirstGesture();
  if (state.busy || state.gameOver || state.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAtTile(state.units, x, y);
  const selected = state.selected;

  if (state.pendingAction) {
    if (clicked && clicked.id === state.pendingAction.target.id) {
      await confirmPendingAction();
    } else {
      state.pendingAction = null;
      state.splashPreviewTiles = null;
      refreshPanels();
    }
    return;
  }

  if (selected) {
    if (clicked && clicked.side === 'enemy' &&
        state.attackableTargets.some((target) => target.id === clicked.id)) {
      openAttackForecast(selected, clicked);
      return;
    }
    if (clicked && clicked.side === 'player' && isHealer(selected) &&
        state.healableAllies.some((ally) => ally.id === clicked.id)) {
      openHealForecast(selected, clicked);
      return;
    }
    if (clicked && clicked.id === selected.id) {
      if (selected.hasMoved) finishUnitAction(selected);
      return;
    }
    if (!selected.hasMoved && state.moveRange && state.moveRange.has(tileKey(x, y))) {
      await moveSelectedUnitTo(x, y);
      return;
    }
    if (clicked && clicked.side === 'player' && !clicked.acted && !selected.hasMoved) {
      selectUnit(clicked);
      return;
    }
    refreshPanels();
    return;
  }

  if (clicked && clicked.side === 'player' && !clicked.acted) {
    selectUnit(clicked);
  } else {
    refreshPanels();
  }
}

function onCancel() {
  if (state.busy || state.phase !== 'player') return;
  if (state.pendingAction) {
    state.pendingAction = null;
    state.splashPreviewTiles = null;
    refreshPanels();
    return;
  }
  const selected = state.selected;
  if (selected && selected.hasMoved && state.preMovePosition) {
    selected.x = state.preMovePosition.x;
    selected.y = state.preMovePosition.y;
    selected.drawX = selected.x;
    selected.drawY = selected.y;
    selected.hasMoved = false;
    state.preMovePosition = null;
    state.cursor = { x: selected.x, y: selected.y };
    refreshSelectionOverlays();
    logBattle('↩️ ' + selected.name + ' steps back. Choose again.');
    refreshPanels();
    return;
  }
  deselectUnit();
}

function onCycleUnit() {
  if (state.phase !== 'player' || state.busy) return;
  const ready = livingUnits('player').filter((unit) => !unit.acted);
  if (ready.length === 0) return;
  const currentIndex = state.selected
    ? ready.findIndex((unit) => unit.id === state.selected.id) : -1;
  const next = ready[(currentIndex + 1) % ready.length];
  state.cursor = { x: next.x, y: next.y };
  selectUnit(next);
}

// ---------- panels & overlays ----------

function refreshPanels() {
  els.phaseBanner.textContent = state.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
  els.phaseBanner.classList.toggle('enemy', state.phase === 'enemy');
  els.turnCounter.textContent = 'Turn ' + state.turn + ' · Shades left: ' +
    livingUnits('enemy').length;
  renderTurnOrderChips();
  renderUnitPanel();
  renderForecastPanel();
  renderTerrainPanel();
  const selected = state.selected;
  els.waitButton.classList.toggle('hidden', !(selected && selected.hasMoved));
  els.endTurnButton.disabled = state.phase !== 'player' || state.busy || state.gameOver;
}

function renderTurnOrderChips() {
  const ordered = [...livingUnits('player'), ...livingUnits('enemy'),
    ...state.units.filter((unit) => !unit.alive)];
  els.turnOrder.innerHTML = ordered.map((unit) => {
    const classes = ['turn-chip', unit.side];
    if (!unit.alive) classes.push('dead');
    else if (unit.acted) classes.push('acted');
    if ((state.selected && state.selected.id === unit.id) ||
        state.activeUnitId === unit.id) classes.push('active');
    return '<div class="' + classes.join(' ') + '">' +
      '<span class="chip-icon">' + unit.icon + '</span>' +
      '<span>' + unit.name + '</span>' +
      '<span>' + (unit.alive ? 'HP ' + unit.hp : '✝') + '</span></div>';
  }).join('');
}

function renderUnitPanel() {
  const hovered = unitAtTile(state.units, state.cursor.x, state.cursor.y);
  const unit = state.selected || hovered;
  if (!unit) {
    els.unitPanel.innerHTML =
      '<div class="panel-heading">BEACON GUARD</div>' +
      '<div class="unit-name">Select a guard</div>' +
      '<div class="unit-class">Blue tiles = move · Red tiles = attack reach</div>' +
      '<p style="font-size:15px;line-height:1.45">Click a guard (or press Tab), move on ' +
      'blue, then click a ringed enemy to see the damage forecast before you commit.</p>';
    return;
  }
  const terrain = terrainAt(state.map, unit.x, unit.y);
  const hpFraction = Math.max(0, unit.hp / unit.maxHp * 100);
  els.unitPanel.innerHTML =
    '<div class="panel-heading">' +
      (unit.side === 'player' ? '🛡️ BEACON GUARD' : '🌑 SHADE') +
      (unit.acted ? ' · ✓ ACTED' : '') + '</div>' +
    '<div class="unit-name">' + unit.icon + ' ' + unit.name + '</div>' +
    '<div class="unit-class">' + unit.className + ' · on ' + terrain.icon + ' ' +
      terrain.name + '</div>' +
    '<div class="hp-bar-outer"><div class="hp-bar-inner' +
      (hpFraction <= 35 ? ' low' : '') + '" style="width:' + hpFraction + '%"></div>' +
      '<div class="hp-bar-text">HP ' + unit.hp + ' / ' + unit.maxHp + '</div></div>' +
    '<div class="stat-grid">' +
      statCell(unit.attack, '⚔️ ATK') +
      statCell(unit.defense, '🛡️ DEF') +
      statCell(unit.move, '👢 MOVE') +
      statCell(rangeLabel(unit), '🎯 RANGE') +
    '</div>' +
    '<p style="font-size:14.5px;margin-top:8px;color:#d7e2ff">' + unit.blurb + '</p>';
}

function statCell(value, label) {
  return '<div class="stat-cell"><div class="stat-value">' + value +
    '</div><div class="stat-label">' + label + '</div></div>';
}

function renderForecastPanel() {
  const pending = state.pendingAction;
  if (!pending) {
    els.forecastPanel.classList.add('hidden');
    els.forecastPanel.innerHTML = '';
    return;
  }
  els.forecastPanel.classList.remove('hidden');
  if (pending.kind === 'heal') {
    els.forecastPanel.innerHTML =
      '<div class="forecast-title">✚ HEAL FORECAST</div>' +
      '<div class="forecast-vs">' + pending.attacker.icon + ' ' + pending.attacker.name +
        ' → ' + pending.target.icon + ' ' + pending.target.name + '</div>' +
      forecastRow('Healing', '+' + pending.heal.amount + ' HP') +
      forecastRow('Resulting HP', pending.heal.resultingHp + ' / ' + pending.target.maxHp) +
      forecastButtons('✚ Heal now');
    bindForecastButtons();
    return;
  }
  const { strike, counter, splashVictims, splashDamage, lethal,
    counterOnlyIfSurvives } = pending.exchange;
  let html =
    '<div class="forecast-title">⚔️ DAMAGE FORECAST</div>' +
    '<div class="forecast-vs">' + pending.attacker.icon + ' ' + pending.attacker.name +
      ' → ' + pending.target.icon + ' ' + pending.target.name +
      ' (HP ' + pending.target.hp + ')</div>' +
    forecastRow('Damage', strike.damage + (lethal ? ' ☠️ LETHAL' : '')) +
    forecastRow('Hit chance', strike.hitChance + '%') +
    forecastRow('Crit chance', strike.critChance + '% → ' + strike.critDamage + ' dmg');
  if (splashVictims.length > 0) {
    html += forecastRow('🔥 Splash',
      splashDamage + ' to ' + splashVictims.map((victim) => victim.name).join(', '));
  }
  if (counter) {
    html += forecastRow('↩️ Counterattack',
      counter.damage + ' dmg · ' + counter.hitChance + '% hit' +
      (counterOnlyIfSurvives
        ? ' (only if it survives — a miss or non-lethal hit still draws it)'
        : ''));
  } else {
    html += forecastRow('↩️ Counterattack', 'none — out of range');
  }
  if (strike.coverNote) html += '<div class="forecast-note">🌲 ' + strike.coverNote + '</div>';
  html += forecastButtons('⚔️ Attack!');
  els.forecastPanel.innerHTML = html;
  bindForecastButtons();
}

function forecastRow(label, value) {
  return '<div class="forecast-row"><span>' + label + '</span><b>' + value + '</b></div>';
}

function forecastButtons(confirmLabel) {
  return '<div class="forecast-buttons">' +
    '<button id="btn-confirm-action" class="action-btn primary">' + confirmLabel + '</button>' +
    '<button id="btn-cancel-action" class="action-btn">Cancel</button></div>';
}

function bindForecastButtons() {
  document.getElementById('btn-confirm-action')
    .addEventListener('click', () => confirmPendingAction());
  document.getElementById('btn-cancel-action')
    .addEventListener('click', () => onCancel());
}

function renderTerrainPanel() {
  const terrain = terrainAt(state.map, state.cursor.x, state.cursor.y);
  els.terrainPanel.innerHTML =
    '<div class="panel-heading">TERRAIN</div>' +
    '<div class="terrain-name">' + terrain.icon + ' ' + terrain.name + '</div>' +
    '<div class="terrain-desc">' + terrain.description + '</div>';
}

function hideOverlay() {
  els.overlay.classList.add('hidden');
  els.overlay.innerHTML = '';
  els.overlay.style.alignItems = '';
  els.overlay.style.justifyContent = '';
  els.overlay.style.padding = '';
}

function showOverlayCard(html) {
  els.overlay.innerHTML = '<div class="overlay-card">' + html + '</div>';
  els.overlay.classList.remove('hidden');
}

function showTutorialOverlay(compact) {
  if (compact) {
    els.overlay.style.alignItems = 'flex-end';
    els.overlay.style.justifyContent = 'flex-start';
    els.overlay.style.padding = '18px';
  }
  showOverlayCard(
    '<h2>🏮 How to play Lanternfall</h2>' +
    '<p>Five Beacon Guards. One lighthouse. A tide of shades.</p>' +
    '<ul>' +
    '<li>🖱 <b>Click a guard</b> → blue tiles show movement, red tiles attack reach.</li>' +
    '<li>🎯 Click a <b>ringed enemy</b> to see the <b>damage forecast</b> (hit %, crit, counter) before committing.</li>' +
    '<li>🌲 <b>Forest</b> = cover, ⛰️ <b>hill</b> = +ATK &amp; archer range, 🏰 <b>fort</b> = heal + defence, 🌊 water blocks.</li>' +
    '<li>🔥 Mage fireballs <b>splash</b> neighbours; ✚ Mira heals; 🏹 archers cannot counter up close.</li>' +
    '<li>⌨ Arrows/WASD + Enter, Tab cycles guards, <b>E</b> ends the turn.</li>' +
    '</ul>' +
    '<button class="overlay-btn" id="btn-close-tutorial">▶ Defend the light!</button>');
  if (compact) {
    const card = els.overlay.querySelector('.overlay-card');
    card.style.maxWidth = '470px';
    card.style.padding = '16px 20px';
    card.style.textAlign = 'left';
  }
  document.getElementById('btn-close-tutorial')
    .addEventListener('click', () => { sound.unlockAudioOnFirstGesture(); hideOverlay(); });
}

function showVictoryOverlay() {
  const isFinalMap = state.mapIndex >= CAMPAIGN_MAPS.length - 1;
  showOverlayCard(
    '<h1>🏆 VICTORY!</h1>' +
    '<p>' + (isFinalMap
      ? 'The Drowned King sinks. Dawn breaks over a lit lighthouse — the long night is over!'
      : state.map.name + ' is clear. The lantern burns brighter…') + '</p>' +
    '<p style="margin-top:8px">Cleared in <b>' + state.turn + ' turns</b> · Guards standing: <b>' +
      livingUnits('player').length + ' / 5</b></p>' +
    (isFinalMap
      ? '<button class="overlay-btn" id="btn-next-map">↻ Play the campaign again</button>'
      : '<button class="overlay-btn" id="btn-next-map">▶ Next map: ' +
        CAMPAIGN_MAPS[state.mapIndex + 1].name + '</button>'));
  document.getElementById('btn-next-map').addEventListener('click', () => {
    loadMap(isFinalMap ? 0 : state.mapIndex + 1, false);
  });
}

function showDefeatOverlay() {
  showOverlayCard(
    '<h1>🌑 THE LIGHT FALLS…</h1>' +
    '<p>Every guard has fallen on ' + state.map.name +
    '. The shades take the lighthouse — this time.</p>' +
    '<button class="overlay-btn" id="btn-retry-map">↻ Retry this map</button>');
  document.getElementById('btn-retry-map')
    .addEventListener('click', () => loadMap(state.mapIndex, false));
}

// ---------- deterministic screenshot staging (?shot=1..4) ----------

function stageUnit(name, x, y, hp) {
  const unit = state.units.find((candidate) => candidate.name === name);
  unit.x = x;
  unit.y = y;
  unit.drawX = x;
  unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function stageShotOneCover() {
  // Mid-battle on the causeway: mage selected, forecast open on the brute.
  loadMap(1, false);
  state.turn = 4;
  stageUnit('Bram', 4, 4, 19);
  stageUnit('Sylvi', 3, 3, 18);
  const pell = stageUnit('Pell', 3, 6, 14);
  pell.acted = true;
  const odessa = stageUnit('Odessa', 6, 5, 16);
  stageUnit('Mira', 4, 3, 15);
  const brute = state.units.find((unit) => unit.classKey === 'brute');
  brute.x = 8; brute.y = 5; brute.drawX = 8; brute.drawY = 5; brute.hp = 21;
  const shades = state.units.filter((unit) => unit.classKey === 'shade');
  shades[0].x = 8; shades[0].y = 4; shades[0].drawX = 8; shades[0].drawY = 4; shades[0].hp = 11;
  shades[1].x = 9; shades[1].y = 6; shades[1].drawX = 9; shades[1].drawY = 6;
  shades[2].x = 7; shades[2].y = 3; shades[2].drawX = 7; shades[2].drawY = 3; shades[2].hp = 9;
  const spitters = state.units.filter((unit) => unit.classKey === 'spitter');
  spitters[0].x = 10; spitters[0].y = 2; spitters[0].drawX = 10; spitters[0].drawY = 2;
  spitters[1].x = 10; spitters[1].y = 6; spitters[1].drawX = 10; spitters[1].drawY = 6; spitters[1].hp = 8;
  logBattle('🏹 Sylvi snipes Shade for 7 from the causeway.');
  logBattle('👹 Brute smashes Bram for 5 — the fort holds!');
  selectUnit(odessa);
  state.cursor = { x: brute.x, y: brute.y };
  openAttackForecast(odessa, brute);
  updatePathPreview();
  refreshPanels();
}

function stageShotTwoOpening() {
  loadMap(0, false);
  const bram = state.units.find((unit) => unit.name === 'Bram');
  selectUnit(bram);
  state.cursor = { x: 4, y: 4 };
  updatePathPreview();
  showTutorialOverlay(true);
  refreshPanels();
}

function stageShotThreeBossFight() {
  loadMap(2, false);
  state.turn = 6;
  stageUnit('Bram', 4, 5, 12);
  stageUnit('Sylvi', 3, 6, 18);
  const pell = stageUnit('Pell', 8, 5, 20);
  pell.acted = true;
  const odessa = stageUnit('Odessa', 5, 4, 13);
  stageUnit('Mira', 4, 6, 18);
  const boss = state.units.find((unit) => unit.classKey === 'boss');
  boss.hp = 31;
  const shades = state.units.filter((unit) => unit.classKey === 'shade');
  shades[0].x = 4; shades[0].y = 2; shades[0].drawX = 4; shades[0].drawY = 2; shades[0].hp = 10;
  shades[1].x = 6; shades[1].y = 2; shades[1].drawX = 6; shades[1].drawY = 2;
  const brutes = state.units.filter((unit) => unit.classKey === 'brute');
  brutes[0].hp = 24;
  brutes[1].x = 7; brutes[1].y = 4; brutes[1].drawX = 7; brutes[1].drawY = 4; brutes[1].hp = 18;
  selectUnit(odessa);
  state.cursor = { x: boss.x, y: boss.y };
  openAttackForecast(odessa, boss);
  spawnFloater(4, 5, '−9', '#ff8a8a', 34, true);
  spawnFloater(3, 3, 'MISS — Pine Forest cover: −20% hit', '#a7d8ff', 23, true);
  spawnFloater(4, 6, '✚ +12', '#2ee66b', 32, true);
  logBattle('👑 The Drowned King splashes Bram and Odessa!');
  logBattle('✚ Mira heals Bram for 12 HP.');
  refreshPanels();
}

function stageShotFourVictory() {
  loadMap(2, false);
  state.turn = 9;
  stageUnit('Bram', 5, 4, 14);
  stageUnit('Sylvi', 3, 5, 18);
  stageUnit('Pell', 7, 4, 11);
  stageUnit('Odessa', 6, 5, 9);
  stageUnit('Mira', 5, 6, 16);
  for (const enemy of livingUnits('enemy')) {
    enemy.alive = false;
    enemy.hp = 0;
  }
  state.gameOver = true;
  logBattle('💀 The Drowned King falls!');
  logBattle('🏆 The lighthouse blazes back to life!');
  refreshPanels();
  showVictoryOverlay();
}

// ---------- boot & render loop ----------

els.endTurnButton.addEventListener('click', () => {
  sound.unlockAudioOnFirstGesture();
  endPlayerTurn();
});
els.waitButton.addEventListener('click', () => {
  if (state.selected && state.selected.hasMoved) finishUnitAction(state.selected);
});
document.getElementById('btn-restart')
  .addEventListener('click', () => loadMap(state.mapIndex, false));
document.getElementById('btn-help')
  .addEventListener('click', () => showTutorialOverlay(false));
const muteButton = document.getElementById('btn-mute');
muteButton.addEventListener('click', () => {
  sound.setMuted(!sound.isMuted());
  muteButton.textContent = sound.isMuted() ? '🔇 Sound off' : '🔊 Sound on';
});

bindBoardInput(canvas, {
  onHoverTile,
  onConfirmTile: (x, y) => { onConfirmTile(x, y); },
  onCancel,
  onMoveCursor: (dx, dy) => {
    const x = Math.max(0, Math.min(BOARD_WIDTH - 1, state.cursor.x + dx));
    const y = Math.max(0, Math.min(BOARD_HEIGHT - 1, state.cursor.y + dy));
    onHoverTile(x, y);
  },
  onConfirmCursor: () => { onConfirmTile(state.cursor.x, state.cursor.y); },
  onCycleUnit,
  onEndTurn: () => { endPlayerTurn(); },
});

if (shotMode === 1) stageShotOneCover();
else if (shotMode === 2) stageShotTwoOpening();
else if (shotMode === 3) stageShotThreeBossFight();
else if (shotMode === 4) stageShotFourVictory();
else loadMap(0, true);

function renderFrame(nowMs) {
  state.floaters = state.floaters.filter(
    (floater) => floater.static || nowMs - floater.bornAt <= floater.lifeMs);
  state.particles = state.particles.filter(
    (particle) => nowMs - particle.bornAt <= particle.lifeMs);
  drawBoard(ctx, state, shotMode ? 1200 : nowMs);
  requestAnimationFrame(renderFrame);
}
requestAnimationFrame(renderFrame);
