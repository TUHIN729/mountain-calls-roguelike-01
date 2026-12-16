// gear.js — the pack. Gear is not "+1": each piece changes what a fight, a
// slope or a flooded return crossing costs you, and the pack holds only
// three pieces, so every cairn forces a keep/drop decision.

export const PACK_SLOTS = 3;

export const GEAR = {
  rope: {
    icon: 'R', name: 'Rope', uses: 3,
    blurb: 'Cross chasms & meltwater. In a fight: bind a foe (it loses its intent).',
    fight: 'Bind foe: intent cancelled, foe stunned 1 turn',
  },
  lantern: {
    icon: 'L', name: 'Lantern', uses: 3,
    blurb: 'Warmth drains half as fast. In a fight: blind + warmth, banishes wisps.',
    fight: 'Blind foe: intent cancelled, +2 warmth (wisps banished)',
  },
  salt: {
    icon: 'S', name: 'Salt pouch', uses: 2,
    blurb: 'Breaks curses safely. In a fight: burns wolves, wisps and shades.',
    fight: 'Salt burn: 4 dmg to wolf/wisp/shade, else 1 dmg + stun',
  },
  bell: {
    icon: 'B', name: 'Pass bell', uses: 2,
    blurb: 'Its ring stills beasts. In a fight: every foe loses its intent.',
    fight: 'Ring bell: intent cancelled, foe stunned 2 turns',
  },
  crampons: {
    icon: 'K', name: 'Crampons', uses: 4,
    blurb: 'Ice never slides you; brace holds anywhere. Fight: spiked kick.',
    fight: 'Spiked kick: 3 dmg, sure footing (intent halved)',
  },
  flask: {
    icon: 'F', name: 'Ember flask', uses: 2,
    blurb: 'Drink to mend. In a fight it buys health, not safety.',
    fight: 'Drink: +4 health, +3 warmth (intent still lands)',
  },
};

export const GEAR_IDS = Object.keys(GEAR);

export function freshGear(id) {
  return { id, uses: GEAR[id].uses };
}

export function hasGear(state, id) {
  return state.pack.some((g) => g.id === id && g.uses > 0);
}

// Spend one use; a spent piece stays in the pack as dead weight until dropped
// at a cairn, which is itself a decision.
export function spendGear(state, id) {
  const item = state.pack.find((g) => g.id === id);
  if (!item || item.uses <= 0) return false;
  item.uses -= 1;
  return true;
}
