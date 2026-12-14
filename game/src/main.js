// main.js — the battle itself: turn order, orders, animation and overlays.
// Units act one at a time in initiative order (fastest first). On your
// unit's turn you may move, then strike, mend or wait; the Ashen Company
// answers through ai.js. Rout them — or their Captain — before round 15.

import { BOARD_W, BOARD_H, TILE, DIFFICULTIES, ROUND_LIMIT, terrainAt, terrainCodeAt } from './data.js';
import {
  makeRng, buildArmies, reachableTiles, tilesInRange, canStrike,
  forecast, rollStrike, initiativeOrder, unitAt, key, manhattan,
} from './rules.js';
import { planEnemyTurn } from './ai.js';
import { drawBoard } from './render.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

const state = {
  units: [], round: 1, queue: [], qIndex: 0,
  phase: 'briefing', difficulty: 'standard',
  seed: Number(params.get('seed')) || 20261214,
  rng: makeRng(20261214),
  reach: new Map(), hasMoved: false, movedTiles: 0, undo: null,
  hover: null, cursor: null, busy: false, over: false,
  kills: 0, losses: 0,
};
const view = {
  units: state.units, activeId: null, doneIds: new Set(),
  moveTiles: [], attackTiles: [], healTiles: [],
  hover: null, cursor: null, pathPreview: null,
  anims: new Map(), floaters: [], particles: [], time: 0, shake: 0,
};

const activeUnit = () => state.units.find((u) => u.id === state.queue[state.qIndex]) || null;
const living = (side) => state.units.filter((u) => u.alive && u.side === side);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ log/UI
function addLog(text, cls = '') {
  const li = document.createElement('li');
  li.textContent = text;
  if (cls) li.className = cls;
  const log = $('battle-log');
  log.prepend(li);
  while (log.children.length > 30) log.lastChild.remove();
}

function showBanner(text, ms = 1300) {
  const banner = $('banner');
  banner.textContent = text;
  banner.hidden = false;
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => { banner.hidden = true; }, ms);
}

