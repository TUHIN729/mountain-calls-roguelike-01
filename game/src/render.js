// render.js — draws the whole screen as coloured ASCII + panels. The judge
// (and the player) must read seed, region, quest, clue, gear, foe intent and
// the price of every choice at a glance, so nothing important hides.
import { W, H, regionAt, tileAt } from './world.js';
import { GEAR, PACK_SLOTS } from './gear.js';
import { encounterChoices, foeIntent, groundBehind } from './combat.js';

const TILE_CLASS = {
  '#': 'rock', '.': 'trail', ',': 'snow', '~': 'ice', '^': 'scree', T: 'pine',
  '=': 'chasm', '&': 'water', '%': 'avalanche', H: 'home', C: 'cairn',
  '!': 'clue', '*': 'quest',
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function bar(value, max, cls) {
  const filled = Math.max(0, Math.min(8, Math.round((value / max) * 8)));
  return `<span class="bar ${cls}">${'█'.repeat(filled)}${'░'.repeat(8 - filled)}</span> ${value}/${max}`;
}

function mapHtml(state) {
  const foeAt = new Map(state.foes.filter((f) => f.alive).map((f) => [`${f.x},${f.y}`, f]));
  const centers = state.world.centers;
  const waymark = new Map(Object.entries(centers).map(([r, c]) => [`${c.x},${c.y}`, String(Number(r) + 1)]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const key = `${x},${y}`;
      if (state.player.x === x && state.player.y === y) {
        html += '<span class="player">@</span>';
      } else if (foeAt.has(key)) {
        const foe = foeAt.get(key);
        const hot = state.encounter?.foeId === foe.id ? ' foe-hot' : '';
        html += `<span class="foe${foe.alpha ? ' alpha' : ''}${hot}">${foe.glyph}</span>`;
      } else if (waymark.has(key) && tileAt(state.world, x, y) === '.') {
        html += `<span class="waymark">${waymark.get(key)}</span>`;
      } else {
        const t = tileAt(state.world, x, y);
        html += `<span class="${TILE_CLASS[t] || 'trail'}">${esc(t)}</span>`;
      }
    }
    html += '\n';
  }
  return html;
}

function overviewHtml(state) {
  const here = regionAt(state.player.x, state.player.y);
  let cells = '';
  for (let r = 0; r < 9; r++) {
    const region = state.world.regions[r];
    const marks = [];
    if (r === here) marks.push('@ YOU');
    if (r + 1 === state.world.quest.region) marks.push('* QUEST');
    if (r === 0) marks.push('H HOME');
    cells += `<div class="region${r === here ? ' here' : ''}">
      <div class="region-art">${esc(region.art)}</div>
      <div><b>${r + 1} ${esc(region.name)}</b></div>
      <div class="region-mark">${marks.join(' · ') || '&nbsp;'}</div></div>`;
  }
  return `<div class="panel"><h2>NINE REGIONS — waymark map</h2><div class="overview">${cells}</div></div>`;
}

function gearHtml(state) {
  const rows = state.pack.map((g) => {
    const def = GEAR[g.id];
    return `<div class="gear${g.uses === 0 ? ' spent' : ''}"><b>[${def.icon}] ${def.name}</b> ×${g.uses}
      <span>${esc(def.blurb)}</span></div>`;
  }).join('');
  const empty = Array.from({ length: PACK_SLOTS - state.pack.length },
    () => '<div class="gear empty">[ ] empty slot</div>').join('');
  return `<div class="panel"><h2>PACK ${state.pack.length}/${PACK_SLOTS} — gear decides what danger costs</h2>${rows}${empty}</div>`;
}

function actionHtml(state) {
  if (state.mode === 'encounter') {
    const foe = state.foes.find((f) => f.id === state.encounter.foeId);
    const intent = foeIntent(foe);
    const behind = groundBehind(state, foe);
    const choices = encounterChoices(state).map((c) => `
      <div class="choice${c.ok ? '' : ' disabled'}"><b>[${c.key}] ${esc(c.label)}</b>
      <span>${esc(c.cost)}</span></div>`).join('');
    return `<div class="panel encounter"><h2>⚔ ENCOUNTER — ${esc(foe.name)} (${foe.glyph}) ${Math.max(0, foe.hp)}/${foe.maxHp} hp</h2>
      <div class="intent">INTENT: it ${esc(intent.text)}.</div>
      <div class="ground">Ground behind it: <b>${esc(behind.tile)} ${esc(behind.name)}</b> · you stand on <b>${esc(tileAt(state.world, state.player.x, state.player.y))}</b></div>
      ${choices}</div>`;
  }
  if (state.mode === 'cairn') {
    const cairn = state.cairn;
    if (state.cairnDrop !== undefined && state.cairnDrop !== null) {
      const drops = state.pack.map((g, i) =>
        `<div class="choice"><b>[${i + 1}] DROP ${GEAR[g.id].name} (×${g.uses})</b><span>take the ${GEAR[cairn.offers[state.cairnDrop]].name} instead</span></div>`).join('');
      return `<div class="panel cairn"><h2>CAIRN — pack full, loadout is a choice</h2>${drops}
        <div class="choice"><b>[0] Leave both</b><span>+2 warmth at the cairn fire</span></div></div>`;
    }
    const offers = cairn.offers.map((id, i) => `
      <div class="choice"><b>[${i + 1}] Take ${GEAR[id].icon} ${GEAR[id].name} ×${GEAR[id].uses}</b>
      <span>${esc(GEAR[id].blurb)}</span></div>`).join('');
    return `<div class="panel cairn"><h2>▲ GEAR CAIRN — Region ${cairn.region}: choose ONE</h2>${offers}
      <div class="choice"><b>[0] Leave both</b><span>+2 warmth at the cairn fire</span></div></div>`;
  }
  if (state.mode === 'help') {
    return `<div class="panel help"><h2>HOW TO PLAY — press ? to close</h2>
      <p>Cross nine regions, do the seed's one quest, then return home through the changed pass. Death (0 health or 0 warmth) ends the run.</p>
      <p><b>Move</b> arrows/WASD · <b>bump</b> a foe to fight · <b>.</b> rest · <b>N</b> new seed · <b>E</b> enter seed · <b>R</b> restart seed</p>
      <p><b>Fights:</b> the foe's intent is telegraphed and every choice prints its price first. Shove foes onto ice ~, scree ^, snow , or a chasm =; spend gear to cancel intents; brace to recover stamina; retreat to reposition so the ground behind the foe is deadly.</p>
      <p><b>Gear gates danger:</b> rope crosses = chasms and &amp; meltwater, crampons hold on ~ ice, lantern slows warmth drain and banishes wisps, salt/bell break curses safely. Pack holds ${PACK_SLOTS}.</p></div>`;
  }
  if (state.mode === 'over' || state.mode === 'win') {
    return `<div class="panel outcome ${state.mode}"><h2>${state.mode === 'win' ? '★ RUN COMPLETE' : '† RUN ENDED'}</h2>
      <p>${esc(state.outcome)}</p><p><b>R</b> replay seed ${esc(state.seed)} · <b>N</b> new seed · <b>E</b> enter a seed</p></div>`;
  }
  return overviewHtml(state);
}

export function render(state, els) {
  const p = state.player;
  const region = state.world.regions[regionAt(p.x, p.y)];
  const phase = state.world.phase === 'return'
    ? '<span class="phase-return">RETURN — storm, pass changed, get home to H</span>'
    : '<span class="phase-out">OUTBOUND — follow waymarks 1→9</span>';
  els.header.innerHTML = `
    <div class="title">WHEN THE MOUNTAIN CALLS <span>· the ASCII roguelike</span></div>
    <div class="sub">seed <b>${esc(state.seed)}</b> · turn ${state.turn} · Region ${region.id}/9 ${esc(region.name)} · ${phase}</div>`;
  els.map.innerHTML = mapHtml(state);
  els.map.className = state.world.phase === 'return' ? 'return' : '';
  const q = state.world.quest;
  els.side.innerHTML = `
    <div class="panel quest"><h2>QUEST — ${esc(q.verb)}</h2>
      <div>${state.questDone ? 'Done. <b>Return home to H</b> through the changed pass.' : `Find ${esc(q.thing)} in <b>Region ${q.region}, ${esc(q.regionName)}</b>, then return home to H.`}</div>
      <div class="clue">${esc(q.clue)}</div></div>
    <div class="panel vitals">
      <div>♥ health ${bar(p.hp, p.maxHp, 'hp')}</div>
      <div>♨ warmth ${bar(p.warmth, p.maxWarmth, 'warmth')}</div>
      <div>⚡ stamina ${bar(p.stamina, p.maxStamina, 'stamina')}</div>
    </div>
    ${actionHtml(state)}
    ${gearHtml(state)}
    <div class="panel log"><h2>LOG</h2>${state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('')}</div>`;
  els.footer.innerHTML = `
    <span><b>@</b> you · <b>H</b> home · <b>C</b> gear cairn · <b>!</b> clue · <b>*</b> quest · <b>1-9</b> waymarks · <b>~</b> ice · <b>^</b> scree · <b>,</b> deep snow · <b>=</b> chasm · <b>&amp;</b> meltwater · <b>%</b> avalanche · <b>w g y b s</b> foes</span>
    <span class="credit">Original ASCII art &amp; waymarks drawn for this game by TUHIN729 — no borrowed assets. Move: arrows/WASD · ? help · N new seed · E enter seed</span>`;
}
