// world.js — generates the seeded pass: nine connected regions in a 3x3
// arrangement, one quest, a true clue, cairns of gear, and foes on the trail.
// Also owns the return-journey transformation of the pass.
import { makeRng } from './rng.js';
import { GEAR_IDS } from './gear.js';

export const W = 54;
export const H = 30;
export const REGION_W = W / 3;
export const REGION_H = H / 3;

const REGION_POOL = [
  { name: 'Ashen Foot', art: '  /\\  ', biome: 'snow' },
  { name: 'Pine Throat', art: '  /T\\ ', biome: 'pine' },
  { name: 'Glass Teeth', art: ' /\\/\\ ', biome: 'ice' },
  { name: 'Scree Stair', art: '  ^^  ', biome: 'scree' },
  { name: 'Bell Hollow', art: '  (B) ', biome: 'pine' },
  { name: 'Frozen Lake', art: ' ~~~~ ', biome: 'ice' },
  { name: 'Raven Shelf', art: '  v v ', biome: 'scree' },
  { name: 'Salt Chapel', art: '  /+\\ ', biome: 'snow' },
  { name: 'Summit Gate', art: ' /\\/\\/\\', biome: 'ice' },
];

const QUESTS = {
  relic: {
    verb: 'RECOVER THE RELIC',
    thing: 'the Sun Relic (*)',
    done: 'You lift the Sun Relic. Behind you, the pass begins to change…',
  },
  curse: {
    verb: 'BREAK THE CURSE',
    thing: 'the Cursed Stone (*)',
    done: 'The Cursed Stone cracks. Behind you, the pass begins to change…',
  },
  beast: {
    verb: 'DRIVE OUT THE BEAST',
    thing: 'the Alpha Beast (A)',
    done: 'The Alpha Beast flees the pass. Behind you, the pass begins to change…',
  },
};

const FOE_TYPES = [
  { kind: 'wolf', glyph: 'w', name: 'Pass wolf', hp: 5 },
  { kind: 'goat', glyph: 'g', name: 'Crag goat', hp: 4 },
  { kind: 'wisp', glyph: 'y', name: 'Cold wisp', hp: 3 },
  { kind: 'brigand', glyph: 'b', name: 'Toll brigand', hp: 6 },
  { kind: 'wolf', glyph: 'w', name: 'Pass wolf', hp: 5 },
  { kind: 'goat', glyph: 'g', name: 'Crag goat', hp: 4 },
];

export const TILE_INFO = {
  '#': { name: 'rock', passable: false },
  '.': { name: 'trail', passable: true },
  ',': { name: 'deep snow', passable: true },
  '~': { name: 'ice', passable: true },
  '^': { name: 'scree (high ground)', passable: true },
  T: { name: 'pine', passable: false },
  '=': { name: 'chasm (needs rope)', passable: false },
  '&': { name: 'meltwater (needs rope)', passable: false },
  '%': { name: 'avalanche', passable: false },
  H: { name: 'home hearth', passable: true },
  C: { name: 'gear cairn', passable: true },
  '!': { name: 'clue stone', passable: true },
  '*': { name: 'quest site', passable: true },
};

export function regionAt(x, y) {
  const rx = Math.min(2, Math.floor(x / REGION_W));
  const ry = Math.min(2, Math.floor(y / REGION_H));
  return ry * 3 + rx;
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return world.tiles[y][x];
}

export function isPassable(world, x, y, withRope = false) {
  const t = tileAt(world, x, y);
  if (withRope && (t === '=' || t === '&')) return true;
  return !!TILE_INFO[t]?.passable;
}