function unitCard(u) {
  if (!u) {
    $('unit-name').textContent = 'No unit selected';
    $('unit-class').textContent = 'Hover a fighter to inspect them.';
    $('unit-stats').innerHTML = '';
    $('unit-ability').textContent = '';
    $('unit-hptext').textContent = '';
    $('unit-hpfill').style.width = '0%';
    return;
  }
  const terrain = terrainAt(u.x, u.y);
  $('unit-name').textContent = `${u.glyph} ${u.name}`;
  $('unit-class').textContent =
    `${u.title} · ${u.side === 'player' ? 'Tideglass banner' : 'Ashen Company'} · on ${terrain.name.toLowerCase()}`;
  const frac = Math.max(0, u.hp / u.maxHp);
  const fill = $('unit-hpfill');
  fill.style.width = `${frac * 100}%`;
  fill.className = frac > 0.55 ? '' : frac > 0.28 ? 'hurt' : 'critical';
  fill.id = 'unit-hpfill';
  $('unit-hptext').textContent = `${u.hp} / ${u.maxHp} HP`;
  const range = u.range[0] === u.range[1] ? `${u.range[0]}` : `${u.range[0]}–${u.range[1]}`;
  $('unit-stats').innerHTML = [
    ['Power', u.atk], ['Defence', u.def + terrain.defence], ['Move', u.move],
    ['Range', range], ['Speed', u.speed], ['Crit', u.crit + '%'],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('unit-ability').textContent = u.ability;
}

function previewCard(attacker, defender) {
  const card = $('preview-card');
  if (!attacker || !defender || attacker.side === defender.side) { card.hidden = true; return; }
  const fc = forecast(attacker, defender, state.movedTiles);
  const line = (who, f, target) =>
    `<div><span class="vs">${who}</span> deals <b>${f.damage}</b> dmg · ${f.hit}% hit · ` +
    `${f.crit}% crit (${f.critDamage})${f.lethal ? ' · <span class="lethal">LETHAL</span>' : ''}` +
    `${f.notes.length ? `<br><small>${f.notes.join(' · ')}</small>` : ''}</div>`;
  let html = line(`${attacker.name} → ${defender.name}`, fc.strike, defender);
  html += fc.counter
    ? line(`${defender.name} counters`, fc.counter, attacker)
    : '<div><small>No counterattack — out of reach, or the blow ends it.</small></div>';
  $('preview-body').innerHTML = html;
  card.hidden = false;
}

function refreshPanels() {
  $('round-chip').textContent = `Round ${state.round} of ${ROUND_LIMIT}`;
  const active = activeUnit();
  $('phase-chip').textContent = state.over ? 'Battle over'
    : state.phase === 'briefing' ? 'Briefing'
    : active ? `${active.name}’s turn` : '—';
  $('force-summary').textContent =
    `Bannerfolk standing: ${living('player').length} · Ashen Company standing: ${living('enemy').length}` +
    ` · Foes routed: ${state.kills} · Friends fallen: ${state.losses}`;
  $('seed-label').textContent = `Battle seed ${state.seed} · ${DIFFICULTIES[state.difficulty].label}`;

  const track = $('initiative-track');
  track.innerHTML = '';
  state.queue.forEach((id, i) => {
    const u = state.units.find((x) => x.id === id);
    if (!u || !u.alive) return;
    const token = document.createElement('div');
    token.className = 'init-token ' + u.side +
      (i === state.qIndex && !state.over ? ' active' : i < state.qIndex ? ' done' : i === state.qIndex + 1 ? ' next' : '');
    token.innerHTML = `<span class="dot">${u.glyph}</span>${u.name} <small>${u.hp}♥</small>`;
    track.appendChild(token);
  });
  const activeToken = track.querySelector('.active');
  if (activeToken) activeToken.scrollIntoView({ block: 'nearest', inline: 'center' });

  const hovered = state.hover ? unitAt(state.units, state.hover.x, state.hover.y) : null;
  unitCard(hovered || (active && active.alive ? active : living('player')[0] || null));
  if (state.phase === 'player' && active && hovered && hovered.side === 'enemy' &&
      canStrike(active, hovered)) {
    previewCard(active, hovered);
  } else {
    $('preview-card').hidden = true;
  }

  const myTurn = state.phase === 'player' && !state.busy && !state.over;
  $('btn-wait').disabled = !myTurn;
  $('btn-undo').disabled = !(myTurn && state.undo);
  $('btn-wait').textContent = active && active.cls === 'warden' && !state.hasMoved
    ? '🛡 Brace / end turn' : '⏭ Wait / end turn';
  if (state.over) $('orders-text').textContent = 'The battle is decided. Restart to fight it again.';
  else if (state.phase === 'briefing') $('orders-text').textContent = 'Read the briefing, then begin the battle.';
  else if (active && active.side === 'enemy') $('orders-text').textContent = `${active.name} moves for the Ashen Company…`;
  else if (active && !state.hasMoved) {
    $('orders-text').textContent =
      `${active.name} to act. Blue tiles are within reach — click one to move, ` +
      `or click a red-ringed foe to strike from here.`;
  } else if (active) {
    $('orders-text').textContent =
      `${active.name} has moved ${state.movedTiles} tile${state.movedTiles === 1 ? '' : 's'}. ` +
      `Strike a red-ringed foe${active.heals ? ', mend a green-ringed ally,' : ''} or wait.`;
  }
}

// ------------------------------------------------------------- highlights
function refreshHighlights() {
  view.moveTiles = []; view.attackTiles = []; view.healTiles = []; view.pathPreview = null;
  view.threatTiles = [];
  const active = activeUnit();
  view.activeId = state.over ? null : active ? active.id : null;
  view.doneIds = new Set(state.queue.slice(0, state.qIndex));
  // Hovering a foe paints every tile it could strike next turn (its move
  // range widened by its weapon reach) in ember orange — plan around it.
  if (state.hover && !state.over) {
    const foe = unitAt(state.units, state.hover.x, state.hover.y);
    if (foe && foe.side === 'enemy' && !(active && canStrike(active, foe))) {
      const seen = new Set();
      for (const tile of reachableTiles(state.units, foe).values()) {
        for (const t of tilesInRange(foe, tile.x, tile.y)) {
          const k = key(t.x, t.y);
          if (!seen.has(k)) { seen.add(k); view.threatTiles.push(t); }
        }
      }
    }
  }
  if (state.phase !== 'player' || !active || state.busy) return;

  if (!state.hasMoved) view.moveTiles = [...state.reach.values()];
  for (const t of tilesInRange(active)) {
    const occupant = unitAt(state.units, t.x, t.y);
    if (!occupant) continue;
    if (occupant.side === 'enemy') view.attackTiles.push(t);
    else if (active.heals && occupant.id !== active.id && occupant.hp < occupant.maxHp) view.healTiles.push(t);
  }
  if (state.hover && !state.hasMoved) {
    const node = state.reach.get(key(state.hover.x, state.hover.y));
    if (node && node.path.length > 1) view.pathPreview = node.path;
  }
}

function refresh() { refreshHighlights(); refreshPanels(); }

// -------------------------------------------------------------- animation
function tween(ms, step) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(frame); else resolve();
    };
    requestAnimationFrame(frame);
  });
}

