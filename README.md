# When the Mountain Calls — the ASCII roguelike

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/TUHIN729/mountain-calls-roguelike-01/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/TUHIN729/mountain-calls-roguelike-01/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike. One `@` adventurer crosses a seeded
mountain pass of **nine connected regions** (numbered waymarks 1→9) on keyboard
turns. Each seed sets exactly one quest — recover a relic, break a curse, or
drive out a beast — with a true clue pointing the way. Gear found at cairns
gates danger, the pass changes for the return journey, and death ends the run.

**The tactical core:** every foe telegraphs its intent, and every choice prints
its price before you commit — strike (fast, eats the intent), shove the foe
onto the ice/scree/snow/chasm behind it, spend a scarce gear use to cancel the
intent, brace to recover stamina, or retreat to reposition so the ground
behind the foe turns deadly. The pack holds three pieces, so rope vs crampons
vs lantern is a loadout decision that shapes the whole run. After the quest,
night storm, avalanches, meltwater and shades change the pass for the way home.

## Run it

Open `game/index.html` in desktop Chrome (fully offline, no network), or serve it:

```sh
node serve.ts          # http://localhost:8080/?seed=wolf-glass-707
```

Controls: arrows/WASD move, bump a foe to fight, `1`–`5` encounter choices
(`Tab` cycles gear), `.` rest, `?` help, `N` new seed, `E` enter a seed, `R` restart.

Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

Original ASCII art and waymarks drawn for this game by TUHIN729 — no borrowed
assets. MIT licensed; see `LICENSE`.
