// data.js — the island, its terrain, and every fighter who stands on it.
// Pure data: no rules live here, so the map and rosters can be retuned freely.

export const BOARD_W = 12;
export const BOARD_H = 9;
export const TILE = 64;

// Terrain codes used by the map rows below.
//   .  meadow      F  pinewood     H  hilltop
//   ~  channel     S  tide shrine  =  causeway road
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, defence: 0, cover: 0 },
  '=': { name: 'Causeway', cost: 1, defence: 0, cover: 0 },
  F: { name: 'Pinewood', cost: 2, defence: 2, cover: 25 },
  H: { name: 'Hilltop', cost: 2, defence: 1, cover: 10 },
  S: { name: 'Tide shrine', cost: 1, defence: 1, cover: 0, heals: 4 },
  '~': { name: 'Channel water', cost: Infinity, defence: 0, cover: 0 },
};

// The lighthouse isle at low tide. Your bannerfolk land on the west shore;
// the Ashen Company holds the east. A channel cuts the middle, crossed by
// two causeways, so the fight funnels through pinewood and hilltops.
export const MAP_ROWS = [
  '..F...~~..F.',
  '.F..H.~~.H..',
  '....F.==..F.',
  '.H...F~~....',
  '..F.S.==.F.H',
  '....F.~~....',
  '.F..H.~~.H..',
  '..F...~~..F.',
  '....F.~~.S..',
];

// Unit classes. range is [nearest, farthest] in Manhattan tiles; a class
// with heals set can mend an ally instead of striking.
export const CLASSES = {
  warden: {
    title: 'Spear Warden', glyph: '♟', hp: 30, atk: 11, def: 5,
    move: 4, range: [1, 1], speed: 6, crit: 10,
    ability: 'Brace: +3 defence against the first blow after waiting or holding still.',
    palette: { cloth: '#2e7d6b', trim: '#e8b64c', skin: '#e8b98a' },
  },
  longbow: {
    title: 'Longbow Scout', glyph: '➶', hp: 21, atk: 10, def: 2,
    move: 5, range: [2, 3], speed: 9, crit: 20,
    ability: 'High ground: from a hilltop, +1 range and +2 power.',
    palette: { cloth: '#4a7d3a', trim: '#d9c27a', skin: '#c98d5f' },
  },
  tidecaller: {
    title: 'Tidecaller', glyph: '✦', hp: 20, atk: 9, def: 2,
    move: 4, range: [1, 2], speed: 7, crit: 10, heals: 12,
    ability: 'Mending tide: heal an ally for 12 HP instead of attacking.',
    palette: { cloth: '#2a6d9e', trim: '#bfe9ff', skin: '#8a5a3b' },
  },
  rider: {
    title: 'Dune Rider', glyph: '♞', hp: 26, atk: 12, def: 3,
    move: 7, range: [1, 1], speed: 11, crit: 15,
    ability: 'Charge: +4 power after moving at least 3 tiles this turn.',
    palette: { cloth: '#a86a2e', trim: '#f3d9a4', skin: '#e8b98a' },
  },
  stonehand: {
    title: 'Stonehand', glyph: '⚒', hp: 38, atk: 13, def: 6,
    move: 3, range: [1, 1], speed: 4, crit: 5,
    ability: 'Sunder: strikes ignore 3 points of the target’s defence.',
    palette: { cloth: '#5d5a6e', trim: '#cfc9e8', skin: '#a06a42' },
  },
  raider: {
    title: 'Ash Raider', glyph: '†', hp: 24, atk: 10, def: 3,
    move: 5, range: [1, 1], speed: 8, crit: 10,
    ability: 'A sellsword of the Ashen Company. Quick feet, quicker knife.',
    palette: { cloth: '#7d2e2e', trim: '#2b2b33', skin: '#c98d5f' },
  },
  crossbow: {
    title: 'Crossbow Brigand', glyph: '✛', hp: 19, atk: 11, def: 1,
    move: 4, range: [2, 3], speed: 6, crit: 15,
    ability: 'High ground: from a hilltop, +1 range and +2 power.',
    palette: { cloth: '#6e3a2e', trim: '#e0c9a4', skin: '#e8b98a' },
  },
  hexer: {
    title: 'Cinder Hexer', glyph: '☄', hp: 18, atk: 11, def: 1,
    move: 4, range: [1, 2], speed: 7, crit: 10,
    ability: 'Cinder hex: ignores terrain cover — pinewood will not hide you.',
    palette: { cloth: '#4a2e5d', trim: '#e07a4f', skin: '#8a5a3b' },
  },
  warhound: {
    title: 'Warhound', glyph: '🐾', hp: 17, atk: 9, def: 1,
    move: 7, range: [1, 1], speed: 12, crit: 20,
    ability: 'Harrier: blisteringly fast, and first in almost every round.',
    palette: { cloth: '#6e5a44', trim: '#33261a', skin: '#8a6a4a' },
  },
  captain: {
    title: 'Ashen Captain', glyph: '♜', hp: 36, atk: 14, def: 5,
    move: 4, range: [1, 1], speed: 8, crit: 15,
    ability: 'Rout the Captain and her company breaks with her.',
    palette: { cloth: '#8c1f28', trim: '#e8b64c', skin: '#e8b98a' },
  },
};

// Starting rosters: [class, name, x, y].
export const PLAYER_ROSTER = [
  ['rider', 'Sef', 1, 4],
  ['longbow', 'Wren', 0, 2],
  ['warden', 'Maro', 1, 3],
  ['tidecaller', 'Ila', 0, 5],
  ['stonehand', 'Bram', 1, 6],
  ['warden', 'Tova', 2, 4],
];

export const ENEMY_ROSTER = [
  ['warhound', 'Gnash', 9, 4],
  ['raider', 'Pell', 10, 2],
  ['crossbow', 'Sable', 11, 3],
  ['hexer', 'Morvain', 11, 5],
  ['raider', 'Kett', 10, 6],
  ['captain', 'Captain Vess', 10, 4],
  ['warhound', 'Rook', 9, 6],
];

export const DIFFICULTIES = {
  story: { label: 'Story', enemyHp: -4, enemyAtk: -2, blurb: 'A gentler tide. Learn the ropes.' },
  standard: { label: 'Standard', enemyHp: 0, enemyAtk: 0, blurb: 'The battle as the banner intended.' },
  hard: { label: 'Hard', enemyHp: 5, enemyAtk: 2, blurb: 'The Ashen Company came prepared.' },
};

export const ROUND_LIMIT = 14;

export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return TERRAIN[MAP_ROWS[y][x]];
}

export function terrainCodeAt(x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return MAP_ROWS[y][x];
}