function burst(x, y, colour, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.4 + Math.random() * 1.5;
    view.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      life: 1, size: 2 + Math.random() * 3, colour,
    });
  }
}

function floater(unit, text, colour, size = 21) {
  view.floaters.push({
    x: unit.x * TILE + TILE / 2, y: unit.y * TILE + 6,
    text, colour, size, life: 1.25,
  });
}

async function animatePath(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    sfx.moveStep();
    await tween(135, (t) => {
      view.anims.set(unit.id, {
        dx: (from.x - to.x) * TILE * (1 - t),
        dy: (from.y - to.y) * TILE * (1 - t) - Math.sin(t * Math.PI) * 5,
      });
      unit.x = to.x; unit.y = to.y;
    });
  }
  view.anims.delete(unit.id);
}

async function animateStrike(attacker, defender, result) {
  const dirX = Math.sign(defender.x - attacker.x), dirY = Math.sign(defender.y - attacker.y);
  const ranged = manhattan(attacker, defender) > 1;
  if (attacker.cls === 'longbow' || attacker.cls === 'crossbow') sfx.bowshot();
  else if (attacker.cls === 'tidecaller' || attacker.cls === 'hexer') sfx.spell();
  else sfx.swing();

  if (ranged) {
    const sx = attacker.x * TILE + 32, sy = attacker.y * TILE + 26;
    const tx = defender.x * TILE + 32, ty = defender.y * TILE + 30;
    await tween(240, (t) => {
      view.particles.push({
        x: sx + (tx - sx) * t, y: sy + (ty - sy) * t - Math.sin(t * Math.PI) * 26,
        vx: 0, vy: 0, life: 0.35, size: 3.4,
        colour: attacker.cls === 'hexer' ? '#e07a4f' : attacker.cls === 'tidecaller' ? '#3fb8a6' : '#f3d9a4',
      });
    });
  } else {
    await tween(150, (t) => {
      const reach = Math.sin(t * Math.PI) * 17;
      view.anims.set(attacker.id, { dx: dirX * reach, dy: dirY * reach });
    });
    view.anims.delete(attacker.id);
  }

  if (!result.hit) {
    sfx.miss();
    floater(defender, 'MISS', '#cfd8de', 18);
    const cover = terrainAt(defender.x, defender.y);
    addLog(`${attacker.name} strikes at ${defender.name} — ` +
      (cover.cover ? `the ${cover.name.toLowerCase()} swallows the blow.` : 'a clean miss.'),
      attacker.side === 'player' ? 'bad' : 'good');
    await wait(420);
    return;
  }
  if (result.crit) { sfx.crit(); view.shake = 7; } else sfx.hit();
  defender.hp -= result.damage;
  if (defender.braced) defender.braced = false;
  view.anims.set(defender.id, { flash: 0.9, dx: dirX * 7, dy: dirY * 7 });
  burst(defender.x * TILE + 32, defender.y * TILE + 30,
    result.crit ? '#e8b64c' : '#e05d4f', result.crit ? 22 : 13);
  floater(defender, `${result.crit ? 'CRIT ' : ''}−${result.damage}`,
    defender.side === 'player' ? '#f2a49b' : '#ffd98a', result.crit ? 26 : 21);
  addLog(`${attacker.name} hits ${defender.name} for ${result.damage}` +
    `${result.crit ? ' — a critical blow!' : ''} (${Math.max(0, defender.hp)} HP left)`,
    attacker.side === 'player' ? 'good' : 'bad');
  await wait(430);
  view.anims.delete(defender.id);
  view.shake = 0;

  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    sfx.fall();
    if (defender.side === 'enemy') state.kills++; else state.losses++;
    floater(defender, 'FALLEN', '#f3ead8', 19);
    burst(defender.x * TILE + 32, defender.y * TILE + 34, '#cfd8de', 18);
    addLog(defender.cls === 'captain'
      ? 'Captain Vess falls — the Ashen Company breaks and runs!'
      : `${defender.name} falls.`, defender.side === 'enemy' ? 'good' : 'bad');
    await tween(480, (t) => view.anims.set(defender.id, { alpha: 1 - t, dy: t * 9 }));
    view.anims.delete(defender.id);
  }
}

