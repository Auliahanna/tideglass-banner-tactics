// rules.js — movement ranges, combat maths and the seeded dice.
// Everything here is a pure function of the board, so the preview the player
// reads is computed by exactly the code that resolves the blow.

import { BOARD_W, BOARD_H, CLASSES, PLAYER_ROSTER, ENEMY_ROSTER, terrainAt, terrainCodeAt } from './data.js';

export function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;
export function makeUnit(side, cls, name, x, y, difficulty) {
  const base = CLASSES[cls];
  const hpBonus = side === 'enemy' ? difficulty.enemyHp : 0;
  const atkBonus = side === 'enemy' ? difficulty.enemyAtk : 0;
  return {
    id: nextId++, side, cls, name, x, y,
    title: base.title, glyph: base.glyph,
    maxHp: Math.max(8, base.hp + hpBonus), hp: Math.max(8, base.hp + hpBonus),
    atk: base.atk + atkBonus, def: base.def,
    move: base.move, range: [...base.range], speed: base.speed, crit: base.crit,
    heals: base.heals || 0, ability: base.ability, palette: base.palette,
    braced: false, alive: true,
  };
}

export function buildArmies(difficulty) {
  nextId = 1;
  const units = [];
  for (const [cls, name, x, y] of PLAYER_ROSTER) units.push(makeUnit('player', cls, name, x, y, difficulty));
  for (const [cls, name, x, y] of ENEMY_ROSTER) units.push(makeUnit('enemy', cls, name, x, y, difficulty));
  return units;
}

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies may be passed through but not stopped
// on; enemies block the way entirely; water is never entered.
// Returns a Map of "x,y" -> { cost, path } for every tile the unit can end on.
export function reachableTiles(units, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terrain = terrainAt(nx, ny);
      if (!terrain || terrain.cost === Infinity) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.cost;
      if (cost > unit.move) continue;
      const known = best.get(key(nx, ny));
      if (known && known.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      frontier.push(node);
    }
  }
  // Tiles held by allies are walk-through only, never a resting place.
  for (const [k, node] of [...best]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// A shooter's reach grows from a hilltop; everyone else uses their class range.
export function effectiveRange(unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = unit.range;
  const onHill = terrainCodeAt(fromX, fromY) === 'H';
  const ranged = hi > 1;
  return [lo, hi + (onHill && ranged ? 1 : 0)];
}

export function tilesInRange(unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = effectiveRange(unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canStrike(attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const [lo, hi] = effectiveRange(attacker, fromX, fromY);
  const d = Math.abs(defender.x - fromX) + Math.abs(defender.y - fromY);
  return d >= lo && d <= hi;
}

// The full forecast for one blow, including the counterattack if the
// defender survives and can reach back. `movedTiles` feeds the Rider's charge.
export function forecast(attacker, defender, movedTiles = 0) {
  const strike = strikeForecast(attacker, defender, movedTiles);
  let counter = null;
  if (defender.hp > strike.damage && canStrike(defender, attacker)) {
    counter = strikeForecast(defender, attacker, 0);
  }
  return { strike, counter };
}

function strikeForecast(attacker, defender, movedTiles) {
  const notes = [];
  let power = attacker.atk;
  if (attacker.cls === 'rider' && movedTiles >= 3) { power += 4; notes.push('charge +4'); }
  if (attacker.range[1] > 1 && terrainCodeAt(attacker.x, attacker.y) === 'H') {
    power += 2; notes.push('high ground +2');
  }
  let guard = defender.def + terrainAt(defender.x, defender.y).defence;
  if (attacker.cls === 'stonehand') { guard -= 3; notes.push('sunder −3 defence'); }
  if (defender.braced) { guard += 3; notes.push('braced +3 defence'); }
  const damage = Math.max(1, power - Math.max(0, guard));

  let hit = 88;
  const cover = attacker.cls === 'hexer' ? 0 : terrainAt(defender.x, defender.y).cover;
  if (cover) { hit -= cover; notes.push('cover −' + cover + '% to hit'); }
  if (attacker.cls === 'hexer' && terrainAt(defender.x, defender.y).cover) {
    notes.push('hex ignores cover');
  }
  hit = Math.max(35, Math.min(98, hit));
  return {
    damage, hit, crit: attacker.crit,
    critDamage: Math.round(damage * 1.5),
    lethal: damage >= defender.hp, notes,
  };
}

// Roll one blow. Returns { hit, crit, damage } and applies nothing —
// the caller owns hit points, animation and the log.
export function rollStrike(rng, fc) {
  if (rng() * 100 >= fc.hit) return { hit: false, crit: false, damage: 0 };
  const crit = rng() * 100 < fc.crit;
  return { hit: true, crit, damage: crit ? fc.critDamage : fc.damage };
}

// Initiative: fastest first; ties go to your bannerfolk, then to roster order.
export function initiativeOrder(units) {
  return units
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
}
