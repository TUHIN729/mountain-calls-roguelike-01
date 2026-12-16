// shots.js — deterministic screenshot staging (?shot=cover|cairn|return|win).
// Each shot drives the real game state into that moment — a live encounter
// with a shove onto ice, a cairn choice, the storm-changed return, the win —
// so screenshots are honest renders of the game's own code.
import { move } from './state.js';
import { transformForReturn, tileAt } from './world.js';
import { freshGear } from './gear.js';

function stageEncounter(state) {
  // Find a foe with ice or scree behind it and stand toe-to-toe, so the
  // shove choice shows real terrain pricing on the cover.
  const hazards = ['~', '^', ',', '='];
  let best = null;
  for (const foe of state.foes) {
    if (!foe.alive || foe.alpha) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const behind = tileAt(state.world, foe.x + dx, foe.y + dy);
      const px = foe.x - dx, py = foe.y - dy;
      if (hazards.includes(behind) && !['#', 'T', '%'].includes(tileAt(state.world, px, py))) {
        const score=(behind==='~'?0:10)+Math.floor(py/10)*3+(foe.kind==='wolf'?0:2); if(!best||score<best.score) best={foe,px,py,behind,score};
        
      }
    }
    
  }
  const foe = best?.foe || state.foes.find((f) => f.alive && !f.alpha);
  state.player.x = best ? best.px : foe.x - 1;
  state.player.y = best ? best.py : foe.y;
  state.pack = [freshGear('rope'), freshGear('lantern'), freshGear('flask')];
  state.turn = 14; foe.intentStep = 0; foe.stunned = 0;
  state.log.push('You read its intent and the ice behind it. Every price is printed — choose.');
  move(state, Math.sign(foe.x - state.player.x), Math.sign(foe.y - state.player.y));
}

export function applyShot(state, shot) {
  if (shot === 'cover') {
    stageEncounter(state);
  } else if (shot === 'cairn') {
    const cairn = state.world.cairns[0];
    state.player.x = cairn.x;
    state.player.y = cairn.y;
    state.pack = [freshGear('flask'), freshGear('salt')];
    state.turn = 9;
    state.mode = 'cairn';
    state.cairn = cairn;
    state.log.push('Rope crosses chasms; crampons hold on ice. The pack holds three — this choice shapes the run.');
  } else if (shot === 'return') {
    state.questDone = true;
    state.foes.forEach(f=>{if(f.alpha)f.alive=false;});
    state.player.x = state.world.quest.x;
    state.player.y = state.world.quest.y;
    state.pack = [freshGear('rope'), freshGear('lantern'), freshGear('salt')];
    state.turn = 47;
    state.player.warmth = 6;
    state.log.push(state.world.quest.done);
    state.log.push(transformForReturn(state.world, state.player));
    state.foes = state.world.foes;
  } else if (shot === 'win') {
    state.questDone = true;
    state.foes.forEach(f=>{if(f.alpha)f.alive=false;});
    transformForReturn(state.world, state.player);
    state.foes = state.world.foes;
    state.player.x = state.world.start.x;
    state.player.y = state.world.start.y;
    state.turn = 63;
    state.kills = 5;
    state.mode = 'win';
    state.outcome = `YOU RETURN HOME on turn 63 with 5 foes driven off, ${state.player.hp} health and ${state.player.warmth} warmth to spare. Quest complete: ${state.world.quest.verb}. The pass settles behind you.`;
    state.log.push(state.outcome);
  }
  return state;
}