// One full exchange: the blow, then the counterattack if it is owed.
async function resolveAttack(attacker, defender, movedTiles) {
  const fc = forecast(attacker, defender, movedTiles);
  await animateStrike(attacker, defender, rollStrike(state.rng, fc.strike));
  if (defender.alive && attacker.alive && fc.counter && canStrike(defender, attacker)) {
    await wait(220);
    addLog(`${defender.name} counters!`, 'note');
    const back = forecast(defender, attacker, 0);
    await animateStrike(defender, attacker, rollStrike(state.rng, back.strike));
  }
}

async function resolveHeal(healer, ally) {
  sfx.heal();
  const amount = Math.min(healer.heals, ally.maxHp - ally.hp);
  ally.hp += amount;
  floater(ally, `+${amount}`, '#8fe0b8', 22);
  burst(ally.x * TILE + 32, ally.y * TILE + 30, '#57c785', 16);
  addLog(`${healer.name} mends ${ally.name} for ${amount} HP.`, 'good');
  await wait(520);
}

// ------------------------------------------------------------- turn flow
function battleOutcome() {
  const captain = state.units.find((u) => u.cls === 'captain');
  if (!living('enemy').length || (captain && !captain.alive)) return 'victory';
  if (!living('player').length) return 'defeat';
  if (state.round > ROUND_LIMIT) return 'defeat';
  return null;
}

async function endActivation() {
  refresh();
  const outcome = battleOutcome();
  if (outcome) return endBattle(outcome === 'victory');
  state.qIndex++;
  await beginActivation();
}

async function beginActivation() {
  while (state.qIndex < state.queue.length) {
    const unit = activeUnit();
    if (unit && unit.alive) break;
    state.qIndex++;
  }
  if (state.qIndex >= state.queue.length) return nextRound();

  const unit = activeUnit();
  unit.braced = false;
  state.hasMoved = false;
  state.movedTiles = 0;
  state.undo = null;
  state.cursor = { x: unit.x, y: unit.y };
  view.cursor = state.cursor;

  if (unit.side === 'player') {
    state.phase = 'player';
    state.reach = reachableTiles(state.units, unit);
    sfx.select();
    refresh();
    return;
  }
  state.phase = 'enemy';
  refresh();
  await wait(620);
  if (state.over) return;
  const plan = planEnemyTurn(state.units, unit);
  state.busy = true;
  refresh();
  if (plan.path.length > 1) await animatePath(unit, plan.path);
  const target = plan.targetId ? state.units.find((u) => u.id === plan.targetId) : null;
  if (target && target.alive && canStrike(unit, target)) {
    await resolveAttack(unit, target, plan.path.length - 1);
  } else {
    addLog(`${unit.name} advances${terrainCodeAt(unit.x, unit.y) === 'F' ? ' into the pinewood' : ''}.`, 'note');
    await wait(300);
  }
  state.busy = false;
  await endActivation();
}

