# 🏮 Lanternfall — Beacon Guard Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/0xsolsepatu/lanternfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/0xsolsepatu/lanternfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Five Beacon Guards. One lighthouse. A tide of shades rising from black water.
**Lanternfall** is a complete turn-based tactics game on a 12×9 grid: move each
guard, read the damage forecast, and hold the light across three campaign maps
— ending in a boss fight against The Drowned King.

## 🎮 How to play

- **Mouse:** click a guard → blue tiles show movement, red tiles show attack
  reach → click a blue tile to move (dotted path preview on hover) → click a
  ringed enemy to open the **damage forecast** → confirm the attack.
  Right-click cancels (and undoes a move before you act).
- **Keyboard:** Arrow keys / WASD move the cursor, Enter/Space confirms,
  Esc cancels, Tab cycles to the next guard who hasn't acted, **E** ends the turn.
- Each guard may move once and then attack, heal, or Wait. Then the shades
  take their phase, moving and striking one by one.

## ✨ Features

- **5 guard classes**, each with its own silhouette: Lantern Knight (sword &
  shield), Sky Archer (range 2–3, no close counter), Dawn Rider (move 7
  cavalry), Ember Mage (splashing fireballs), Beacon Healer (+12 HP).
- **4 shade types + boss:** Gloom Shade (basic wisp), Umbral Brute (slow
  wall), Void Spitter (range 2–3), Dusk Stalker (move 6, crit 25%, drains
  half its damage as HP) — and the boss, The Drowned King, with splashing
  crownfire. Counterattacks trigger on the resolved outcome: a missed
  lethal-estimate strike still draws the defender's counter.
- **Forecast before you commit:** damage, hit %, crit %, splash victims and
  the enemy counterattack — plus floating damage numbers and MISS reasons
  ("MISS — Pine Forest cover: −20% hit") when a strike whiffs.
- **Terrain that changes plans:** 🌲 forest cover (+2 DEF, −20% enemy hit),
  ⛰️ hills (+2 ATK, archers +1 range), 🏰 lantern forts (+3 DEF, heal 5/turn),
  🌊 impassable water, 🗼 lighthouse rock.
- **3-map campaign** with objectives, victory/defeat screens, next-map and
  retry flow, turn-order bar, battle log, tutorial overlay (reopen with **?**),
  and tiny synthesised WebAudio sounds with a mute toggle.
- Pure static HTML/CSS/JS — no network, no assets, no dependencies.

## ▶️ Run locally

ES modules need a local server (they don't load from `file://`):

```sh
cd game
python3 -m http.server 8000
# then open http://localhost:8000 in your browser
```

## 🗂️ Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell: turn-order bar, board, side panels |
| `game/style.css` | All styling |
| `game/src/main.js` | Game state, turn flow, forecast, overlays, screenshot staging |
| `game/src/maps.js` | Terrain table + the 3 campaign maps |
| `game/src/units.js` | Guard/shade class definitions |
| `game/src/pathfinding.js` | Movement range (Dijkstra), threat tiles, path preview |
| `game/src/combat.js` | Damage forecast, hit/crit rolls, counterattacks, splash, healing |
| `game/src/combat.test.js` | Regression tests: crit-kill counter forecast, Dusk Stalker spawns on all 3 maps (`node game/src/combat.test.js`) |
| `game/src/enemy-ai.js` | Shade decision-making (best strike, else advance) |
| `game/src/render-board.js` | Canvas rendering: terrain, overlays, silhouettes, HP bars |
| `game/src/input.js` | Mouse + keyboard → board intents |
| `game/src/audio.js` | Synthesised WebAudio sound effects |

## 🏆 Bounty

Built for the make.fun bounty:
https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

## 📄 License

MIT — see [LICENSE](LICENSE). Copyright © 2026 0xsolsepatu.
