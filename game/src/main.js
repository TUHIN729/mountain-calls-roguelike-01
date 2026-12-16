// main.js — boots one run from the URL (?seed=…&shot=…), wires input to
// rendering, and handles new/entered/restarted seeds. No network, ever.
import { createGame } from './state.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { applyShot } from './shots.js';
import { randomSeed } from './rng.js';

const params = new URLSearchParams(location.search);
const els = {
  header: document.getElementById('header'),
  map: document.getElementById('map'),
  side: document.getElementById('side'),
  footer: document.getElementById('footer'),
};

let state = createGame(params.get('seed') || 'wolf-glass-707');
if (params.get('shot')) applyShot(state, params.get('shot'));

function redraw() {
  render(state, els);
}
function restart(seed) {
  state = createGame(seed);
  redraw();
}

bindInput(() => state, {
  redraw,
  toggleHelp() {
    if (state.mode === 'help') state.mode = state.beforeHelp || 'play';
    else { state.beforeHelp = state.mode; state.mode = 'help'; }
    redraw();
  },
  newSeed: () => restart(randomSeed()),
  restart: () => restart(state.seed),
  enterSeed() {
    const seed = window.prompt('Enter a seed (same seed = same pass, quest and gear):', state.seed);
    if (seed) restart(seed.trim());
  },
});

window.__mountain = { get state() { return state; }, restart };
redraw();