async function nextRound() {
  state.round++;
  const outcome = battleOutcome();
  if (outcome) return endBattle(outcome === 'victory');
  for (const u of state.units) {
    if (!u.alive) continue;
    const terrain = terrainAt(u.x, u.y);
    if (terrain.heals && u.hp < u.maxHp) {
      const amount = Math.min(terrain.heals, u.maxHp - u.hp);
      u.hp += amount;
      floater(u, `+${amount}`, '#8fe0b8', 17);
      addLog(`The tide shrine restores ${amount} HP to ${u.name}.`, 'note');
    }
  }
  state.queue = initiativeOrder(state.units);
  state.qIndex = 0;
  sfx.turnBell();
  showBanner(`Round ${state.round}`);
  addLog(`— Round ${state.round} —`, 'note');
  refresh();
  await wait(650);
  await beginActivation();
}

function endBattle(won) {
  state.over = true;
  state.phase = 'over';
  state.busy = false;
  if (won) sfx.victory(); else sfx.defeat();
  const survivors = living('player');
  const hpLeft = survivors.reduce((sum, u) => sum + u.hp, 0);
  const score = won ? survivors.length * 100 + hpLeft * 2 + Math.max(0, (ROUND_LIMIT - state.round)) * 25 : state.kills * 40;
  const rank = !won ? '—' : score >= 1020 ? 'S' : score >= 820 ? 'A' : score >= 600 ? 'B' : 'C';
  addLog(won ? 'Victory — the lighthouse isle holds!' : 'Defeat — the banner falls.', won ? 'good' : 'bad');
  refresh();
  showOverlay(`
    <h2>${won ? '⚑ Victory' : '☠ Defeat'}</h2>
    <p>${won
      ? 'The Ashen Company routs across the causeways, and the lighthouse lamp is lit again before dark.'
      : state.round > ROUND_LIMIT
        ? 'Fourteen rounds gone and the Company still holds the isle. The tide takes the causeways, and the banner with them.'
        : 'The last of the bannerfolk falls. The lighthouse goes dark tonight.'}</p>
    <div class="roster-line">
      <span>Rounds fought <b>${Math.min(state.round, ROUND_LIMIT)}</b></span>
      <span>Bannerfolk standing <b>${survivors.length} / 6</b></span>
      <span>Foes routed <b>${state.kills}</b></span>
      <span>Score <b>${score}</b></span>
      ${won ? `<span>Rank <b>${rank}</b></span>` : ''}
    </div>
    <p class="small">${DIFFICULTIES[state.difficulty].label} difficulty · seed ${state.seed}. ` +
    `Try Hard, or win with every friend standing for an S rank.</p>
    <button class="big-button" id="overlay-restart" type="button">↻ Fight again</button>`);
  $('overlay-restart').addEventListener('click', () => { unlockAudio(); showBriefing(); });
}

// ---------------------------------------------------------------- orders
async function playerMoveTo(tile) {
  const unit = activeUnit();
  const node = state.reach.get(key(tile.x, tile.y));
  if (!node || node.path.length < 2) return;
  state.undo = { x: unit.x, y: unit.y };
  state.busy = true;
  refresh();
  await animatePath(unit, node.path);
  state.hasMoved = true;
  state.movedTiles = node.path.length - 1;
  state.busy = false;
  sfx.confirm();
  refresh();
}

async function playerAttack(target) {
  const unit = activeUnit();
  state.busy = true;
  state.undo = null;
  refresh();
  await resolveAttack(unit, target, state.movedTiles);
  state.busy = false;
  await endActivation();
}

async function playerHeal(ally) {
  const unit = activeUnit();
  state.busy = true;
  state.undo = null;
  refresh();
  await resolveHeal(unit, ally);
  state.busy = false;
  await endActivation();
}

async function playerWait() {
  const unit = activeUnit();
  if (!unit || state.phase !== 'player' || state.busy) return;
  if (unit.cls === 'warden') {
    unit.braced = true;
    addLog(`${unit.name} braces behind the shield (+3 defence).`, 'note');
  } else {
    addLog(`${unit.name} holds position.`, 'note');
  }
  sfx.confirm();
  await endActivation();
}

