// state.js — one run of the pass: the adventurer, the pack, the turn clock,
// warmth, cairn choices, the quest, and the changed return journey.
import { generateWorld, transformForReturn, tileAt, isPassable, regionAt } from './world.js';
import { freshGear, hasGear, spendGear, PACK_SLOTS } from './gear.js';
import { resolveChoice } from './combat.js';

export function createGame(seed) {
  const world = generateWorld(seed);
  return {
    seed,
    world,
    foes: world.foes,
    player: {
      x: world.start.x, y: world.start.y,
      hp: 12, maxHp: 12, warmth: 10, maxWarmth: 10, stamina: 6, maxStamina: 6,
    },
    pack: [freshGear('flask')],
    turn: 0,
    kills: 0,
    mode: 'play', // play | encounter | cairn | help | over | win
    encounter: null,
    cairn: null,
    questDone: false,
    clueRead: false,
    outcome: '',
    log: [
      `Seed ${seed}. ${world.quest.verb} in Region ${world.quest.region}.`,
      world.quest.clue,
      'Arrows/WASD move · bump a foe to fight · ? help',
    ],
  };
}

function say(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

function checkDeath(state) {
  if (state.mode === 'over' || state.mode === 'win') return true;
  if (state.player.hp <= 0 || state.player.warmth <= 0) {
    state.mode = 'over';
    state.outcome = state.player.hp <= 0
      ? `DEATH ends the run on turn ${state.turn} in Region ${regionAt(state.player.x, state.player.y) + 1}. The mountain keeps the ${state.world.quest.thing}.`
      : `The cold takes you on turn ${state.turn}. Warmth is a resource — lanterns, flasks and hearths matter.`;
    say(state, state.outcome);
    return true;
  }
  return false;
}

// Shared bookkeeping after any turn-taking action.
function afterAction(state) {
  state.turn += 1;
  const p = state.player;
  const storm = state.world.phase === 'return';
  const drainEvery = hasGear(state, 'lantern') ? (storm ? 5 : 12) : (storm ? 3 : 6);
  if (state.turn % drainEvery === 0) {
    p.warmth -= 1;
    say(state, storm ? 'Storm wind bites: -1 warmth. Get home.' : 'Mountain cold: -1 warmth.');
  }
  checkDeath(state);
}

function completeQuest(state) {
  if (state.questDone) return;
  state.questDone = true;
  say(state, state.world.quest.done);
  say(state, transformForReturn(state.world, state.player));
  state.foes = state.world.foes;
}

function onFoeDown(state, foe) {
  if (foe.alpha) completeQuest(state);
}

export function chooseInEncounter(state, choiceId) {
  if (state.mode !== 'encounter') return;
  const foe = state.foes.find((f) => f.id === state.encounter.foeId);
  const choicesOk = state.player.stamina >= (choiceId === 'shove' ? 2 : choiceId === 'strike' ? 1 : 0);
  if (!choicesOk) { say(state, 'Not enough stamina — brace (4) to recover.'); return; }
  const over = resolveChoice(state, choiceId, {
    afterAction: () => afterAction(state),
    onFoeDown: (f) => onFoeDown(state, f),
  });
  if (state.mode === 'over') return;
  if (over || !foe.alive) { state.mode = 'play'; state.encounter = null; }
}

function startEncounter(state, foe) {
  state.mode = 'encounter';
  state.encounter = { foeId: foe.id, gearIdx: 0 };
  say(state, `ENCOUNTER: ${foe.name} (${foe.glyph}) blocks the way. Read its intent, then choose 1-5.`);
}

function foeTurns(state) {
  const p = state.player;
  for (const foe of state.foes) {
    if (!foe.alive || foe.alpha) continue;
    if (foe.cooldown > 0) { foe.cooldown -= 1; continue; }
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (dist > 5 || dist <= 1) continue;
    const dx = Math.sign(p.x - foe.x), dy = Math.sign(p.y - foe.y);
    const tries = Math.abs(p.x - foe.x) > Math.abs(p.y - foe.y)
      ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    for (const [mx, my] of tries) {
      const nx = foe.x + mx, ny = foe.y + my;
      if (isPassable(state.world, nx, ny)
        && !state.foes.some((f) => f.alive && f.x === nx && f.y === ny)
        && !(nx === p.x && ny === p.y)) {
        foe.x = nx; foe.y = ny;
        break;
      }
    }
  }
  const adjacent = state.foes.find((f) => f.alive && f.cooldown === 0
    && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1);
  if (adjacent && state.mode === 'play') startEncounter(state, adjacent);
}

function stepOn(state) {
  const p = state.player;
  const tile = tileAt(state.world, p.x, p.y);
  if (tile === 'C') {
    const cairn = state.world.cairns.find((c) => c.x === p.x && c.y === p.y);
    if (cairn && !cairn.used) {
      state.mode = 'cairn';
      state.cairn = cairn;
      say(state, `Gear cairn in Region ${cairn.region}. Pack holds ${PACK_SLOTS} — choose with care.`);
      return;
    }
    if (cairn?.used) say(state, 'A picked-over cairn. The waymark art still points onward.');
  }
  if (tile === '!') {
    state.clueRead = true;
    say(state, `Clue stone: ${state.world.quest.clue}`);
  }
  if (tile === '*' && !state.questDone) {
    if (state.world.quest.type === 'curse') {
      if (hasGear(state, 'salt')) { spendGear(state, 'salt'); say(state, 'Salt hisses on the Cursed Stone — broken safely.'); }
      else if (hasGear(state, 'bell')) { spendGear(state, 'bell'); say(state, 'The pass bell cracks the Cursed Stone safely.'); }
      else { p.hp -= 2; p.warmth -= 2; say(state, 'You break the curse bare-handed: -2 health, -2 warmth. Salt or a bell would have spared you.'); }
    }
    completeQuest(state);
  }
  if (tile === 'H') {
    if (state.questDone) {
      state.mode = 'win';
      state.outcome = `YOU RETURN HOME on turn ${state.turn} with ${state.kills} foes driven off, ${p.hp} health and ${p.warmth} warmth to spare. Quest complete: ${state.world.quest.verb}.`;
      say(state, state.outcome);
    } else {
      p.warmth = p.maxWarmth;
      p.hp = Math.min(p.maxHp, p.hp + 2);
      say(state, 'Home hearth: warmth restored, +2 health. The quest still calls.');
    }
  }
}

export function move(state, dx, dy) {
  if (state.mode !== 'play') return;
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = state.foes.find((f) => f.alive && f.x === nx && f.y === ny);
  if (foe) { startEncounter(state, foe); return; }
  const tile = tileAt(state.world, nx, ny);
  if ((tile === '=' || tile === '&') && hasGear(state, 'rope')) {
    p.x = nx; p.y = ny;
    p.stamina = Math.max(0, p.stamina - 1);
    say(state, `Rope crossing over ${tile === '=' ? 'the chasm' : 'meltwater'}: -1 stamina. Gear gates danger.`);
  } else if (!isPassable(state.world, nx, ny)) {
    say(state, tile === '=' || tile === '&'
      ? `${tile === '=' ? 'A chasm' : 'Meltwater'} — impassable without a ROPE. Detour, or find a cairn.`
      : 'Rock and pine block the way.');
    return;
  } else {
    p.x = nx; p.y = ny;
    if (tile === ',' && p.stamina > 0) p.stamina -= 1;
    if (tile === '~' && !hasGear(state, 'crampons')) {
      // Ice slides you one extra tile in the same direction, if it can.
      const sx = nx + dx, sy = ny + dy;
      if (isPassable(state.world, sx, sy) && !state.foes.some((f) => f.alive && f.x === sx && f.y === sy)) {
        p.x = sx; p.y = sy;
        say(state, 'Ice! You slide a tile (crampons would hold you). Position decides shoves.');
      }
    }
    if (tile !== ',') p.stamina = Math.min(p.maxStamina, p.stamina + 1);
  }
  afterAction(state);
  if (checkDeath(state)) return;
  stepOn(state);
  if (state.mode === 'play') foeTurns(state);
}

export function waitTurn(state) {
  if (state.mode !== 'play') return;
  const p = state.player;
  p.stamina = Math.min(p.maxStamina, p.stamina + 2);
  p.warmth -= 1;
  say(state, 'You rest a turn: +2 stamina, -1 warmth.');
  afterAction(state);
  if (!checkDeath(state)) foeTurns(state);
}

// Cairn choice: take offer 0/1, or leave. A full pack must drop a piece.
export function chooseCairn(state, index) {
  const cairn = state.cairn;
  if (!cairn) return;
  if (index < 0) { // leave it
    cairn.used = true;
    state.mode = 'play'; state.cairn = null;
    state.player.warmth = Math.min(state.player.maxWarmth, state.player.warmth + 2);
    say(state, 'You leave the gear and warm your hands at the cairn: +2 warmth.');
    return;
  }
  if (state.cairnDrop !== undefined && state.cairnDrop !== null) {
    const dropped = state.pack.splice(index, 1)[0];
    const taken = cairn.offers[state.cairnDrop];
    state.pack.push(freshGear(taken));
    say(state, `Dropped ${dropped.id}, took ${taken}. Loadout is a decision, not a pile.`);
    cairn.used = true;
    state.cairnDrop = null; state.mode = 'play'; state.cairn = null;
    return;
  }
  const taken = cairn.offers[index];
  if (state.pack.length >= PACK_SLOTS) {
    state.cairnDrop = index;
    say(state, `Pack full (${PACK_SLOTS}). Press 1-${PACK_SLOTS} to DROP that piece for the ${taken}, or 0 to leave.`);
    return;
  }
  state.pack.push(freshGear(taken));
  say(state, `Took the ${taken}. ${state.pack.length}/${PACK_SLOTS} pack slots filled.`);
  cairn.used = true;
  state.mode = 'play'; state.cairn = null;
}
