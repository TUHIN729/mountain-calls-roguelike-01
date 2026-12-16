// combat.js — the tactical heart. Every foe telegraphs its intent, and the
// ground behind it has a price: before you choose, each option shows exactly
// what it costs (stamina / warmth / health / gear) and what it buys. Strike
// is fast but eats the intent; shoving a foe onto ice, scree or a chasm can
// end a fight for free; gear spends a scarce use to cancel the intent.
import { GEAR, spendGear } from './gear.js';
import { tileAt, TILE_INFO } from './world.js';

const INTENTS = {
  wolf: [
    { name: 'LUNGE', dmg: 3, text: 'will LUNGE for 3 health' },
    { name: 'CIRCLE', dmg: 1, text: 'circles, snapping for 1 health' },
    { name: 'LUNGE', dmg: 4, text: 'will LUNGE for 4 health' },
  ],
  goat: [
    { name: 'BUTT', dmg: 2, text: 'will BUTT for 2 health' },
    { name: 'PAW', dmg: 0, text: 'paws the ground (no damage — a free turn)' },
    { name: 'CHARGE', dmg: 4, text: 'will CHARGE for 4 health' },
  ],
  wisp: [
    { name: 'CHILL', dmg: 0, warmth: 3, text: 'will CHILL you: -3 warmth' },
    { name: 'FLICKER', dmg: 1, text: 'flickers through you for 1 health' },
    { name: 'CHILL', dmg: 1, warmth: 2, text: 'will CHILL you: 1 health, -2 warmth' },
  ],
  brigand: [
    { name: 'STAB', dmg: 3, text: 'will STAB for 3 health' },
    { name: 'STEAL', dmg: 1, steal: true, text: 'will STEAL a gear use + 1 health' },
    { name: 'STAB', dmg: 2, text: 'will STAB for 2 health' },
  ],
  beast: [
    { name: 'MAUL', dmg: 4, text: 'will MAUL for 4 health' },
    { name: 'ROAR', dmg: 0, warmth: 2, text: 'ROARS: -2 warmth, ground shakes' },
    { name: 'MAUL', dmg: 5, text: 'will MAUL for 5 health' },
  ],
  shade: [
    { name: 'DRAIN', dmg: 2, warmth: 2, text: 'will DRAIN 2 health, -2 warmth' },
    { name: 'WHISPER', dmg: 0, warmth: 3, text: 'whispers: -3 warmth' },
    { name: 'DRAIN', dmg: 3, text: 'will DRAIN 3 health' },
  ],
};

export function foeIntent(foe) {
  if (foe.stunned > 0) return { name: 'STUNNED', dmg: 0, text: `is STUNNED (${foe.stunned} turn${foe.stunned > 1 ? 's' : ''}) — it cannot act` };
  const list = INTENTS[foe.kind] || INTENTS.wolf;
  return list[foe.intentStep % list.length];
}

// What lies behind the foe, in the direction you would shove it.
export function groundBehind(state, foe) {
  const dx = Math.sign(foe.x - state.player.x);
  const dy = Math.sign(foe.y - state.player.y);
  const bx = foe.x + dx, by = foe.y + dy;
  const tile = tileAt(state.world, bx, by);
  return { dx, dy, bx, by, tile, name: TILE_INFO[tile]?.name || tile };
}

function shoveOutcome(tile) {
  switch (tile) {
    case '~': return { dmg: 2, stun: 1, text: 'slides on ICE: 2 dmg + stunned, intent lost' };
    case '^': return { dmg: 2, stun: 0, text: 'tumbles down SCREE: 2 dmg, intent lost' };
    case '=': case '&': return { dmg: 99, stun: 0, text: 'falls into the CHASM/WATER: fight over' };
    case 'T': return { dmg: 1, stun: 1, text: 'slams a PINE: 1 dmg + stunned' };
    case '#': case '%': return { dmg: 2, stun: 0, text: 'slams ROCK: 2 dmg, but it stays in reach' };
    case ',': return { dmg: 0, stun: 1, text: 'buries in DEEP SNOW: stunned, intent lost' };
    default: return { dmg: 0, stun: 0, text: 'pushed back a step: intent lost, no damage' };
  }
}