function clickTile(tile) {
  unlockAudio();
  if (state.phase !== 'player' || state.busy || state.over) return;
  const unit = activeUnit();
  if (!unit) return;
  const occupant = unitAt(state.units, tile.x, tile.y);
  if (occupant && occupant.side === 'enemy' && canStrike(unit, occupant)) {
    playerAttack(occupant);
  } else if (occupant && occupant.side === 'player' && unit.heals &&
             occupant.id !== unit.id && occupant.hp < occupant.maxHp &&
             canStrike(unit, occupant)) {
    playerHeal(occupant);
  } else if (!state.hasMoved && state.reach.has(key(tile.x, tile.y))) {
    if (tile.x === unit.x && tile.y === unit.y) playerWait();
    else playerMoveTo(tile);
  } else if (occupant && occupant.side === 'player' && occupant.id !== unit.id) {
    addLog(`It is ${unit.name}’s turn — ${occupant.name} acts later in the order.`, 'note');
    sfx.select();
  }
}

// ---------------------------------------------------------------- overlays
function showOverlay(html) {
  const overlay = $('overlay');
  overlay.innerHTML = `<div class="overlay-card">${html}</div>`;
  overlay.classList.add('shown');
}
function hideOverlay() {
  $('overlay').classList.remove('shown');
  $('overlay').innerHTML = '';
}

function showBriefing() {
  state.phase = 'briefing';
  state.over = false;
  setupBattle(state.difficulty, state.seed);
  const buttons = Object.entries(DIFFICULTIES).map(([id, d]) =>
    `<button type="button" data-difficulty="${id}" class="${id === state.difficulty ? 'chosen' : ''}">${d.label}</button>`).join('');
  showOverlay(`
    <h2>⚑ Tideglass Banner</h2>
    <p>Low tide. The Ashen Company has seized the lighthouse isle, and your six
       bannerfolk are the only force that can take it back before the channel floods.</p>
    <ul>
      <li><b>Turn order:</b> everyone acts fastest-first — watch the strip above the board.</li>
      <li><b>Move, then strike:</b> blue tiles are reachable, red rings are foes in range.
          Hover a foe for the full damage forecast before you commit.</li>
      <li><b>Terrain decides:</b> pinewood hides you, hilltops extend a shooter's reach,
          the tide shrine mends whoever holds it, and the channel can only be crossed
          at the two causeways.</li>
      <li><b>Win</b> by routing the Company — or Captain Vess herself — within ${ROUND_LIMIT} rounds.</li>
    </ul>
    <div class="roster-line">
      <span>♞ <b>Sef</b> rider</span><span>➶ <b>Wren</b> longbow</span>
      <span>♟ <b>Maro &amp; Tova</b> wardens</span><span>✦ <b>Ila</b> tidecaller</span>
      <span>⚒ <b>Bram</b> stonehand</span>
    </div>
    <div class="difficulty-row">${buttons}</div>
    <p class="small" id="difficulty-blurb">${DIFFICULTIES[state.difficulty].blurb}</p>
    <button class="big-button" id="overlay-begin" type="button">⚔ Begin the battle</button>`);
  $('overlay').querySelectorAll('[data-difficulty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      unlockAudio();
      state.difficulty = btn.dataset.difficulty;
      showBriefing();
    });
  });
  $('overlay-begin').addEventListener('click', () => { unlockAudio(); startBattle(); });
  refresh();
}

