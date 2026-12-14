// Terrain table and the three campaign maps of Lanternfall.
// Map rows use one character per tile:
//   . plain   F forest   H hill   ~ water   + fort   L lighthouse rock

export const BOARD_WIDTH = 12;
export const BOARD_HEIGHT = 9;

export const TERRAIN = {
  '.': {
    key: 'plain', name: 'Meadow', icon: '🌿', moveCost: 1,
    defenseBonus: 0, evasionBonus: 0, attackBonus: 0, healsPerTurn: 0,
    description: 'Open ground. No bonuses — easy to hit here.',
  },
  'F': {
    key: 'forest', name: 'Pine Forest', icon: '🌲', moveCost: 2,
    defenseBonus: 2, evasionBonus: 20, attackBonus: 0, healsPerTurn: 0,
    description: 'Cover: +2 DEF and enemies suffer −20% hit. Move cost 2.',
  },
  'H': {
    key: 'hill', name: 'High Hill', icon: '⛰️', moveCost: 2,
    defenseBonus: 1, evasionBonus: 10, attackBonus: 2, healsPerTurn: 0,
    description: 'High ground: +2 ATK, +1 DEF, archers +1 range. Move cost 2.',
  },
  '~': {
    key: 'water', name: 'Deep Water', icon: '🌊', moveCost: Infinity,
    defenseBonus: 0, evasionBonus: 0, attackBonus: 0, healsPerTurn: 0,
    description: 'Impassable. Nobody can stand or cross here.',
  },
  '+': {
    key: 'fort', name: 'Lantern Fort', icon: '🏰', moveCost: 1,
    defenseBonus: 3, evasionBonus: 15, attackBonus: 0, healsPerTurn: 5,
    description: 'Fortified: +3 DEF, −15% enemy hit, heals 5 HP each turn.',
  },
  'L': {
    key: 'rock', name: 'Lighthouse Rock', icon: '🗼', moveCost: Infinity,
    defenseBonus: 0, evasionBonus: 0, attackBonus: 0, healsPerTurn: 0,
    description: 'Solid rock. Blocks movement completely.',
  },
};

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_WIDTH || y >= BOARD_HEIGHT) return TERRAIN['~'];
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}

export const CAMPAIGN_MAPS = [
  {
    id: 1,
    name: 'Ember Shore',
    objective: 'Defeat every shade on the map.',
    intro: 'Shades crawl from the surf toward the lighthouse. Hold the shore!',
    rows: [
      '....FF......',
      '..F....~~...',
      '....H.~~.F..',
      '.F......F...',
      '....++......',
      '..F....H..F.',
      '.....~~.....',
      '.H...~~..F..',
      '....F.......',
    ],
    playerSpawns: [
      ['knight', 'Bram', 1, 4],
      ['archer', 'Sylvi', 0, 2],
      ['cavalry', 'Pell', 1, 7],
      ['mage', 'Odessa', 0, 5],
      ['healer', 'Mira', 0, 4],
    ],
    enemySpawns: [
      ['shade', 'Shade', 9, 2],
      ['shade', 'Shade', 10, 4],
      ['stalker', 'Stalker', 9, 6],
      ['spitter', 'Spitter', 11, 3],
      ['brute', 'Brute', 10, 7],
    ],
  },
  {
    id: 2,
    name: 'The Sunken Causeway',
    objective: 'Cross the causeway and defeat every shade.',
    intro: 'One narrow causeway over black water. Forest and fort are your friends.',
    rows: [
      '~~~..FF..~~~',
      '~~...FF...~~',
      '~..H....H..~',
      '....~~......',
      '.F..++..F...',
      '....~~..H...',
      '~..F....F..~',
      '~~...HH...~~',
      '~~~..FF..~~~',
    ],
    playerSpawns: [
      ['knight', 'Bram', 2, 4],
      ['archer', 'Sylvi', 1, 3],
      ['cavalry', 'Pell', 2, 6],
      ['mage', 'Odessa', 1, 5],
      ['healer', 'Mira', 1, 4],
    ],
    enemySpawns: [
      ['shade', 'Shade', 8, 3],
      ['shade', 'Shade', 9, 5],
      ['brute', 'Brute', 8, 4],
      ['spitter', 'Spitter', 10, 2],
      ['spitter', 'Spitter', 10, 6],
      ['stalker', 'Stalker', 7, 6],
    ],
  },
  {
    id: 3,
    name: 'Throne of the Drowned King',
    objective: 'Defeat The Drowned King and his court!',
    intro: 'The King rises beneath the lighthouse. End the long night.',
    rows: [
      'FF...LL...FF',
      '.F...LL...F.',
      '....H..H....',
      '..F......F..',
      '.~~..++..~~.',
      '..F......F..',
      '....H..H....',
      '.F........F.',
      'FF...++...FF',
    ],
    playerSpawns: [
      ['knight', 'Bram', 5, 7],
      ['archer', 'Sylvi', 3, 8],
      ['cavalry', 'Pell', 8, 7],
      ['mage', 'Odessa', 6, 8],
      ['healer', 'Mira', 5, 8],
    ],
    enemySpawns: [
      ['boss', 'Drowned King', 5, 2],
      ['brute', 'Brute', 3, 3],
      ['brute', 'Brute', 8, 3],
      ['spitter', 'Spitter', 2, 1],
      ['spitter', 'Spitter', 9, 1],
      ['shade', 'Shade', 4, 4],
      ['shade', 'Shade', 7, 4],
      ['stalker', 'Stalker', 6, 5],
    ],
  },
];
