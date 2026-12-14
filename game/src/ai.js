// ai.js — how the Ashen Company thinks.
// Each enemy weighs every tile it can reach against every bannerfolk it
// could strike from there, and takes the trade that hurts you most while
// costing it least. With no blow on offer it advances on the nearest foe,
// favouring cover on the way.

import { reachableTiles, forecast, canStrike, manhattan, key } from './rules.js';
import { terrainAt } from './data.js';

// Score one candidate: stand on `tile`, strike `target` (or nobody).
function scorePlan(units, unit, tile, target) {
  const terrain = terrainAt(tile.x, tile.y);
  let score = terrain.defence * 1.6 + terrain.cover * 0.03;
  if (terrain.heals && unit.hp < unit.maxHp) score += 3;

  if (!target) {
    // No attack: close the distance, but do not end the turn in the open
    // in front of the whole banner if a covered tile is nearly as close.
    const foes = units.filter((u) => u.alive && u.side !== unit.side);
    const nearest = Math.min(...foes.map((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y)));
    score -= nearest * 2.2;
    const exposed = foes.filter((f) => manhattan(f, tile) <= f.move + f.range[1]).length;
    score -= exposed * 1.1;
    if (unit.cls === 'captain') score -= Math.max(0, 5 - nearest) * 1.5; // she does not lead the charge
    return score;
  }

  const movedTiles = tile.path.length - 1;
  const ghost = { ...unit, x: tile.x, y: tile.y };
  const fc = forecast(ghost, target, movedTiles);
  const expected = (fc.strike.damage * fc.strike.hit) / 100;
  score += expected * 2.4;
  if (fc.strike.lethal) score += 26;                       // finish them
  if (target.hp <= target.maxHp * 0.35) score += 6;        // focus the wounded
  if (target.heals) score += 5;                            // silence the healer
  if (target.range[1] > 1) score += 2;                     // and the shooters
  if (fc.counter) {
    const taken = (fc.counter.damage * fc.counter.hit) / 100;
    score -= taken * 1.7;
    if (fc.counter.lethal && unit.hp <= fc.counter.damage) score -= 18;
  }
  return score;
}

// Returns { path, targetId } — where to walk, and whom to strike on arrival.
export function planEnemyTurn(units, unit) {
  const reach = reachableTiles(units, unit);
  const foes = units.filter((u) => u.alive && u.side !== unit.side);
  let best = null;

  for (const tile of reach.values()) {
    const idle = { tile, target: null, score: scorePlan(units, unit, tile, null) };
    if (!best || idle.score > best.score) best = idle;
    for (const foe of foes) {
      if (!canStrike(unit, foe, tile.x, tile.y)) continue;
      const plan = { tile, target: foe, score: scorePlan(units, unit, tile, foe) };
      if (plan.score > best.score) best = plan;
    }
  }

  return {
    path: best.tile.path,
    destination: { x: best.tile.x, y: best.tile.y },
    targetId: best.target ? best.target.id : null,
    destinationKey: key(best.tile.x, best.tile.y),
  };
}