function showHelp() {
  const wasBriefing = state.phase === 'briefing';
  showOverlay(`
    <h2>How to play</h2>
    <ul>
      <li><b>Your turn:</b> when a bannerfolk's token lights gold in the turn-order strip,
          click a blue tile to move (the dotted line previews the path), then click a
          red-ringed foe to attack, a green-ringed ally to mend, or <b>Wait</b> to end.</li>
      <li><b>Forecast:</b> hovering a foe in range shows damage, hit and crit chances,
          and the counterattack you would take. Pinewood cover is why shots miss.
          Hovering a foe out of range paints its whole threat reach in ember orange.</li>
      <li><b>Abilities:</b> Sef charges (+4 after 3+ tiles), Wren shoots farther from
          hilltops, Ila heals instead of striking, Bram sunders defence, and a warden
          who waits braces for +3 defence.</li>
      <li><b>Undo</b> takes back a move before you attack. <b>Space</b> waits,
          <b>arrows/WASD + Enter</b> play by keyboard, <b>M</b> mutes, <b>R</b> restarts.</li>
      <li><b>Objective:</b> rout the Ashen Company or fell Captain Vess within
          ${ROUND_LIMIT} rounds. Lose everyone, or run out of rounds, and the isle falls.</li>
    </ul>
    <button class="big-button" id="overlay-close" type="button">${wasBriefing ? 'Back to briefing' : 'Back to battle'}</button>`);
  $('overlay-close').addEventListener('click', () => {
    unlockAudio();
    if (wasBriefing) showBriefing(); else hideOverlay();
  });
}

// ---------------------------------------------------------------- setup
function setupBattle(difficulty, seed) {
  state.difficulty = difficulty;
  state.seed = seed;
  state.rng = makeRng(seed);
  state.units = buildArmies(DIFFICULTIES[difficulty]);
  view.units = state.units;
  state.round = 1;
  state.queue = initiativeOrder(state.units);
  state.qIndex = 0;
  state.hasMoved = false;
  state.movedTiles = 0;
  state.undo = null;
  state.busy = false;
  state.over = false;
  state.kills = 0;
  state.losses = 0;
  view.anims.clear();
  view.floaters = [];
  view.particles = [];
  $('battle-log').innerHTML = '';
  addLog('The banner lands on the west shore. The Company holds the east.', 'note');
  addLog('Objective: rout the Ashen Company, or fell Captain Vess.', 'note');
}

function startBattle() {
  hideOverlay();
  setupBattle(state.difficulty, state.seed);
  showBanner('Round 1', 1000);
  sfx.turnBell();
  beginActivation();
}

// ------------------------------------------------- staged screenshot states
// ?shot=move|attack|victory arranges a real mid-battle position through the
// same state the game plays with, so captures show genuine play.
function stageShot(name) {
  if (name === 'briefing') return;
  hideOverlay();
  setupBattle('standard', state.seed);
  const byName = (n) => state.units.find((u) => u.name === n);
  if (name === 'move') {
    state.queue = [byName('Sef').id, ...state.queue.filter((id) => id !== byName('Sef').id)];
    state.qIndex = 0;
    state.phase = 'player';
    state.reach = reachableTiles(state.units, byName('Sef'));
    state.hover = { x: 5, y: 4 };
    view.hover = state.hover;
    state.cursor = { x: 1, y: 4 };
    view.cursor = state.cursor;
    addLog('Sef the rider is first to act — the causeway is in reach.', 'note');
  } else if (name === 'attack') {
    state.round = 3;
    const sef = byName('Sef'), vess = byName('Captain Vess');
    sef.x = 7; sef.y = 4; vess.x = 8; vess.y = 4; vess.hp = 24;
    byName('Maro').x = 5; byName('Maro').y = 3; byName('Maro').hp = 19;
    byName('Wren').x = 4; byName('Wren').y = 1;
    byName('Ila').x = 4; byName('Ila').y = 5; byName('Ila').hp = 14;
    byName('Pell').x = 9; byName('Pell').y = 3; byName('Pell').hp = 15;
    byName('Gnash').alive = false;
    state.kills = 1;
    state.queue = initiativeOrder(state.units);
    state.qIndex = state.queue.indexOf(sef.id);
    state.phase = 'player';
    state.hasMoved = true;
    state.movedTiles = 4;
    state.hover = { x: 8, y: 4 };
    view.hover = state.hover;
    state.cursor = { x: 7, y: 4 };
    view.cursor = state.cursor;
    addLog('Gnash falls to Wren’s arrow from the hilltop.', 'good');
    addLog('Sef charges down the causeway at Captain Vess!', 'note');
  } else if (name === 'victory') {
    state.round = 6;
    for (const u of state.units) {
      if (u.side === 'enemy') u.alive = false;
    }
    state.kills = 7;
    byName('Sef').x = 8; byName('Sef').y = 4;
    byName('Maro').x = 7; byName('Maro').y = 3; byName('Maro').hp = 17;
    byName('Wren').x = 7; byName('Wren').y = 5;
    byName('Ila').x = 6; byName('Ila').y = 4;
    byName('Tova').x = 8; byName('Tova').y = 6; byName('Tova').hp = 22;
    byName('Bram').x = 6; byName('Bram').y = 6;
    addLog('Captain Vess falls — the Ashen Company breaks and runs!', 'good');
    endBattle(true);
    return;
  }
  refresh();
}