// Breadth-first reachability, used to guarantee the pass (and the changed
// pass on the way back) is always traversable.
export function reachable(world, from, withRope = false) {
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [from];
  while (queue.length) {
    const { x, y } = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (!seen.has(key) && isPassable(world, nx, ny, withRope)) {
        seen.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
}

function carve(world, x, y, ch = '.') {
  if (x > 0 && y > 0 && x < W - 1 && y < H - 1) world.tiles[y][x] = ch;
}

function carveCorridor(world, rng, a, b, ch = '.') {
  let { x, y } = a;
  let guard = 0;
  while ((x !== b.x || y !== b.y) && guard++ < 400) {
    carve(world, x, y, ch);
    carve(world, x + 1, y, ch);
    if (x !== b.x && (y === b.y || rng.chance(0.6))) x += Math.sign(b.x - x);
    else if (y !== b.y) y += Math.sign(b.y - y);
  }
  carve(world, b.x, b.y, ch);
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const tiles = Array.from({ length: H }, () => Array(W).fill('#'));
  const world = { seed, tiles, regions: [], cairns: [], foes: [], phase: 'out' };

  // Nine regions, snake order so the trail reads left-to-right, then back.
  const order = [0, 1, 2, 5, 4, 3, 6, 7, 8];
  const centers = {};
  for (let r = 0; r < 9; r++) {
    const rx = r % 3, ry = Math.floor(r / 3);
    const def = REGION_POOL[r];
    world.regions.push({ id: r + 1, name: def.name, art: def.art, biome: def.biome });
    const cx = rx * REGION_W + 9 + rng.int(-2, 2);
    const cy = ry * REGION_H + 5 + rng.int(-1, 1);
    centers[r] = { x: cx, y: cy };
    // Region floor: a rough clearing with biome hazards scattered in.
    for (let y = ry * REGION_H + 1; y < (ry + 1) * REGION_H - 1; y++) {
      for (let x = rx * REGION_W + 1; x < (rx + 1) * REGION_W - 1; x++) {
        const d = Math.abs(x - cx) / 9 + Math.abs(y - cy) / 5;
        if (d > 1.15 && rng.chance(0.75)) continue;
        let ch = '.';
        const roll = rng.next();
        if (def.biome === 'ice' && roll < 0.34) ch = '~';
        else if (def.biome === 'scree' && roll < 0.3) ch = '^';
        else if (def.biome === 'pine' && roll < 0.16) ch = 'T';
        else if (def.biome === 'snow' && roll < 0.3) ch = ',';
        else if (roll < 0.06) ch = 'T';
        else if (roll < 0.1) ch = ',';
        tiles[y][x] = ch;
      }
    }
  }
  // Connect the nine regions along the snake.
  for (let i = 0; i < order.length - 1; i++) {
    carveCorridor(world, rng, centers[order[i]], centers[order[i + 1]]);
  }
  // A chasm cuts one middle region: rope crosses it, everyone else detours.
  const chasmRegion = rng.pick([3, 4, 5]);
  const cx0 = (chasmRegion % 3) * REGION_W + 4;
  const cy0 = Math.floor(chasmRegion / 3) * REGION_H + 2;
  for (let y = cy0; y < cy0 + 6; y++) {
    if (tiles[y][cx0] !== '#') tiles[y][cx0] = '=';
  }

  const start = { x: 2, y: centers[0].y };
  world.start = start;
  carveCorridor(world, rng, start, centers[0]);
  tiles[start.y][start.x] = 'H';

  // The seed's one quest, sited in a far region.
  const questType = rng.pick(Object.keys(QUESTS));
  const questRegion = rng.pick([5, 6, 7, 8]);
  const qc = centers[questRegion];
  const site = { x: qc.x + rng.int(-3, 3), y: qc.y + rng.int(-2, 2) };
  carveCorridor(world, rng, centers[questRegion], site);
  const compass = site.x > start.x + 18 ? 'east' : site.y > start.y + 8 ? 'south-east' : 'south';
  world.quest = {
    type: questType,
    ...QUESTS[questType],
    region: questRegion + 1,
    regionName: world.regions[questRegion].name,
    x: site.x, y: site.y,
    clue: `True clue: raven feathers point ${compass} — ${QUESTS[questType].thing} waits in Region ${questRegion + 1}, ${world.regions[questRegion].name}. Follow the numbered waymarks 1→9.`,
  };
  if (questType !== 'beast') tiles[site.y][site.x] = '*';

  // Clue stone early, so the clue is found in the world as well as read.
  const clueAt = { x: centers[1].x - 3, y: centers[1].y + 2 };
  carveCorridor(world, rng, centers[1], clueAt);
  tiles[clueAt.y][clueAt.x] = '!';
  world.clueAt = clueAt;

  // Four gear cairns; the first always offers rope vs crampons, the choice
  // that decides how you cross ice and chasms for the rest of the run.
  const cairnRegions = [1, 3, 4, 7];
  const offerPool = rng.shuffle(GEAR_IDS.filter((g) => g !== 'rope' && g !== 'crampons'));
  cairnRegions.forEach((r, i) => {
    const at = { x: centers[r].x + rng.int(-4, 4), y: centers[r].y + rng.int(-2, 2) };
    carveCorridor(world, rng, centers[r], at);
    tiles[at.y][at.x] = 'C';
    const offers = i === 0 ? ['rope', 'crampons'] : [offerPool[i * 2 - 2], offerPool[i * 2 - 1]];
    world.cairns.push({ ...at, offers, used: false, region: r + 1 });
  });

  // Guarantee every key site is reachable on foot (no rope assumed).
  const seen = reachable(world, start);
  for (const site2 of [site, clueAt, ...world.cairns]) {
    if (!seen.has(`${site2.x},${site2.y}`)) carveCorridor(world, rng, start, site2);
  }
  tiles[start.y][start.x] = 'H';
  if (questType !== 'beast') tiles[site.y][site.x] = '*';
  tiles[clueAt.y][clueAt.x] = '!';
  for (const c of world.cairns) tiles[c.y][c.x] = 'C';
  world.centers = centers;

  // Ordinary foes patrol the trail; the Alpha Beast guards its own quest.
  let placed = 0, guard = 0;
  while (placed < 11 && guard++ < 600) {
    const x = rng.int(6, W - 3), y = rng.int(2, H - 3);
    if (!isPassable(world, x, y)) continue;
    if (Math.abs(x - start.x) + Math.abs(y - start.y) < 10) continue;
    if (world.foes.some((f) => Math.abs(f.x - x) + Math.abs(f.y - y) < 5)) continue;
    const def = FOE_TYPES[placed % FOE_TYPES.length];
    world.foes.push({ id: placed, ...def, maxHp: def.hp, x, y, intentStep: rng.int(0, 2), stunned: 0, cooldown: 0, alive: true });
    placed++;
  }
  if (questType === 'beast') {
    world.foes.push({ id: 99, kind: 'beast', glyph: 'A', name: 'Alpha Beast', hp: 9, maxHp: 9, x: site.x, y: site.y, intentStep: 0, stunned: 0, cooldown: 0, alive: true, alpha: true });
  }
  return world;
}

// The return journey: night storm, avalanche seals part of the old trail,
// ice melts to meltwater, a frozen shortcut opens, and shades wake.
// Connectivity home is re-guaranteed so the changed pass is hard, not unfair.
export function transformForReturn(world, player) {
  const rng = makeRng(world.seed + ':return');
  world.phase = 'return';
  let avalanches = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const t = world.tiles[y][x];
      if (t === '~') world.tiles[y][x] = '&';
      else if (t === '.' && regionAt(x, y) >= 3 && regionAt(x, y) <= 5 && rng.chance(0.16)
        && Math.abs(x - player.x) + Math.abs(y - player.y) > 3) {
        world.tiles[y][x] = '%';
        avalanches++;
      }
    }
  }
  // A newly frozen lake-crossing shortcut down the west side.
  for (let y = 4; y < H - 4; y++) {
    if (world.tiles[y][3] === '#') world.tiles[y][3] = '~';
  }
  world.returnNote = `THE PASS CHANGES: night storm, ${avalanches} avalanche tiles (%) seal the old trail, ice melts to meltwater (&, rope crosses), a frozen shortcut (~) opens in the west, shades wake. Warmth drains fast — get home to H.`;
  // Shades wake on the way back.
  let id = 200;
  for (let i = 0; i < 3; i++) {
    const x = rng.int(8, W - 8), y = rng.int(3, H - 4);
    if (isPassable(world, x, y) && Math.abs(x - player.x) + Math.abs(y - player.y) > 8) {
      world.foes.push({ id: id++, kind: 'shade', glyph: 's', name: 'Storm shade', hp: 4, maxHp: 4, x, y, intentStep: 0, stunned: 0, cooldown: 0, alive: true });
    }
  }
  // If the storm sealed every route home, melt a desperate snow path.
  const seen = reachable(world, player, true);
  if (!seen.has(`${world.start.x},${world.start.y}`)) {
    carveCorridor(world, rng, player, world.start, ',');
    world.tiles[world.start.y][world.start.x] = 'H';
  }
  return world.returnNote;
}