export function selectedGear(state) {
  const usable = state.pack.filter((g) => g.uses > 0);
  if (!usable.length) return null;
  return usable[state.encounter.gearIdx % usable.length];
}

// The five choices, each with its price printed before you commit.
export function encounterChoices(state) {
  const foe = state.foes.find((f) => f.id === state.encounter.foeId);
  const intent = foeIntent(foe);
  const behind = groundBehind(state, foe);
  const shove = shoveOutcome(behind.tile);
  const myTile = tileAt(state.world, state.player.x, state.player.y);
  const strikeDmg = 2 + (myTile === '^' ? 1 : 0);
  const gear = selectedGear(state);
  return [
    {
      key: '1', id: 'strike', label: `STRIKE for ${strikeDmg}${myTile === '^' ? ' (scree high ground +1)' : ''}`,
      cost: `cost 1 stamina · then ${intent.name} lands if it lives`,
      ok: state.player.stamina >= 1,
    },
    {
      key: '2', id: 'shove', label: `SHOVE it ${behind.dx > 0 ? 'east' : behind.dx < 0 ? 'west' : behind.dy > 0 ? 'south' : 'north'} onto ${behind.tile} ${behind.name}`,
      cost: `cost 2 stamina · ${shove.text}`,
      ok: state.player.stamina >= 2,
    },
    {
      key: '3', id: 'gear',
      label: gear ? `USE ${GEAR[gear.id].icon} ${GEAR[gear.id].name} (${gear.uses} left) — Tab cycles gear` : 'USE GEAR — pack is empty/spent',
      cost: gear ? `cost 1 ${GEAR[gear.id].name} use · ${GEAR[gear.id].fight}` : 'find a cairn (C) for gear',
      ok: !!gear,
    },
    {
      key: '4', id: 'brace', label: 'BRACE behind your pack',
      cost: `cost 1 warmth, +2 stamina · ${intent.name} halved`,
      ok: true,
    },
    {
      key: '5', id: 'retreat', label: 'RETREAT a step',
      cost: 'cost 1 warmth · intent misses, foe may follow later',
      ok: true,
    },
  ];
}

function applyIntent(state, foe, { halved = false } = {}) {
  const intent = foeIntent(foe);
  if (foe.stunned > 0 || !foe.alive) return;
  let dmg = intent.dmg || 0;
  if (halved) dmg = Math.floor(dmg / 2);
  if (dmg) state.player.hp -= dmg;
  if (intent.warmth) state.player.warmth -= halved ? Math.floor(intent.warmth / 2) : intent.warmth;
  if (intent.steal) {
    const item = state.pack.find((g) => g.uses > 0);
    if (item) { item.uses -= 1; state.log.push(`The brigand steals a use of your ${GEAR[item.id].name}!`); }
  }
  state.log.push(`${foe.name} ${intent.name}: ${dmg ? `-${dmg} health` : 'no health lost'}${intent.warmth ? `, -${intent.warmth} warmth` : ''}.`);
}