// ---------------------------------------------------------------- input
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * BOARD_W);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * BOARD_H);
  return x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H ? { x, y } : null;
}

canvas.addEventListener('mousemove', (event) => {
  const tile = tileFromEvent(event);
  const changed = JSON.stringify(tile) !== JSON.stringify(state.hover);
  state.hover = tile;
  view.hover = tile;
  if (changed) refresh();
});
canvas.addEventListener('mouseleave', () => { state.hover = null; view.hover = null; refresh(); });
canvas.addEventListener('click', (event) => {
  const tile = tileFromEvent(event);
  if (tile) clickTile(tile);
});

document.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'm') { toggleSound(); return; }
  if (k === 'h') { unlockAudio(); showHelp(); return; }
  if (k === 'r' && state.phase !== 'briefing') { unlockAudio(); showBriefing(); return; }
  if (state.phase !== 'player' || state.busy) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    event.preventDefault();
    const [dx, dy] = moves[k];
    const cur = state.cursor || { x: 0, y: 0 };
    state.cursor = {
      x: Math.max(0, Math.min(BOARD_W - 1, cur.x + dx)),
      y: Math.max(0, Math.min(BOARD_H - 1, cur.y + dy)),
    };
    view.cursor = state.cursor;
    state.hover = state.cursor;
    view.hover = state.cursor;
    refresh();
  } else if (k === 'enter') {
    event.preventDefault();
    if (state.cursor) clickTile(state.cursor);
  } else if (k === ' ') {
    event.preventDefault();
    unlockAudio();
    playerWait();
  } else if (k === 'escape') {
    state.hover = null; view.hover = null; refresh();
  }
});

function toggleSound() {
  unlockAudio();
  const mutedNow = setMuted(!isMuted());
  $('btn-sound').textContent = mutedNow ? '♪ Sound off' : '♪ Sound on';
}
$('btn-sound').addEventListener('click', toggleSound);
$('btn-help').addEventListener('click', () => { unlockAudio(); showHelp(); });
$('btn-restart').addEventListener('click', () => { unlockAudio(); showBriefing(); });
$('btn-wait').addEventListener('click', () => { unlockAudio(); playerWait(); });
$('btn-undo').addEventListener('click', () => {
  const unit = activeUnit();
  if (!unit || !state.undo || state.busy) return;
  unit.x = state.undo.x; unit.y = state.undo.y;
  state.undo = null;
  state.hasMoved = false;
  state.movedTiles = 0;
  state.reach = reachableTiles(state.units, unit);
  sfx.select();
  refresh();
});

// ---------------------------------------------------------------- main loop
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  view.time = now;
  for (const f of view.floaters) { f.y -= dt * 0.045; f.life -= dt / 1000; }
  view.floaters = view.floaters.filter((f) => f.life > 0);
  for (const p of view.particles) {
    p.x += p.vx * dt * 0.06; p.y += p.vy * dt * 0.06;
    p.vy += dt * 0.0016; p.life -= dt / 620;
  }
  view.particles = view.particles.filter((p) => p.life > 0);
  drawBoard(ctx, view);
  requestAnimationFrame(frame);
}

showBriefing();
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);

// A small handle for automated play-testing; harmless in normal play.
window.__tideglass = { state, startBattle, clickTile, activeUnit, playerWait };
