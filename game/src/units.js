// Unit class definitions for Lanternfall: five Beacon Guard classes,
// four shade types, and the boss. Each class has a distinct silhouette,
// colour and icon so the board stays readable in a shrunk screenshot.

export const PLAYER_CLASSES = {
  knight: {
    className: 'Lantern Knight', icon: '⚔️', silhouette: 'sword-and-shield',
    maxHp: 26, attack: 9, defense: 5, move: 4, minRange: 1, maxRange: 1,
    hit: 92, crit: 10, color: '#3f8cff', trim: '#ffd97a',
    blurb: 'Front-line sword. Tanky, hits hard up close.',
  },
  archer: {
    className: 'Sky Archer', icon: '🏹', silhouette: 'bow',
    maxHp: 18, attack: 8, defense: 2, move: 4, minRange: 2, maxRange: 3,
    hit: 88, crit: 18, color: '#37c978', trim: '#eaffea',
    blurb: 'Shoots from 2–3 tiles. Cannot counter up close.',
  },
  cavalry: {
    className: 'Dawn Rider', icon: '🐴', silhouette: 'horse-and-lance',
    maxHp: 22, attack: 8, defense: 3, move: 7, minRange: 1, maxRange: 1,
    hit: 90, crit: 14, color: '#ff9a3d', trim: '#5a2d00',
    blurb: 'Huge move range. Flanks and finishes stragglers.',
  },
  mage: {
    className: 'Ember Mage', icon: '🔥', silhouette: 'pointed-hat-and-staff',
    maxHp: 16, attack: 10, defense: 1, move: 4, minRange: 1, maxRange: 2,
    hit: 85, crit: 12, color: '#b45cff', trim: '#ffe1ff', splash: true,
    blurb: 'Fireball splashes half damage to neighbours.',
  },
  healer: {
    className: 'Beacon Healer', icon: '✚', silhouette: 'cross-staff',
    maxHp: 18, attack: 5, defense: 2, move: 5, minRange: 1, maxRange: 2,
    hit: 95, crit: 0, color: '#fff3f3', trim: '#e83e6b', healPower: 12,
    blurb: 'Restores 12 HP to an ally within 2 tiles.',
  },
};

export const ENEMY_CLASSES = {
  shade: {
    className: 'Gloom Shade', icon: '👻', silhouette: 'wisp',
    maxHp: 16, attack: 7, defense: 2, move: 4, minRange: 1, maxRange: 1,
    hit: 86, crit: 8, color: '#4a3a6b', trim: '#b9a7ff',
    blurb: 'Basic shadow wisp. Hunts the nearest guard.',
  },
  brute: {
    className: 'Umbral Brute', icon: '👹', silhouette: 'horned-bulk',
    maxHp: 32, attack: 11, defense: 4, move: 3, minRange: 1, maxRange: 1,
    hit: 82, crit: 10, color: '#6b2436', trim: '#ffb3b3',
    blurb: 'Slow wall of muscle. Kite it or burn it down.',
  },
  spitter: {
    className: 'Void Spitter', icon: '🦑', silhouette: 'tentacled',
    maxHp: 15, attack: 8, defense: 1, move: 4, minRange: 2, maxRange: 3,
    hit: 84, crit: 12, color: '#1f6b6b', trim: '#a7fff2',
    blurb: 'Spits void from 2–3 tiles. Rush it up close.',
  },
  stalker: {
    className: 'Dusk Stalker', icon: '🦇', silhouette: 'wisp',
    maxHp: 14, attack: 8, defense: 1, move: 6, minRange: 1, maxRange: 1,
    hit: 90, crit: 25, color: '#5b1f4d', trim: '#ff9ad5', drain: true,
    blurb: 'Fast flanker. Drains half the damage it deals as HP.',
  },
  boss: {
    className: 'The Drowned King', icon: '👑', silhouette: 'crowned-giant',
    maxHp: 46, attack: 13, defense: 6, move: 4, minRange: 1, maxRange: 2,
    hit: 88, crit: 15, color: '#241433', trim: '#ffd700', splash: true,
    blurb: 'Boss of the sunken lighthouse. Splashing crownfire.',
  },
};

let nextUnitId = 1;

export function createUnit(side, classKey, displayName, gridX, gridY) {
  const template = side === 'player' ? PLAYER_CLASSES[classKey] : ENEMY_CLASSES[classKey];
  return {
    id: nextUnitId++,
    side,
    classKey,
    name: displayName,
    className: template.className,
    icon: template.icon,
    silhouette: template.silhouette,
    color: template.color,
    trim: template.trim,
    blurb: template.blurb,
    x: gridX,
    y: gridY,
    drawX: gridX,
    drawY: gridY,
    hp: template.maxHp,
    maxHp: template.maxHp,
    attack: template.attack,
    defense: template.defense,
    move: template.move,
    minRange: template.minRange,
    maxRange: template.maxRange,
    hit: template.hit,
    crit: template.crit,
    splash: Boolean(template.splash),
    drain: Boolean(template.drain),
    healPower: template.healPower || 0,
    acted: false,
    hasMoved: false,
    alive: true,
    lungeX: 0,
    lungeY: 0,
    flashUntil: 0,
  };
}

export function rangeLabel(unit) {
  return unit.minRange === unit.maxRange
    ? String(unit.maxRange)
    : unit.minRange + '–' + unit.maxRange;
}

export function isHealer(unit) {
  return unit.healPower > 0;
}