// Resolve one encounter choice. Returns true when the encounter is over.
export function resolveChoice(state, choiceId, hooks) {
  const foe = state.foes.find((f) => f.id === state.encounter.foeId);
  const p = state.player;
  const behind = groundBehind(state, foe);
  let intentCancelled = false;
  let halved = false;

  if (choiceId === 'strike') {
    p.stamina -= 1;
    const dmg = 2 + (tileAt(state.world, p.x, p.y) === '^' ? 1 : 0);
    foe.hp -= dmg;
    state.log.push(`You strike the ${foe.name} for ${dmg}. (${Math.max(0, foe.hp)}/${foe.maxHp} hp)`);
  } else if (choiceId === 'shove') {
    p.stamina -= 2;
    const out = shoveOutcome(behind.tile);
    foe.hp -= out.dmg;
    if (out.stun) foe.stunned = Math.max(foe.stunned, out.stun);
    const blocked = ['#', '%', 'T'].includes(behind.tile);
    if (!blocked && foe.hp > 0) { foe.x = behind.bx; foe.y = behind.by; }
    if (behind.tile === '~' && foe.hp > 0) { // ice carries it one more tile
      const nx = behind.bx + behind.dx, ny = behind.by + behind.dy;
      if (!['#', '%', 'T', '=', '&'].includes(tileAt(state.world, nx, ny))) { foe.x = nx; foe.y = ny; }
    }
    intentCancelled = !blocked;
    state.log.push(`You shove the ${foe.name} onto ${behind.tile} ${behind.name}: ${out.text}.`);
  } else if (choiceId === 'gear') {
    const gear = selectedGear(state);
    if (!gear) return false;
    spendGear(state, gear.id);
    intentCancelled = true;
    if (gear.id === 'rope') { foe.stunned = Math.max(foe.stunned, 1); state.log.push(`Rope binds the ${foe.name}. Its intent is lost.`); }
    if (gear.id === 'lantern') {
      p.warmth = Math.min(p.maxWarmth, p.warmth + 2);
      if (foe.kind === 'wisp') { foe.hp = 0; state.log.push('Lantern light banishes the cold wisp!'); }
      else { foe.stunned = Math.max(foe.stunned, 1); state.log.push(`Lantern blinds the ${foe.name}. +2 warmth.`); }
    }
    if (gear.id === 'salt') {
      const dmg = ['wolf', 'wisp', 'shade'].includes(foe.kind) ? 4 : 1;
      foe.hp -= dmg;
      if (dmg === 1) foe.stunned = Math.max(foe.stunned, 1);
      state.log.push(`Salt burns the ${foe.name} for ${dmg}.`);
    }
    if (gear.id === 'bell') { foe.stunned = Math.max(foe.stunned, 2); state.log.push(`The pass bell rings — the ${foe.name} stills for 2 turns.`); }
    if (gear.id === 'crampons') { foe.hp -= 3; halved = true; intentCancelled = false; state.log.push(`Spiked kick: 3 dmg to the ${foe.name}; your footing halves its reply.`); }
    if (gear.id === 'flask') { p.hp = Math.min(p.maxHp, p.hp + 4); p.warmth = Math.min(p.maxWarmth, p.warmth + 3); intentCancelled = false; state.log.push('You drink deep: +4 health, +3 warmth.'); }
  } else if (choiceId === 'brace') {
    p.warmth -= 1;
    p.stamina = Math.min(p.maxStamina, p.stamina + 2);
    halved = true;
    state.log.push('You brace behind your pack and catch your breath (+2 stamina).');
  } else if (choiceId === 'retreat') {
    p.warmth -= 1;
    const rx = p.x - behind.dx, ry = p.y - behind.dy;
    if (!['#', '%', 'T', '=', '&'].includes(tileAt(state.world, rx, ry))) { p.x = rx; p.y = ry; }
    foe.cooldown = 2;
    state.log.push(`You retreat from the ${foe.name}. It watches you go.`);
    hooks.afterAction();
    return true;
  }

  if (foe.hp <= 0 && foe.alive) {
    foe.alive = false;
    p.warmth = Math.min(p.maxWarmth, p.warmth + 1);
    state.kills += 1;
    state.log.push(`${foe.name} is driven off! +1 warmth.`);
    hooks.onFoeDown(foe);
    hooks.afterAction();
    return true;
  }
  if (!intentCancelled) applyIntent(state, foe, { halved });
  else if (foe.stunned > 0) foe.stunned -= 1;
  foe.intentStep += 1;
  hooks.afterAction();
  // Encounter continues only while you stand toe-to-toe.
  return Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) > 1;
}
