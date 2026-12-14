# Tideglass Banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Auliahanna/tideglass-banner-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Auliahanna/tideglass-banner-tactics/reward.svg)

A complete, original turn-based tactics game that plays offline in a desktop
browser from its own files. Low tide: the Ashen Company has seized the
lighthouse isle, and your six bannerfolk are the only force that can take it
back before the channel floods.

## The battle

- **Grid & terrain** — a 12×9 island split by a channel crossed at two
  causeways. Pinewood gives cover and defence, hilltops extend a shooter's
  range and power, a tide shrine mends whoever holds it, and water is
  impassable, so the fight funnels through ground that changes the plan.
- **Turn order** — every fighter acts fastest-first in an initiative strip
  above the board; the active unit is ringed in gold on the map.
- **Six bannerfolk, five classes** — Sef the dune rider (charge bonus), Wren
  the longbow scout (high-ground reach), Maro and Tova the spear wardens
  (brace defence), Ila the tidecaller (heals instead of striking), and Bram
  the stonehand (sunders defence) — against seven Ashen Company foes:
  warhounds, raiders, a crossbow brigand, a cinder hexer who ignores cover,
  and Captain Vess.
- **Readable combat** — blue movement range with a dotted path preview, red
  attack rings, green mend rings, and a full damage forecast (damage, hit %,
  crit %, counterattack, terrain notes) before you commit. Misses explain
  themselves in the battle log.
- **A map that ends** — rout the Company or fell Captain Vess within 14
  rounds for victory, a score and an S–C rank; lose everyone or run out of
  rounds and the isle falls. Three difficulties, undo-move, keyboard play,
  and WebAudio sound (tide ambience, bells, combat cues) with a mute toggle.
- **No assets, no network** — every sprite, tree and wave is drawn in canvas
  code; every sound is oscillators. Keyboard and mouse, desktop Chrome.

## Run it

Play in the browser (serves `game/` locally, then open the printed address):

```sh
node serve.ts
```

Hand the entry in exactly as the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`, the make.fun kit's file copied unchanged.

## Layout

- `game/index.html` + `game/css/style.css` — page, panels, overlays
- `game/src/data.js` — the island map, terrain, unit classes and rosters
- `game/src/rules.js` — movement ranges, combat forecast, seeded dice
- `game/src/ai.js` — how the Ashen Company weighs every tile and trade
- `game/src/render.js` — all canvas painting: terrain and ten silhouettes
- `game/src/audio.js` — WebAudio ambience and combat cues
- `game/src/main.js` — turn flow, orders, animation, briefing/help/end screens
- `screenshots/` — four real renders: briefing, movement range, a charge
  forecast against the Captain, and victory
- `main.ts`, `vendor/makefun-game.ts`, `serve.ts` — hand-in and local play

MIT licensed; see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6yk29x2n&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
