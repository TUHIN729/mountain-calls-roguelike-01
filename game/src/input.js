// input.js — keyboard turns. One keypress, one turn; encounter and cairn
// choices are number keys, exactly as printed on screen.
import { move, waitTurn, chooseInEncounter, chooseCairn } from './state.js';

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
const CHOICES = { 1: 'strike', 2: 'shove', 3: 'gear', 4: 'brace', 5: 'retreat' };

export function bindInput(getState, hooks) {
  window.addEventListener('keydown', (event) => {
    const state = getState();
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(key)) event.preventDefault();

    if (key === '?' ) { hooks.toggleHelp(); return; }
    if (key === 'n' || key === 'N') { hooks.newSeed(); return; }
    if (key === 'e' || key === 'E') { hooks.enterSeed(); return; }
    if (key === 'r' || key === 'R') { hooks.restart(); return; }
    if (state.mode === 'help') { if (key === 'Escape') hooks.toggleHelp(); return; }

    if (state.mode === 'encounter') {
      if (key === 'Tab') {
        state.encounter.gearIdx += 1;
        hooks.redraw();
      } else if (CHOICES[key]) {
        chooseInEncounter(state, CHOICES[key]);
        hooks.redraw();
      }
      return;
    }
    if (state.mode === 'cairn') {
      if (key === '0') chooseCairn(state, -1);
      else if (['1', '2', '3'].includes(key)) chooseCairn(state, Number(key) - 1);
      hooks.redraw();
      return;
    }
    if (state.mode !== 'play') return;
    if (key === '.' || key === ' ') { waitTurn(state); hooks.redraw(); return; }
    const dir = MOVES[key] || MOVES[key.toLowerCase()];
    if (dir) { move(state, dir[0], dir[1]); hooks.redraw(); }
  });
}
